import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { AGORA, comoDe, documentos } from "./documentos.mjs";

/**
 * Papéis, nas regras do Firestore.
 *
 * Até a etapa 4 o `role` aparecia no canto da tela e não decidia nada: a única
 * referência no código era o `<span>` que o exibia. No dia em que existir
 * acesso para um funcionário, ele apagaria qualquer cliente e zeraria o caixa.
 *
 * O corte segue um princípio: operador faz o trabalho do dia; o que apaga
 * histórico ou mexe em dinheiro à mão fica com o dono.
 *
 * A interface também esconde o que o papel não permite, mas aquilo é
 * conveniência. A trava é aqui — quem tem a chave de API chama o banco direto.
 */

const ADMIN = "uid-admin";
const OPERADOR = "uid-operador";
/** Conta liberada sem `role` no documento: é o caso de hoje, antes de alguém
    escrever o campo. Tem de continuar podendo tudo, senão publicar a regra
    tranca o dono fora do próprio painel. */
const SEM_PAPEL = "uid-sem-papel";

let env;
let dono;
let operador;
let semPapel;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-jn-papeis",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const cru = ctx.firestore();
    await setDoc(doc(cru, "users", ADMIN), { name: "Dona", role: "admin" });
    await setDoc(doc(cru, "users", OPERADOR), { name: "Funcionário", role: "operador" });
    await setDoc(doc(cru, "users", SEM_PAPEL), { name: "Cadastro antigo" });
  });
  dono = env.authenticatedContext(ADMIN).firestore();
  operador = env.authenticatedContext(OPERADOR).firestore();
  semPapel = env.authenticatedContext(SEM_PAPEL).firestore();
});

after(async () => {
  await env?.cleanup();
});

/** Registros de partida, gravados sem passar pelas regras. */
beforeEach(async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const cru = ctx.firestore();
    await setDoc(doc(cru, "clients", "c1"), documentos.clients);
    await setDoc(doc(cru, "products", "p1"), documentos.products);
    await setDoc(doc(cru, "services", "s1"), documentos.services);
    await setDoc(doc(cru, "orders", "o1"), documentos.orders);
    await setDoc(doc(cru, "sales", "v1"), documentos.sales);
    await setDoc(doc(cru, "cash", "x1"), documentos.cash);
    await setDoc(doc(cru, "meta", "settings"), { company: { name: "JNunes Tech" } });
    await setDoc(doc(cru, "meta", "counters"), { orderNumber: 1, saleNumber: 1 });
  });
});

let n = 0;
const novo = () => `n-${(n += 1)}`;

describe("operador faz o trabalho do dia", () => {
  test("cadastra e edita cliente, produto e serviço", async () => {
    for (const colecao of ["clients", "products", "services"]) {
      await assertSucceeds(setDoc(doc(operador, colecao, novo()), comoDe(colecao, OPERADOR)));
      await assertSucceeds(
        updateDoc(doc(operador, colecao, colecao === "clients" ? "c1" : colecao === "products" ? "p1" : "s1"), {
          name: "Editado pelo operador",
          updatedAt: AGORA,
          updatedBy: OPERADOR,
        }),
      );
    }
  });

  test("abre ordem de serviço", async () => {
    await assertSucceeds(setDoc(doc(operador, "orders", novo()), comoDe("orders", OPERADOR)));
  });

  test("muda o status da ordem e dá baixa no estoque", async () => {
    await assertSucceeds(
      updateDoc(doc(operador, "orders", "o1"), {
        status: "execucao",
        history: [...documentos.orders.history, { at: AGORA, status: "execucao", note: "Iniciado.", by: OPERADOR }],
        updatedAt: AGORA,
        updatedBy: OPERADOR,
      }),
    );
    await assertSucceeds(
      updateDoc(doc(operador, "orders", "o1"), { stockWithdrawn: true, stockWithdrawnAt: AGORA, updatedBy: OPERADOR }),
    );
    await assertSucceeds(
      updateDoc(doc(operador, "products", "p1"), { stock: 13, updatedAt: AGORA, updatedBy: OPERADOR }),
    );
  });

  test("vende no PDV: venda, baixa de estoque, número e a entrada do caixa", async () => {
    await assertSucceeds(setDoc(doc(operador, "sales", novo()), comoDe("sales", OPERADOR)));
    await assertSucceeds(
      updateDoc(doc(operador, "products", "p1"), { stock: 13, updatedAt: AGORA, updatedBy: OPERADOR }),
    );
    await assertSucceeds(setDoc(doc(operador, "meta", "counters"), { orderNumber: 1, saleNumber: 2 }));
    await assertSucceeds(setDoc(doc(operador, "cash", novo()), comoDe("cash", OPERADOR)));
  });

  test("reserva valor único, e solta ao trocar o CPF de um cadastro", async () => {
    const reserva = { ownerId: "c1", createdAt: AGORA };
    await assertSucceeds(setDoc(doc(operador, "uniques", "client-cpf-11144477735"), reserva));
    await assertSucceeds(deleteDoc(doc(operador, "uniques", "client-cpf-11144477735")));
  });

  test("lê os dados da empresa, que o documento impresso cita", async () => {
    await assertSucceeds(getDoc(doc(operador, "meta", "settings")));
  });
});

