/**
 * Peças visuais do painel. A linguagem acompanha a landing page — superfícies
 * claras, cantos generosos, azul como única cor de ação — mas com densidade
 * de software administrativo: menos respiro, mais informação por tela.
 */

export function Card({ className = "", children, ...rest }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-900/5 ${className}`}
      {...rest}
    >
      {children}
    </section>
  );
}

export function CardHeader({ title, description, action }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-bold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      {action}
    </header>
  );
}

const tones = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  info: "bg-blue-50 text-blue-700 ring-blue-200",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  danger: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function Badge({ tone = "neutral", className = "", children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset whitespace-nowrap ${tones[tone] ?? tones.neutral} ${className}`}
    >
      {children}
    </span>
  );
}

export function Spinner({ className = "size-5" }) {
  return (
    <span
      role="status"
      aria-label="Carregando"
      className={`inline-block animate-spin rounded-full border-2 border-slate-200 border-t-blue-600 ${className}`}
    />
  );
}

/** Estado de carregamento de uma área inteira. */
export function Loading({ label = "Carregando dados…" }) {
  return (
    <div className="flex items-center justify-center gap-3 px-5 py-16 text-sm text-slate-600">
      <Spinner />
      {label}
    </div>
  );
}

/** Estado vazio: diz o que houve e, quando possível, oferece a saída. */
export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
      {Icon && (
        <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
          <Icon className="size-6" aria-hidden="true" strokeWidth={1.75} />
        </span>
      )}
      <p className="font-display text-base font-bold text-slate-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-600">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Estado de erro, com a ação de tentar de novo. */
export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
      <p className="font-display text-base font-bold text-slate-900">Não foi possível carregar</p>
      <p className="mt-1 max-w-sm text-sm text-slate-600">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}

export function PageHeader({ title, description, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-bold tracking-[-0.01em] text-slate-900">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-600">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Indicador numérico do dashboard. */
export function StatCard({ icon: Icon, label, value, hint, tone = "neutral" }) {
  const iconTones = {
    neutral: "bg-slate-100 text-slate-600",
    info: "bg-blue-50 text-blue-600",
    success: "bg-emerald-50 text-emerald-600",
    warning: "bg-amber-50 text-amber-600",
    danger: "bg-rose-50 text-rose-600",
  };
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        {Icon && (
          <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${iconTones[tone] ?? iconTones.neutral}`}>
            <Icon className="size-[18px]" aria-hidden="true" strokeWidth={1.75} />
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] text-slate-900 tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

/** Aviso dentro de uma tela — erro de gravação, regra de negócio, alerta. */
export function Alert({ tone = "danger", title, children }) {
  const skins = {
    danger: "border-rose-200 bg-rose-50 text-rose-800",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-blue-200 bg-blue-50 text-blue-800",
  };
  return (
    <div role="alert" className={`rounded-xl border px-4 py-3 text-sm ${skins[tone] ?? skins.danger}`}>
      {title && <p className="font-semibold">{title}</p>}
      {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
    </div>
  );
}
