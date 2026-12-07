import { useId } from "react";

/**
 * Campos de formulário. Cada um recebe `error` e cuida sozinho de ligar
 * rótulo, controle e mensagem via aria — nenhuma tela precisa repetir isso.
 */

const control =
  "w-full rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-slate-900 shadow-sm shadow-slate-900/5 " +
  "transition-colors placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 " +
  "disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

const tone = (error) =>
  error
    ? "border-rose-300 focus-visible:border-rose-400 focus-visible:ring-rose-200"
    : "border-slate-200 focus-visible:border-blue-400 focus-visible:ring-blue-200";

function Wrapper({ id, label, error, hint, required, className = "", children }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-600" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">{hint}</p>
      )}
    </div>
  );
}

export function Field({ label, error, hint, required, className, ...rest }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${control} ${tone(error)}`}
        {...rest}
      />
    </Wrapper>
  );
}

export function SelectField({ label, error, hint, required, className, children, ...rest }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${control} ${tone(error)}`}
        {...rest}
      >
        {children}
      </select>
    </Wrapper>
  );
}

export function TextareaField({ label, error, hint, required, className, rows = 4, ...rest }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={`${control} ${tone(error)} resize-y`}
        {...rest}
      />
    </Wrapper>
  );
}

/** Agrupa campos relacionados dentro de um formulário longo. */
export function FormSection({ title, description, children }) {
  return (
    <fieldset className="border-t border-slate-200/80 pt-6 first:border-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div className="mb-4">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

/** Opção de liga/desliga. O rótulo é clicável e a dica fica alinhada ao texto. */
export function CheckboxField({ label, hint, className = "", ...rest }) {
  const id = useId();
  return (
    <div className={className}>
      <div className="flex items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="mt-0.5 size-4 shrink-0 accent-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
          {...rest}
        />
        <label htmlFor={id} className="text-sm font-medium text-slate-700">
          {label}
        </label>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 ml-[26px] text-xs text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}
