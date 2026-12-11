import {
  browserSessionPersistence,
  indexedDBLocalPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { getDb, getFirebaseAuth } from "../services/firebase";

/**
 * Login real, pelo Firebase Authentication.
 *
 * Estar autenticado NÃO é o mesmo que ter acesso ao painel. Com o provedor de
 * e-mail e senha ligado, qualquer pessoa consegue criar uma conta no projeto
 * usando a chave de API — que é pública por natureza. Então quem libera o
 * acesso é o documento `users/{uid}`, criado à mão no console do Firebase:
 * sem ele a conta existe e não enxerga nada. As regras do Firestore cobram o
 * mesmo documento, para a trava valer também fora do painel.
 */

const USERS = "users";

/** Mensagens do Firebase são em inglês e técnicas demais para a tela de login. */
const messages = {
  "auth/invalid-credential": "E-mail ou senha incorretos.",
  "auth/invalid-email": "E-mail inválido.",
  "auth/user-not-found": "E-mail ou senha incorretos.",
  "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/user-disabled": "Esta conta foi desativada.",
  "auth/too-many-requests": "Muitas tentativas. Aguarde alguns minutos antes de tentar de novo.",
  "auth/network-request-failed": "Sem conexão com a internet. Verifique a rede e tente de novo.",
};

/* Sem acesso liberado, a sessão não pode ficar de pé: ela faria o painel abrir
   e então falhar tela por tela, com erro de permissão em cada consulta. */
const NO_ACCESS = "Esta conta não tem acesso ao painel. Fale com o administrador.";

export function describeAuthError(error) {
  return messages[error?.code] ?? error?.message ?? "Não foi possível entrar. Tente de novo.";
}

/** Perfil do painel: nome e papel vivem no Firestore, não no Authentication. */
async function loadProfile(account) {
  const found = await getDoc(doc(getDb(), USERS, account.uid));
  if (!found.exists()) return null;
  const profile = found.data() ?? {};
  return {
    id: account.uid,
    email: account.email ?? "",
    name: String(profile.name ?? account.displayName ?? account.email ?? "").trim(),
    /* Normaliza aqui, uma vez, porque o valor vem digitado à mão no console do
       Firebase. Mesma leitura das regras: só "operador" restringe. */
    role: String(profile.role ?? "").trim().toLowerCase() === "operador" ? "operador" : "admin",
  };
}

/**
 * `lembrar` decide onde o SDK guarda a sessão, e precisa ser definido ANTES do
 * login: a persistência não move o que já foi gravado.
 *
 * Marcado usa `indexedDBLocalPersistence`, que é exatamente o padrão do SDK no
 * navegador — então ligar esta opção não desconecta quem já estava dentro.
 * Desmarcado, a sessão morre junto com a aba: é o modo para máquina emprestada.
 */
export async function signIn(email, password, lembrar = true) {
  const auth = getFirebaseAuth();
  await setPersistence(auth, lembrar ? indexedDBLocalPersistence : browserSessionPersistence);
  const credential = await signInWithEmailAndPassword(auth, String(email).trim(), password);
  const session = await loadProfile(credential.user);
  if (!session) {
    await signOut(auth);
    throw new Error(NO_ACCESS);
  }
  return session;
}

export function signOutSession() {
  return signOut(getFirebaseAuth());
}

/**
 * Observa a sessão e devolve a função que para de observar.
 *
 * O Firebase só sabe se há sessão depois de consultar o armazenamento local,
 * então `loading` começa verdadeiro de verdade — diferente do modo local, em
 * que a resposta já existia na primeira renderização.
 */
export function watchSession(onChange) {
  return onAuthStateChanged(getFirebaseAuth(), async (account) => {
    if (!account) {
      onChange(null);
      return;
    }
    try {
      const session = await loadProfile(account);
      if (!session) await signOut(getFirebaseAuth());
      onChange(session);
    } catch {
      /* Offline sem cache do perfil: melhor pedir login de novo do que abrir o
         painel num estado em que nenhuma consulta funciona. */
      onChange(null);
    }
  });
}
