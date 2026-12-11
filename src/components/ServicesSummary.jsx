import { ArrowUpRight } from "lucide-react";
import { services } from "../data/services";
import Container from "./Container";
import { GlassGlow, GlassSheen, glassPanel } from "./glass";
import Reveal from "./Reveal";
import SectionTitle from "./SectionTitle";

/**
 * Resumo dos serviços, para a home.
 *
 * Mostra ícone, nome e a frase de cada serviço, e manda para /servicos, que é
 * onde fica o que cada um inclui e o botão de WhatsApp próprio. Existe para a
 * home não ser uma cópia de /servicos: duas páginas com o mesmo conteúdo
 * competem entre si na busca, e o Google escolhe uma — não necessariamente a
 * que a gente quer.
 *
 * O card inteiro é o link, e não só o texto do fim: alvo grande erra menos no
 * toque. O `aria-labelledby` do item nomeia o link pelo serviço, para quem usa
 * leitor de tela não ouvir três vezes "ver detalhes".
 */
export default function ServicesSummary() {
  return (
    <section
      id="servicos"
      aria-labelledby="servicos-title"
      className="relative isolate overflow-hidden py-16 sm:py-20 lg:py-16"
    >
      <Container>
        <SectionTitle
          id="servicos-title"
          title="A tecnologia da sua rotina, em boas mãos."
          description="Do equipamento que você usa todos os dias aos sistemas que movem o seu negócio: suporte técnico e desenvolvimento com o mesmo cuidado."
          action={{ href: "/servicos", label: "Ver o que cada serviço inclui" }}
        />

        <div className="relative mt-10">
          {/* luzes em degradê que o vidro dos cards desfoca */}
          <GlassGlow className="top-1/4 -left-24 size-[26rem]" />
          <GlassGlow tone="lavender" className="-right-24 bottom-0 size-[22rem]" />

          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map(({ id, icon: Icon, title, description }, index) => (
              <Reveal
                as="li"
                key={id}
                delay={index * 100}
                className={index === services.length - 1 ? "md:col-span-2 lg:col-span-1" : undefined}
              >
                <a
                  href={`/servicos#${id}`}
                  aria-labelledby={`resumo-${id}-title`}
                  className={`${glassPanel} group flex h-full flex-col rounded-2xl p-6 transition-colors duration-300 hover:border-slate-300 hover:bg-slate-50 sm:p-7`}
                >
                  <GlassSheen />

                  <span className="flex size-12 items-center justify-center rounded-xl bg-blue-50 ring-1 ring-blue-100">
                    <Icon className="size-6 text-blue-600" strokeWidth={1.5} aria-hidden="true" />
                  </span>

                  <h3
                    id={`resumo-${id}-title`}
                    className="mt-5 text-xl leading-snug font-bold text-slate-900"
                  >
                    {title}
                  </h3>
                  <p className="mt-3 leading-relaxed text-slate-600">{description}</p>

                  <span className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-semibold text-blue-600 underline-offset-4 group-hover:underline">
                    Ver detalhes
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </span>
                </a>
              </Reveal>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
