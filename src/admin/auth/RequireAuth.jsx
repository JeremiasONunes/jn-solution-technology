import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "./useAuth";

/** Barra as rotas do painel e devolve o usuário ao destino original após o login. */
export default function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-canvas">
        <span className="sr-only">Verificando sessão…</span>
        <span className="size-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" aria-hidden="true" />
      </div>
    );
  }

  if (!user) return <Navigate to="/admin/login" replace state={{ from: location }} />;

  return <Outlet />;
}
