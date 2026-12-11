import { formatCpf } from "../lib/format";
import { clientsRepo, metaRepo, productsRepo, servicesRepo, uniquesRepo, withTransaction } from "./db";

/**
 * Reservas de valor único: CPF de cliente, código de produto, nome de serviço.
 *
 * Antes cada guarda carregava a coleção inteira e procurava repetido. Isso não
 * cabe numa transação — lá só existe leitura de documento, nunca consulta — e
 * entre carregar e gravar cabia outro dispositivo com o mesmo CPF.
 *
 * Agora cada valor tomado é um documento de `uniques` cujo **id é o próprio
 * valor normalizado**. Dentro da transação: lê o documento da reserva, recusa
 * se existir, grava junto com o registro se não. Quem garante que não há dois é
 * o Firestore, que não tem dois documentos com o mesmo nome.
 *
 * A reserva é dado de controle, não cadastro, e tem regra própria em
 * `firestore.rules`: criar e apagar sim, editar nunca, e o formato do id é
 * cobrado lá também. Se o painel normalizasse de um jeito e alguém gravasse de
 * outro, existiriam duas reservas para o mesmo valor lógico e a unicidade
 * desapareceria em silêncio.
 */

export const UNIQUES = "uniques";
const META = "meta";
const MARCA = "uniques";

/* Cada tipo mantém a comparação que já era feita, para a migração não fundir
   registros que hoje convivem: CPF por dígitos, código em maiúsculas, nome de
   serviço em minúsculas. */
export const tiposDeReserva = {
  "client-cpf": {
    campo: "cpf",
    rotulo: "CPF",
    colecao: "clients",
    repo: () => clientsRepo,
    normaliza: (valor) => String(valor ?? "").replace(/\D/g, ""),
    mensagem: (valor, nome) => `O CPF ${formatCpf(valor)} já está cadastrado para ${nome}.`,
  },
  "product-sku": {
    campo: "sku",
    rotulo: "código",
    colecao: "products",
    repo: () => productsRepo,
    normaliza: (valor) => String(valor ?? "").trim().toUpperCase(),
    mensagem: (valor, nome) => `O código ${valor} já está em uso pelo produto "${nome}".`,
  },
  "service-name": {
    campo: "name",
    rotulo: "nome",
    colecao: "services",
    repo: () => servicesRepo,
    normaliza: (valor) => String(valor ?? "").trim().toLowerCase(),
    mensagem: (_valor, nome) => `Já existe um serviço chamado "${nome}".`,
  },
};

const tipos = Object.keys(tiposDeReserva);

/* Limite do pedaço codificado, igual ao que o `firestore.rules` cobra. O
   Firestore aceita 1500 bytes por id, mas id enorme é sinal de dado errado, não
   de nome comprido de verdade. */
const MAX = 280;

/**
 * Codifica o valor normalizado em algo que sirva de nome de documento.
 *
 * Tem de ser **injetivo**: duas entradas diferentes nunca podem virar o mesmo
 * id. Descartar o que não couber no conjunto permitido fundiria "A.B" com
 * "AB", e na migração isso não daria erro — daria uma reserva a menos e dois
 * cadastros que passariam a ser "o mesmo". Então o que está fora é codificado,
 * não removido, inclusive o próprio `_` que marca a codificação.
 *
 * O escape é decimal, e não hexadecimal, para não introduzir letra nenhuma: é
 * o que permite a regra cobrar código só em maiúsculas e nome só em
 * minúsculas. Sem isso, `product-sku-abc` e `product-sku-ABC` passariam as duas
 * e seriam duas reservas para o mesmo valor lógico.
 */
function codifica(valor) {
  let saida = "";
  for (const char of valor) {
    if (/^[A-Za-z0-9-]$/.test(char)) {
      saida += char;
      continue;
    }
    for (const byte of new TextEncoder().encode(char)) {
      saida += `_${byte.toString().padStart(3, "0")}`;
    }
  }
  return saida;
}

/**
 * Id da reserva, ou `null` quando não há valor a reservar.
 *
 * Campo vazio não reserva nada: dois clientes sem CPF não colidem, e é assim
 * que sempre funcionou.
 */
export function reservaId(tipo, valor) {
  const normalizado = tiposDeReserva[tipo].normaliza(valor);
  if (!normalizado) return null;

  const codificado = codifica(normalizado);
  if (codificado.length > MAX) {
    throw new Error(`O ${tiposDeReserva[tipo].rotulo} é longo demais para ser reservado.`);
  }
  return `${tipo}-${codificado}`;
}

/** O tipo a que um id de reserva pertence, ou `null` se não pertence a nenhum. */
export const tipoDaReserva = (id) => tipos.find((tipo) => String(id).startsWith(`${tipo}-`)) ?? null;

