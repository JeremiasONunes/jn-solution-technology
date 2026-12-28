import { ArrowUpRight } from "lucide-react";
import { GlassSheen, glassPanel } from "./glass";
import IconListItem from "./IconListItem";
import WhatsAppLink from "./WhatsAppLink";

/**
 * Um serviço inteiro, em /servicos.
 *
 * Painel largo, e não cartão de uma coluna: três cartões iguais lado a lado
 * espremiam a lista do que cada serviço inclui, eram o mesmo desenho de página
 * que a home usava — sair de uma para a outra não parecia ter saído do lugar —
 * e os serviços têm quatro e cinco itens, que a grade de três colunas obrigava
 * a empilhar em fio.
 *
 * O esquema fica sempre do mesmo lado, e não alternando: alternar é o ritmo da
 * lista de cases, e repeti-lo aqui faria as duas páginas se parecerem. Lado
 * fixo lê-se como folha de especificação, que é o que esta página é.
 */
export default function ServiceCard({ service, as: Heading = "h3" }) {
  const { id, schematic: Esquema, title, description, items, cta, message } = service;

  return (
    <article
      id={id}
      aria-labelledby={`${id}-title`}
      className={`${glassPanel} grid gap-7 rounded-3xl p-6 sm:p-8 lg:grid-cols-[17rem_1fr] lg:items-start lg:gap-12`}
    >
      <GlassSheen />

      <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white/50">
        <Esquema />
      </div>

      <div>
        <Heading id={`${id}-title`} className="text-2xl leading-snug font-bold text-slate-900">
          {title}
        </Heading>
        <p className="mt-3 max-w-2xl leading-relaxed text-slate-600">{description}</p>

        {/* Duas colunas a partir de sm: com a largura do painel, quatro e cinco
            itens em coluna única viravam um fio comprido ao lado do esquema. */}
        <ul className="mt-6 grid gap-x-8 gap-y-2.5 border-t border-slate-200/80 pt-6 sm:grid-cols-2">
          {items.map(({ label, icon }) => (
            <IconListItem key={label} icon={icon}>
              {label}
            </IconListItem>
          ))}
        </ul>

        <WhatsAppLink
          message={message}
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 underline-offset-4 transition-colors hover:text-blue-700 hover:underline"
        >
          {cta}
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </WhatsAppLink>
      </div>
    </article>
  );
}
