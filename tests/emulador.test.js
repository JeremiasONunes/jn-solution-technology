import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

/*
  Prova que a camada de serviços alcança o emulador pela variável de ambiente
  — o item 4 da Etapa 1 do plano de segurança.

  Importa de propósito a implementação Firestore de produção, não o adaptador
  local, e com as regras valendo. É o que torna possível a Etapa 2: teste de
  transação contra o adaptador local passa mesmo com a implementação Firestore
  desprotegida, porque lá a função roda na hora, sem concorrência nenhuma.

  Precisa do emulador no ar — `npm test` sobe o seu. O projeto é o mesmo da
  suíte de regras, para caberem numa execução só.
*/

const PROJETO = "demo-jn-regras";
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJETO}/databases/(default)/documents`;
const AUTH = `http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts`;

/** Conta nova no emulador de autenticação. E-mail único por execução. */
async function criarConta() {
  const email = `teste-${Date.now()}@exemplo.test`;
  const r = await fetch(`${AUTH}:signUp?key=demo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: "senha-de-teste", returnSecureToken: true }),
  });
  if (!r.ok) throw new Error(`emulador de autenticação recusou: ${r.status} ${await r.text()}`);
  const { localId } = await r.json();
  return { email, senha: "senha-de-teste", uid: localId };
}

/* "Bearer owner" é como o emulador deixa ignorar as regras. Serve para semear
   a liberação; o teste em si passa pelas regras como o painel passaria. */
const semearSemRegras = (caminho, campos) =>
  fetch(`${FIRESTORE}/${caminho}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: "Bearer owner" },
    body: JSON.stringify({ fields: campos }),
  });

describe("camada de serviços contra o emulador", () => {
  let conta;
  let servicos;

  before(async () => {
    conta = await criarConta();

    /* Sem users/{uid} a conta existe e não enxerga nada — é a trava do
       firebaseAuth.js, cobrada também pelas regras. */
    const semeado = await semearSemRegras(`users/${conta.uid}`, { role: { stringValue: "admin" } });
    assert.ok(semeado.ok, `não consegui semear a liberação: ${semeado.status}`);

    /* As variáveis entram antes do import: db.js escolhe o adaptador no
       carregamento do módulo, e depois não muda mais. */
    Object.assign(process.env, {
      VITE_FIREBASE_API_KEY: "demo",
      VITE_FIREBASE_AUTH_DOMAIN: "127.0.0.1",
      VITE_FIREBASE_PROJECT_ID: PROJETO,
      VITE_FIREBASE_APP_ID: "demo",
      VITE_FIREBASE_EMULATOR: "1",
    });

    const [db, auth, { signInWithEmailAndPassword }] = await Promise.all([
      import("../src/admin/services/db"),
      import("../src/admin/services/firebase"),
      import("firebase/auth"),
    ]);
    await signInWithEmailAndPassword(auth.getFirebaseAuth(), conta.email, conta.senha);
    servicos = db;
  });

  after(async () => {
    const { deleteApp } = await import("firebase/app");
    const { getApps } = await import("firebase/app");
    await Promise.all(getApps().map((app) => deleteApp(app)));
  });

  test("escolhe o Firestore, e não o adaptador local", () => {
    assert.equal(servicos.dataBackend, "firestore");
  });

  test("grava, lê e apaga no emulador, com as regras valendo", async () => {
    const criado = await servicos.clientsRepo.create({ name: "Cliente do emulador", status: "ativo" });
    assert.ok(criado.id, "create não devolveu id");

    const lido = await servicos.clientsRepo.get(criado.id);
    assert.equal(lido?.name, "Cliente do emulador", "não leu de volta o que gravou");

    const atualizado = await servicos.clientsRepo.update(criado.id, { name: "Renomeado" });
    assert.equal(atualizado.name, "Renomeado");

    assert.equal(await servicos.clientsRepo.remove(criado.id), true);
    assert.equal(await servicos.clientsRepo.get(criado.id), null);
  });

  test("coleção fora da lista liberada é recusada pelas regras", async () => {
    const repo = (await import("../src/admin/services/firestoreRepository")).createFirestoreRepository("oculta");
    await assert.rejects(() => repo.create({ a: 1 }), /permission|insufficient/i);
  });
});
