import { MessageCircle } from "lucide-react";
import { buttonClass } from "../components/buttonStyles";
import Container from "../components/Container";
import { GlassGlow, GlassSheen, glassPanel } from "../components/glass";
import Reveal from "../components/Reveal";
import ShieldMark from "../components/ShieldMark";
import WhatsAppLink from "../components/WhatsAppLink";
import { whatsappMessages } from "../config/site";
import { services } from "../data/services";

/**
 * Bloco de conversão. Aparece no fim de toda página e é a própria /contato,
 * onde o título vira h1 — daí `as`.
 *
 * Como h1 ele abre a página e ganha o escudo e a entrada encenada, igual ao
 * SectionTitle. Como h2, no fim das outras páginas, não: lá é fecho, não
 * abertura, e a marca repetida em toda página viraria ruído.
 */
export default function Contact({
  as: Heading = "h2",
  title = "Sua próxima solução começa com uma conversa.",
  description = "Conte o que você precisa. Vamos entender seu cenário e conversar sobre a melhor solução para você ou sua empresa.",
}) {
  const abrePagina = Heading === "h1";
  const entrada = (ms) => (abrePagina ? { "data-enter": "", style: { "--enter-delay": `${ms}ms` } } : {});
  return (
    <section
      id="contato"
      aria-labelledby="contato-title"
      className="relative isolate overflow-x-clip pb-16 sm:pb-20"
    >
      <Container>
        <Reveal className="relative">
          <GlassGlow className="-top-10 -left-16 size-[24rem]" />
          <GlassGlow tone="lavender" className="-right-16 -bottom-16 size-[20rem]" />

          <div className={`${glassPanel} rounded-3xl px-6 py-12 sm:px-12 sm:py-14 lg:px-14`}>
            <div className="absolute inset-0 -z-10 bg-grid" aria-hidden="true" />
            <GlassSheen />

            <div className="lg:flex lg:items-end lg:justify-between lg:gap-12">
              <div className="max-w-2xl">
                {abrePagina && <ShieldMark className="mb-5 size-8 text-blue-600" {...entrada(60)} />}
                <Heading
                  id="contato-title"
                  className="text-3xl leading-tight font-bold tracking-[-0.01em] text-slate-900 sm:text-5xl"
                  {...entrada(120)}
                >
                  {title}
                </Heading>
                <p
                  className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg"
                  {...entrada(180)}
                >
                  {description}
                </p>
              </div>

              <WhatsAppLink
                message={whatsappMessages.general}
                className={buttonClass({ size: "lg", className: "mt-10 w-full shrink-0 sm:w-auto lg:mt-0" })}
              >
                <MessageCircle className="size-5" aria-hidden="true" />
                Chamar no WhatsApp
              </WhatsAppLink>
            </div>

            <div className="mt-12 border-t border-slate-200/80 pt-8">
              <p id="assuntos" className="text-sm text-slate-600">
                Prefere ir direto ao assunto?
              </p>
              <ul aria-labelledby="assuntos" className="mt-4 flex flex-wrap gap-2.5">
                {services.map(({ id, icon: Icon, title, message }) => (
                  <li key={id}>
                    <WhatsAppLink
                      message={message}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-slate-900"
                    >
                      <Icon className="size-4 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
                      {title}
                    </WhatsAppLink>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
