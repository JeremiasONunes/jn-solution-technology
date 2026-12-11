import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { cashRepo, productsRepo, salesRepo } from "../src/admin/services/db";
import { today } from "../src/admin/services/cash";
import { cancelSale, createSale, saleTotals, validateSale } from "../src/admin/services/sales";

/* A venda é o caminho que a Etapa 2 do plano de segurança envolve numa
   transação. Hoje são três gravações separadas — venda, estoque, caixa — e
   estes testes fixam os três efeitos para que a reescrita não perca nenhum. */

const semear = (nome, sku, stock, salePrice) =>
  productsRepo.create({ name: nome, sku, stock, salePrice, status: "ativo" });

const venda = (items, extra = {}) => ({
  date: today(), method: "dinheiro", discount: "", notes: "", clientId: "", items, ...extra,
});

describe("totais da venda", () => {
  test("soma as linhas e aplica o desconto", () => {
    const t = saleTotals({ items: [{ price: 10, qty: 2 }, { price: 5, qty: 3 }], discount: 5 });
    assert.deepEqual({ units: t.units, lines: t.lines, subtotal: t.subtotal, total: t.total }, { units: 5, lines: 2, subtotal: 35, total: 30 });
  });

  test("desconto maior que o subtotal não vira total negativo", () => {
    assert.equal(saleTotals({ items: [{ price: 10, qty: 1 }], discount: 99 }).total, 0);
  });
});

describe("validação da venda", () => {
  test("recusa venda sem item, com data futura e com desconto negativo", () => {
    assert.match(validateSale(venda([])).items, /pelo menos um produto/);
    const amanha = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    assert.match(validateSale(venda([{ productId: "p", qty: 1, price: 10 }], { date: amanha })).date, /futuro/);
    assert.match(validateSale(venda([{ productId: "p", qty: 1, price: 10 }], { discount: "-1" })).discount, /negativo/);
  });

  test("recusa venda que o desconto zera, porque não é dinheiro entrando", () => {
    assert.match(validateSale(venda([{ productId: "p", qty: 1, price: 10 }], { discount: "10" })).discount, /sem valor/);
  });
});

describe("gravação da venda", () => {
  beforeEach(() => globalThis.limparBase());

  test("grava a venda, dá baixa no estoque e lança a entrada no caixa", async () => {
    const p = await semear("Mouse", "MS1", 10, 50);
    const v = await createSale(venda([{ productId: p.id, name: "Mouse", sku: "MS1", qty: 2, price: 50 }]));

    assert.equal(v.number, 1);
    assert.equal(v.status, "concluida");
    assert.equal((await productsRepo.get(p.id)).stock, 8, "o estoque não foi debitado");

    const [lancamento] = await cashRepo.list();
    assert.equal(lancamento.type, "entrada");
    assert.equal(lancamento.amount, 100);
    assert.equal(lancamento.saleId, v.id, "o lançamento não aponta para a venda");
  });

  test("duas linhas do mesmo produto somam contra o mesmo saldo", async () => {
    const p = await semear("Mouse", "MS1", 3, 50);
    await assert.rejects(
      () => createSale(venda([
        { productId: p.id, name: "Mouse", qty: 2, price: 50 },
        { productId: p.id, name: "Mouse", qty: 2, price: 50 },
      ])),
      /Saldo insuficiente/,
    );
  });

  test("saldo insuficiente em qualquer linha não grava nada", async () => {
    const bom = await semear("Mouse", "MS1", 10, 50);
    const ruim = await semear("Teclado", "TC1", 1, 90);

    await assert.rejects(
      () => createSale(venda([
        { productId: bom.id, name: "Mouse", qty: 1, price: 50 },
        { productId: ruim.id, name: "Teclado", qty: 5, price: 90 },
      ])),
      /Saldo insuficiente/,
    );

    assert.equal((await salesRepo.list()).length, 0, "gravou venda pela metade");
    assert.equal((await cashRepo.list()).length, 0, "lançou no caixa uma venda recusada");
    assert.equal((await productsRepo.get(bom.id)).stock, 10, "baixou o estoque do produto que tinha saldo");
  });

  test("produto que não existe mais recusa a venda", async () => {
    await assert.rejects(
      () => createSale(venda([{ productId: "sumiu", name: "X", qty: 1, price: 10 }])),
      /não existe mais/,
    );
  });
});

describe("cancelamento da venda", () => {
  beforeEach(() => globalThis.limparBase());

  test("devolve o estoque, apaga o lançamento e marca a venda", async () => {
    const p = await semear("Mouse", "MS1", 10, 50);
    const v = await createSale(venda([{ productId: p.id, name: "Mouse", qty: 2, price: 50 }]));

    const cancelada = await cancelSale(v.id, "cliente desistiu");
    assert.equal(cancelada.status, "cancelada");
    assert.equal(cancelada.cancelReason, "cliente desistiu");
    assert.equal((await productsRepo.get(p.id)).stock, 10, "o estoque não voltou");
    assert.equal((await cashRepo.list()).length, 0, "o lançamento do caixa ficou");
  });

  test("não cancela duas vezes, nem o que não existe", async () => {
    const p = await semear("Mouse", "MS1", 10, 50);
    const v = await createSale(venda([{ productId: p.id, name: "Mouse", qty: 1, price: 50 }]));
    await cancelSale(v.id);
    await assert.rejects(() => cancelSale(v.id), /já está cancelada/);
    await assert.rejects(() => cancelSale("sumiu"), /não encontrada/);
  });
});
