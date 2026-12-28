export default function BenefitCard({ benefit }) {
  const { icon: Icon, title, description } = benefit;

  return (
    <div className="flex h-full gap-5 border-t border-slate-300 pt-6">
      {/* O ícone ganhou quadro: solto, do tamanho de um glifo e acima de texto
          sem recuo, ele flutuava. No quadro ele vira marcador da linha. */}
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 ring-1 ring-blue-100">
        <Icon className="size-5 text-blue-600" strokeWidth={1.5} aria-hidden="true" />
      </span>
      {/* min-w-0: item de flex nasce com min-width:auto e não encolhe abaixo
          da maior palavra. Com a fonte padrão do navegador em 32px, o quadro
          do ícone come 128px dos 240 da coluna e "transparência" vazava. */}
      <div className="min-w-0">
        <h3 className="text-lg leading-snug font-bold text-slate-900">{title}</h3>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{description}</p>
      </div>
    </div>
  );
}
