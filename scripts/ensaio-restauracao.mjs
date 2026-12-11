import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conectarAoEmulador, desconectar, limparColecao } from "../tests/emulador.mjs";

/**
 * Ensaio de restauração com o backup de verdade, contra o emulador.
 *
 * Backup nunca restaurado é promessa. O plano de segurança pede o ensaio num
 * projeto Firebase separado, e esse passo continua sendo seu — só ele prova a
 * volta na nuvem, com as regras publicadas e os índices de lá.
 *
 * O que este ensaio faz é tudo o que não depende da nuvem, em minutos em vez de
 * uma hora, e de novo a cada mudança de `BACKUP_VERSION`: confere que o arquivo
 * é aceito, que a importação passa pelas regras, que nada se perde no caminho —
 * histórico de estoque, histórico de status, dados da empresa — e que o
 * contador e as reservas de unicidade se reconstroem a partir do que entrou.
 *
 * Os dados são seus e reais: o arquivo nunca sai desta máquina, e o destino é
 * sempre o emulador. Guarde-o fora do repositório.
 *
 *   $env:ENSAIO_BACKUP="C:/caminho/painel-jnunes-tech-2026-12-11.json"
 *   npm run ensaio
 */

/* Pelo npm o caminho vem em ENSAIO_BACKUP: `npm run ensaio -- arquivo` o
   anexaria depois das aspas do emulators:exec, que o receberia como argumento
   solto e recusaria antes de chegar aqui. */
const arquivo = process.argv[2] ?? process.env.ENSAIO_BACKUP;
if (!arquivo) {
  console.error('Uso: $env:ENSAIO_BACKUP="C:/caminho/backup.json"; npm run ensaio');
  process.exit(2);
}

const COLECOES = ["clients", "products", "services", "orders", "sales", "cash"];
const falhas = [];

/** Uma conferência. `fn` devolve a mensagem do que foi conferido. */
function confere(fn) {
  try {
    console.log(`  ok     ${fn()}`);
  } catch (erro) {
    const texto = erro.message ?? String(erro);
    falhas.push(texto);
    console.log(`  FALHA  ${texto}`);
  }
}

const soma = (lista) => lista.reduce((a, b) => a + b, 0);

console.log(`\nEnsaio de restauração — ${arquivo}\n`);

const { db } = await conectarAoEmulador();
const backup = await import("../src/admin/services/backup");
const uniques = await import("../src/admin/services/uniques");
const clientes = await import("../src/admin/services/clients");
const ordens = await import("../src/admin/services/orders");

/* O arquivo passa pelo mesmo `parseBackup` do painel: se ele recusar aqui,
   recusaria lá, e o ensaio já falhou antes de tocar no banco. */
let resumo;
let dados;
let exportadoEm;
try {
  const lido = backup.parseBackup(readFileSync(arquivo, "utf8"));
  resumo = lido.summary;
  dados = lido.data;
  exportadoEm = lido.exportedAt;
} catch (erro) {
  console.error(`O painel recusaria este arquivo: ${erro.message}\n`);
  await desconectar();
  process.exit(1);
}

console.log("No arquivo:");
for (const { label, count } of resumo) console.log(`  ${String(count).padStart(5)}  ${label}`);
console.log(`  exportado em ${exportadoEm ?? "data não registrada"}`);

/* Base vazia, como um projeto novo. `uniques` e `meta` também: é a situação em
   que a volta precisa funcionar, e deixar sobra daqui esconderia o problema. */
for (const nome of [...COLECOES, "uniques", "meta"]) await limparColecao(nome);

console.log("\nImportando…");
const comecou = Date.now();
await backup.importData(dados);
const segundos = ((Date.now() - comecou) / 1000).toFixed(1);
console.log(`Importado em ${segundos}s\n`);

console.log("O que entrou:");

for (const nome of COLECOES) {
  const esperado = (dados[nome] ?? []).length;
  const presentes = (await db[`${nome}Repo`].list()).length;
  confere(() => {
    assert.equal(presentes, esperado, `${nome}: entraram ${presentes} de ${esperado}`);
    return `${nome}: ${presentes} registro(s)`;
  });
}

/* Histórico é a parte que se perde sem ninguém notar: a contagem de produtos
   bate mesmo que todo o `stockLog` tenha sumido. */
{
  const noArquivo = new Map((dados.products ?? []).map((p) => [p.id, (p.stockLog ?? []).length]));
  const total = soma([...noArquivo.values()]);
  if (total === 0) {
    console.log("  (nenhum produto com histórico de estoque no arquivo)");
  } else {
    const incompletos = (await db.productsRepo.list())
      .filter((p) => (p.stockLog ?? []).length !== (noArquivo.get(p.id) ?? 0))
      .map((p) => p.name);
    confere(() => {
      assert.deepEqual(incompletos, [], `produtos com histórico de estoque perdido: ${incompletos.join(", ")}`);
      return `estoque: ${total} movimentação(ões) preservada(s)`;
    });
  }
}

