import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";
import { assertFails, assertSucceeds, initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc } from "firebase/firestore";
import { AGORA, comoDe, documentos } from "./documentos.mjs";

/**
 * Autoria dos registros, cobrada pela regra.
 *
 * `history` nas ordens e `stockLog` nos produtos registravam o que mudou e
 * nunca quem mudou. Com um usuário isso não fez falta; com dois, faz.
 *
 * Cobrar na regra é o que diferencia autoria de enfeite: sem isso, quem grava
 * por fora escreve o uid que quiser e a autoria passa a ser a opinião de quem
 * escreveu, não um fato.
 */

const UM = "uid-um";
const OUTRO = "uid-outro";
const colecoes = ["clients", "products", "services", "orders", "sales", "cash"];

let env;
let eu;
let ele;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-jn-autoria",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const cru = ctx.firestore();
    await setDoc(doc(cru, "users", UM), { role: "admin" });
    await setDoc(doc(cru, "users", OUTRO), { role: "admin" });
  });
  eu = env.authenticatedContext(UM).firestore();
  ele = env.authenticatedContext(OUTRO).firestore();
});

after(async () => {
  await env?.cleanup();
});

let n = 0;
const novo = () => `a-${(n += 1)}`;

describe("criar registro exige assinar com o próprio uid", () => {
  for (const colecao of colecoes) {
    test(`${colecao}: assinado por quem grava é aceito`, async () => {
      await assertSucceeds(setDoc(doc(eu, colecao, novo()), comoDe(colecao, UM)));
    });

    test(`${colecao}: assinado por outra conta é recusado`, async () => {
      await assertFails(setDoc(doc(eu, colecao, novo()), comoDe(colecao, OUTRO)));
    });

    test(`${colecao}: sem createdBy é recusado`, async () => {
      await assertFails(setDoc(doc(eu, colecao, novo()), documentos[colecao]));
    });
  }
});

describe("editar registro exige assinar a edição", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const cru = ctx.firestore();
      await setDoc(doc(cru, "clients", "c1"), comoDe("clients", UM));
      await setDoc(doc(cru, "orders", "o1"), comoDe("orders", UM));
      /* Registro gravado antes de a autoria existir: tem de continuar
         editável, senão publicar a regra tranca o que já está na base. */
      await setDoc(doc(cru, "clients", "antigo"), documentos.clients);
    });
  });

  test("updatedBy tem de ser o uid de quem edita", async () => {
    await assertSucceeds(updateDoc(doc(eu, "clients", "c1"), { city: "Itajubá", updatedBy: UM }));
    await assertFails(updateDoc(doc(eu, "clients", "c1"), { city: "Itajubá", updatedBy: OUTRO }));
  });

  /* Quem edita sem assinar herda a assinatura de quem editou antes. Só aparece
     com duas contas: omitir `updatedBy` quando ele já é o seu não muda nada. */
  test("editar sem assinar é recusado para quem não foi o último a editar", async () => {
    await assertFails(updateDoc(doc(ele, "clients", "c1"), { city: "Itajubá" }));
  });

  test("createdBy não muda depois de criado", async () => {
    // Nem para si mesmo: trocar o autor é tomar o registro de quem o criou.
    await assertFails(updateDoc(doc(eu, "clients", "c1"), { createdBy: OUTRO, updatedBy: UM, city: "x" }));
    await assertFails(updateDoc(doc(ele, "clients", "c1"), { createdBy: OUTRO, updatedBy: OUTRO, city: "x" }));
    await assertFails(updateDoc(doc(eu, "clients", "c1"), { createdBy: "", updatedBy: UM }));
  });

  test("outra conta edita o registro, e a autoria original fica", async () => {
    await assertSucceeds(updateDoc(doc(ele, "clients", "c1"), { city: "Itajubá", updatedBy: OUTRO }));
  });

  /* O autor não ganha dono: quem apaga é o papel, não a assinatura. Dois
     funcionários não podem travar o cadastro um do outro. */
  test("registro sem autoria continua editável, e não ganha autoria na edição", async () => {
    await assertSucceeds(updateDoc(doc(eu, "clients", "antigo"), { city: "Itajubá", updatedBy: UM }));
    await assertFails(updateDoc(doc(eu, "clients", "antigo"), { createdBy: UM, updatedBy: UM }));
  });

  test("mudar o status da ordem continua exigindo a assinatura", async () => {
    const passo = { at: AGORA, status: "execucao", note: "Iniciado.", by: UM };
    await assertSucceeds(
      updateDoc(doc(eu, "orders", "o1"), {
        status: "execucao",
        history: [...documentos.orders.history, passo],
        updatedBy: UM,
      }),
    );
    await assertFails(
      updateDoc(doc(ele, "orders", "o1"), {
        status: "concluida",
        history: [...documentos.orders.history, passo],
      }),
    );
  });
});

/* meta e uniques ficam fora: são dados de controle, não registros. O contador
   não tem autor — é um número que a transação incrementa — e a reserva é
   identificada pelo valor que ela toma, com formato fechado por `hasOnly`.
   Cobrar autoria ali obrigaria a passar o uid por dentro do contador e a
   alargar o formato da reserva, sem responder a nenhuma pergunta. */
describe("controle não tem autoria", () => {
  test("contador e reserva seguem como estão", async () => {
    await assertSucceeds(setDoc(doc(eu, "meta", "counters"), { orderNumber: 1, saleNumber: 1 }));
    await assertSucceeds(
      setDoc(doc(eu, "uniques", "client-cpf-11144477735"), { ownerId: "c1", createdAt: AGORA }),
    );
  });
});
