import { LogOut, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { initials } from "../lib/format";
import { useAuth } from "../auth/useAuth";
import { bootstrapDatabase } from "../services/db";
import Sidebar from "./Sidebar";
import { adminNav } from "./navigation";

/** Casca do painel: barra lateral fixa, topo com identificação e saída. */
export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Garante os dados de demonstração antes de qualquer módulo consultar.
  useEffect(() => {
    bootstrapDatabase();
  }, []);

  const current = [...adminNav]
    .sort((a, b) => b.to.length - a.to.length)
    .find(({ to, end }) => (end ? location.pathname === to : location.pathname.startsWith(to)));

  return (
    <div className="min-h-dvh bg-canvas">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="lg:pl-[17rem]">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menu"
            className="-ml-1 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 transition-colors hover:bg-slate-50 lg:hidden"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <p className="min-w-0 flex-1 truncate font-display text-[15px] font-bold text-slate-900">
            {current?.label ?? "Painel"}
          </p>

          <div className="flex items-center gap-3">
            <span className="hidden text-right leading-tight sm:block">
              <span className="block text-sm font-semibold text-slate-900">{user?.name}</span>
              <span className="block text-xs text-slate-500">{user?.role}</span>
            </span>
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-600 text-sm font-bold text-white"
            >
              {initials(user?.name ?? "")}
            </span>
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
              aria-label="Sair do painel"
              title="Sair"
            >
              <LogOut className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
