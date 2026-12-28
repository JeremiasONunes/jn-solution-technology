import { ArrowUpRight } from "lucide-react";
import { GlassSheen, glassPanel } from "./glass";
import IconListItem from "./IconListItem";
import WhatsAppLink from "./WhatsAppLink";

/** Card em glassmorphism: fundo translúcido + desfoque das luzes da seção atrás dele. */
export default function ServiceCard({ service, as: Heading = "h3" }) {
  const { id, schematic: Esquema, title, description, items, cta, message } = service;

  return (
    <article
      id={id}
      aria-labelledby={`${id}-title`}
      className={`${glassPanel} flex h-full flex-col rounded-2xl p-6 transition-colors duration-300 hover:border-slate-300 hover:bg-slate-50 sm:p-7`}
    >
      <GlassSheen />

      <div className="-mx-6 -mt-6 border-b border-slate-200/70 bg-white/40 sm:-mx-7 sm:-mt-7">
        <Esquema />
      </div>

      <Heading id={`${id}-title`} className="mt-5 text-xl leading-snug font-bold text-slate-900">
        {title}
      </Heading>
      <p className="mt-3 leading-relaxed text-slate-600">{description}</p>

      <ul className="mt-5 space-y-2.5 border-t border-slate-200/80 pt-5">
        {items.map(({ label, icon }) => (
          <IconListItem key={label} icon={icon}>
            {label}
          </IconListItem>
        ))}
      </ul>

      <WhatsAppLink
        message={message}
        className="mt-auto inline-flex items-center gap-1.5 self-start pt-6 text-sm font-semibold text-blue-600 underline-offset-4 transition-colors hover:text-blue-700 hover:underline"
      >
        {cta}
        <ArrowUpRight className="size-4" aria-hidden="true" />
      </WhatsAppLink>
    </article>
  );
}
