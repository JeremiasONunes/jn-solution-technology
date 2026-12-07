import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { orderStatus } from "../../models";
import { orderedNextStatuses } from "../../services/orders";
import { Alert, Badge, Spinner } from "../ui/primitives";

/**
 * Mudança de status com registro no histórico.
 *
 * Só oferece os status para onde a ordem pode ir a partir de onde está — a
 * lista vem do fluxo definido no domínio, não de uma lista fixa na tela.
 */
export default function StatusDialog({ order, open, busy = false, preselect, onConfirm, onClose }) {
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
        if (!busy) onClose();
      }}
      aria-labelledby="status-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      {open && order && (
        <Change order={order} busy={busy} preselect={preselect} onConfirm={onConfirm} onClose={onClose} />
      )}
    </dialog>
  );
}

function Change({ order, busy, preselect, onConfirm, onClose }) {
  const options = orderedNextStatuses(order.status);
  const [target, setTarget] = useState(
    options.some((option) => option.value === preselect) ? preselect : (options[0]?.value ?? ""),
  );
  const [note, setNote] = useState("");

  const current = orderStatus[order.status];
  const chosen = orderStatus[target];

  function submit(event) {
    event.preventDefault();
    if (!target) return;
    onConfirm(target, note);
  }

  return (
    <form onSubmit={submit}>
      <div className="border-b border-slate-200/80 px-6 py-5">
        <h2 id="status-title" className="font-display text-base font-bold text-slate-900">
          Mudar status da ordem
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <Badge tone={current?.tone}>{current?.label}</Badge>
          {chosen && (
            <>
              <ArrowRight className="size-4 text-slate-400" aria-hidden="true" />
              <Badge tone={chosen.tone}>{chosen.label}</Badge>
            </>
          )}
        </p>
      </div>

      <div className="space-y-4 px-6 py-5">
        {options.length === 0 ? (
          <Alert tone="info" title="Fim do fluxo">
            <p>
              A ordem está {current?.label.toLowerCase()} e não tem próximo status. Para registrar um
              novo atendimento, abra uma nova ordem.
            </p>
          </Alert>
        ) : (
          <>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium text-slate-700">Novo status</legend>
              <div className="space-y-2">
                {options.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors ${
                      target === option.value
                        ? "border-blue-400 bg-blue-50 ring-1 ring-blue-200"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="status"
                      value={option.value}
                      checked={target === option.value}
                      onChange={() => setTarget(option.value)}
                      className="size-4 accent-blue-600"
                    />
                    <span className="font-medium text-slate-900">{option.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div>
              <label htmlFor="status-note" className="mb-1.5 block text-sm font-medium text-slate-700">
                Observação
              </label>
              <textarea
                id="status-note"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="O que motivou a mudança. Fica no histórico da ordem."
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 shadow-sm shadow-slate-900/5 placeholder:text-slate-400 focus:outline-none focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
              />
            </div>
          </>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200/80 px-6 py-4">
        <button type="button" onClick={onClose} disabled={busy}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}>
          {options.length === 0 ? "Fechar" : "Cancelar"}
        </button>
        {options.length > 0 && (
          <button type="submit" disabled={busy || !target}
            className={buttonClass({ size: "sm", className: "disabled:opacity-60 disabled:hover:translate-y-0" })}>
            {busy && <Spinner className="size-4 border-white/40 border-t-white" />}
            Registrar mudança
          </button>
        )}
      </div>
    </form>
  );
}
