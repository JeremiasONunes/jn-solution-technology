import { readFileSync } from "node:fs";
import { after, before, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";

/**
 * Regras do Firestore, contra o emulador.
 *
 * Estas regras são a única barreira real do painel: o navegador tem a chave de
 * API, que é pública, então quem quiser chama o banco direto. Até agora elas
 * nunca foram testadas uma única vez.
 *
 * Roda contra o emulador de propósito. Não existe como verificar regra sem o
 * motor que a interpreta — reimplementá-la em JavaScript testaria a cópia, não
 * a regra publicada.
 *
 * O projeto se chama `demo-...` porque o emulador dispensa credencial para
 * projeto com esse prefixo. Nenhum dado real é tocado.
 */

/** As coleções que a regra libera. Tirar uma daqui ou de lá quebra o teste. */
const liberadas = ["clients", "products", "services", "orders", "sales", "cash", "meta"];

const DONO = "uid-liberado";
const ESTRANHO = "uid-sem-acesso";
const OUTRO = "uid-outro-liberado";

let env;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-jn-regras",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: "127.0.0.1",
      port: 8080,
    },
  });

  // Quem libera o acesso é a existência de users/{uid}, e nenhum cliente
  // consegue escrever ali — então a semeadura tem de ignorar as regras.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users", DONO), { role: "admin" });
    await setDoc(doc(db, "users", OUTRO), { role: "operador" });
    await setDoc(doc(db, "clients", "cliente-semeado"), { name: "Semeado" });
    await setDoc(doc(db, "oculta", "doc-semeado"), { x: 1 });
  });
});

after(async () => {
  await env?.cleanup();
});

describe("quem não tem acesso", () => {
  test("anônimo não lê nem escreve nada", async () => {
    const db = env.unauthenticatedContext().firestore();

    for (const nome of liberadas) {
      await assertFails(getDoc(doc(db, nome, "qualquer")));
      await assertFails(setDoc(doc(db, nome, "qualquer"), { x: 1 }));
    }
    await assertFails(getDoc(doc(db, "users", DONO)));
  });

  test("conta autenticada sem users/{uid} não lê nem escreve nada", async () => {
    const db = env.authenticatedContext(ESTRANHO).firestore();

    for (const nome of liberadas) {
      await assertFails(getDoc(doc(db, nome, "cliente-semeado")));
      await assertFails(setDoc(doc(db, nome, "novo"), { x: 1 }));
    }
  });

  test("conta sem users/{uid} não lê o próprio perfil inexistente de outro jeito", async () => {
    const db = env.authenticatedContext(ESTRANHO).firestore();
    // `get` no próprio uid é permitido pela regra; o documento é que não existe.
    await assertSucceeds(getDoc(doc(db, "users", ESTRANHO)));
    await assertFails(getDoc(doc(db, "users", DONO)));
  });
});

describe("quem tem acesso", () => {
  test("lê e escreve as sete coleções da lista", async () => {
    const db = env.authenticatedContext(DONO).firestore();

    for (const nome of liberadas) {
      await assertSucceeds(getDoc(doc(db, nome, "cliente-semeado")));
      await assertSucceeds(setDoc(doc(db, nome, "escrito-pelo-teste"), { x: 1 }));
    }
  });

  test("lê o próprio perfil", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    await assertSucceeds(getDoc(doc(db, "users", DONO)));
  });

  test("coleção fora da lista é inacessível", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    await assertFails(getDoc(doc(db, "oculta", "doc-semeado")));
    await assertFails(setDoc(doc(db, "oculta", "novo"), { x: 1 }));
  });
});

describe("a coleção users", () => {
  test("ninguém escreve, nem no próprio documento", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    await assertFails(setDoc(doc(db, "users", DONO), { role: "admin" }));
    await assertFails(setDoc(doc(db, "users", ESTRANHO), { role: "admin" }));
  });

  test("uma conta não lê o documento de outra", async () => {
    const db = env.authenticatedContext(OUTRO).firestore();
    await assertFails(getDoc(doc(db, "users", DONO)));
  });

  test("ninguém lista a coleção", async () => {
    await assertFails(getDocs(collection(env.authenticatedContext(DONO).firestore(), "users")));
  });
});
