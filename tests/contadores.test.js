import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { ordersRepo, salesRepo } from "../src/admin/services/db";
import { nextOrderNumber } from "../src/admin/services/orders";
import { nextSaleNumber } from "../src/admin/services/sales";

/* Numeração sequencial: a família 2 do plano de segurança. Hoje é max + 1, e a
   Etapa 2 troca por contador em documento próprio. Estes testes fixam o que a
   troca não pode mudar — a sequência não volta a 1 e não repete número. */

describe("numeração sequencial", () => {
  beforeEach(() => globalThis.limparBase());

  test("base vazia começa em 1", async () => {
    assert.equal(await nextOrderNumber(), 1);
    assert.equal(await nextSaleNumber(), 1);
  });

  test("base populada continua a sequência, não volta a 1", async () => {
    await ordersRepo.create({ number: 7 });
    await salesRepo.create({ number: 12 });
    assert.equal(await nextOrderNumber(), 8);
    assert.equal(await nextSaleNumber(), 13);
  });

  test("continua do maior, não da quantidade de registros", async () => {
    await ordersRepo.create({ number: 1 });
    await ordersRepo.create({ number: 50 });
    assert.equal(await nextOrderNumber(), 51, "contou registros em vez de olhar o maior número");
  });

  test("registro sem número não derruba o contador", async () => {
    await ordersRepo.create({ number: 3 });
    await ordersRepo.create({});
    assert.equal(await nextOrderNumber(), 4);
  });
});
