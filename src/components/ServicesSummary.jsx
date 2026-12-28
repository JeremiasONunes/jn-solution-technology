import { ArrowUpRight } from "lucide-react";
import { services } from "../data/services";
import Container from "./Container";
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
 * A forma é de índice — linhas, não cartões. Três caixas iguais lado a lado
 * diziam "três coisas equivalentes" e nada mais, e eram idênticas às de
 * /servicos: sair de uma página para a outra não parecia ter saído do lugar.
 * Em linha, cada esquema fica maior e legível, e a seção lê-se como sumário,
 * que é o que ela é.
 *
 * A linha inteira é o link, e não só o texto do fim: alvo grande erra menos no
 * toque. O `aria-labelledby` do item nomeia o link pelo serviço, para quem usa
 * leitor de tela não ouvir três vezes "ver detalhes".
 */
export default function ServicesSummary() {
  return (
    <section
      id="servicos"
      aria-labelledby="servicos-title"
      className="relative py-16 sm:py-20 lg:py-16"
    >
      <Container>
        <SectionTitle
          id="servicos-title"
          title="A tecnologia da sua rotina, em boas mãos."
          description="Do equipamento que você usa todos os dias aos sistemas que movem o seu negócio: suporte técnico e desenvolvimento com o mesmo cuidado."
          action={{ href: "/servicos", label: "Ver o que cada serviço inclui" }}
        />

        <ul className="mt-10 border-t border-slate-200/80">
          {services.map(({ id, schematic: Esquema, title, description }, index) => (
            <Reveal
              as="li"
              key={id}
              delay={index * 100}
              className="border-b border-slate-200/80"
            >
              <a
                href={`/servicos#${id}`}
                aria-labelledby={`resumo-${id}-title`}
                className="group grid gap-5 py-7 transition-colors duration-300 sm:grid-cols-[13rem_1fr_auto] sm:items-center sm:gap-8"
              >
                <div className="overflow-hidden rounded-xl border border-slate-200/70 bg-white/50 transition-colors duration-300 group-hover:border-blue-200">
                  <Esquema />
                </div>

                <div className="min-w-0">
                  <h3
                    id={`resumo-${id}-title`}
                    className="text-xl leading-snug font-bold text-slate-900"
                  >
                    {title}
                  </h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{description}</p>
                </div>

                <ArrowUpRight
                  className="size-5 shrink-0 text-blue-600 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
