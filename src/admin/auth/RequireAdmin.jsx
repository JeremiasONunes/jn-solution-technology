import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./useAuth";

/**
 * Barra as rotas que só o administrador grava e devolve quem não pode ao
 * Dashboard. Já está dentro de `RequireAuth`, então a sessão existe.
 *
 * Não é a trava: quem gravar direto no banco é negado pelo `firestore.rules`.
 * Isto evita a tela abrir e falhar no primeiro salvar.
 */
export default function RequireAdmin() {
  return useAuth().isAdmin ? <Outlet /> : <Navigate to="/admin" replace />;
}
