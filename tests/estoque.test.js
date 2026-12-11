import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { productsRepo } from "../src/admin/services/db";
import { adjustStock } from "../src/admin/services/products";

/* O estoque é metade do que a Etapa 2 do plano de segurança reescreve. Estes
   testes fixam o comportamento atual para que a reescrita não o mude sem
   avisar. */

const semearProduto = (stock) => productsRepo.create({ name: "Mouse", sku: "MS1", stock, status: "ativo" });

describe("movimentação de estoque", () => {
  beforeEach(() => globalThis.limparBase());

  test("entrada soma e saída subtrai", async () => {
    const p = await semearProduto(10);
    assert.equal((await adjustStock(p.id, { type: "entrada", quantity: 5 })).stock, 15);
    assert.equal((await adjustStock(p.id, { type: "saida", quantity: 3 })).stock, 12);
  });

  test("ajuste define o saldo, não soma", async () => {
    const p = await semearProduto(10);
    assert.equal((await adjustStock(p.id, { type: "ajuste", quantity: 4 })).stock, 4);
  });

  test("recusa saída que deixaria o saldo negativo", async () => {
    const p = await semearProduto(2);
    await assert.rejects(() => adjustStock(p.id, { type: "saida", quantity: 3 }), /negativo/);
    assert.equal((await productsRepo.get(p.id)).stock, 2, "o saldo mudou numa saída recusada");
  });

  test("ajuste para zero é permitido; entrada e saída de zero não", async () => {
    const p = await semearProduto(5);
    assert.equal((await adjustStock(p.id, { type: "ajuste", quantity: 0 })).stock, 0);
    await assert.rejects(() => adjustStock(p.id, { type: "entrada", quantity: 0 }), /maior que zero/);
  });

  test("recusa quantidade negativa e tipo desconhecido", async () => {
    const p = await semearProduto(5);
    await assert.rejects(() => adjustStock(p.id, { type: "entrada", quantity: -1 }), /negativa/);
    await assert.rejects(() => adjustStock(p.id, { type: "sei-la", quantity: 1 }), /inválido/);
  });

  test("cada movimentação deixa saldo antes e depois no histórico", async () => {
    const p = await semearProduto(10);
    await adjustStock(p.id, { type: "saida", quantity: 4, note: "Venda V-0001/2026" });
    const [registro] = (await productsRepo.get(p.id)).stockLog;
    assert.deepEqual(
      { type: registro.type, quantity: registro.quantity, before: registro.before, after: registro.after, note: registro.note },
      { type: "saida", quantity: 4, before: 10, after: 6, note: "Venda V-0001/2026" },
    );
  });

  test("produto inexistente não é movimentado", async () => {
    await assert.rejects(() => adjustStock("nao-existe", { type: "entrada", quantity: 1 }), /não encontrado/);
  });
});
