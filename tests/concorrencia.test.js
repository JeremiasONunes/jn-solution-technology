import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { conectarAoEmulador, desconectar, inteiro, limparColecao, semear, texto } from "./emulador.mjs";

/*
  Os critérios de aceitação de concorrência da etapa 2 do plano de segurança,
  no nível das operações que o painel chama.

  Arquivo separado de propósito: cada arquivo de teste é um processo, e duas
  ligações com o emulador no mesmo processo disputam a mesma aplicação do
  Firebase — a primeira a terminar apaga a aplicação que a outra ainda usa.

  Nada aqui importa db.js de forma estática: ele decide o backend no
  carregamento do módulo, e precisa carregar depois das variáveis de ambiente.
*/

describe("as operações de dinheiro e estoque, em paralelo no emulador", () => {
  let db;
  let sales;
  let orders;
  let hoje;

  before(async () => {
    ({ db } = await conectarAoEmulador());
    [sales, orders, { today: hoje }] = await Promise.all([
      import("../src/admin/services/sales"),
      import("../src/admin/services/orders"),
      import("../src/admin/services/cash"),
    ]);
  });
  after(desconectar);
  beforeEach(async () => {
    await Promise.all(["products", "sales", "orders", "cash", "meta"].map(limparColecao));
  });

  const venda = (productId, qty, price) => ({
    date: hoje(), method: "dinheiro", discount: "", notes: "", clientId: "",
    items: [{ productId, name: "Mouse", sku: "MS1", qty, price }],
  });

  /* O critério de aceitação da etapa 2.1, escrito no plano: estoque 1, duas
     vendas em paralelo, uma passa e o estoque nunca fica negativo. */
  test("duas vendas em paralelo sobre estoque 1: uma passa, a outra recusa, estoque fica 0", async () => {
    await semear("products/p1", { stock: inteiro(1), name: texto("Mouse"), salePrice: inteiro(50), status: texto("ativo") });

    const r = await Promise.allSettled([
      sales.createSale(venda("p1", 1, 50)),
      sales.createSale(venda("p1", 1, 50)),
    ]);
    const passaram = r.filter((x) => x.status === "fulfilled");
    const recusadas = r.filter((x) => x.status === "rejected");

    assert.equal(passaram.length, 1, `esperava uma venda, deu ${passaram.length}`);
    assert.match(recusadas[0].reason.message, /Saldo insuficiente/);

    const estoque = (await db.productsRepo.get("p1")).stock;
    assert.equal(estoque, 0, `estoque final ${estoque}`);
    assert.equal((await db.salesRepo.list()).length, 1, "gravou venda que não deveria existir");
    assert.equal((await db.cashRepo.list()).length, 1, "o caixa não acompanhou as vendas gravadas");
  });

  test("quatro vendas em paralelo sobre estoque 2: duas passam, estoque fica 0 e o caixa bate", async () => {
    await semear("products/p2", { stock: inteiro(2), name: texto("Mouse"), salePrice: inteiro(50), status: texto("ativo") });

    const r = await Promise.allSettled(Array.from({ length: 4 }, () => sales.createSale(venda("p2", 1, 50))));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 2);
    assert.equal((await db.productsRepo.get("p2")).stock, 0);

    const vendas = await db.salesRepo.list();
    const caixa = await db.cashRepo.list();
    assert.equal(vendas.length, 2, "número de vendas gravadas não bate com o estoque consumido");
    assert.equal(caixa.length, 2, "lançamento de caixa sem venda, ou venda sem lançamento");
    assert.deepEqual(
      [...new Set(vendas.map((v) => v.number))].sort(),
      [1, 2],
      "duas vendas receberam o mesmo número",
    );
  });

  /* O critério de aceitação da etapa 2.2. */
  test("duas ordens em paralelo recebem números diferentes e consecutivos", async () => {
    const r = await Promise.all([
      orders.createOrder({ clientId: "c1", services: [], products: [] }),
      orders.createOrder({ clientId: "c1", services: [], products: [] }),
    ]);
    assert.deepEqual(r.map((o) => o.number).sort(), [1, 2], "números repetidos ou fora de sequência");
  });

  test("com base populada, a próxima ordem continua a sequência", async () => {
    await semear("orders/antiga", { number: inteiro(41) });
    const nova = await orders.createOrder({ clientId: "c1", services: [], products: [] });
    assert.equal(nova.number, 42, "voltou a 1 em vez de continuar de 41");
  });

  test("duas baixas da mesma ordem em paralelo tiram o estoque uma só vez", async () => {
    await semear("products/p3", { stock: inteiro(5), name: texto("Peça"), status: texto("ativo") });
    await semear("orders/o1", { number: inteiro(1), stockWithdrawn: { booleanValue: false } });
    /* A ordem precisa dos produtos como lista; o emulador aceita o formato só
       por REST, então a lista entra pelo repositório, que já está liberado. */
    await db.ordersRepo.update("o1", { products: [{ productId: "p3", name: "Peça", qty: 2, price: 10 }] });

    const r = await Promise.allSettled([orders.withdrawStock("o1"), orders.withdrawStock("o1")]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1, "a baixa aconteceu duas vezes");
    assert.equal((await db.productsRepo.get("p3")).stock, 3, "o estoque saiu em dobro");
  });
});
