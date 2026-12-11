import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";

/**
 * Conexão com o Firebase.
 *
 * As credenciais vêm de variáveis de ambiente e NÃO são segredo: a chave de
 * API do Firebase para web é pública de propósito — ela identifica o projeto,
 * não autoriza nada. Quem protege os dados é o login somado às regras de
 * segurança (`firestore.rules`). Guardar essa chave como se fosse senha dá uma
 * falsa sensação de segurança e esconde o que realmente precisa de cuidado.
 *
 * Enquanto as variáveis não existirem, `firebaseEnabled` é falso e o painel
 * continua inteiro no localStorage. É assim que o backend entra por etapas,
 * sem deixar o sistema sem funcionar no meio do caminho.
 */

/* No navegador as variáveis vêm do Vite; no Node, de process.env. É isso que
   permite um teste apontar a camada de serviços para o emulador — sem essa
   alternativa, teste de transação roda no adaptador local, que executa a
   função na hora por ser síncrono, e passa mesmo com a implementação
   Firestore desprotegida. */
const env = import.meta.env ?? globalThis.process?.env ?? {};

/* Com VITE_FIREBASE_EMULATOR=1 o painel fala com o emulador em vez do projeto
   de verdade. Portas iguais às do firebase.json; mudar lá exige mudar aqui. */
const useEmulator = String(env.VITE_FIREBASE_EMULATOR ?? "") === "1";
const emulatorHost = "127.0.0.1";

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

/* Só estas quatro são necessárias para login e banco. As outras duas servem a
   Storage e notificações, que o painel ainda não usa. */
const required = [
  ["apiKey", "VITE_FIREBASE_API_KEY"],
  ["authDomain", "VITE_FIREBASE_AUTH_DOMAIN"],
  ["projectId", "VITE_FIREBASE_PROJECT_ID"],
  ["appId", "VITE_FIREBASE_APP_ID"],
];

/** Nomes das variáveis que faltam, para a mensagem de erro dizer o que fazer. */
export const missingFirebaseKeys = required
  .filter(([key]) => !String(firebaseConfig[key] ?? "").trim())
  .map(([, name]) => name);

export const firebaseEnabled = missingFirebaseKeys.length === 0;

/** Aparece na tela de configurações, para não ter dúvida de onde o dado está. */
export const firebaseProjectId = firebaseEnabled ? firebaseConfig.projectId : null;

let app = null;
let firestore = null;
let auth = null;

function assertConfigured() {
  if (firebaseEnabled) return;
  throw new Error(
    `Firebase não configurado: falta ${missingFirebaseKeys.join(", ")}. Preencha o arquivo .env conforme o .env.example e reinicie o servidor.`,
  );
}

function getApp() {
  assertConfigured();
  app ??= initializeApp(firebaseConfig);
  return app;
}

/**
 * Banco com cache persistente em disco.
 *
 * Numa assistência técnica a internet cai; com o cache o painel continua
 * lendo e enfileira as gravações até voltar. `persistentMultipleTabManager`
 * deixa várias abas dividirem o mesmo cache em vez de uma travar a outra.
 *
 * `ignoreUndefinedProperties` é obrigatório aqui: o Firestore recusa campos
 * `undefined`, enquanto o `JSON.stringify` do localStorage simplesmente os
 * descartava. Sem isso, um formulário com campo opcional vazio quebraria na
 * gravação — e só na gravação, o que é o pior momento para descobrir.
 */
export function getDb() {
  if (firestore) return firestore;
  /* No emulador o cache fica em memória: o persistente exige IndexedDB, que não
     existe no Node, e carregaria dado de um teste para o seguinte. */
  firestore = initializeFirestore(getApp(), {
    ...(useEmulator
      ? {}
      : { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }),
    ignoreUndefinedProperties: true,
  });
  if (useEmulator) connectFirestoreEmulator(firestore, emulatorHost, 8080);
  return firestore;
}

/**
 * Quem está gravando, para a autoria dos registros.
 *
 * Vazio quando não há sessão — e aí a regra nega a escrita, porque ela cobra
 * que `createdBy` seja o uid de quem escreve. É o lado certo para errar:
 * registro sem autor é pior que escrita recusada.
 */
export function currentUid() {
  return firebaseEnabled ? (getFirebaseAuth().currentUser?.uid ?? "") : "";
}

/** A sessão já persiste entre fechamentos do navegador: é o padrão do SDK na web. */
export function getFirebaseAuth() {
  if (auth) return auth;
  auth = getAuth(getApp());
  if (useEmulator) connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  return auth;
}
