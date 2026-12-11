import { LogOut, X } from "lucide-react";
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { LogoMark } from "../../components/Logo";
import { useAuth } from "../auth/useAuth";
import { useToast } from "../components/ui/toastContext";
import { adminNav } from "./navigation";

/**
 * Barra lateral escura: separa o painel do site claro e dá a ele identidade
 * de ferramenta. No desktop fica fixa; no mobile vira gaveta sobre o conteúdo.
 */
export default function Sidebar({ open, onClose }) {
  const { isAdmin, logout } = useAuth();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);

  /* Com o Firebase, sair é uma chamada de rede e pode falhar. Engolir o erro
     deixaria a pessoa achando que saiu, com a sessão aberta na máquina. */
  async function handleLogout() {
    setLeaving(true);
    try {
      await logout();
    } catch {
      toast.error("Não foi possível sair agora. Verifique a conexão e tente de novo.");
      setLeaving(false);
    }
  }

  const link = ({ isActive }) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
      isActive
        ? "bg-white/10 text-white ring-1 ring-white/15"
        : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
    }`;

  return (
    <>
      {/* véu do mobile */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm transition-opacity lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        aria-label="Navegação do painel"
        className={`fixed inset-y-0 left-0 z-50 flex w-[17rem] flex-col bg-linear-to-b from-[#16264A] via-[#0A1120] to-[#05080F] transition-transform duration-300 ease-out lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between gap-3 px-5">
          <span className="flex items-center gap-2.5">
            <LogoMark className="size-8 object-contain" />
            <span className="flex flex-col leading-none">
              <span className="font-display text-[15px] font-bold text-white">JNunes Tech</span>
              <span className="mt-0.5 text-[11px] tracking-wide text-slate-400 uppercase">Painel</span>
            </span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="-mr-1 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {adminNav
              .filter((item) => !item.admin || isAdmin)
              .map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} onClick={onClose} className={link}>
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" strokeWidth={1.75} />
                    {label}
                  </NavLink>
                </li>
              ))}
          </ul>
        </nav>

        {/* Sair mora aqui, e não no topo: é a última ação da lista, longe dos
            botões que a pessoa usa o tempo todo. A classe é a mesma dos itens
            de navegação, para ler como parte da barra. */}
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={handleLogout}
            disabled={leaving}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <LogOut className="size-[18px] shrink-0" aria-hidden="true" strokeWidth={1.75} />
            {leaving ? "Saindo…" : "Sair"}
          </button>
        </div>
      </aside>
    </>
  );
}
