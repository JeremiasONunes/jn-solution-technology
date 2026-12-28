import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";
import ShieldMark from "./ShieldMark";

/**
 * Título de uma seção.
 *
 * `as` existe porque a mesma seção aparece em dois papéis: bloco da home, onde
 * o título é h2 abaixo do h1 do Hero, e página própria, onde ele é o h1.
 * Duplicar o markup para isso faria as duas versões divergirem com o tempo.
 *
 * `action` é o link para a página cheia, usado quando a seção está na home
 * resumindo algo que tem página própria.
 *
 * Quando o título é h1 a seção abre a página, e só então ganha o escudo e a
 * entrada encenada. O sinal é o próprio `as`: não existe h1 de seção que não
 * seja abertura de página, e uma prop nova diria duas vezes a mesma coisa.
 */
export default function SectionTitle({
  title,
  description,
  id,
  align = "left",
  as: Heading = "h2",
  action = null,
}) {
  const centered = align === "center";
  const abrePagina = Heading === "h1";
  const entrada = (ms) => (abrePagina ? { "data-enter": "", style: { "--enter-delay": `${ms}ms` } } : {});

  return (
    <Reveal
      className={
        centered
          ? "mx-auto max-w-2xl text-center"
          : "max-w-2xl lg:flex lg:max-w-none lg:items-end lg:justify-between lg:gap-16"
      }
    >
      <div className="shrink-0 lg:max-w-xl">
        {abrePagina && (
          <ShieldMark
            className={`mb-5 size-8 text-blue-600 funda:text-deep-accent ${centered ? "mx-auto" : ""}`}
            {...entrada(0)}
          />
        )}
        <Heading
          id={id}
          className="text-3xl leading-tight font-bold tracking-[-0.01em] text-slate-900 funda:text-white sm:text-4xl lg:text-[2.6rem]"
          {...entrada(60)}
        >
          {title}
        </Heading>
      </div>

      {(description || action) && (
        <div className={centered ? "" : "lg:max-w-md"}>
          {description && (
            <p
              className={`mt-5 text-base leading-relaxed text-slate-600 funda:text-slate-300 sm:text-lg ${
                centered ? "" : "lg:mt-0"
              }`}
              {...entrada(120)}
            >
              {description}
            </p>
          )}

          {action && (
            <a
              href={action.href}
              className={`mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-blue-600 underline-offset-4 transition-colors hover:text-blue-700 hover:underline funda:text-deep-accent funda:hover:text-blue-300 ${
                centered ? "" : "lg:mt-4"
              }`}
            >
              {action.label}
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </Reveal>
  );
}
