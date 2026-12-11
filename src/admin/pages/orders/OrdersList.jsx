import {
  Check, CheckCircle2, ClipboardList, Eye, FileText, Hourglass, Pencil, Plus,
  Search, Trash2, TriangleAlert, Wallet, X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SoAdmin from "../../auth/SoAdmin";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { Field, SelectField } from "../../components/ui/form";
import { Alert, Badge, Card, EmptyState, ErrorState, Loading, PageHeader, StatCard } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, formatDate } from "../../lib/format";
import {
  attendanceTypes, orderStatus, orderStatusActions, orderStatusGroups, orderStatusList, orderPeriods,
} from "../../models";
import {
  changeOrderStatus, filterOrders, listOrdersView, orderSorts, orderStats,
  primaryNextStatus, removeOrder, sortOrders,
} from "../../services/orders";

/** Ordens de serviço, com filtros por etapa, status, atendimento e período. */
export default function OrdersList() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listOrdersView);

  const [params, setParams] = useSearchParams();
  const term = params.get("q") ?? "";
  const situation = params.get("situacao") ?? "todas";
  const attendance = params.get("atendimento") ?? "todos";
  const period = params.get("periodo") ?? "todos";
  const order = params.get("ordem") ?? "recentes";

  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const all = useMemo(() => data ?? [], [data]);
  const stats = useMemo(() => orderStats(all), [all]);
  const rows = useMemo(
    () => sortOrders(filterOrders(all, { term, situation, attendance, period }), order),
    [all, term, situation, attendance, period, order],
  );

  const filtering =
    Boolean(term) || situation !== "todas" || attendance !== "todos" || period !== "todos";
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });

  /** Avança a ordem para o passo natural, em um clique, direto da listagem. */
  async function advance(row) {
    const next = primaryNextStatus(row.status);
    if (!next) return;
    setBusy(true);
    try {
      await changeOrderStatus(row.id, next.value);
      toast.success(`${row.label}: ${next.label}.`);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await removeOrder(pendingDelete.id);
      toast.success(`${pendingDelete.label} excluída.`);
      setPendingDelete(null);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ordens de serviço"
        description="Abertura, acompanhamento do fluxo de status, itens e valores de cada atendimento."
      >
        <Link to="/admin/ordens/nova" className={buttonClass({ size: "sm" })}>
          <Plus className="size-4" aria-hidden="true" />
          Nova ordem
        </Link>
      </PageHeader>

      {!loading && !error && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={ClipboardList} label="Em aberto" value={stats.open}
              hint={`${formatCurrency(stats.openValue)} em atendimento`} tone="info" />
            <StatCard icon={Hourglass} label="Aguardando aprovação" value={stats.aprovacao}
              hint="Orçamento na mão do cliente" tone={stats.aprovacao > 0 ? "warning" : "neutral"} />
            <StatCard icon={CheckCircle2} label="Concluídas" value={stats.concluida}
              hint={`${stats.total} ordens no total`} tone="success" />
            <StatCard icon={Wallet} label="Faturado" value={formatCurrency(stats.revenue)}
              hint={`Ticket médio ${formatCurrency(stats.ticket)}`} tone="success" />
          </div>

          {stats.pendingWithdrawal > 0 && (
            <Alert tone="warning" title="Baixa de estoque pendente">
              <p>
                {stats.pendingWithdrawal}{" "}
                {stats.pendingWithdrawal === 1 ? "ordem concluída tem" : "ordens concluídas têm"} produtos
                sem baixa no estoque. A baixa é feita na ficha de cada ordem.
              </p>
            </Alert>
          )}
        </>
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
              placeholder="Número, cliente, equipamento ou solicitação"
              className="[&_input]:pl-10"
            />
          </div>

          <SelectField label="Situação" value={situation} onChange={(event) => setParam("situacao", event.target.value, "todas")}>
            <option value="todas">Todas</option>
            <optgroup label="Por etapa">
              {orderStatusGroups.map((group) => (
                <option key={group.value} value={`grupo:${group.value}`}>{group.label}</option>
              ))}
            </optgroup>
            <optgroup label="Por status">
              {orderStatusList.map((status) => (
                <option key={status.value} value={`status:${status.value}`}>{status.label}</option>
              ))}
            </optgroup>
          </SelectField>

          <SelectField label="Atendimento" value={attendance} onChange={(event) => setParam("atendimento", event.target.value, "todos")}>
            <option value="todos">Todos</option>
            {attendanceTypes.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Período" value={period} onChange={(event) => setParam("periodo", event.target.value, "todos")}>
            {orderPeriods.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Ordenar por" value={order} onChange={(event) => setParam("ordem", event.target.value, "recentes")}>
            {Object.entries(orderSorts).map(([key, sort]) => (
              <option key={key} value={key}>{sort.label}</option>
            ))}
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
          <p className="text-sm text-slate-600">
            {loading ? "Carregando…" : (
              <>
                <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span>
                {rows.length === 1 ? " ordem" : " ordens"}
                {filtering && <> de {all.length} no total</>}
                {rows.length > 0 && (
                  <> · {formatCurrency(rows.reduce((sum, row) => sum + row.totals.total, 0))}</>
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
        {loading && <Loading label="Carregando ordens…" />}
        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon={filtering ? Search : ClipboardList}
            title={filtering ? "Nenhuma ordem encontrada" : "Nenhuma ordem registrada"}
            description={filtering
              ? "Ajuste a pesquisa ou limpe os filtros para ver todas as ordens."
              : "Abra a primeira ordem de serviço para começar o acompanhamento."}
            action={filtering ? (
              <button type="button" onClick={clearFilters} className={buttonClass({ variant: "secondary", size: "sm" })}>
                Limpar filtros
              </button>
            ) : (
              <Link to="/admin/ordens/nova" className={buttonClass({ size: "sm" })}>
                <Plus className="size-4" aria-hidden="true" />
                Abrir ordem
              </Link>
            )}
          />
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/80 text-xs tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Ordem</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Cliente</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Equipamento</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Total</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {rows.map((row) => {
                    const status = orderStatus[row.status];
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3">
                          <Link to={`/admin/ordens/${row.id}`} className="block font-mono text-xs font-semibold text-slate-900 hover:text-blue-700">
                            {row.label}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500">{formatDate(row.openedAt)}</p>
                        </td>
                        <td className="max-w-48 px-5 py-3">
                          <p className="truncate text-slate-900">{row.clientName}</p>
                          <p className="truncate text-xs text-slate-500">
                            {attendanceTypes.find((t) => t.value === row.attendanceType)?.label}
                          </p>
                        </td>
                        <td className="max-w-56 px-5 py-3">
                          <p className="truncate text-slate-700">{row.equipment?.description || "—"}</p>
                          {row.equipment?.brand && row.equipment.brand !== "—" && (
                            <p className="truncate text-xs text-slate-500">
                              {row.equipment.brand} {row.equipment.model}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={status?.tone}>{status?.label ?? row.status}</Badge>
                            {!row.stockWithdrawn && (row.products ?? []).length > 0 &&
                              (row.status === "concluida" || row.status === "entregue") && (
                                <span title="Baixa de estoque pendente">
                                  <TriangleAlert className="size-4 text-amber-500" aria-label="Baixa de estoque pendente" />
                                </span>
                              )}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(row.totals.total)}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            {primaryNextStatus(row.status) && (
                              <button type="button" onClick={() => advance(row)} disabled={busy}
                                title={orderStatusActions[primaryNextStatus(row.status).value]}
                                aria-label={`${orderStatusActions[primaryNextStatus(row.status).value]} — ${row.label}`}
                                className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50">
                                <Check className="size-4" aria-hidden="true" />
                              </button>
                            )}
                            <Link to={`/admin/ordens/${row.id}/imprimir`} target="_blank" rel="noreferrer"
                              aria-label={`Gerar PDF de ${row.label}`}
                              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                              <FileText className="size-4" aria-hidden="true" />
                            </Link>
                            <Link to={`/admin/ordens/${row.id}`} aria-label={`Ver ${row.label}`}
                              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                            <Link to={`/admin/ordens/${row.id}/editar`} aria-label={`Editar ${row.label}`}
                              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                              <Pencil className="size-4" aria-hidden="true" />
                            </Link>
                            <SoAdmin>
                            <SoAdmin>
                            <button type="button" onClick={() => setPendingDelete(row)}
                              aria-label={`Excluir ${row.label}`}
                              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                              <Trash2 className="size-4" aria-hidden="true" />
                            </button>
                            </SoAdmin>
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
                const status = orderStatus[row.status];
                return (
                  <li key={row.id} className="px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/admin/ordens/${row.id}`} className="font-mono text-xs font-semibold text-slate-900 hover:text-blue-700">
                          {row.label}
                        </Link>
                        <p className="mt-0.5 truncate font-display font-bold text-slate-900">{row.clientName}</p>
                        <p className="truncate text-xs text-slate-500">{row.equipment?.description}</p>
                      </div>
                      <Badge tone={status?.tone}>{status?.label ?? row.status}</Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Abertura</dt>
                        <dd className="text-slate-800 tabular-nums">{formatDate(row.openedAt)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Total</dt>
                        <dd className="font-semibold text-slate-900 tabular-nums">{formatCurrency(row.totals.total)}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {primaryNextStatus(row.status) && (
                        <button type="button" onClick={() => advance(row)} disabled={busy}
                          className={buttonClass({ size: "sm", className: "h-9 w-full text-[13px] disabled:opacity-60" })}>
                          <Check className="size-4" aria-hidden="true" />
                          {orderStatusActions[primaryNextStatus(row.status).value]}
                        </button>
                      )}
                      <Link to={`/admin/ordens/${row.id}`}
                        className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}>
                        <Eye className="size-4" aria-hidden="true" />
                        Ver
                      </Link>
                      <Link to={`/admin/ordens/${row.id}/editar`}
                        className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}>
                        <Pencil className="size-4" aria-hidden="true" />
                        Editar
                      </Link>
                      <button type="button" onClick={() => setPendingDelete(row)}
                        aria-label={`Excluir ${row.label}`}
                        className="grid size-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        busy={busy}
        title="Excluir ordem de serviço"
        description={pendingDelete
          ? `A ${pendingDelete.label} de ${pendingDelete.clientName} será removida com todo o histórico. Ordens concluídas ou entregues não podem ser excluídas — para desfazer uma ordem, cancele-a.`
          : ""}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
