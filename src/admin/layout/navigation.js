import { ClipboardList, LayoutDashboard, Package, Settings, Users, Wallet, Wrench } from "lucide-react";

/** Menu do painel. A ordem aqui é a ordem na barra lateral. */
export const adminNav = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/clientes", label: "Clientes", icon: Users },
  { to: "/admin/produtos", label: "Produtos", icon: Package },
  { to: "/admin/servicos", label: "Serviços", icon: Wrench },
  { to: "/admin/ordens", label: "Ordens de Serviço", icon: ClipboardList },
  { to: "/admin/caixa", label: "Caixa", icon: Wallet },
  { to: "/admin/configuracoes", label: "Configurações", icon: Settings },
];
