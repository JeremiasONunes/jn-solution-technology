import { useCallback, useEffect, useMemo, useState } from "react";
import { firebaseEnabled } from "../services/firebase";
import { readKey, removeKey, writeKey } from "../services/storage";
import { AuthContext } from "./context";
import { mockUsers } from "./credentials";
import { describeAuthError, signIn, signOutSession, watchSession } from "./firebaseAuth";

const SESSION_KEY = "session";

/**
 * Sessão do painel, com dois modos.
 *
 * Com o Firebase configurado, quem manda é o Authentication: a sessão vive no
 * SDK, sobrevive ao recarregamento e o acesso depende do documento `users`.
 * Sem o Firebase, cai nas credenciais de demonstração do pacote — que não são
 * autenticação e estão aqui apenas para o painel rodar em qualquer máquina.
 *
 * O resto da aplicação consome `user`, `loading`, `login` e `logout` sem saber
 * qual dos dois está ligado.
 */

async function authenticateLocal(email, password) {
  const found = mockUsers.find(
    (user) => user.email.toLowerCase() === String(email).trim().toLowerCase() && user.password === password,
  );
  if (!found) return null;
  const { password: _omit, ...safeUser } = found;
  return safeUser;
}

export function AuthProvider({ children }) {
  /* No modo local o localStorage é síncrono: a sessão já existe na primeira
     renderização, e ler aqui evita o piscar do login ao recarregar. No modo
     Firebase não há resposta ainda — daí `loading` começar verdadeiro. */
  const [user, setUser] = useState(() => (firebaseEnabled ? null : readKey(SESSION_KEY, null)));
  const [loading, setLoading] = useState(firebaseEnabled);

  useEffect(() => {
    if (!firebaseEnabled) return undefined;
    return watchSession((session) => {
      setUser(session);
      setLoading(false);
    });
  }, []);

  const login = useCallback(async (email, password) => {
    if (firebaseEnabled) {
      let session;
      try {
        session = await signIn(email, password);
      } catch (error) {
        throw new Error(describeAuthError(error));
      }
      /* O observador também vai receber esta sessão, mas só depois de outra ida
         ao Firestore. Aplicar agora evita a tela de login piscar de volta. */
      setUser(session);
      setLoading(false);
      return session;
    }

    const session = await authenticateLocal(email, password);
    if (!session) throw new Error("E-mail ou senha incorretos.");
    writeKey(SESSION_KEY, session);
    setUser(session);
    return session;
  }, []);

  const logout = useCallback(async () => {
    if (firebaseEnabled) {
      await signOutSession();
      return;
    }
    removeKey(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
