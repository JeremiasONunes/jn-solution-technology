import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc } from "firebase/firestore";
import { AGORA, comoDe } from "./documentos.mjs";

/**
 * Validação de formato nas regras do Firestore.
 *
 * Até a etapa 3 as regras diziam quem entra e nada sobre o que pode ser
 * escrito: uma conta liberada gravava, pelo console do navegador, produto com
 * estoque negativo ou venda com status inventado.
 *
 * O teste vem antes da regra de propósito, porque regra publicada errada ou
 * tranca o painel ou deixa passar sem avisar — e nos dois casos você só
 * descobre em produção.
 *
 * Aqui o documento é cru: é o que um atacante mandaria. A prova de que a regra
 * aceita o que o painel grava de verdade está nas suítes que passam pela
 * camada de serviços (vendas, estoque, recebimento, unicidade): se a regra
 * ficar estreita demais, elas quebram.
 */

const DONO = "uid-liberado";

let env;
/** Contexto já autenticado e liberado. */
let db;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-jn-validacao",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users", DONO), { role: "admin" });
  });
  db = env.authenticatedContext(DONO).firestore();
});

after(async () => {
  await env?.cleanup();
});

let n = 0;
/** Id novo a cada escrita, para `setDoc` ser sempre criação e nunca update. */
const novo = () => `t-${(n += 1)}`;

/**
 * O formato de cada coleção: um documento como o painel grava, e as variações
 * que têm de ser recusadas. Uma tabela só, porque o critério de aceitação é o
 * mesmo para todas — válido passa, faltando/tipo errado/fora da faixa não.
 */
const colecoes = {
  clients: {
    valido: comoDe("clients", DONO),
    invalidos: {
      "sem name": (v) => ({ ...v, name: undefined }),
      "name vazio": (v) => ({ ...v, name: "   " }),
      "name com tipo errado": (v) => ({ ...v, name: 7 }),
      "type fora do conjunto": (v) => ({ ...v, type: "mei" }),
      "status fora do conjunto": (v) => ({ ...v, status: "arquivado" }),
      "cpf com tipo errado": (v) => ({ ...v, cpf: 52998224725 }),
      "createdAt com tipo errado": (v) => ({ ...v, createdAt: 1 }),
    },
  },

  products: {
    valido: comoDe("products", DONO),
    invalidos: {
      "sem name": (v) => ({ ...v, name: undefined }),
      "sem stock": (v) => ({ ...v, stock: undefined }),
      "stock negativo": (v) => ({ ...v, stock: -500 }),
      "stock fracionado": (v) => ({ ...v, stock: 1.5 }),
      "stock com tipo errado": (v) => ({ ...v, stock: "14" }),
      "minStock negativo": (v) => ({ ...v, minStock: -1 }),
      "salePrice negativo": (v) => ({ ...v, salePrice: -1 }),
      "costPrice com tipo errado": (v) => ({ ...v, costPrice: "185" }),
      "status fora do conjunto": (v) => ({ ...v, status: "esgotado" }),
      "stockLog com tipo errado": (v) => ({ ...v, stockLog: "nada" }),
    },
  },

  services: {
    valido: comoDe("services", DONO),
    invalidos: {
      "sem name": (v) => ({ ...v, name: undefined }),
      "sem price": (v) => ({ ...v, price: undefined }),
      "price negativo": (v) => ({ ...v, price: -10 }),
      "price com tipo errado": (v) => ({ ...v, price: "160" }),
      "billing fora do conjunto": (v) => ({ ...v, billing: "mensal" }),
      "status fora do conjunto": (v) => ({ ...v, status: "oculto" }),
    },
  },

  orders: {
    valido: comoDe("orders", DONO),
    invalidos: {
      "sem number": (v) => ({ ...v, number: undefined }),
      "number zero": (v) => ({ ...v, number: 0 }),
      "number com tipo errado": (v) => ({ ...v, number: "1" }),
      "sem clientId": (v) => ({ ...v, clientId: undefined }),
      "clientId vazio": (v) => ({ ...v, clientId: "" }),
      "status fora do fluxo": (v) => ({ ...v, status: "em-analise" }),
      "attendanceType fora do conjunto": (v) => ({ ...v, attendanceType: "drone" }),
      "discount negativo": (v) => ({ ...v, discount: -5 }),
      "stockWithdrawn com tipo errado": (v) => ({ ...v, stockWithdrawn: "sim" }),
      "services com tipo errado": (v) => ({ ...v, services: "nenhum" }),
      "history com tipo errado": (v) => ({ ...v, history: {} }),
      "equipment com tipo errado": (v) => ({ ...v, equipment: "Notebook" }),
      "paidAmount negativo": (v) => ({ ...v, paidAmount: -1 }),
    },
  },

  sales: {
    valido: comoDe("sales", DONO),
    invalidos: {
      "sem number": (v) => ({ ...v, number: undefined }),
      "number zero": (v) => ({ ...v, number: 0 }),
      "sem items": (v) => ({ ...v, items: undefined }),
      "items vazio": (v) => ({ ...v, items: [] }),
      "items com tipo errado": (v) => ({ ...v, items: "um SSD" }),
      "method fora do conjunto": (v) => ({ ...v, method: "cheque" }),
      "status fora do conjunto": (v) => ({ ...v, status: "aberta" }),
      "discount negativo": (v) => ({ ...v, discount: -1 }),
      "sem date": (v) => ({ ...v, date: undefined }),
    },
  },

  cash: {
    valido: comoDe("cash", DONO),
    invalidos: {
      "sem type": (v) => ({ ...v, type: undefined }),
      "type fora do conjunto": (v) => ({ ...v, type: "previsto" }),
      "sem amount": (v) => ({ ...v, amount: undefined }),
      "amount zero": (v) => ({ ...v, amount: 0 }),
      "amount negativo": (v) => ({ ...v, amount: -299 }),
      "amount com tipo errado": (v) => ({ ...v, amount: "299" }),
      "method fora do conjunto": (v) => ({ ...v, method: "cheque" }),
      "sem category": (v) => ({ ...v, category: undefined }),
      "category vazia": (v) => ({ ...v, category: " " }),
      "sem date": (v) => ({ ...v, date: undefined }),
      "orderId com tipo errado": (v) => ({ ...v, orderId: 3 }),
    },
  },
};

