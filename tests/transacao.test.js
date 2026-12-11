import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { createRepository, withTransaction } from "../src/admin/services/repository";
import { conectarAoEmulador, desconectar, inteiro, limparColecao, semear, texto } from "./emulador.mjs";

/* A primitiva da etapa 2.1 do plano de segurança. Dois conjuntos de testes,
   com papéis diferentes:
   - no dublê local, que as restrições do Firestore são cobradas;
   - no emulador, que a transação de verdade resolve a corrida. */

describe("transação no dublê local", () => {
  /* Fala com o adaptador local direto, e não com db.js: db.js importa
     firebase.js, que decide o backend no carregamento do módulo — carregá-lo
     aqui deixaria o teste do emulador, mais abaixo, preso no adaptador
     local. */
  const produtos = createRepository("products");

  beforeEach(() => globalThis.limparBase());

  test("recusa leitura depois de escrita, como o Firestore", async () => {
    await assert.rejects(
      () => withTransaction(async (tx) => {
        tx.create("products", { name: "Mouse" });
        await tx.get("products", "qualquer");
      }),
      /leitura tem de vir antes/,
    );
  });

  test("erro no meio não deixa nada gravado", async () => {
    await assert.rejects(
      () => withTransaction(async (tx) => {
        tx.create("products", { name: "Mouse" });
        tx.create("products", { name: "Teclado" });
        throw new Error("falhou depois de enfileirar");
      }),
      /falhou depois de enfileirar/,
    );
    assert.equal((await produtos.list()).length, 0, "gravou parte de uma transação que falhou");
  });

  test("escritas valem só no fim: leitura de fora não vê o meio", async () => {
    await withTransaction(async (tx) => {
      tx.create("products", { name: "Mouse" });
      assert.equal((await produtos.list()).length, 0, "a escrita apareceu antes do fim");
    });
    assert.equal((await produtos.list()).length, 1);
  });

  test("duas escritas no mesmo documento se somam, a segunda não apaga a primeira", async () => {
    const p = await produtos.create({ name: "Mouse", stock: 5 });
    await withTransaction(async (tx) => {
      tx.update("products", p.id, { stock: 9 });
      tx.update("products", p.id, { minStock: 2 });
    });
    const lido = await produtos.get(p.id);
    assert.deepEqual({ stock: lido.stock, minStock: lido.minStock }, { stock: 9, minStock: 2 });
  });

  test("update em documento inexistente estoura, não cria", async () => {
    await assert.rejects(
      () => withTransaction(async (tx) => tx.update("products", "sumiu", { stock: 1 })),
      /não encontrado/,
    );
  });
});

describe("transação no emulador, com concorrência de verdade", () => {
  let db;

  before(async () => ({ db } = await conectarAoEmulador()));
  after(desconectar);
  beforeEach(() => limparColecao("products"));

  /** Lê o saldo e grava saldo − 1, recusando se não houver. É o padrão das 8 operações. */
  const baixarUma = (id) =>
    db.withTransaction(async (tx) => {
      const produto = await tx.get("products", id);
      const saldo = Number(produto?.stock) || 0;
      if (saldo < 1) throw new Error("Saldo insuficiente");
      tx.update("products", id, { stock: saldo - 1 });
      return saldo - 1;
    });

  test("duas baixas em paralelo sobre saldo 1: uma passa, a outra recusa, saldo fica 0", async () => {
    await semear("products/p1", { stock: inteiro(1), name: texto("Mouse") });

    const [a, b] = await Promise.allSettled([baixarUma("p1"), baixarUma("p1")]);
    const vitorias = [a, b].filter((r) => r.status === "fulfilled");
    const derrotas = [a, b].filter((r) => r.status === "rejected");

    assert.equal(vitorias.length, 1, `esperava exatamente uma baixa, deu ${vitorias.length}`);
    assert.equal(derrotas.length, 1);
    assert.match(derrotas[0].reason.message, /Saldo insuficiente/);
    assert.equal((await db.productsRepo.get("p1")).stock, 0, "o saldo passou do zero");
  });

  test("cinco baixas em paralelo sobre saldo 3: três passam, saldo fica 0, nunca negativo", async () => {
    await semear("products/p2", { stock: inteiro(3), name: texto("Mouse") });

    const r = await Promise.allSettled(Array.from({ length: 5 }, () => baixarUma("p2")));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 3, "número de baixas não bateu com o saldo");

    const saldo = (await db.productsRepo.get("p2")).stock;
    assert.equal(saldo, 0, `saldo final ${saldo}`);
    assert.ok(saldo >= 0, "o saldo ficou negativo");
  });

  test("a restrição de ler antes de escrever vale igual no Firestore", async () => {
    await semear("products/p3", { stock: inteiro(1), name: texto("Mouse") });
    await assert.rejects(
      () => db.withTransaction(async (tx) => {
        tx.update("products", "p3", { stock: 0 });
        await tx.get("products", "p3");
      }),
      /leitura tem de vir antes/,
    );
  });
});
