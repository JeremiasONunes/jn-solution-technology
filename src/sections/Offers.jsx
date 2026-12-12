import Container from "../components/Container";
import ExternalLink from "../components/ExternalLink";
import { GlassSheen, glassPanel } from "../components/glass";
import TelegramIcon from "../components/icons/TelegramIcon";
import WhatsAppIcon from "../components/icons/WhatsAppIcon";
import Reveal from "../components/Reveal";
import { communityLinks } from "../config/site";

const channelClass =
  "inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl px-5 text-[15px] font-semibold whitespace-nowrap";

const channels = [
  {
    href: communityLinks.whatsappGroup,
    name: "WhatsApp",
    icon: WhatsAppIcon,
    activeClass: "bg-whatsapp text-ink shadow-lg shadow-whatsapp/15 hover:bg-whatsapp-strong",
  },
  {
    href: communityLinks.telegram,
    name: "Telegram",
    icon: TelegramIcon,
    activeClass: "bg-telegram text-ink shadow-lg shadow-telegram/15 hover:bg-telegram-strong",
  },
];

/**
 * Faixa dos grupos de ofertas.
 *
 * Fora do ar enquanto `communityLinks.launched` for false. Antes ela mostrava
 * "Em breve" com os botões desativados, apontando para links de convite que
 * ainda são `SEU-CODIGO-DE-CONVITE` — promessa sem data na página cuja única
 * função é fazer o visitante agir. Some inteira até os grupos existirem.
 */
export default function Offers() {
  if (!communityLinks.launched) return null;

  return (
    <section id="ofertas" aria-labelledby="ofertas-title" className="pb-24 sm:pb-28">
      <Container>
        <Reveal>
          <div
            className={`${glassPanel} flex flex-col gap-8 rounded-3xl p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between lg:gap-12 lg:p-10`}
          >
            <GlassSheen />
            <div>
              <h2
                id="ofertas-title"
                className="text-2xl leading-tight font-bold tracking-[-0.01em] text-slate-900 sm:text-[1.75rem]"
              >
                Ofertas com ótimo preço, direto no seu celular.
              </h2>
              <p className="mt-3 max-w-xl leading-relaxed text-slate-600">
                Entre no nosso grupo e receba promoções de produtos selecionados. É gratuito e você sai quando quiser.
              </p>
            </div>

            <ul className="flex shrink-0 flex-col gap-3 sm:flex-row lg:w-80 lg:flex-col">
              {channels.map(({ href, name, icon: Icon, activeClass }) => (
                <li key={name} className="flex-1">
                  <ExternalLink
                    href={href}
                    className={`${channelClass} ${activeClass} transition duration-200 ease-out active:scale-[0.98]`}
                  >
                    <Icon className="size-5" />
                    Entrar no grupo do {name}
                  </ExternalLink>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
