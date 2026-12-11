import { Boxes, Eye, Package, PackageX, Pencil, Plus, Search, Trash2, TriangleAlert, Wallet, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import StockDialog from "../../components/products/StockDialog";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { Field, SelectField } from "../../components/ui/form";
import { Badge, Card, EmptyState, ErrorState, Loading, PageHeader, StatCard } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency } from "../../lib/format";
import SoAdmin from "../../auth/SoAdmin";
import { recordStatus, stockLevels } from "../../models";
import {
  adjustStock, filterProducts, listProducts, productCategoryOptions, productSorts,
  productStats, removeProduct, sortProducts, stockLevel,
} from "../../services/products";

/** Catálogo de produtos, com situação de estoque e movimentação. */
export default function ProductsList() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listProducts);

  const [params, setParams] = useSearchParams();
  const term = params.get("q") ?? "";
  const category = params.get("categoria") ?? "todas";
  const status = params.get("situacao") ?? "todos";
  const stock = params.get("estoque") ?? "todos";
  const order = params.get("ordem") ?? "nome";

  const [pendingDelete, setPendingDelete] = useState(null);
  const [moving, setMoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const all = useMemo(() => data ?? [], [data]);
  const categories = useMemo(() => productCategoryOptions(all), [all]);
  const stats = useMemo(() => productStats(all), [all]);
  const rows = useMemo(
    () => sortProducts(filterProducts(all, { term, category, status, stock }), order),
    [all, term, category, status, stock, order],
  );

  const filtering = Boolean(term) || category !== "todas" || status !== "todos" || stock !== "todos";
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true });

  async function confirmDelete() {
    setBusy(true);
    try {
      await removeProduct(pendingDelete.id);
      toast.success(`Produto ${pendingDelete.name} excluído.`);
      setPendingDelete(null);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setPendingDelete(null);
    } finally {
      setBusy(false);
    }
  }

  async function confirmMovement(payload) {
    setBusy(true);
    try {
      const saved = await adjustStock(moving.id, payload);
      toast.success(`Estoque de ${saved.name} atualizado para ${saved.stock}.`);
      setMoving(null);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos"
        description="Catálogo de peças e insumos, com controle de estoque e alerta de estoque mínimo."
      >
        <Link to="/admin/produtos/novo" className={buttonClass({ size: "sm" })}>
          <Plus className="size-4" aria-hidden="true" />
          Novo produto
        </Link>
      </PageHeader>

      {!loading && !error && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Package} label="Produtos ativos" value={stats.active}
            hint={`${stats.total} no catálogo · ${stats.units} unidades`} tone="info" />
          <StatCard icon={TriangleAlert} label="Estoque baixo" value={stats.low}
            hint="No ou abaixo do mínimo" tone={stats.low > 0 ? "warning" : "neutral"} />
          <StatCard icon={PackageX} label="Sem estoque" value={stats.zero}
            hint="Ativos com saldo zerado" tone={stats.zero > 0 ? "danger" : "neutral"} />
          <StatCard icon={Wallet} label="Valor em estoque" value={formatCurrency(stats.costValue)}
            hint={`${formatCurrency(stats.saleValue)} a preço de venda`} tone="success" />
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
              placeholder="Nome, código, marca ou modelo"
              className="[&_input]:pl-10"
            />
          </div>

          <SelectField label="Categoria" value={category} onChange={(event) => setParam("categoria", event.target.value, "todas")}>
            <option value="todas">Todas</option>
            {categories.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </SelectField>

          <SelectField label="Estoque" value={stock} onChange={(event) => setParam("estoque", event.target.value, "todos")}>
            <option value="todos">Todos</option>
            {Object.values(stockLevels).map((level) => (
              <option key={level.value} value={level.value}>{level.label}</option>
            ))}
          </SelectField>

          <SelectField label="Situação" value={status} onChange={(event) => setParam("situacao", event.target.value, "todos")}>
            <option value="todos">Todas</option>
            {Object.values(recordStatus).map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>

          <SelectField label="Ordenar por" value={order} onChange={(event) => setParam("ordem", event.target.value, "nome")}>
            {Object.entries(productSorts).map(([key, sort]) => (
              <option key={key} value={key}>{sort.label}</option>
            ))}
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
          <p className="text-sm text-slate-600">
            {loading ? "Carregando…" : (
              <>
                <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span>
                {rows.length === 1 ? " produto" : " produtos"}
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
        {loading && <Loading label="Carregando produtos…" />}
        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon={filtering ? Search : Package}
            title={filtering ? "Nenhum produto encontrado" : "Catálogo vazio"}
            description={filtering
              ? "Ajuste a pesquisa ou limpe os filtros para ver o catálogo completo."
              : "Cadastre o primeiro produto para usá-lo nas ordens de serviço."}
            action={filtering ? (
              <button type="button" onClick={clearFilters} className={buttonClass({ variant: "secondary", size: "sm" })}>
                Limpar filtros
              </button>
            ) : (
              <Link to="/admin/produtos/novo" className={buttonClass({ size: "sm" })}>
                <Plus className="size-4" aria-hidden="true" />
                Cadastrar produto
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
                    <th scope="col" className="px-5 py-3 font-semibold">Produto</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Categoria</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Venda</th>
                    <th scope="col" className="px-5 py-3 text-center font-semibold">Estoque</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Situação</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {rows.map((row) => {
                    const level = stockLevels[stockLevel(row)];
                    return (
                      <tr key={row.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-3">
                          <Link to={`/admin/produtos/${row.id}`} className="block font-semibold text-slate-900 hover:text-blue-700">
                            {row.name}
                          </Link>
                          <p className="mt-0.5 font-mono text-xs text-slate-500">
                            {row.sku}
                            {row.brand && <span className="font-sans"> · {row.brand}</span>}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-slate-700">{row.category || "—"}</td>
                        <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(row.salePrice)}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className="font-semibold text-slate-900 tabular-nums">{row.stock}</span>
                          <span className="block text-xs text-slate-500 tabular-nums">mín. {row.minStock}</span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone={level?.tone}>{level?.label}</Badge>
                            {row.status === "inativo" && <Badge>Inativo</Badge>}
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button type="button" onClick={() => setMoving(row)}
                              aria-label={`Movimentar estoque de ${row.name}`}
                              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                              <Boxes className="size-4" aria-hidden="true" />
                            </button>
                            <Link to={`/admin/produtos/${row.id}`} aria-label={`Ver ${row.name}`}
                              className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700">
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                            <Link to={`/admin/produtos/${row.id}/editar`} aria-label={`Editar ${row.name}`}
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
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-slate-200/70 lg:hidden">
              {rows.map((row) => {
                const level = stockLevels[stockLevel(row)];
                return (
                  <li key={row.id} className="px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link to={`/admin/produtos/${row.id}`} className="font-display font-bold text-slate-900 hover:text-blue-700">
                          {row.name}
                        </Link>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">{row.sku}</p>
                      </div>
                      <Badge tone={level?.tone}>{level?.label}</Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Venda</dt>
                        <dd className="font-semibold text-slate-900 tabular-nums">{formatCurrency(row.salePrice)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Estoque</dt>
                        <dd className="font-semibold text-slate-900 tabular-nums">{row.stock}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">Mínimo</dt>
                        <dd className="text-slate-700 tabular-nums">{row.minStock}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex items-center gap-2">
                      <button type="button" onClick={() => setMoving(row)}
                        className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}>
                        <Boxes className="size-4" aria-hidden="true" />
                        Estoque
                      </button>
                      <Link to={`/admin/produtos/${row.id}/editar`}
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
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        busy={busy}
        title="Excluir produto"
        description={pendingDelete
          ? `"${pendingDelete.name}" será removido do catálogo. Produtos usados em ordens de serviço não podem ser excluídos — nesse caso, inative o cadastro.`
          : ""}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <StockDialog
        open={Boolean(moving)}
        product={moving}
        busy={busy}
        onConfirm={confirmMovement}
        onClose={() => setMoving(null)}
      />
    </div>
  );
}
