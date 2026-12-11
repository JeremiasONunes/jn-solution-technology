import {
  FileText, Plus, Receipt, Search, ShoppingCart, Undo2, Wallet, X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SoAdmin from "../../auth/SoAdmin";
import CancelSaleDialog from "../../components/sales/CancelSaleDialog";
import { Field, SelectField } from "../../components/ui/form";
import {
  Badge, Card, EmptyState, ErrorState, Loading, PageHeader, StatCard,
} from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, formatDate } from "../../lib/format";
import { cashPeriods, paymentMethods, saleStatus, saleStatusList } from "../../models";
import { cashPeriodRange } from "../../services/cash";
import {
  cancelSale, filterSales, listSalesView, saleFilterDefaults, saleSorts, saleStats, sortSales,
} from "../../services/sales";

/** Vendas de balcão registradas no PDV, com cancelamento e comprovante. */
export default function SalesList() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listSalesView);

  const [params, setParams] = useSearchParams();
  const term = params.get("q") ?? "";
  const method = params.get("forma") ?? "todos";
  const situation = params.get("situacao") ?? "todas";
  const period = params.get("periodo") ?? saleFilterDefaults.period;
  const sort = params.get("ordem") ?? "recentes";

  const [pendingCancel, setPendingCancel] = useState(null);
  const [busy, setBusy] = useState(false);

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const all = useMemo(() => data ?? [], [data]);
  const range = useMemo(() => cashPeriodRange(period), [period]);
  const periodRows = useMemo(() => filterSales(all, { period }, range), [all, period, range]);
  const rows = useMemo(
    () => sortSales(filterSales(all, { term, method, situation }, range), sort),
    [all, term, method, situation, range, sort],
  );
  const stats = useMemo(() => saleStats(periodRows), [periodRows]);

  const filtering = Boolean(term) || method !== "todos" || situation !== "todas";
  const clearFilters = () => {
    const next = new URLSearchParams();
    if (period !== saleFilterDefaults.period) next.set("periodo", period);
    setParams(next, { replace: true });
  };

  async function confirmCancel(reason) {
    setBusy(true);
    try {
      await cancelSale(pendingCancel.id, reason);
      toast.success(`${pendingCancel.label} cancelada. Estoque devolvido e lançamento removido.`);
      setPendingCancel(null);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setPendingCancel(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Vendas de balcão"
        description="Vendas registradas no PDV. Cada uma baixou o estoque e lançou a entrada no caixa."
      >
        <Link to="/admin/pdv" className={buttonClass({ size: "sm" })}>
          <Plus className="size-4" aria-hidden="true" />
          Nova venda
        </Link>
      </PageHeader>

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={ShoppingCart} tone="info" label="Vendas no período" value={stats.done}
            hint={stats.cancelled > 0 ? `${stats.cancelled} ${stats.cancelled === 1 ? "cancelada" : "canceladas"}` : "nenhuma cancelada"} />
          <StatCard icon={Wallet} tone="success" label="Total vendido" value={formatCurrency(stats.revenue)}
            hint="sem contar as canceladas" />
          <StatCard icon={Receipt} tone="neutral" label="Ticket médio" value={formatCurrency(stats.ticket)} />
          <StatCard icon={FileText} tone="neutral" label="Itens vendidos" value={stats.units} />
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Field
              label="Pesquisar"
              type="search"
              value={term}
              onChange={(event) => setParam("q", event.target.value, "")}
              placeholder="Número, cliente, produto ou código"
              className="[&_input]:pl-10"
            />
          </div>

          <SelectField label="Situação" value={situation} onChange={(event) => setParam("situacao", event.target.value, "todas")}>
            <option value="todas">Todas</option>
            {saleStatusList.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Forma" value={method} onChange={(event) => setParam("forma", event.target.value, "todos")}>
            <option value="todos">Todas</option>
            {paymentMethods.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Período" value={period} onChange={(event) => setParam("periodo", event.target.value, saleFilterDefaults.period)}>
            {cashPeriods.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Ordenar por" value={sort} onChange={(event) => setParam("ordem", event.target.value, "recentes")}>
            {saleSorts.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
          <p className="text-sm text-slate-600">
            {loading ? "Carregando…" : (
              <>
                <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span>
                {rows.length === 1 ? " venda" : " vendas"}
                {filtering && <> de {periodRows.length} no período</>}
              </>
            )}
          </p>
          {filtering && (
            <button type="button" onClick={clearFilters}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50">
              <X className="size-3.5" aria-hidden="true" />
              Limpar filtros
            </button>
          )}
        </div>
      </Card>

      <Card>
        {loading && <Loading label="Carregando vendas…" />}
        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon={filtering ? Search : ShoppingCart}
            title={filtering ? "Nenhuma venda encontrada" : "Nenhuma venda no período"}
            description={filtering
              ? "Ajuste a pesquisa ou limpe os filtros."
              : "Abra o PDV para registrar a primeira venda de balcão, ou escolha um período mais amplo."}
            action={filtering ? (
              <button type="button" onClick={clearFilters} className={buttonClass({ variant: "secondary", size: "sm" })}>
                Limpar filtros
              </button>
            ) : (
              <Link to="/admin/pdv" className={buttonClass({ size: "sm" })}>
                <Plus className="size-4" aria-hidden="true" />
                Abrir o PDV
              </Link>
            )}
          />
        )}

        {!loading && !error && rows.length > 0 && (
          <ul className="divide-y divide-slate-200/70">
            {rows.map((row) => {
              const state = saleStatus[row.status];
              const cancelled = row.status === "cancelada";
              return (
                <li key={row.id} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/admin/vendas/${row.id}/comprovante`}
                          className="font-mono text-xs font-semibold text-slate-900 hover:text-blue-700"
                        >
                          {row.label}
                        </Link>
                        <Badge tone={state?.tone}>{state?.label ?? row.status}</Badge>
                        <span className="text-xs text-slate-500 tabular-nums">{formatDate(row.date)}</span>
                        <span className="text-xs text-slate-500">
                          {paymentMethods.find((m) => m.value === row.method)?.label}
                        </span>
                      </div>

                      <p className="mt-1 font-display font-bold text-slate-900">
                        {row.clientName ?? "Consumidor não identificado"}
                      </p>

                      <p className="mt-0.5 text-sm text-slate-600">
                        {(row.items ?? []).map((item) => `${item.qty}× ${item.name}`).join(" · ")}
                      </p>

                      {cancelled && row.cancelReason && (
                        <p className="mt-1 text-xs text-rose-700">Motivo: {row.cancelReason}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className={`font-display text-lg font-bold tabular-nums ${
                        cancelled ? "text-slate-400 line-through" : "text-slate-900"
                      }`}>
                        {formatCurrency(row.totals.total)}
                      </span>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`/admin/vendas/${row.id}/comprovante`}
                          target="_blank"
                          rel="noreferrer"
                          className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 text-[13px]" })}
                        >
                          <FileText className="size-4" aria-hidden="true" />
                          Comprovante
                        </Link>
                        {!cancelled && (
                          <SoAdmin>
                            <button
                              type="button"
                              onClick={() => setPendingCancel(row)}
                              className={buttonClass({ variant: "danger", size: "sm", className: "h-9 text-[13px]" })}
                            >
                              <Undo2 className="size-4" aria-hidden="true" />
                              Cancelar
                            </button>
                          </SoAdmin>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <CancelSaleDialog
        sale={pendingCancel}
        open={Boolean(pendingCancel)}
        busy={busy}
        onConfirm={confirmCancel}
        onClose={() => setPendingCancel(null)}
      />
    </div>
  );
}