/** `undefined` no objeto é campo ausente, que é o que o teste quer dizer. */
const semUndefined = (obj) =>
  Object.fromEntries(Object.entries(obj).filter(([, valor]) => valor !== undefined));

for (const [colecao, { valido, invalidos }] of Object.entries(colecoes)) {
  describe(`validação de ${colecao}`, () => {
    test("documento como o painel grava é aceito", async () => {
      await assertSucceeds(setDoc(doc(db, colecao, novo()), valido));
    });

    for (const [motivo, estragar] of Object.entries(invalidos)) {
      test(`recusa documento ${motivo}`, async () => {
        await assertFails(setDoc(doc(db, colecao, novo()), semUndefined(estragar(valido))));
      });
    }
  });
}

/* Número e data de criação são a identidade do registro: o documento impresso
   que o cliente assina cita o número, e mudá-lo depois faz duas ordens
   diferentes responderem pela mesma folha. */
describe("o que não muda depois de criado", () => {
  const ordem = colecoes.orders.valido;
  const venda = colecoes.sales.valido;

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const cru = ctx.firestore();
      await setDoc(doc(cru, "orders", "os-fixa"), ordem);
      await setDoc(doc(cru, "sales", "vd-fixa"), venda);
    });
  });

  test("number de ordem existente não pode ser alterado", async () => {
    await assertFails(updateDoc(doc(db, "orders", "os-fixa"), { number: 99, updatedBy: DONO }));
  });

  test("createdAt e openedAt de ordem existente não podem ser alterados", async () => {
    await assertFails(updateDoc(doc(db, "orders", "os-fixa"), { createdAt: "2020-01-01T00:00:00.000Z", updatedBy: DONO }));
    await assertFails(updateDoc(doc(db, "orders", "os-fixa"), { openedAt: "2020-01-01T00:00:00.000Z", updatedBy: DONO }));
  });

  test("number de venda existente não pode ser alterado", async () => {
    await assertFails(updateDoc(doc(db, "sales", "vd-fixa"), { number: 99, updatedBy: DONO }));
  });

  test("o que a ordem deve mudar continua mudando", async () => {
    await assertSucceeds(
      updateDoc(doc(db, "orders", "os-fixa"), {
        status: "execucao",
        history: [...ordem.history, { at: AGORA, status: "execucao", note: "Iniciado.", by: DONO }],
        updatedAt: AGORA,
        updatedBy: DONO,
      }),
    );
    await assertSucceeds(updateDoc(doc(db, "orders", "os-fixa"), { paidAmount: 140, updatedAt: AGORA, updatedBy: DONO }));
    await assertSucceeds(updateDoc(doc(db, "orders", "os-fixa"), { stockWithdrawn: true, stockWithdrawnAt: AGORA, updatedBy: DONO }));
  });

  test("cancelar venda continua possível", async () => {
    await assertSucceeds(
      updateDoc(doc(db, "sales", "vd-fixa"), {
        status: "cancelada",
        cancelledAt: AGORA,
        cancelReason: "Cliente desistiu.",
        updatedAt: AGORA,
        updatedBy: DONO,
      }),
    );
  });
});

/* meta é heterogênea de propósito: contadores, marcas de semeadura, marcas de
   migração e as preferências do painel. Dar formato a ela travaria a próxima
   marca que alguém precisar gravar. Só o acesso é cobrado. */
describe("meta segue sem formato cobrado", () => {
  test("conta liberada grava marca nova em meta", async () => {
    await assertSucceeds(setDoc(doc(db, "meta", "marca-inventada"), comoDe("meta", DONO)));
  });
});
