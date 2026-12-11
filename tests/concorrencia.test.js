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
  let caixa;
  let clientes;
  let hoje;

  before(async () => {
    ({ db } = await conectarAoEmulador());
    [sales, orders, caixa, clientes] = await Promise.all([
      import("../src/admin/services/sales"),
      import("../src/admin/services/orders"),
      import("../src/admin/services/cash"),
      import("../src/admin/services/clients"),
    ]);
    hoje = caixa.today;
  });
  after(desconectar);
  beforeEach(async () => {
    await Promise.all(["products", "sales", "orders", "cash", "meta", "clients", "uniques"].map(limparColecao));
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
    await semear("orders/o1", { number: inteiro(1), stockWithdrawn: { booleanValue: false }, clientId: texto("cli-1"), status: texto("aberta") });
    /* A ordem precisa dos produtos como lista; o emulador aceita o formato só
       por REST, então a lista entra pelo repositório, que já está liberado. */
    await db.ordersRepo.update("o1", { products: [{ productId: "p3", name: "Peça", qty: 2, price: 10 }] });

    const r = await Promise.allSettled([orders.withdrawStock("o1"), orders.withdrawStock("o1")]);
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1, "a baixa aconteceu duas vezes");
    assert.equal((await db.productsRepo.get("p3")).stock, 3, "o estoque saiu em dobro");
  });

  /* O terceiro critério de aceitação da etapa 2.1: dois recebimentos que,
     somados, passariam do total da ordem. */
  const recebimento = (orderId, amount) => ({
    type: "entrada", date: hoje(), amount: String(amount), method: "dinheiro",
    category: "Serviço", description: "Recebimento", notes: "", orderId, productId: "", saleId: "",
  });

  test("dois recebimentos em paralelo não passam do total da ordem", async () => {
    await semear("orders/o2", { number: inteiro(1), paidAmount: inteiro(0), clientId: texto("cli-1"), status: texto("aberta") });
    await db.ordersRepo.update("o2", { services: [{ price: 100, qty: 1 }], products: [], discount: 0 });

    const r = await Promise.allSettled([
      caixa.createEntry(recebimento("o2", 60)),
      caixa.createEntry(recebimento("o2", 60)),
    ]);
    const passaram = r.filter((x) => x.status === "fulfilled");
    assert.equal(passaram.length, 1, `esperava um recebimento, deu ${passaram.length}`);
    assert.match(r.find((x) => x.status === "rejected").reason.message, /passa do que falta receber|totalmente recebida/);

    assert.equal((await db.ordersRepo.get("o2")).paidAmount, 60, "o recebido da ordem passou do total");
    assert.equal((await db.cashRepo.list()).length, 1, "gravou lançamento que a ordem não suporta");
  });

  test("quatro recebimentos de 30 em paralelo numa ordem de 100: três passam, recebido fica 90", async () => {
    await semear("orders/o3", { number: inteiro(2), paidAmount: inteiro(0), clientId: texto("cli-1"), status: texto("aberta") });
    await db.ordersRepo.update("o3", { services: [{ price: 100, qty: 1 }], products: [], discount: 0 });

    const r = await Promise.allSettled(Array.from({ length: 4 }, () => caixa.createEntry(recebimento("o3", 30))));
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 3);

    const recebido = (await db.ordersRepo.get("o3")).paidAmount;
    assert.equal(recebido, 90, `recebido final ${recebido}`);
    assert.deepEqual(await caixa.conferirRecebidos(), [], "o recebido guardado desgarrou da soma real");
  });

  /* O critério 1 da etapa 2.3: dois cadastros concorrentes com o mesmo CPF.
     Quem garante aqui é o `create` do Firestore, que falha se o documento da
     reserva já existe. */
  const cliente = (nome) => ({
    name: nome, type: "pf", cpf: "52998224725", email: "", phone: "35988887777", status: "ativo",
  });

  test("dois cadastros em paralelo com o mesmo CPF: um passa, o outro é recusado", async () => {
    const r = await Promise.allSettled([
      clientes.createClient(cliente("Ana")),
      clientes.createClient(cliente("Bruno")),
    ]);
    const passaram = r.filter((x) => x.status === "fulfilled");
    assert.equal(passaram.length, 1, `esperava um cadastro, deu ${passaram.length}`);
    assert.match(r.find((x) => x.status === "rejected").reason.message, /já está cadastrado|já está em uso/);

    const salvos = await db.clientsRepo.list();
    assert.equal(salvos.length, 1, "gravou dois cadastros com o mesmo CPF");
    assert.equal((await db.uniquesRepo.get("client-cpf-52998224725"))?.ownerId, salvos[0].id);
  });

  test("cinco cadastros em paralelo com o mesmo CPF deixam um só", async () => {
    const r = await Promise.allSettled(
      Array.from({ length: 5 }, (_, i) => clientes.createClient(cliente(`Pessoa ${i}`))),
    );
    assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
    assert.equal((await db.clientsRepo.list()).length, 1);

    const { conferirReservas } = await import("../src/admin/services/uniques");
    assert.deepEqual(await conferirReservas(), [], "sobrou reserva órfã de um cadastro que não existe");
  });
});