{
  const noArquivo = new Map((dados.orders ?? []).map((o) => [o.id, (o.history ?? []).length]));
  const total = soma([...noArquivo.values()]);
  if (total === 0) {
    console.log("  (nenhuma ordem com histórico no arquivo)");
  } else {
    const incompletas = (await db.ordersRepo.list())
      .filter((o) => (o.history ?? []).length !== (noArquivo.get(o.id) ?? 0))
      .map((o) => `OS ${o.number}`);
    confere(() => {
      assert.deepEqual(incompletas, [], `ordens com histórico perdido: ${incompletas.join(", ")}`);
      return `ordens: ${total} passo(s) de histórico preservado(s)`;
    });
  }
}

{
  const salvo = await db.settingsStore.read(null);
  confere(() => {
    assert.ok(dados.settings, "o arquivo não traz as configurações — exporte de novo pelo painel");
    assert.equal(salvo?.company?.name, dados.settings.company?.name, "os dados da empresa não voltaram");
    return `empresa: ${salvo.company.name}`;
  });
}

/* O arquivo não carrega contador nem reservas: eles se reconstroem no primeiro
   cadastro depois da troca. É o passo que prova que a base voltou utilizável, e
   não só preenchida. */
console.log("\nUsando a base restaurada:");

const primeiroCliente = (dados.clients ?? [])[0];
if (!primeiroCliente) {
  console.log("  (sem clientes no arquivo: contador de ordem não exercitado)");
} else {
  const maior = Math.max(0, ...(dados.orders ?? []).map((o) => Number(o.number) || 0));
  let nova = null;
  let erro = null;
  try {
    nova = await ordens.createOrder({
      clientId: primeiroCliente.id,
      equipment: { description: "Ensaio de restauração", brand: "", model: "", serial: "" },
      reportedProblem: "Conferência da volta do backup.",
      attendanceType: "balcao",
      services: [],
      products: [],
      discount: 0,
    });
  } catch (falha) {
    erro = falha.message;
  }
  confere(() => {
    assert.equal(erro, null, `abrir ordem na base restaurada falhou: ${erro}`);
    assert.equal(nova.number, maior + 1, `ordem nova recebeu o número ${nova.number}, e o maior do arquivo é ${maior}`);
    return `contador: ordem nova recebeu o número ${nova.number}`;
  });
  if (nova) await db.ordersRepo.remove(nova.id);
}

const comCpf = (dados.clients ?? []).find((c) => String(c.cpf ?? "").length === 11);
if (!comCpf) {
  console.log("  (nenhum cliente com CPF no arquivo: unicidade não exercitada)");
} else {
  let recusa = null;
  try {
    await clientes.createClient({ name: "Ensaio", type: "pf", cpf: comCpf.cpf, phone: "", email: "" });
  } catch (falha) {
    recusa = falha.message;
  }
  confere(() => {
    assert.ok(recusa, `a reserva do CPF de ${comCpf.name} não foi reconstruída: o cadastro repetido passou`);
    assert.match(recusa, /já está cadastrado/, `recusou por outro motivo: ${recusa}`);
    return `unicidade: CPF repetido recusado (${comCpf.name})`;
  });
}

{
  const orfas = (await uniques.conferirReservas()).map((r) => r.id);
  confere(() => {
    assert.deepEqual(orfas, [], `reservas órfãs: ${orfas.join(", ")}`);
    return "nenhuma reserva órfã";
  });
}

await desconectar();

const risco = "-".repeat(66);
console.log(`\n${risco}`);
if (falhas.length === 0) {
  console.log(`A volta funcionou. Importação em ${segundos}s.`);
  console.log("");
  console.log('Anote no README, em "Último ensaio": a data de hoje, este tempo,');
  console.log('e "nada" na coluna do que foi refeito à mão.');
  console.log("");
  console.log("Falta o ensaio na nuvem, num projeto Firebase separado: só ele");
  console.log("prova a volta com as regras publicadas e os índices de lá.");
} else {
  console.log(`A volta tem ${falhas.length} problema(s):`);
  console.log("");
  for (const f of falhas) console.log(`  - ${f}`);
  console.log("");
  console.log("Isto é o que precisaria ser refeito à mão num dia de problema.");
  console.log("Anote no README antes de consertar: é o dado que o ensaio existe");
  console.log("para produzir.");
}
console.log(`${risco}\n`);
process.exit(falhas.length === 0 ? 0 : 1);
