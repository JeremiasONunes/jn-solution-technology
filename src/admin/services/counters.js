import { metaRepo, ordersRepo, salesRepo, withTransaction } from "./db";

/**
 * Numeração sequencial de ordens e vendas.
 *
 * Antes era `max + 1` sobre a coleção inteira: entre ler o maior e gravar o
 * próximo cabia outro dispositivo, e duas ordens criadas juntas recebiam o
 * mesmo número. Agora o número sai de um contador em `meta/counters`, lido e
 * somado dentro da transação — se dois pedirem ao mesmo tempo, o Firestore
 * reexecuta um deles e ele lê o valor já atualizado.
 *
 * **Não usa `increment()`** de propósito. Ele é transformação de campo: o
 * Firestore resolve no servidor e não devolve o resultado para a transação que
 * o pediu. Como o número entra no registro que está sendo montado, precisamos
 * dele em mãos, não só gravado.
 */

const META = "meta";
const CONTADORES = "counters";

const campos = {
  orderNumber: { repo: () => ordersRepo, nome: "ordem" },
  saleNumber: { repo: () => salesRepo, nome: "venda" },
};

/* Base vazia não pode começar o contador em 1 se já existem registros: a
   primeira ordem nova repetiria um número antigo, e número de ordem vai
   impresso na mão do cliente. */
async function maiorNumeroExistente(campo) {
  const rows = await campos[campo].repo().list();
  return rows.reduce((max, row) => Math.max(max, Number(row.number) || 0), 0);
}

/**
 * Cria o contador a partir do que já existe, se ainda não existir.
 *
 * A varredura não cabe dentro da transação — lá só existe leitura de
 * documento, nunca consulta — então acontece antes, e só na primeira vez de
 * todas: a leitura do contador vem primeiro justamente para não varrer a
 * coleção a cada ordem.
 *
 * Não é memorizado de propósito. Quem apaga os dados em Configurações apaga o
 * contador também, e um valor memorizado deixaria a numeração travada até
 * recarregar o painel. O custo é a leitura de um documento por criação.
 */
async function semear(campo) {
  if (Number.isFinite(Number((await metaRepo.get(CONTADORES))?.[campo]))) return;

  const maior = await maiorNumeroExistente(campo);
  await withTransaction(async (tx) => {
    const atual = await tx.get(META, CONTADORES);
    /* Relido dentro da transação: duas sessões semeando ao mesmo tempo chegam
       ao mesmo valor, e quem perder a corrida não sobrescreve quem ganhou. */
    if (Number.isFinite(Number(atual?.[campo]))) return;
    tx.set(META, CONTADORES, { ...atual, [campo]: maior });
  });
}

/**
 * Próximo número do campo, já reservado.
 *
 * Chamada fora de transação: abre a sua. Quem precisa do número dentro de uma
 * transação maior usa `tomarNumeroNaTransacao`, porque transação dentro de
 * transação não existe.
 */
export async function proximoNumero(campo) {
  await semear(campo);
  return withTransaction((tx) => tomarNumeroNaTransacao(tx, campo));
}

/** O mesmo, dentro de uma transação que já está aberta. Tem de vir antes de qualquer escrita. */
export async function tomarNumeroNaTransacao(tx, campo) {
  const atual = await tx.get(META, CONTADORES);
  const valor = Number(atual?.[campo]);
  if (!Number.isFinite(valor)) {
    throw new Error(`Contador de ${campos[campo].nome} não foi criado. Recarregue o painel e tente de novo.`);
  }
  const proximo = valor + 1;
  /* `set` com o documento inteiro, montado a partir do que foi lido agora: a
     transação garante que a leitura é atual, então o outro campo não se perde. */
  tx.set(META, CONTADORES, { ...atual, [campo]: proximo });
  return proximo;
}

/** Garante o contador antes de abrir a transação de quem vai usá-lo. */
export const prepararContador = semear;
