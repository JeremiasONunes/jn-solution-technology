import { Check, ChevronRight, MessageSquarePlus, X } from "lucide-react";
import { orderStatus, orderStatusActions } from "../../models";
import { orderedNextStatuses } from "../../services/orders";
import { Badge, Card } from "../ui/primitives";

/**
 * Mudança de status em um clique.
 *
 * Os próximos passos possíveis ficam visíveis como botões de ação, em vez de
 * escondidos atrás de um diálogo: na operação do dia a dia, avançar a ordem é
 * o gesto mais repetido do painel. O diálogo continua ali para quando a
 * mudança precisa de uma observação escrita.
 */
export default function StatusFlow({ order, busy, onAdvance, onOpenDialog }) {
  const current = orderStatus[order.status];
  const options = orderedNextStatuses(order.status);

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
        <div className="shrink-0">
          <p className="text-xs font-medium text-slate-500">Status atual</p>
          <div className="mt-1">
            <Badge tone={current?.tone}>{current?.label ?? order.status}</Badge>
          </div>
        </div>

        {options.length === 0 ? (
          <p className="text-sm text-slate-600">
            A ordem está {current?.label.toLowerCase()} — fim do fluxo de atendimento.
          </p>
        ) : (
          <>
            <ChevronRight className="hidden size-4 shrink-0 text-slate-300 sm:block" aria-hidden="true" />
            <div className="flex flex-wrap items-center gap-2">
              {options.map((option, index) => {
                const label = orderStatusActions[option.value] ?? option.label;
                const cancelling = option.value === "cancelada";
                const primary = index === 0 && !cancelling;

                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onAdvance(option.value)}
                    disabled={busy}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
                      primary
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25 hover:bg-blue-700"
                        : cancelling
                          ? "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                          : "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                    }`}
                  >
                    {primary && <Check className="size-4" aria-hidden="true" />}
                    {cancelling && <X className="size-4" aria-hidden="true" />}
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenDialog}
              disabled={busy}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50 disabled:opacity-60"
            >
              <MessageSquarePlus className="size-4" aria-hidden="true" />
              Mudar com observação
            </button>
          </>
        )}
      </div>
    </Card>
  );
}
