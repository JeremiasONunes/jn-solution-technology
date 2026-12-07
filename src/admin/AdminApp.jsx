import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import RequireAuth from "./auth/RequireAuth";
import { ToastProvider } from "./components/ui/ToastProvider";
import AdminLayout from "./layout/AdminLayout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import ModulePending from "./pages/ModulePending";
import ClientDetail from "./pages/clients/ClientDetail";
import ClientEdit from "./pages/clients/ClientEdit";
import ClientNew from "./pages/clients/ClientNew";
import ClientsList from "./pages/clients/ClientsList";

/**
 * Rotas do painel. Tudo abaixo de /admin passa por <RequireAuth>, exceto
 * o login. O site institucional segue intocado na raiz.
 */
export default function AdminApp() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="login" element={<Login />} />

          <Route element={<RequireAuth />}>
            <Route element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="clientes" element={<ClientsList />} />
              <Route path="clientes/novo" element={<ClientNew />} />
              <Route path="clientes/:id" element={<ClientDetail />} />
              <Route path="clientes/:id/editar" element={<ClientEdit />} />
              <Route
                path="produtos"
                element={<ModulePending title="Produtos" phase="Fase 3"
                  description="Catálogo de produtos, preços, estoque e alerta de estoque mínimo." />}
              />
              <Route
                path="servicos"
                element={<ModulePending title="Serviços" phase="Fase 3"
                  description="Catálogo dos serviços de TI oferecidos, com valores e tempo estimado." />}
              />
              <Route
                path="ordens"
                element={<ModulePending title="Ordens de Serviço" phase="Fase 4"
                  description="Abertura, acompanhamento de status, itens e cálculo de valores." />}
              />
              <Route
                path="configuracoes"
                element={<ModulePending title="Configurações" phase="Fase 5"
                  description="Preferências do painel e gestão dos dados armazenados." />}
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
