import { Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { formatCurrency } from "../../lib/format";
import { Alert, Spinner } from "../ui/primitives";
import { TextareaField } from "../ui/form";

/**
 * Cancelamento de venda.
 *
 * Pede o motivo porque o cancelamento desfaz duas coisas de uma vez — o
 * dinheiro no caixa e a saída do estoque — e seis meses depois ninguém lembra
 * por que aquela venda sumiu do faturamento.
 */
export default function CancelSaleDialog({ sale, open, busy = false, onConfirm, onClose }) {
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
      aria-labelledby="cancel-sale-title"
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      {open && sale && <Body sale={sale} busy={busy} onConfirm={onConfirm} onClose={onClose} />}
    </dialog>
  );
}

function Body({ sale, busy, onConfirm, onClose }) {
  const [reason, setReason] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onConfirm(reason);
      }}
    >
      <div className="flex items-start gap-3 border-b border-slate-200/80 px-6 py-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600">
          <Undo2 className="size-5" aria-hidden="true" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <h2 id="cancel-sale-title" className="font-display text-base font-bold text-slate-900">
            Cancelar venda
          </h2>
          <p className="mt-0.5 truncate text-sm text-slate-600">
            {sale.label} · {formatCurrency(sale.totals.total)}
          </p>
        </div>
      </div>

      <div className="space-y-4 px-6 py-5">
        <Alert tone="warning" title="O que o cancelamento faz">
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>devolve {sale.totals.units} {sale.totals.units === 1 ? "item" : "itens"} ao estoque</li>
            <li>apaga a entrada de {formatCurrency(sale.totals.total)} do caixa</li>
            <li>mantém a venda no histórico, marcada como cancelada</li>
          </ul>
        </Alert>

        <TextareaField
          label="Motivo"
          rows={3}
          autoFocus
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Desistência do cliente, erro no lançamento, troca…"
          hint="Opcional, mas fica guardado junto com a venda."
        />
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200/80 px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}
        >
          Voltar
        </button>
        <button
          type="submit"
          disabled={busy}
          className={buttonClass({ variant: "danger", size: "sm", className: "disabled:opacity-60" })}
        >
          {busy && <Spinner className="size-4" />}
          Cancelar a venda
        </button>
      </div>
    </form>
  );
}
