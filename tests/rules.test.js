import { readFileSync } from "node:fs";
import { after, before, describe, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { documentos } from "./documentos.mjs";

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

  /* Base limpa antes de semear. Sem isto a suíte depende da ordem dos
     arquivos: outro teste deixa uma reserva gravada, o `setDoc` daqui passa a
     ser update em vez de create, e a regra nega — corretamente, pelo motivo
     errado. */
  await env.clearFirestore();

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
  /* O documento tem de ser válido: desde a etapa 3 a regra cobra formato, e
     escrever `{ x: 1 }` passaria a ser negado pelo formato, não pelo acesso —
     o teste continuaria verde pelo motivo errado. O formato em si é a suíte
     `validacao.test.js` que verifica. */
  test("lê e escreve as sete coleções da lista", async () => {
    const db = env.authenticatedContext(DONO).firestore();

    for (const nome of liberadas) {
      await assertSucceeds(getDoc(doc(db, nome, "cliente-semeado")));
      await assertSucceeds(setDoc(doc(db, nome, "escrito-pelo-teste"), documentos[nome]));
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

/* A reserva é dado de controle, não cadastro: a regra dela é mais estreita que
   a das coleções liberadas, e é isso que precisa ser provado. Jogá-la na lista
   geral seria abrir um buraco ao fechar outro. */
describe("a coleção uniques", () => {
  const reserva = { ownerId: "cliente-1", createdAt: "2026-12-11T00:00:00.000Z" };

  test("conta liberada cria reserva bem formada dos três tipos", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    await assertSucceeds(setDoc(doc(db, "uniques", "client-cpf-52998224725"), reserva));
    await assertSucceeds(setDoc(doc(db, "uniques", "product-sku-MNT-PST-4G"), reserva));
    await assertSucceeds(setDoc(doc(db, "uniques", "service-name-formata_195_167_195_163o"), reserva));
  });

  test("conta sem acesso não cria nem lê reserva", async () => {
    const db = env.authenticatedContext(ESTRANHO).firestore();
    await assertFails(setDoc(doc(db, "uniques", "client-cpf-11144477735"), reserva));
    await assertFails(getDoc(doc(db, "uniques", "client-cpf-11144477735")));
  });

  /* Editar reserva é como se rouba um valor: o dono trocaria sem que o valor
     fosse liberado. Trocar valor é apagar uma reserva e criar outra. */
  test("editar uma reserva é sempre negado, mesmo para conta liberada", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    const id = "client-cpf-99999999999";
    await assertSucceeds(setDoc(doc(db, "uniques", id), reserva));
    await assertFails(updateDoc(doc(db, "uniques", id), { ownerId: "outro" }));
    await assertFails(setDoc(doc(db, "uniques", id), { ...reserva, ownerId: "outro" }));
  });

  test("apagar reserva é permitido: é como o valor volta a ficar livre", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    const id = "product-sku-PARA-APAGAR";
    await assertSucceeds(setDoc(doc(db, "uniques", id), reserva));
    await assertSucceeds(deleteDoc(doc(db, "uniques", id)));
  });

  /* O formato do id é metade do contrato: se o painel normaliza de um jeito e
     alguém grava de outro, existem duas reservas para o mesmo valor lógico. */
  test("id fora do formato é negado", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    for (const id of [
      "client-cpf-5299822472",
      "client-cpf-529982247250",
      "client-cpf-529.982.247-25",
      "product-sku-mnt-pst-4g",
      "service-name-FORMATACAO",
      "tipo-inventado-abc",
      "client-cpf-",
      `product-sku-${"A".repeat(281)}`,
    ]) {
      await assertFails(setDoc(doc(db, "uniques", id), reserva));
    }
  });

  test("campo a mais, campo faltando ou tipo errado é negado", async () => {
    const db = env.authenticatedContext(DONO).firestore();
    const id = "client-cpf-12345678901";
    await assertFails(setDoc(doc(db, "uniques", id), { ...reserva, extra: 1 }));
    await assertFails(setDoc(doc(db, "uniques", id), { ownerId: "x" }));
    await assertFails(setDoc(doc(db, "uniques", id), { ...reserva, ownerId: 7 }));
  });

  test("uniques não entra na lista liberada: a regra estreita é a única dela", async () => {
    await assertFails(
      setDoc(doc(env.authenticatedContext(DONO).firestore(), "uniques", "qualquer-coisa"), { x: 1 }),
    );
  });
});
