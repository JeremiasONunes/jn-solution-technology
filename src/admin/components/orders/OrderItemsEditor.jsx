import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { formatCurrency, parseDecimal } from "../../lib/format";
import { servicePriceLabel } from "../../services/serviceCatalog";
import { Alert } from "../ui/primitives";

/**
 * Linhas de serviços ou de produtos de uma ordem.
 *
 * O valor vem do catálogo mas fica editável: negociação acontece, e travar o
 * preço obrigaria a alterar a tabela só para fechar um atendimento. O que o
 * catálogo garante é o ponto de partida e o nome registrado na ordem.
 */

const config = {
  services: {
    key: "serviceId",
    single: "serviço",
    plural: "serviços",
    priceField: "price",
    addLabel: "Adicionar serviço",
    pickLabel: "Escolher serviço do catálogo",
    empty: "Nenhum serviço nesta ordem.",
  },
  products: {
    key: "productId",
    single: "produto",
    plural: "produtos",
    priceField: "salePrice",
    addLabel: "Adicionar produto",
    pickLabel: "Escolher produto do catálogo",
    empty: "Nenhum produto nesta ordem.",
  },
};

export default function OrderItemsEditor({ kind, catalog, items, onChange, error }) {
  const cfg = config[kind];
  const [picked, setPicked] = useState("");

  const byId = new Map(catalog.map((entry) => [entry.id, entry]));
  const subtotal = items.reduce(
    (sum, item) => sum + parseDecimal(item.price) * (Number(item.qty) || 0),
    0,
  );

  function add() {
    const entry = byId.get(picked);
    if (!entry) return;

    const index = items.findIndex((item) => item[cfg.key] === entry.id);
    if (index >= 0) {
      // Item repetido soma na quantidade em vez de criar uma segunda linha.
      const next = [...items];
      next[index] = { ...next[index], qty: (Number(next[index].qty) || 0) + 1 };
      onChange(next);
    } else {
      onChange([
        ...items,
        { [cfg.key]: entry.id, name: entry.name, price: entry[cfg.priceField] ?? 0, qty: 1 },
      ]);
    }
    setPicked("");
  }

  const patch = (index, changes) => {
    const next = [...items];
    next[index] = { ...next[index], ...changes };
    onChange(next);
  };

  const remove = (index) => onChange(items.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1">
          <label htmlFor={`pick-${kind}`} className="mb-1.5 block text-sm font-medium text-slate-700">
            {cfg.pickLabel}
          </label>
          <select
            id={`pick-${kind}`}
            value={picked}
            onChange={(event) => setPicked(event.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-[15px] text-slate-900 shadow-sm shadow-slate-900/5 focus:outline-none focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
          >
            <option value="">Selecione…</option>
            {catalog.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.name}
                {kind === "services"
                  ? ` — ${servicePriceLabel(entry)}`
                  : ` — ${formatCurrency(entry.salePrice)} (${entry.stock} em estoque)`}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={add}
          disabled={!picked}
          className="inline-flex h-[46px] items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:opacity-50"
        >
          <Plus className="size-4" aria-hidden="true" />
          {cfg.addLabel}
        </button>
      </div>

      {catalog.length === 0 && (
        <Alert tone="warning">
          <p>
            Nenhum {cfg.single} ativo no catálogo. Cadastre ou reative um {cfg.single} para poder
            adicioná-lo à ordem.
          </p>
        </Alert>
      )}

      {error && (
        <Alert>
          <p>{error}</p>
        </Alert>
      )}

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
          {cfg.empty}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-semibold">Item</th>
                <th scope="col" className="w-24 px-3 py-2.5 font-semibold">Qtd.</th>
                <th scope="col" className="w-36 px-3 py-2.5 font-semibold">Valor unitário</th>
                <th scope="col" className="w-32 px-4 py-2.5 text-right font-semibold">Total</th>
                <th scope="col" className="w-12 px-2 py-2.5">
                  <span className="sr-only">Remover</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {items.map((item, index) => {
                const source = byId.get(item[cfg.key]);
                const qty = Number(item.qty) || 0;
                const unit = parseDecimal(item.price);
                const short = kind === "products" && source && qty > (Number(source.stock) || 0);

                return (
                  <tr key={`${item[cfg.key]}-${index}`} className="align-top">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      {!source && (
                        <p className="mt-0.5 text-xs text-amber-700">
                          Não está mais no catálogo ativo — o registro da ordem é preservado.
                        </p>
                      )}
                      {short && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-amber-700">
                          <TriangleAlert className="size-3.5" aria-hidden="true" />
                          Estoque atual: {source.stock}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="text"
                        inputMode="numeric"
                        aria-label={`Quantidade de ${item.name}`}
                        value={item.qty}
                        onChange={(event) =>
                          patch(index, { qty: event.target.value.replace(/\D/g, "") })
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm tabular-nums focus:outline-none focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <input
                        type="text"
                        inputMode="decimal"
                        aria-label={`Valor unitário de ${item.name}`}
                        value={item.price}
                        onChange={(event) => patch(index, { price: event.target.value })}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm tabular-nums focus:outline-none focus-visible:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-200"
                      />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(unit * qty)}
                    </td>
                    <td className="px-2 py-3">
                      <button
                        type="button"
                        onClick={() => remove(index)}
                        aria-label={`Remover ${item.name}`}
                        className="grid size-8 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t border-slate-200 bg-slate-50">
              <tr>
                <td colSpan={3} className="px-4 py-2.5 text-sm font-medium text-slate-600">
                  Subtotal de {cfg.plural}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(subtotal)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
