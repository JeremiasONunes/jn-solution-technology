import { ArrowUp, Mail, MapPin } from "lucide-react";
import { navLinks, siteConfig, whatsappMessages } from "../config/site";
import { services } from "../data/services";
import Container from "./Container";
import WhatsAppIcon from "./icons/WhatsAppIcon";
import Logo from "./Logo";
import WhatsAppLink from "./WhatsAppLink";

const currentYear = new Date().getFullYear();
const linkClass = "text-[15px] text-slate-600 transition-colors hover:text-slate-900";

function FooterColumn({ title, children }) {
  return (
    <div>
      <h2 className="text-sm font-semibold tracking-wide text-slate-900">{title}</h2>
      <ul className="mt-4 space-y-3">{children}</ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white">
      <Container className="grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1.3fr_1fr] lg:gap-8">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-5 text-[15px] leading-relaxed text-slate-600">{siteConfig.description}</p>
        </div>

        <FooterColumn title="Navegação">
          {navLinks.map(({ href, label }) => (
            <li key={href}>
              <a href={href} className={linkClass}>
                {label}
              </a>
            </li>
          ))}
        </FooterColumn>

        {/* Cada serviço aponta para o card dele dentro de /servicos. A âncora
            sozinha levaria à seção da página atual, que nem sempre existe. */}
        <FooterColumn title="Serviços">
          {services.map(({ id, title }) => (
            <li key={id}>
              <a href={`/servicos#${id}`} className={linkClass}>
                {title}
              </a>
            </li>
          ))}
        </FooterColumn>

        <FooterColumn title="Contato">
          <li>
            <WhatsAppLink message={whatsappMessages.general} className={`${linkClass} inline-flex items-center gap-2`}>
              <WhatsAppIcon className="size-4 text-whatsapp" />
              WhatsApp
            </WhatsAppLink>
          </li>
          {siteConfig.email && (
            <li>
              <a href={`mailto:${siteConfig.email}`} className={`${linkClass} inline-flex items-center gap-2`}>
                <Mail className="size-4 text-blue-600" aria-hidden="true" />
                {siteConfig.email}
              </a>
            </li>
          )}
          {siteConfig.location && (
            <li className="inline-flex items-center gap-2 text-[15px] text-slate-600">
              <MapPin className="size-4 text-blue-600" aria-hidden="true" />
              {siteConfig.location}
            </li>
          )}
        </FooterColumn>
      </Container>

      <div className="border-t border-slate-200/80">
        <Container className="flex flex-col-reverse items-start justify-between gap-4 py-6 pr-24 text-sm text-slate-600 sm:flex-row sm:items-center sm:pr-28">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-5">
            <p>
              © {currentYear} {siteConfig.name}. Todos os direitos reservados.
            </p>
            {/* Link comum, não o `Link` do roteador: a landing não carrega o
                roteador, e /admin é outro ponto de partida da aplicação — a
                navegação aqui precisa ser uma carga de página de verdade.
                `nofollow` acompanha o Disallow que já existe no robots.txt. */}
            <a
              href="/admin"
              rel="nofollow"
              className="transition-colors hover:text-slate-900 hover:underline"
            >
              Área administrativa
            </a>
          </div>
          {/* `#conteudo` é o <main>, que existe em toda página; `#inicio` é o
              Hero, que só a home tem. */}
          <a href="#conteudo" className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-900">
            Voltar ao topo
            <ArrowUp className="size-4" aria-hidden="true" />
          </a>
        </Container>
      </div>
    </footer>
  );
}
