import { Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthProvider";
import RequireAdmin from "./auth/RequireAdmin";
import RequireAuth from "./auth/RequireAuth";
import { ToastProvider } from "./components/ui/ToastProvider";
import AdminLayout from "./layout/AdminLayout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import ClientDetail from "./pages/clients/ClientDetail";
import ClientEdit from "./pages/clients/ClientEdit";
import ClientNew from "./pages/clients/ClientNew";
import ClientsList from "./pages/clients/ClientsList";
import ProductDetail from "./pages/products/ProductDetail";
import ProductEdit from "./pages/products/ProductEdit";
import ProductNew from "./pages/products/ProductNew";
import ProductsList from "./pages/products/ProductsList";
import ServiceDetail from "./pages/services/ServiceDetail";
import ServiceEdit from "./pages/services/ServiceEdit";
import ServiceNew from "./pages/services/ServiceNew";
import ServicesList from "./pages/services/ServicesList";
import OrderDetail from "./pages/orders/OrderDetail";
import OrderEdit from "./pages/orders/OrderEdit";
import OrderNew from "./pages/orders/OrderNew";
import OrderPrint from "./pages/orders/OrderPrint";
import OrdersList from "./pages/orders/OrdersList";
import CashEdit from "./pages/cash/CashEdit";
import CashList from "./pages/cash/CashList";
import CashNew from "./pages/cash/CashNew";
import Pos from "./pages/sales/Pos";
import SalePrint from "./pages/sales/SalePrint";
import SalesList from "./pages/sales/SalesList";
import Settings from "./pages/settings/Settings";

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
            {/* Folhas para impressão: protegidas, mas fora do layout do painel. */}
            <Route path="ordens/:id/imprimir" element={<OrderPrint />} />
            <Route path="vendas/:id/comprovante" element={<SalePrint />} />

            <Route element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="clientes" element={<ClientsList />} />
              <Route path="clientes/novo" element={<ClientNew />} />
              <Route path="clientes/:id" element={<ClientDetail />} />
              <Route path="clientes/:id/editar" element={<ClientEdit />} />
              <Route path="produtos" element={<ProductsList />} />
              <Route path="produtos/novo" element={<ProductNew />} />
              <Route path="produtos/:id" element={<ProductDetail />} />
              <Route path="produtos/:id/editar" element={<ProductEdit />} />

              <Route path="servicos" element={<ServicesList />} />
              <Route path="servicos/novo" element={<ServiceNew />} />
              <Route path="servicos/:id" element={<ServiceDetail />} />
              <Route path="servicos/:id/editar" element={<ServiceEdit />} />
              <Route path="ordens" element={<OrdersList />} />
              <Route path="ordens/nova" element={<OrderNew />} />
              <Route path="ordens/:id" element={<OrderDetail />} />
              <Route path="ordens/:id/editar" element={<OrderEdit />} />
              <Route path="pdv" element={<Pos />} />
              <Route path="vendas" element={<SalesList />} />
              <Route path="caixa" element={<CashList />} />

              {/* Lançar dinheiro à mão e mexer nas configurações é do dono. O
                  caixa em si o operador lê: ele precisa ver o que entrou. */}
              <Route element={<RequireAdmin />}>
                <Route path="caixa/novo" element={<CashNew />} />
                <Route path="caixa/:id/editar" element={<CashEdit />} />
                <Route path="configuracoes" element={<Settings />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
