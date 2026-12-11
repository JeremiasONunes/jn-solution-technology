import assert from "node:assert/strict";

/*
  Ligação com o emulador, para os testes que precisam do Firestore de verdade.

  Teste de concorrência contra o adaptador local passa sempre: lá a função da
  transação roda na hora, porque o localStorage é síncrono e de uma thread. É
  por isso que a prova tem de vir daqui — e é o que o plano de segurança exige
  como critério de aceitação da etapa 2.

  Precisa do emulador no ar; `npm test` sobe o seu. O projeto é o mesmo da
  suíte de regras, para caberem numa execução só.
*/

export const PROJETO = "demo-jn-regras";
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJETO}/databases/(default)/documents`;
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts";

/** Conta nova no emulador de autenticação. E-mail único, para execuções não se cruzarem. */
async function criarConta() {
  const email = `teste-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@exemplo.test`;
  const senha = "senha-de-teste";
  const r = await fetch(`${AUTH}:signUp?key=demo`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: senha, returnSecureToken: true }),
  });
  if (!r.ok) throw new Error(`emulador de autenticação recusou: ${r.status} ${await r.text()}`);
  return { email, senha, uid: (await r.json()).localId };
}

/* "Bearer owner" é como o emulador deixa ignorar as regras. Serve para semear
   e para limpar; o teste em si passa pelas regras, como o painel passaria. */
const comoDono = { "content-type": "application/json", authorization: "Bearer owner" };

/** Grava um documento ignorando as regras, para montar o cenário do teste. */
export async function semear(caminho, campos) {
  const r = await fetch(`${FIRESTORE}/${caminho}`, {
    method: "PATCH",
    headers: comoDono,
    body: JSON.stringify({ fields: campos }),
  });
  assert.ok(r.ok, `não consegui semear ${caminho}: ${r.status} ${await r.text()}`);
}

/** Apaga a coleção inteira ignorando as regras, para um teste não herdar o anterior. */
export async function limparColecao(colecao) {
  const r = await fetch(`${FIRESTORE}/${colecao}?pageSize=300`, { headers: comoDono });
  if (!r.ok) return;
  const { documents = [] } = await r.json();
  await Promise.all(
    documents.map((d) => fetch(`${FIRESTORE}/${d.name.split("/documents/")[1]}`, { method: "DELETE", headers: comoDono })),
  );
}

export const texto = (value) => ({ stringValue: String(value) });
export const inteiro = (value) => ({ integerValue: String(value) });

/**
 * Entra no painel com uma conta liberada e devolve a camada de serviços já
 * apontada para o emulador.
 *
 * As variáveis entram antes do import porque `db.js` escolhe o adaptador no
 * carregamento do módulo e depois não muda mais.
 */
export async function conectarAoEmulador() {
  const conta = await criarConta();
  /* Sem `users/{uid}` a conta existe e não enxerga nada: é a trava do painel,
     cobrada também pelas regras. */
  await semear(`users/${conta.uid}`, { role: texto("admin") });

  Object.assign(process.env, {
    VITE_FIREBASE_API_KEY: "demo",
    VITE_FIREBASE_AUTH_DOMAIN: "127.0.0.1",
    VITE_FIREBASE_PROJECT_ID: PROJETO,
    VITE_FIREBASE_APP_ID: "demo",
    VITE_FIREBASE_EMULATOR: "1",
  });

  const [db, firebase, { signInWithEmailAndPassword }] = await Promise.all([
    import("../src/admin/services/db"),
    import("../src/admin/services/firebase"),
    import("firebase/auth"),
  ]);
  await signInWithEmailAndPassword(firebase.getFirebaseAuth(), conta.email, conta.senha);
  assert.equal(db.dataBackend, "firestore", "não apontou para o Firestore");
  return { db, conta };
}

/** Fecha as conexões, senão o processo do teste não termina. */
export async function desconectar() {
  const { deleteApp, getApps } = await import("firebase/app");
  await Promise.all(getApps().map((app) => deleteApp(app)));
}
