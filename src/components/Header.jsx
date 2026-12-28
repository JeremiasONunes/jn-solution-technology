import { ArrowUpRight, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { navLinks, whatsappMessages } from "../config/site";
import { useScrolled } from "../hooks/useScrolled";
import { buttonClass } from "./buttonStyles";
import Container from "./Container";
import Logo from "./Logo";
import WhatsAppLink from "./WhatsAppLink";

/*
 * Barra flutuante em pílula: não encosta nas bordas e deixa o conteúdo passar
 * desfocado por trás. A sombra se aprofunda ao rolar, para a barra se destacar
 * quando há conteúdo embaixo dela.
 *
 * `current` é o caminho da página, e vem por prop. O item ativo passa a ser
 * uma propriedade do documento, não do quanto a pessoa rolou: observar seções
 * na tela não serve mais, cada uma tem página própria — e o valor precisa ser
 * o mesmo na pré-renderização e no navegador, senão a hidratação discorda.
 */
export default function Header({ current = "/" }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef(null);
  const scrolled = useScrolled();

  // Esc fecha o menu; ao chegar ao layout desktop o menu mobile é recolhido.
  useEffect(() => {
    if (!open) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onBreakpoint = (event) => event.matches && setOpen(false);

    window.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onBreakpoint);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onBreakpoint);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);
  const raised = scrolled || open;

  return (
    /* O header só "existe" onde há pílula: o resto da faixa deixa o clique passar. */
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 pt-3 sm:pt-4">
      <a
        href="#conteudo"
        /* O recuo vai no foco, não na base: fora do foco ele sobrescreve o
           padding:0 do sr-only, a caixa cresce para 32x16 com o texto cortado
           por overflow, e o retângulo das letras passa por cima da marca. */
        className="pointer-events-auto sr-only rounded-full bg-blue-600 text-sm font-semibold text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-5 focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>

      <Container>
        <div
          className={`pointer-events-auto grid h-16 grid-cols-[auto_1fr_auto] items-center gap-4 rounded-full border border-white/80 pr-2 pl-4 backdrop-blur-xl transition-[background-color,box-shadow] duration-300 sm:pl-6 ${
            raised
              ? "bg-white/90 shadow-[0_14px_34px_-12px_rgb(15_23_42/0.20)] ring-1 ring-slate-200/80"
              : "bg-white/70 shadow-[0_8px_24px_-14px_rgb(15_23_42/0.14)] ring-1 ring-slate-200/60"
          }`}
        >
          <a
            href="/"
            aria-label="JNunes Tech — ir para a página inicial"
            onClick={closeMenu}
            className="shrink-0 rounded-full"
          >
            <Logo />
          </a>

          {/* coluna central: os links ficam centrados na barra, não encostados no logo */}
          <nav aria-label="Navegação principal" className="hidden justify-center lg:flex">
            <ul className="flex items-center gap-1">
              {navLinks.map(({ href, label }) => {
                const isActive = current === href;
                return (
                  <li key={href}>
                    <a
                      href={href}
                      aria-current={isActive ? "page" : undefined}
                      className={`relative block rounded-full px-3.5 py-2 text-[15px] font-medium transition-colors duration-200 ${
                        isActive ? "text-slate-900" : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {label}
                      <span
                        className={`absolute inset-x-3.5 bottom-1 h-0.5 origin-center rounded-full bg-blue-600 transition-transform duration-300 ${
                          isActive ? "scale-x-100" : "scale-x-0"
                        }`}
                        aria-hidden="true"
                      />
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="flex items-center justify-end gap-2">
            <WhatsAppLink
              message={whatsappMessages.general}
              className={buttonClass({
                shape: "pill",
                size: "sm",
                className: "h-11 px-5 max-sm:hidden",
              })}
            >
              Fale conosco
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </WhatsAppLink>

            <button
              ref={toggleRef}
              type="button"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-controls="menu-mobile"
              aria-label={open ? "Fechar menu" : "Abrir menu"}
              className="flex size-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900 transition-colors hover:bg-slate-50 lg:hidden"
            >
              {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Menu mobile: painel solto abaixo da pílula.
            Recolhe via grid-rows para animar a altura sem medir o DOM; as
            margens negativas dão espaço para a sombra não ser cortada. */}
        <div
          id="menu-mobile"
          inert={!open}
          className={`-mx-2 grid px-2 transition-[grid-template-rows,opacity] duration-300 ease-out lg:hidden ${
            open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          {/* min-w-0 pelo mesmo motivo da grade do Sobre: sem ele o painel
              nunca encolhe abaixo do rótulo mais longo, e com a fonte padrão
              do navegador em 32px os links do menu passavam da tela. */}
          <div className="min-w-0 overflow-hidden pb-5">
            <div className="pointer-events-auto mt-2 rounded-3xl border border-white/80 bg-white/95 p-2 shadow-[0_18px_40px_-16px_rgb(15_23_42/0.25)] ring-1 ring-slate-200/70 backdrop-blur-xl">
              <nav aria-label="Navegação mobile">
                <ul className="space-y-1">
                  {navLinks.map(({ href, label }) => (
                    <li key={href}>
                      <a
                        href={href}
                        onClick={closeMenu}
                        aria-current={current === href ? "page" : undefined}
                        className={`flex items-center justify-between rounded-2xl px-4 py-3 text-base font-medium transition-colors ${
                          current === href
                            ? "bg-blue-50 text-slate-900"
                            : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        {label}
                        {current === href && (
                          <span className="size-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <WhatsAppLink
                message={whatsappMessages.general}
                onClick={closeMenu}
                className={buttonClass({ shape: "pill", className: "mt-2 w-full sm:hidden" })}
              >
                Fale conosco
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </WhatsAppLink>
            </div>
          </div>
        </div>
      </Container>
    </header>
  );
}
