import { useCallback, useEffect, useMemo, useState } from "react";
import { firebaseEnabled } from "../services/firebase";
import { AuthContext } from "./context";
import { describeAuthError, signIn, signOutSession, watchSession } from "./firebaseAuth";

/**
 * Sessão do painel, pelo Firebase Authentication.
 *
 * Não existe mais login de demonstração. Aquelas credenciais ficavam dentro do
 * pacote que o navegador baixa: qualquer pessoa que abrisse o site conseguia
 * lê-las, e a "validação" acontecia na máquina de quem estava tentando entrar.
 * Sem o Firebase configurado o painel simplesmente não abre — que é o
 * comportamento certo, porque entrar sem servidor nunca significou nada.
 *
 * Quem autoriza de fato é o documento `users/{uid}`, conferido em
 * `firebaseAuth.js` e cobrado de novo pelas regras do Firestore.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  /* O Firebase só sabe se há sessão depois de consultar o armazenamento local.
     Sem configuração não há o que esperar, e a tela de login explica o motivo. */
  const [loading, setLoading] = useState(firebaseEnabled);

  useEffect(() => {
    if (!firebaseEnabled) return undefined;
    return watchSession((session) => {
      setUser(session);
      setLoading(false);
    });
  }, []);

  const login = useCallback(async (email, password, lembrar = true) => {
    let session;
    try {
      session = await signIn(email, password, lembrar);
    } catch (error) {
      throw new Error(describeAuthError(error));
    }
    /* O observador também recebe esta sessão, mas só depois de outra ida ao
       Firestore. Aplicar agora evita a tela de login piscar de volta. */
    setUser(session);
    setLoading(false);
    return session;
  }, []);

  const logout = useCallback(() => signOutSession(), []);

  /* `isAdmin` falso enquanto não há sessão: a casca do painel só monta depois
     do login, e um padrão permissivo mostraria o botão por um quadro. */
  const value = useMemo(
    () => ({ user, loading, login, logout, isAdmin: user?.role === "admin" }),
    [user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
