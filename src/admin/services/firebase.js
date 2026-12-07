import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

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

const env = import.meta.env ?? {};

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
  firestore = initializeFirestore(getApp(), {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    ignoreUndefinedProperties: true,
  });
  return firestore;
}

/** A sessão já persiste entre fechamentos do navegador: é o padrão do SDK na web. */
export function getFirebaseAuth() {
  auth ??= getAuth(getApp());
  return auth;
}
