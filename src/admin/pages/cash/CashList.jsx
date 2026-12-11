import {
  ArrowDownCircle, ArrowUpCircle, Clock, Pencil, Plus, Scale,
  Search, Trash2, Wallet, X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SoAdmin from "../../auth/SoAdmin";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { Field, SelectField } from "../../components/ui/form";
import {
  Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader, StatCard,
} from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, formatDate } from "../../lib/format";
import { cashPeriods, cashTypes, paymentMethods } from "../../models";
import {
  cashFilterDefaults, cashPeriodLabel, cashSorts, cashTotals, filterEntries,
  groupByCategory, groupByMethod, listEntriesView, listReceivables, removeEntry, sortEntries,
} from "../../services/cash";

async function loadCash() {
  const [entries, receivables] = await Promise.all([listEntriesView(), listReceivables()]);
  return { entries, receivables };
}

/** Caixa: entradas, saídas, resultado do período e o que falta receber. */
export default function CashList() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(loadCash);

  const [params, setParams] = useSearchParams();
  const term = params.get("q") ?? "";
  const type = params.get("tipo") ?? cashFilterDefaults.type;
  const method = params.get("forma") ?? cashFilterDefaults.method;
  const period = params.get("periodo") ?? cashFilterDefaults.period;
  const sort = params.get("ordem") ?? "data-desc";

  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const all = useMemo(() => data?.entries ?? [], [data]);
  const receivables = useMemo(() => data?.receivables ?? [], [data]);

  const rows = useMemo(
    () => sortEntries(filterEntries(all, { term, type, method, period }), sort),
    [all, term, type, method, period, sort],
  );

  // Os indicadores acompanham o período escolhido, mas não a pesquisa nem o
  // tipo: senão "Entradas" mostraria zero só porque você filtrou por saídas.
  const periodRows = useMemo(() => filterEntries(all, { period }), [all, period]);
  const totals = useMemo(() => cashTotals(periodRows), [periodRows]);
  const income = useMemo(() => groupByCategory(periodRows, "entrada"), [periodRows]);
  const expense = useMemo(() => groupByCategory(periodRows, "saida"), [periodRows]);
  const methods = useMemo(() => groupByMethod(periodRows), [periodRows]);
  const receivableTotal = receivables.reduce((sum, row) => sum + row.balance, 0);

  const filtering = Boolean(term) || type !== "todos" || method !== "todos";
  const clearFilters = () => {
    const next = new URLSearchParams();
    if (period !== cashFilterDefaults.period) next.set("periodo", period);
    setParams(next, { replace: true });
  };

  async function confirmDelete() {
    setBusy(true);
    try {
      await removeEntry(pendingDelete.id);
      toast.success("Lançamento excluído.");
      setPendingDelete(null);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  }

  const periodName = cashPeriodLabel(period).toLowerCase();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Caixa"
        description="Entradas e saídas de dinheiro. Cada lançamento é o que já entrou ou saiu, na data em que aconteceu."
      >
        <SoAdmin>
          <Link to="/admin/caixa/novo" className={buttonClass({ size: "sm" })}>
            <Plus className="size-4" aria-hidden="true" />
            Novo lançamento
          </Link>
        </SoAdmin>
      </PageHeader>

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={ArrowUpCircle} tone="success" label="Entradas" value={formatCurrency(totals.income)}
            hint={periodName} />
          <StatCard icon={ArrowDownCircle} tone="danger" label="Saídas" value={formatCurrency(totals.expense)}
            hint={periodName} />
          <StatCard icon={Scale} tone={totals.result < 0 ? "warning" : "success"} label="Resultado"
            value={formatCurrency(totals.result)}
            hint={totals.result < 0 ? "saídas acima das entradas" : "entradas acima das saídas"} />
          <StatCard icon={Clock} tone={receivableTotal > 0 ? "warning" : "neutral"} label="A receber"
            value={formatCurrency(receivableTotal)}
            hint={receivables.length === 1 ? "1 ordem com saldo" : `${receivables.length} ordens com saldo`} />
        </div>
      )}

      {!loading && !error && receivables.length > 0 && (
        <Card>
          <CardHeader
            title="A receber"
            description="Ordens concluídas ou entregues que ainda têm saldo em aberto."
            action={
              <span className="font-display text-sm font-bold text-amber-700 tabular-nums">
                {formatCurrency(receivableTotal)}
              </span>
            }
          />
          <ul className="divide-y divide-slate-200/80">
            {receivables.map((row) => (
              <li key={row.order.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <Link
                    to={`/admin/ordens/${row.order.id}`}
                    className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                  >
                    <span className="font-mono text-xs text-slate-500">{row.label}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    {row.clientName}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Total {formatCurrency(row.total)}
                    {row.paid > 0 && <> · recebido {formatCurrency(row.paid)}</>}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-sm font-bold text-amber-700 tabular-nums">
                    {formatCurrency(row.balance)}
                  </span>
                  <SoAdmin>
                    <Link
                      to={`/admin/caixa/novo?ordem=${row.order.id}`}
                      className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 text-[13px]" })}
                    >
                      <Wallet className="size-4" aria-hidden="true" />
                      Receber
                    </Link>
                  </SoAdmin>
                </div>
              </li>
            ))}
          </ul>
        </Card>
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
              placeholder="Descrição, categoria, ordem ou cliente"
              className="[&_input]:pl-10"
            />
          </div>

          <SelectField label="Tipo" value={type} onChange={(event) => setParam("tipo", event.target.value, "todos")}>
            <option value="todos">Entradas e saídas</option>
            {Object.values(cashTypes).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Forma" value={method} onChange={(event) => setParam("forma", event.target.value, "todos")}>
            <option value="todos">Todas</option>
            {paymentMethods.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField
            label="Período"
            value={period}
            onChange={(event) => setParam("periodo", event.target.value, cashFilterDefaults.period)}
          >
            {cashPeriods.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Ordenar por" value={sort} onChange={(event) => setParam("ordem", event.target.value, "data-desc")}>
            {cashSorts.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
          <p className="text-sm text-slate-600">
            {loading ? "Carregando…" : (
              <>
                <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span>
                {rows.length === 1 ? " lançamento" : " lançamentos"}
                {filtering && <> de {periodRows.length} no período</>}
                {rows.length > 0 && (
                  <> · resultado {formatCurrency(cashTotals(rows).result)}</>
                )}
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
        {loading && <Loading label="Carregando o caixa…" />}
        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon={filtering ? Search : Wallet}
            title={filtering ? "Nenhum lançamento encontrado" : `Nenhum lançamento ${periodName}`}
            description={filtering
              ? "Ajuste a pesquisa ou limpe os filtros para ver todos os lançamentos."
              : "Registre a primeira entrada ou saída, ou escolha um período mais amplo."}
            action={filtering ? (
              <button type="button" onClick={clearFilters} className={buttonClass({ variant: "secondary", size: "sm" })}>
                Limpar filtros
              </button>
            ) : (
              <SoAdmin>
                <Link to="/admin/caixa/novo" className={buttonClass({ size: "sm" })}>
                  <Plus className="size-4" aria-hidden="true" />
                  Novo lançamento
                </Link>
              </SoAdmin>
            )}
          />
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/80 text-xs tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Data</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Lançamento</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Categoria</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Forma</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Valor</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {rows.map((row) => {
                    const kind = cashTypes[row.type];
                    const out = row.type === "saida";
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3 whitespace-nowrap text-slate-700 tabular-nums">
                          {formatDate(row.date)}
                        </td>
                        <td className="max-w-80 px-5 py-3">
                          <p className="truncate text-slate-900">{row.description}</p>
                          <Origin row={row} />
                        </td>
                        <td className="max-w-48 px-5 py-3">
                          <p className="truncate text-slate-700">{row.category}</p>
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap text-slate-600">
                          {paymentMethods.find((m) => m.value === row.method)?.label ?? row.method}
                        </td>
                        <td className={`px-5 py-3 text-right font-semibold whitespace-nowrap tabular-nums ${
                          out ? "text-rose-700" : "text-emerald-700"
                        }`}>
                          {out ? "−" : "+"} {formatCurrency(row.amount)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Badge tone={kind?.tone} className="mr-1 hidden xl:inline-flex">
                              {kind?.label}
                            </Badge>
                            <SoAdmin>
                              <Link to={`/admin/caixa/${row.id}/editar`} aria-label={`Editar ${row.description}`}
                                className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                                <Pencil className="size-4" aria-hidden="true" />
                              </Link>
                            </SoAdmin>
                            <SoAdmin>
                              <button type="button" onClick={() => setPendingDelete(row)}
                                aria-label={`Excluir ${row.description}`}
                                className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                                <Trash2 className="size-4" aria-hidden="true" />
                              </button>
                            </SoAdmin>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-200/70 lg:hidden">
              {rows.map((row) => {
                const kind = cashTypes[row.type];
                const out = row.type === "saida";
                return (
                  <li key={row.id} className="px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-display font-bold text-slate-900">{row.description}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {row.category}
                          <span className="mx-1.5 text-slate-300">·</span>
                          {paymentMethods.find((m) => m.value === row.method)?.label}
                        </p>
                      </div>
                      <Badge tone={kind?.tone}>{kind?.label}</Badge>
                    </div>

                    <div className="mt-2">
                      <Origin row={row} />
                    </div>

                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Data</dt>
                        <dd className="text-slate-800 tabular-nums">{formatDate(row.date)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Valor</dt>
                        <dd className={`font-semibold tabular-nums ${out ? "text-rose-700" : "text-emerald-700"}`}>
                          {out ? "−" : "+"} {formatCurrency(row.amount)}
                        </dd>
                      </div>
                    </dl>

                    <SoAdmin>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Link to={`/admin/caixa/${row.id}/editar`}
                          className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}>
                          <Pencil className="size-4" aria-hidden="true" />
                          Editar
                        </Link>
                        <button type="button" onClick={() => setPendingDelete(row)}
                          aria-label={`Excluir ${row.description}`}
                          className="grid size-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    </SoAdmin>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      {!loading && !error && periodRows.length > 0 && (
        <div className="grid gap-4 xl:grid-cols-3">
          <Breakdown title="Entradas por categoria" rows={income} total={totals.income} tone="emerald" />
          <Breakdown title="Saídas por categoria" rows={expense} total={totals.expense} tone="rose" />
          <Card>
            <CardHeader title="Entradas por forma" description="O que conferir em cada meio de recebimento." />
            {methods.length === 0 ? (
              <EmptyState icon={Wallet} title="Nenhuma entrada no período" />
            ) : (
              <ul className="divide-y divide-slate-200/80">
                {methods.map((row) => (
                  <li key={row.value} className="flex items-center justify-between gap-3 px-5 py-3">
                    <span className="text-sm text-slate-700">{row.label}</span>
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(row.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        busy={busy}
        title="Excluir lançamento"
        description={pendingDelete
          ? `"${pendingDelete.description}" de ${formatCurrency(pendingDelete.amount)} será removido do caixa.${
              pendingDelete.orderLabel
                ? ` O saldo da ${pendingDelete.orderLabel} volta a ficar em aberto.`
                : ""
            }`
          : ""}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

/**
 * De onde o lançamento veio.
 *
 * No máximo um vínculo vem preenchido, então a ordem dos testes não importa —
 * o que importa é dar o caminho de volta para o registro que originou o
 * dinheiro, em vez de deixar o lançamento solto na lista.
 */
function Origin({ row }) {
  if (row.orderLabel) {
    return (
      <Link
        to={`/admin/ordens/${row.orderId}`}
        className="mt-0.5 block truncate text-xs text-blue-700 hover:text-blue-800"
      >
        <span className="font-mono">{row.orderLabel}</span>
        {row.clientName && <> · {row.clientName}</>}
      </Link>
    );
  }

  if (row.saleId) {
    return (
      <Link
        to={`/admin/vendas/${row.saleId}/comprovante`}
        className="mt-0.5 block truncate text-xs text-blue-700 hover:text-blue-800"
      >
        Comprovante da venda
      </Link>
    );
  }

  if (row.productId) {
    return (
      <Link
        to={`/admin/produtos/${row.productId}`}
        className="mt-0.5 block truncate text-xs text-blue-700 hover:text-blue-800"
      >
        {row.productName ?? "Produto do estoque"}
      </Link>
    );
  }

  return null;
}

/** Quanto cada categoria pesa no período, com a barra proporcional ao total. */
function Breakdown({ title, rows, total, tone }) {
  const bar = tone === "rose" ? "bg-rose-400" : "bg-emerald-400";
  return (
    <Card>
      <CardHeader title={title} description={`${formatCurrency(total)} no período.`} />
      {rows.length === 0 ? (
        <EmptyState icon={Scale} title="Nada no período" />
      ) : (
        <ul className="space-y-3 px-5 py-4">
          {rows.map((row) => (
            <li key={row.category}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-slate-700">{row.category}</span>
                <span className="font-display font-bold whitespace-nowrap text-slate-900 tabular-nums">
                  {formatCurrency(row.amount)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${bar}`}
                  style={{ width: `${total > 0 ? (row.amount / total) * 100 : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
