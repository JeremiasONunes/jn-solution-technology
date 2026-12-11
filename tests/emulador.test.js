import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { conectarAoEmulador, desconectar } from "./emulador.mjs";

/* Prova o item 4 da etapa 1: a camada de serviços alcança o emulador pela
   variável de ambiente, com a implementação Firestore de produção e as regras
   valendo. É a base de tudo que a etapa 2 verifica. */

describe("camada de serviços contra o emulador", () => {
  let db;

  before(async () => ({ db } = await conectarAoEmulador()));
  after(desconectar);

  test("grava, lê, renomeia e apaga, com as regras valendo", async () => {
    const criado = await db.clientsRepo.create({ name: "Cliente do emulador", status: "ativo" });
    assert.ok(criado.id, "create não devolveu id");

    assert.equal((await db.clientsRepo.get(criado.id))?.name, "Cliente do emulador", "não leu de volta o que gravou");
    assert.equal((await db.clientsRepo.update(criado.id, { name: "Renomeado" })).name, "Renomeado");
    assert.equal(await db.clientsRepo.remove(criado.id), true);
    assert.equal(await db.clientsRepo.get(criado.id), null);
  });

  test("coleção fora da lista liberada é recusada pelas regras", async () => {
    const { createFirestoreRepository } = await import("../src/admin/services/firestoreRepository");
    await assert.rejects(() => createFirestoreRepository("oculta").create({ a: 1 }), /permission|insufficient/i);
  });
});