describe("o que apaga histórico fica com o dono", () => {
  test("operador não exclui cliente, produto, serviço nem ordem", async () => {
    for (const [colecao, id] of [["clients", "c1"], ["products", "p1"], ["services", "s1"], ["orders", "o1"]]) {
      await assertFails(deleteDoc(doc(operador, colecao, id)));
      await assertSucceeds(deleteDoc(doc(dono, colecao, id)));
    }
  });

  test("operador não cancela venda", async () => {
    await assertFails(
      updateDoc(doc(operador, "sales", "v1"), {
        status: "cancelada", cancelledAt: AGORA, cancelReason: "Desistiu.", updatedAt: AGORA,
        updatedBy: OPERADOR,
      }),
    );
    await assertSucceeds(
      updateDoc(doc(dono, "sales", "v1"), {
        status: "cancelada", cancelledAt: AGORA, cancelReason: "Desistiu.", updatedAt: AGORA,
        updatedBy: ADMIN,
      }),
    );
  });

  test("operador não apaga venda nem lançamento de caixa", async () => {
    await assertFails(deleteDoc(doc(operador, "sales", "v1")));
    await assertFails(deleteDoc(doc(operador, "cash", "x1")));
  });
});

describe("dinheiro à mão fica com o dono", () => {
  /* O lançamento do PDV é o único que o operador cria, e ele vem com a venda
     atrelada. Sem isso o operador lançaria entrada sem mercadoria saindo. */
  const aMao = { ...documentos.cash, category: "Serviço prestado", saleId: null, orderId: "o1" };

  test("operador não lança recebimento de ordem à mão", async () => {
    await assertFails(setDoc(doc(operador, "cash", novo()), { ...aMao, createdBy: OPERADOR }));
    await assertSucceeds(setDoc(doc(dono, "cash", novo()), { ...aMao, createdBy: ADMIN }));
  });

  test("operador não lança despesa", async () => {
    const despesa = { ...aMao, type: "saida", category: "Peças e componentes", orderId: null };
    await assertFails(setDoc(doc(operador, "cash", novo()), { ...despesa, createdBy: OPERADOR }));
    await assertSucceeds(setDoc(doc(dono, "cash", novo()), { ...despesa, createdBy: ADMIN }));
  });

  test("operador não edita lançamento nenhum, nem o do PDV", async () => {
    await assertFails(updateDoc(doc(operador, "cash", "x1"), { amount: 1, updatedAt: AGORA, updatedBy: OPERADOR }));
  });

  test("operador não cria entrada de venda sem venda atrelada", async () => {
    await assertFails(setDoc(doc(operador, "cash", novo()), { ...comoDe("cash", OPERADOR), saleId: null }));
  });
});

describe("configurações e backup ficam com o dono", () => {
  test("operador não grava as configurações", async () => {
    await assertFails(setDoc(doc(operador, "meta", "settings"), { company: { name: "Outra" } }));
    await assertSucceeds(setDoc(doc(dono, "meta", "settings"), { company: { name: "Outra" } }));
  });

  test("operador não apaga coleção, que é o primeiro passo da importação", async () => {
    await assertFails(deleteDoc(doc(operador, "clients", "c1")));
    await assertFails(deleteDoc(doc(operador, "meta", "counters")));
  });
});

describe("ninguém muda o próprio papel", () => {
  test("nem o operador, nem o dono", async () => {
    await assertFails(updateDoc(doc(operador, "users", OPERADOR), { role: "admin" }));
    await assertFails(setDoc(doc(operador, "users", OPERADOR), { name: "Funcionário", role: "admin" }));
    await assertFails(updateDoc(doc(dono, "users", ADMIN), { role: "admin" }));
  });

  test("operador não cria documento de acesso para ninguém", async () => {
    await assertFails(setDoc(doc(operador, "users", "uid-inventado"), { role: "admin" }));
  });
});

/* Publicar a regra não pode trancar quem já usa o painel: hoje o documento de
   acesso não tem `role`, e exigir o campo deixaria o dono sem configurações,
   sem caixa e sem poder excluir nada, com conserto só pelo console. Quem
   restringe é escrever "operador" de propósito. */
describe("documento de acesso sem papel continua podendo tudo", () => {
  test("exclui, lança no caixa e grava as configurações", async () => {
    await assertSucceeds(deleteDoc(doc(semPapel, "clients", "c1")));
    await assertSucceeds(
      setDoc(doc(semPapel, "cash", novo()), {
        ...comoDe("cash", SEM_PAPEL), category: "Serviço prestado", saleId: null,
      }),
    );
    await assertSucceeds(setDoc(doc(semPapel, "meta", "settings"), { company: { name: "Outra" } }));
  });
});
