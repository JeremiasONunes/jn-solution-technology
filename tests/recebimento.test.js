import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import {
  conferirRecebidos,
  createEntry,
  removeEntry,
  today,
  updateEntry,
} from "../src/admin/services/cash";
import { cashRepo, ordersRepo } from "../src/admin/services/db";

/* Limite de recebimento da ordem: a família "saldo e limite" do plano de
   segurança. A soma dos recebimentos não cabia na transação, porque varrer o
   caixa é consulta — então o recebido mora na própria ordem, em paidAmount,
   somado no mesmo ato que grava o lançamento.

   Aqui vale o que a conta tem de respeitar. Que ela resolve a corrida é prova
   de concorrência e só vale contra o emulador, em concorrencia.test.js. */

const ordemDe = (total, extra = {}) =>
  ordersRepo.create({ number: 1, services: [{ price: total, qty: 1 }], products: [], discount: 0, ...extra });

const recebimento = (orderId, amount, extra = {}) => ({
  type: "entrada", date: today(), amount: String(amount), method: "dinheiro",
  category: "Serviço", description: "Recebimento", notes: "", orderId, productId: "", saleId: "", ...extra,
});

describe("limite de recebimento da ordem", () => {
  beforeEach(() => globalThis.limparBase());

  test("recebimento dentro do total passa e soma no recebido da ordem", async () => {
    const ordem = await ordemDe(100);
    await createEntry(recebimento(ordem.id, 40));
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 40);
    await createEntry(recebimento(ordem.id, 60));
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 100);
  });

  test("recebimento que passa do total é recusado e nada é gravado", async () => {
    const ordem = await ordemDe(100);
    await createEntry(recebimento(ordem.id, 90));
    await assert.rejects(() => createEntry(recebimento(ordem.id, 20)), /passa do que falta receber/);
    assert.equal((await cashRepo.list()).length, 1, "gravou o lançamento recusado");
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 90, "mexeu no recebido numa recusa");
  });

  test("ordem totalmente recebida diz isso, e não o valor que falta", async () => {
    const ordem = await ordemDe(100);
    await createEntry(recebimento(ordem.id, 100));
    await assert.rejects(() => createEntry(recebimento(ordem.id, 1)), /já está totalmente recebida/);
  });

  test("lançamento sem ordem não mexe em recebido nenhum", async () => {
    const ordem = await ordemDe(100);
    await createEntry(recebimento("", 500, { category: "Outros" }));
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, undefined);
  });

  test("ordem que não existe mais recusa o recebimento", async () => {
    await assert.rejects(() => createEntry(recebimento("sumiu", 10)), /não existe mais/);
  });

  test("aumentar um recebimento já lançado não conta contra o próprio limite", async () => {
    const ordem = await ordemDe(100);
    const entrada = await createEntry(recebimento(ordem.id, 40));
    await updateEntry(entrada.id, recebimento(ordem.id, 100));
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 100);
  });

  test("corrigir para menos devolve a diferença ao saldo", async () => {
    const ordem = await ordemDe(100);
    const entrada = await createEntry(recebimento(ordem.id, 100));
    await updateEntry(entrada.id, recebimento(ordem.id, 30));
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 30);
    await createEntry(recebimento(ordem.id, 70));
  });

  test("mover o recebimento para outra ordem tira de uma e soma na outra", async () => {
    const a = await ordemDe(100);
    const b = await ordemDe(100);
    const entrada = await createEntry(recebimento(a.id, 50));
    await updateEntry(entrada.id, recebimento(b.id, 50));
    assert.equal((await ordersRepo.get(a.id)).paidAmount, 0, "a ordem antiga ficou com o valor");
    assert.equal((await ordersRepo.get(b.id)).paidAmount, 50, "a ordem nova não recebeu o valor");
  });

  test("excluir o recebimento devolve o valor ao saldo da ordem", async () => {
    const ordem = await ordemDe(100);
    const entrada = await createEntry(recebimento(ordem.id, 100));
    assert.equal(await removeEntry(entrada.id), true);
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 0);
    await createEntry(recebimento(ordem.id, 100));
  });

  test("ordem antiga, sem o campo, é migrada a partir dos lançamentos que já existem", async () => {
    const ordem = await ordemDe(100);
    /* Lançamento gravado direto no repositório, como os que existiam antes
       desta etapa: a ordem não tem paidAmount nenhum. */
    await cashRepo.create(recebimento(ordem.id, 70));
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, undefined);

    await assert.rejects(() => createEntry(recebimento(ordem.id, 40)), /passa do que falta receber/);
    assert.equal((await ordersRepo.get(ordem.id)).paidAmount, 70, "não migrou o recebido da ordem antiga");
    await createEntry(recebimento(ordem.id, 30));
  });
});

describe("conferência do recebido", () => {
  beforeEach(() => globalThis.limparBase());

  test("base coerente não acusa nada", async () => {
    const ordem = await ordemDe(100);
    await createEntry(recebimento(ordem.id, 40));
    assert.deepEqual(await conferirRecebidos(), []);
  });

  test("acusa a ordem cujo recebido desgarrou, com os dois números", async () => {
    const ordem = await ordemDe(100);
    await createEntry(recebimento(ordem.id, 40));
    /* Simula o desgarro: alguém gravou o campo por fora, ou uma transação
       ficou pela metade numa versão anterior. */
    await ordersRepo.update(ordem.id, { paidAmount: 90 });

    const [achado, ...resto] = await conferirRecebidos();
    assert.equal(resto.length, 0);
    assert.deepEqual({ guardado: achado.guardado, real: achado.real }, { guardado: 90, real: 40 });
  });

  test("ordem sem o campo não é acusada: ela só não foi migrada ainda", async () => {
    const ordem = await ordemDe(100);
    await cashRepo.create(recebimento(ordem.id, 40));
    assert.deepEqual(await conferirRecebidos(), []);
  });
});