/**
 * Confere que a reserva está livre, ou que já é deste registro. Só leitura.
 *
 * Separada da gravação porque na criação o id do registro ainda não existe: ele
 * nasce de uma escrita, e dentro da transação nenhuma leitura pode vir depois
 * de uma escrita. Então confere-se primeiro, grava-se o registro, e a reserva
 * recebe o id no fim.
 *
 * Devolve `true` quando a reserva já é do próprio registro — aí não há nada a
 * gravar. Quando está de outro, lê o dono para a mensagem dizer de quem é: é a
 * informação que resolve o problema de quem está na tela, e vale a leitura.
 */
export async function exigirReservaLivre(tx, tipo, id, ownerId = null) {
  const existente = await tx.get(UNIQUES, id);
  if (!existente) return false;
  if (ownerId && existente.ownerId === ownerId) return true;

  const { repo, rotulo, mensagem, normaliza, campo } = tiposDeReserva[tipo];
  const dono = existente.ownerId ? await repo().get(existente.ownerId) : null;
  throw new Error(
    dono
      ? mensagem(normaliza(dono[campo]), dono.name)
      : `O ${rotulo} está reservado por um registro que não existe mais. Rode a varredura de reservas órfãs.`,
  );
}

/** Grava a reserva. É escrita: só depois de todas as leituras da transação. */
export const gravarReserva = (tx, id, ownerId, at) => tx.set(UNIQUES, id, { ownerId, createdAt: at });

/**
 * Libera a reserva que era deste registro, se ainda for dele.
 *
 * Confere o dono antes de apagar: reserva de outro registro, que casou por
 * acaso, não pode ser liberada aqui. É leitura, então vem antes das escritas e
 * devolve o que deve ser apagado.
 */
export async function reservaASoltar(tx, id, ownerId) {
  if (!id) return null;
  const existente = await tx.get(UNIQUES, id);
  return existente?.ownerId === ownerId ? id : null;
}

/** O mesmo, sem estourar: para ler o valor de um registro que já existe. */
const reservaIdSeguro = (tipo, valor) => {
  try {
    return reservaId(tipo, valor);
  } catch {
    return null;
  }
};

/* -------------------- cadastro com a reserva no mesmo ato ------------------ */

/**
 * Cria o registro e toma a reserva do valor, ou nenhum dos dois.
 *
 * As três operações vivem aqui, e não em cada cadastro, porque a ordem das
 * leituras e escritas dentro da transação é a parte fácil de errar — e errada
 * ela só aparece na nuvem.
 */
export async function criarComReserva(tipo, data) {
  const { campo, colecao } = tiposDeReserva[tipo];
  const id = reservaId(tipo, data[campo]);
  const at = new Date().toISOString();
  if (id) await prepararReservas(tipo);

  return withTransaction(async (tx) => {
    /* Confere antes de criar: o id do registro só existe depois da escrita, e
       nenhuma leitura pode vir depois dela. */
    if (id) await exigirReservaLivre(tx, tipo, id);
    const row = tx.create(colecao, data);
    if (id) gravarReserva(tx, id, row.id, at);
    return row;
  });
}

/**
 * Atualiza o registro, solta a reserva antiga e toma a nova, num ato só.
 *
 * Soltar e tomar juntos é o ponto: tomar a nova e deixar a antiga de pé faria
 * a antiga virar órfã e bloquear o valor para sempre.
 */
export async function atualizarComReserva(tipo, registroId, data) {
  const { campo, colecao } = tiposDeReserva[tipo];
  const novo = reservaId(tipo, data[campo]);
  const at = new Date().toISOString();
  if (novo) await prepararReservas(tipo);

  return withTransaction(async (tx) => {
    const atual = await tx.get(colecao, registroId);
    if (!atual) throw new Error(`Registro ${registroId} não encontrado em ${colecao}.`);

    const minha = novo ? await exigirReservaLivre(tx, tipo, novo, registroId) : false;
    const antigo = reservaIdSeguro(tipo, atual[campo]);
    const soltar = antigo && antigo !== novo ? await reservaASoltar(tx, antigo, registroId) : null;

    tx.update(colecao, registroId, data);
    if (soltar) tx.remove(UNIQUES, soltar);
    if (novo && !minha) gravarReserva(tx, novo, registroId, at);

    return { ...atual, ...data, id: registroId, updatedAt: at };
  });
}

/** Apaga o registro e solta a reserva dele, para o valor voltar a ficar livre. */
export async function removerComReserva(tipo, registroId) {
  const { campo, colecao } = tiposDeReserva[tipo];
  return withTransaction(async (tx) => {
    const atual = await tx.get(colecao, registroId);
    if (!atual) return false;
    const soltar = await reservaASoltar(tx, reservaIdSeguro(tipo, atual[campo]), registroId);

    tx.remove(colecao, registroId);
    if (soltar) tx.remove(UNIQUES, soltar);
    return true;
  });
}

