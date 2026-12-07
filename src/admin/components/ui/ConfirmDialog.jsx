import { useEffect, useRef } from "react";
import { Spinner } from "./primitives";

/**
 * Confirmação de ação destrutiva.
 *
 * Usa o <dialog> nativo de propósito: foco preso no diálogo, Esc para fechar
 * e fundo inerte vêm do navegador, sem precisar reimplementar nada disso.
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  busy = false,
  onConfirm,
  onCancel,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      aria-labelledby="confirm-title"
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      <div className="px-6 pt-6">
        <h2 id="confirm-title" className="font-display text-lg font-bold text-slate-900">
          {title}
        </h2>
        {description && <p className="mt-2 text-sm text-slate-600">{description}</p>}
      </div>
      <div className="mt-6 flex justify-end gap-2 border-t border-slate-200/80 px-6 py-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-60"
        >
          {busy && <Spinner className="size-4 border-white/40 border-t-white" />}
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
