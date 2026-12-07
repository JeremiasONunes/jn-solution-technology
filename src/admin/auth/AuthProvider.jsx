import { useCallback, useMemo, useState } from "react";
import { readKey, removeKey, writeKey } from "../services/storage";
import { AuthContext } from "./context";
import { mockUsers } from "./credentials";

const SESSION_KEY = "session";

/**
 * Sessão do painel.
 *
 * `authenticate` é o único ponto que valida credenciais: quando houver backend,
 * basta trocar o corpo dela por um POST /auth/login — o resto da aplicação
 * continua consumindo `user`, `login` e `logout` da mesma forma.
 */
async function authenticate(email, password) {
  const found = mockUsers.find(
    (user) => user.email.toLowerCase() === String(email).trim().toLowerCase() && user.password === password,
  );
  if (!found) return null;
  const { password: _omit, ...safeUser } = found;
  return safeUser;
}

export function AuthProvider({ children }) {
  /* O localStorage é síncrono: a sessão já existe na primeira renderização.
     Ler aqui, e não num efeito, evita o piscar do login ao recarregar. */
  const [user, setUser] = useState(() => readKey(SESSION_KEY, null));
  const loading = false;

  const login = useCallback(async (email, password) => {
    const session = await authenticate(email, password);
    if (!session) throw new Error("E-mail ou senha incorretos.");
    writeKey(SESSION_KEY, session);
    setUser(session);
    return session;
  }, []);

  const logout = useCallback(() => {
    removeKey(SESSION_KEY);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, login, logout }), [user, loading, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