/* ------------------------------- migração --------------------------------- */

/**
 * Cria as reservas dos registros que já existem, uma vez por coleção.
 *
 * Tem de ser a coleção inteira, e antes da primeira checagem: sem isso o
 * primeiro cadastro novo encontraria a reserva livre e passaria, colidindo com
 * um cadastro antigo que nunca reservou nada.
 *
 * Valor repetido que o aplicativo deixou entrar antes desta etapa não derruba
 * a migração: a primeira reserva fica com o primeiro registro e os outros são
 * devolvidos, para alguém resolver à mão em vez de a migração parar no meio.
 */
async function migrar(tipo) {
  const { campo, repo, colecao } = tiposDeReserva[tipo];
  const rows = await repo().list();
  const at = new Date().toISOString();

  const donos = new Map();
  const conflitos = [];
  for (const row of rows) {
    const id = reservaIdSeguro(tipo, row[campo]);
    if (id === null && tiposDeReserva[tipo].normaliza(row[campo])) {
      conflitos.push({ id: row.id, nome: row.name, motivo: "valor longo demais para reservar" });
      continue;
    }
    if (!id) continue;
    if (donos.has(id)) {
      conflitos.push({ id: row.id, nome: row.name, motivo: `repete o de "${donos.get(id).nome}"` });
      continue;
    }
    donos.set(id, { ownerId: row.id, nome: row.name });
  }

  /* Uma transação por reserva, e não uma para todas: transação do Firestore
     tem limite de documentos, e a migração precisa correr em base grande. */
  for (const [id, { ownerId }] of donos) {
    await withTransaction(async (tx) => {
      if (await tx.get(UNIQUES, id)) return;
      tx.set(UNIQUES, id, { ownerId, createdAt: at });
    });
  }

  /* A marca vai por transação porque o contrato do repositório não tem
     gravação com id escolhido, e `meta` é exatamente onde ela mora. */
  await withTransaction(async (tx) => {
    const marca = await tx.get(META, MARCA);
    tx.set(META, MARCA, { ...marca, [colecao]: at });
  });

  return conflitos;
}

/**
 * Garante a migração antes de quem vai conferir uma reserva.
 *
 * Não é memorizado, pelo mesmo motivo do contador: quem apaga os dados em
 * Configurações apaga as reservas, e um valor memorizado deixaria a checagem
 * olhando para uma coleção vazia. Custa a leitura de um documento por cadastro.
 */
export async function prepararReservas(tipo) {
  if ((await metaRepo.get(MARCA))?.[tiposDeReserva[tipo].colecao]) return [];
  return migrar(tipo);
}

/**
 * Esquece as reservas e a marca de migração.
 *
 * Trocar a base inteira — importar backup, voltar à demonstração, esvaziar — não
 * tocava nas reservas. As antigas passavam a bloquear valores que ficaram
 * livres, e a marca continuava dizendo que a migração já rodou: a unicidade
 * saía do ar em silêncio, porque o cadastro só confere o que está em `uniques`.
 *
 * Esvaziadas, o próximo cadastro reconstrói a partir do que ficou na base.
 *
 * O contador de `meta` fica como está, de propósito: ele é marca d'água, e
 * manter o número alto depois de uma restauração só abre um vão na numeração —
 * baixá-lo repetiria números que já saíram impressos.
 */
export async function reiniciarReservas() {
  await uniquesRepo.replaceAll([]);
  await metaRepo.remove(MARCA);
}

/* ------------------------------ varredura --------------------------------- */

/**
 * Reservas cujo registro dono não existe mais.
 *
 * Reserva órfã é o modo de falha desta solução: bloqueia um valor que está
 * livre e não aparece em tela nenhuma — o cadastro diz "já está em uso" e
 * aponta para nada. Reserva de tipo desconhecido também entra, porque ninguém
 * do painel a criaria.
 *
 * Nenhuma tela chama isto ainda; hoje serve ao teste e a quem for investigar.
 */
export async function conferirReservas() {
  const [reservas, ...listas] = await Promise.all([
    uniquesRepo.list(),
    ...tipos.map((tipo) => tiposDeReserva[tipo].repo().list()),
  ]);
  const existentes = new Map(tipos.map((tipo, i) => [tipo, new Set(listas[i].map((row) => row.id))]));

  return reservas.filter((reserva) => {
    const tipo = tipoDaReserva(reserva.id);
    return !tipo || !existentes.get(tipo).has(reserva.ownerId);
  });
}

/** Libera uma reserva órfã. Só o que a varredura apontou deve entrar aqui. */
export const liberarReserva = (id) => uniquesRepo.remove(id);
