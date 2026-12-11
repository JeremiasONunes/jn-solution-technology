import { ArrowRight } from "lucide-react";
import Reveal from "./Reveal";

/**
 * Título de uma seção.
 *
 * `as` existe porque a mesma seção aparece em dois papéis: bloco da home, onde
 * o título é h2 abaixo do h1 do Hero, e página própria, onde ele é o h1.
 * Duplicar o markup para isso faria as duas versões divergirem com o tempo.
 *
 * `action` é o link para a página cheia, usado quando a seção está na home
 * resumindo algo que tem página própria.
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

  return (
    <Reveal
      className={
        centered
          ? "mx-auto max-w-2xl text-center"
          : "max-w-2xl lg:flex lg:max-w-none lg:items-end lg:justify-between lg:gap-16"
      }
    >
      <Heading
        id={id}
        className="shrink-0 text-3xl leading-tight font-bold tracking-[-0.01em] text-slate-900 sm:text-4xl lg:max-w-xl lg:text-[2.6rem]"
      >
        {title}
      </Heading>

      {(description || action) && (
        <div className={centered ? "" : "lg:max-w-md"}>
          {description && (
            <p
              className={`mt-5 text-base leading-relaxed text-slate-600 sm:text-lg ${
                centered ? "" : "lg:mt-0"
              }`}
            >
              {description}
            </p>
          )}

          {action && (
            <a
              href={action.href}
              className={`mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-blue-600 underline-offset-4 transition-colors hover:text-blue-700 hover:underline ${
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
