import { Clock, Eye, FileText, Layers, Pencil, Plus, Search, Trash2, Wallet, Wrench, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SoAdmin from "../../auth/SoAdmin";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { Field, SelectField } from "../../components/ui/form";
import { Badge, Card, EmptyState, ErrorState, Loading, PageHeader, StatCard } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency } from "../../lib/format";
import { billingTypes, recordStatus } from "../../models";
import {
  filterServices, listServices, removeService, serviceCategoryOptions,
  servicePriceLabel, serviceSorts, serviceStats, sortServices,
} from "../../services/serviceCatalog";

export default function ServicesList() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listServices);

  const [params, setParams] = useSearchParams();
  const term = params.get("q") ?? "";
  const category = params.get("categoria") ?? "todas";
  const billing = params.get("cobranca") ?? "todas";
  const status = params.get("situacao") ?? "todos";
  const order = params.get("ordem") ?? "nome";

  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const all = useMemo(() => data ?? [], [data]);
  const categories = useMemo(() => serviceCategoryOptions(all), [all]);
  const stats = useMemo(() => serviceStats(all), [all]);
  const rows = useMemo(
    () => sortServices(filterServices(all, { term, category, billing, status }), order),
    [all, term, category, billing, status, order],
  );

  const filtering = Boolean(term) || category !== "todas" || billing !== "todas" || status !== "todos";
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });

  async function confirmDelete() {
    setBusy(true);
    try {
      await removeService(pendingDelete.id);
      toast.success(`Serviço ${pendingDelete.name} excluído.`);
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
        title="Serviços"
        description="Catálogo dos serviços de TI oferecidos, com forma de cobrança, valor e tempo estimado."
      >
        <Link to="/admin/servicos/novo" className={buttonClass({ size: "sm" })}>
          <Plus className="size-4" aria-hidden="true" />
          Novo serviço
        </Link>
      </PageHeader>

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Wrench} label="Serviços ativos" value={stats.active}
            hint={`${stats.total} no catálogo`} tone="info" />
          <StatCard icon={Layers} label="Categorias" value={stats.categories}
            hint="Entre os serviços ativos" tone="neutral" />
          <StatCard icon={FileText} label="Sob orçamento" value={stats.quoted}
            hint="Valor definido na ordem" tone="warning" />
          <StatCard icon={Wallet} label="Valor médio" value={formatCurrency(stats.averagePrice)}
            hint="Média dos serviços com valor de tabela" tone="success" />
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
              placeholder="Nome, categoria ou descrição"
              className="[&_input]:pl-10"
            />
          </div>

          <SelectField label="Categoria" value={category} onChange={(event) => setParam("categoria", event.target.value, "todas")}>
            <option value="todas">Todas</option>
            {categories.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </SelectField>

          <SelectField label="Cobrança" value={billing} onChange={(event) => setParam("cobranca", event.target.value, "todas")}>
            <option value="todas">Todas</option>
            {billingTypes.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Situação" value={status} onChange={(event) => setParam("situacao", event.target.value, "todos")}>
            <option value="todos">Todas</option>
            {Object.values(recordStatus).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Ordenar por" value={order} onChange={(event) => setParam("ordem", event.target.value, "nome")}>
            {Object.entries(serviceSorts).map(([key, sort]) => (
              <option key={key} value={key}>{sort.label}</option>
            ))}
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
          <p className="text-sm text-slate-600">
            {loading ? "Carregando…" : (
              <>
                <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span>
                {rows.length === 1 ? " serviço" : " serviços"}
                {filtering && <> de {all.length} no total</>}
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
        {loading && <Loading label="Carregando serviços…" />}
        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon={filtering ? Search : Wrench}
            title={filtering ? "Nenhum serviço encontrado" : "Catálogo vazio"}
            description={filtering
              ? "Ajuste a pesquisa ou limpe os filtros para ver o catálogo completo."
              : "Cadastre o primeiro serviço para usá-lo nas ordens de serviço."}
            action={filtering ? (
              <button type="button" onClick={clearFilters} className={buttonClass({ variant: "secondary", size: "sm" })}>
                Limpar filtros
              </button>
            ) : (
              <Link to="/admin/servicos/novo" className={buttonClass({ size: "sm" })}>
                <Plus className="size-4" aria-hidden="true" />
                Cadastrar serviço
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
                    <th scope="col" className="px-5 py-3 font-semibold">Serviço</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Categoria</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Cobrança</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Valor</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Tempo</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Situação</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {rows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="max-w-sm px-5 py-3">
                        <Link to={`/admin/servicos/${row.id}`} className="block font-semibold text-slate-900 hover:text-blue-700">
                          {row.name}
                        </Link>
                        {row.description && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">{row.description}</p>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-700">{row.category || "—"}</td>
                      <td className="px-5 py-3 text-slate-700">
                        {billingTypes.find((item) => item.value === row.billing)?.label ?? row.billing}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {servicePriceLabel(row)}
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="size-3.5 text-slate-400" aria-hidden="true" />
                          {row.estimatedTime || "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={recordStatus[row.status]?.tone}>{recordStatus[row.status]?.label}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/admin/servicos/${row.id}`} aria-label={`Ver ${row.name}`}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                            <Eye className="size-4" aria-hidden="true" />
                          </Link>
                          <Link to={`/admin/servicos/${row.id}/editar`} aria-label={`Editar ${row.name}`}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                            <Pencil className="size-4" aria-hidden="true" />
                          </Link>
                          <SoAdmin>
                          <SoAdmin>
                          <button type="button" onClick={() => setPendingDelete(row)}
                            aria-label={`Excluir ${row.name}`}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                            <Trash2 className="size-4" aria-hidden="true" />
                          </button>
                          </SoAdmin>
                          </SoAdmin>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-200/70 lg:hidden">
              {rows.map((row) => (
                <li key={row.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/admin/servicos/${row.id}`} className="font-display font-bold text-slate-900 hover:text-blue-700">
                        {row.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">{row.category}</p>
                    </div>
                    <Badge tone={recordStatus[row.status]?.tone}>{recordStatus[row.status]?.label}</Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Valor</dt>
                      <dd className="font-semibold text-slate-900 tabular-nums">{servicePriceLabel(row)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Tempo estimado</dt>
                      <dd className="text-slate-700">{row.estimatedTime || "—"}</dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex items-center gap-2">
                    <Link to={`/admin/servicos/${row.id}`}
                      className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}>
                      <Eye className="size-4" aria-hidden="true" />
                      Ver
                    </Link>
                    <Link to={`/admin/servicos/${row.id}/editar`}
                      className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}>
                      <Pencil className="size-4" aria-hidden="true" />
                      Editar
                    </Link>
                    <button type="button" onClick={() => setPendingDelete(row)}
                      aria-label={`Excluir ${row.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        busy={busy}
        title="Excluir serviço"
        description={pendingDelete
          ? `"${pendingDelete.name}" será removido do catálogo. Serviços usados em ordens de serviço não podem ser excluídos — nesse caso, inative o cadastro.`
          : ""}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
