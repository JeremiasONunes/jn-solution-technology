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
      /* Título e descrição empilhados, nunca lado a lado. Medido: em 1024 a
         coluna do título ficava com 369px e um h1 de 48 caracteres caía em
         três e quatro linhas. O par só caberia a partir de 1536px — 550 para
         o título, 350 para a descrição e a folga entre eles, contra os 896 que
         o container oferece em 1024 e os 880 em 1280. Empilhado, o título usa
         a largura inteira e o texto para em duas linhas em toda tela. */
      className={centered ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}
    >
      <div>
        {abrePagina && (
          <ShieldMark
            className={`mb-5 size-8 text-blue-600 funda:text-deep-accent ${centered ? "mx-auto" : ""}`}
            {...entrada(0)}
          />
        )}
        <Heading
          id={id}
          /* O teto em vw existe para a WCAG 1.4.10: com a fonte padrão do
             navegador em 32px, text-3xl vira 60px e "JNunes" sozinho passa dos
             320px de largura, forçando rolagem horizontal. A unidade de tela
             não dobra junto com a fonte-raiz, então ela segura o caso extremo.
             Acima de 375px o min() devolve o tamanho de sempre. */
          className="text-[min(1.875rem,8vw)] leading-tight font-bold tracking-[-0.01em] text-slate-900 funda:text-white sm:text-4xl lg:text-[2.6rem]"
          {...entrada(60)}
        >
          {title}
        </Heading>
      </div>

      {(description || action) && (
        <div>
          {description && (
            <p
              className="mt-5 text-base leading-relaxed text-slate-600 funda:text-slate-300 sm:text-lg"
              {...entrada(120)}
            >
              {description}
            </p>
          )}

          {action && (
            <a
              href={action.href}
              className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold text-blue-600 underline-offset-4 transition-colors hover:text-blue-700 hover:underline funda:text-deep-accent funda:hover:text-blue-300"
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
