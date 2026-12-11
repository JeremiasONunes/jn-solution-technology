import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { proximoNumero } from "../src/admin/services/counters";
import { metaRepo, ordersRepo, salesRepo } from "../src/admin/services/db";

/* Numeração sequencial: a família 2 do plano de segurança. Era `max + 1`, que
   repetia número quando duas ordens nasciam juntas; agora é contador em
   `meta/counters`, lido e somado dentro da transação.

   Aqui vale o que a troca não pode mudar: a sequência não volta a 1 e não
   repete. Que ela resolve a corrida é prova de concorrência e só vale contra o
   emulador — está em `transacao.test.js`. */

describe("numeração sequencial", () => {
  beforeEach(() => globalThis.limparBase());

  test("base vazia começa em 1 e reserva: a próxima chamada é 2", async () => {
    assert.equal(await proximoNumero("orderNumber"), 1);
    assert.equal(await proximoNumero("orderNumber"), 2);
  });

  test("ordens e vendas têm contadores separados", async () => {
    assert.equal(await proximoNumero("orderNumber"), 1);
    assert.equal(await proximoNumero("saleNumber"), 1);
    assert.equal(await proximoNumero("orderNumber"), 2);
  });

  test("base populada continua a sequência, não volta a 1", async () => {
    await ordersRepo.create({ number: 7 });
    await salesRepo.create({ number: 12 });
    assert.equal(await proximoNumero("orderNumber"), 8);
    assert.equal(await proximoNumero("saleNumber"), 13);
  });

  test("continua do maior, não da quantidade de registros", async () => {
    await ordersRepo.create({ number: 1 });
    await ordersRepo.create({ number: 50 });
    assert.equal(await proximoNumero("orderNumber"), 51, "contou registros em vez de olhar o maior número");
  });

  test("registro sem número não derruba o contador", async () => {
    await ordersRepo.create({ number: 3 });
    await ordersRepo.create({});
    assert.equal(await proximoNumero("orderNumber"), 4);
  });

  test("a varredura acontece uma vez: registro antigo criado depois não puxa o contador", async () => {
    await ordersRepo.create({ number: 5 });
    assert.equal(await proximoNumero("orderNumber"), 6);
    /* Número gravado à mão, sem passar pelo contador — importação de backup,
       por exemplo. O contador não é consultado de novo, e é por isso que a
       importação precisa recriar o contador. */
    await ordersRepo.create({ number: 90 });
    assert.equal(await proximoNumero("orderNumber"), 7);
  });

  test("contador apagado é recriado a partir do que existe", async () => {
    await ordersRepo.create({ number: 4 });
    assert.equal(await proximoNumero("orderNumber"), 5);
    await metaRepo.remove("counters");
    assert.equal(await proximoNumero("orderNumber"), 5, "não recriou o contador depois de apagado");
  });
});
