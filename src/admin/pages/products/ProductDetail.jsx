import {
  ArrowLeft, Boxes, ClipboardList, History, PackageX, Pencil,
  ToggleLeft, ToggleRight, Trash2,
} from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SoAdmin from "../../auth/SoAdmin";
import StockDialog from "../../components/products/StockDialog";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import NotFound from "../../components/ui/NotFound";
import { Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, formatDate, formatDateTime, formatOrderNumber } from "../../lib/format";
import { recordStatus, stockLevels, stockMovementTypes } from "../../models";
import { registerPurchase } from "../../services/cash";
import { loadSettings } from "../../services/settings";
import {
  adjustStock, getProduct, getProductUsage, productMargin, removeProduct,
  setProductStatus, stockLevel,
} from "../../services/products";

/** Ficha do produto: valores, saldo, histórico de movimentação e uso em ordens. */
export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(async () => {
    const product = await getProduct(id);
    if (!product) return { product: null, usage: null, method: "pix" };
    const [usage, settings] = await Promise.all([getProductUsage(id), loadSettings()]);
    return { product, usage, method: settings.preferences.defaultPaymentMethod };
  }, [id]);

  const { data, loading, error, reload } = useAsync(loader);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading label="Carregando produto…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.product) {
    return (
      <NotFound
        icon={PackageX}
        title="Produto não encontrado"
        description="O produto pode ter sido excluído ou o endereço está incorreto."
        backTo="/admin/produtos"
        backLabel="Voltar para os produtos"
      />
    );
  }

  const { product, usage } = data;
  const active = product.status === "ativo";
  const level = stockLevels[stockLevel(product)];
  const margin = productMargin(product);
  const log = [...(product.stockLog ?? [])].reverse();

  async function toggleStatus() {
    setBusy(true);
    try {
      await setProductStatus(product.id, active ? "inativo" : "ativo");
      toast.success(active ? "Produto inativado." : "Produto reativado.");
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
    } finally {
      setBusy(false);
    }
  }

  async function confirmMovement(payload) {
    setBusy(true);
    try {
      // Entrada pode vir com a compra: aí a despesa e o estoque andam juntos.
      const result = payload.type === "entrada"
        ? await registerPurchase(product.id, payload)
        : { product: await adjustStock(product.id, payload), entry: null };
      const saved = result.product;
      toast.success(result.entry
        ? `Estoque em ${saved.stock}. Compra de ${formatCurrency(result.entry.amount)} lançada no caixa.`
        : `Estoque atualizado para ${saved.stock}.`);
      setMoving(false);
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
      await removeProduct(product.id);
      toast.success(`Produto ${product.name} excluído.`);
      navigate("/admin/produtos", { replace: true });
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setConfirmingDelete(false);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={product.name} description={product.description || undefined}>
        <Link to="/admin/produtos" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
        <button type="button" onClick={toggleStatus} disabled={busy}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}>
          {active ? <ToggleRight className="size-4" aria-hidden="true" /> : <ToggleLeft className="size-4" aria-hidden="true" />}
          {active ? "Inativar" : "Reativar"}
        </button>
        <Link to={`/admin/produtos/${product.id}/editar`} className={buttonClass({ size: "sm" })}>
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={level?.tone}>{level?.label}</Badge>
        <Badge tone={recordStatus[product.status]?.tone}>{recordStatus[product.status]?.label}</Badge>
        {product.category && <Badge tone="info">{product.category}</Badge>}
        <span className="font-mono text-xs text-slate-500">{product.sku}</span>
        <span className="text-xs text-slate-500">
          Cadastrado em {formatDate(product.createdAt)}
          {product.updatedAt && ` · atualizado em ${formatDateTime(product.updatedAt)}`}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Dados do produto" />
            <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2">
              <Row label="Código" value={product.sku} mono />
              <Row label="Categoria" value={product.category} />
              <Row label="Marca" value={product.brand} />
              <Row label="Modelo" value={product.model} />
            </dl>
            {product.description && (
              <p className="border-t border-slate-200/80 px-5 py-5 text-sm whitespace-pre-line text-slate-700">
                {product.description}
              </p>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Histórico de movimentações"
              description={
                log.length > 0
                  ? "Da mais recente para a mais antiga. Guarda as últimas 30."
                  : undefined
              }
            />
            {log.length === 0 ? (
              <EmptyState
                icon={History}
                title="Sem movimentações registradas"
                description="Entradas, saídas e ajustes de saldo aparecem aqui com data e motivo."
              />
            ) : (
              <ol className="divide-y divide-slate-200/70">
                {log.map((entry, index) => {
                  const kind = stockMovementTypes.find((item) => item.value === entry.type);
                  return (
                    <li key={`${entry.at}-${index}`} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={kind?.tone}>{kind?.label ?? entry.type}</Badge>
                          <span className="text-sm text-slate-700 tabular-nums">
                            {entry.before} → <span className="font-semibold text-slate-900">{entry.after}</span>
                            <span className="ml-1.5 text-xs text-slate-500">
                              ({entry.type === "ajuste" ? "saldo contado" : `${entry.quantity} un.`})
                            </span>
                          </span>
                        </div>
                        {entry.note && <p className="mt-1 text-sm text-slate-600">{entry.note}</p>}
                      </div>
                      <span className="text-xs text-slate-500">{formatDateTime(entry.at)}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          <SoAdmin>
          <Card className="border-rose-200/80 bg-rose-50/40">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">Excluir produto</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  Permanente. Produtos usados em ordens de serviço não podem ser excluídos — inative no lugar.
                </p>
              </div>
              <button type="button" onClick={() => setConfirmingDelete(true)} disabled={busy}
                className={buttonClass({ variant: "danger", size: "sm", className: "disabled:opacity-60" })}>
                <Trash2 className="size-4" aria-hidden="true" />
                Excluir
              </button>
            </div>
          </Card>
          </SoAdmin>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader
              title="Estoque"
              action={
                <button type="button" onClick={() => setMoving(true)} disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[13px] font-semibold text-blue-700 transition-colors hover:bg-blue-100 disabled:opacity-60">
                  <Boxes className="size-4" aria-hidden="true" />
                  Movimentar
                </button>
              }
            />
            <div className="px-5 py-5">
              <p className="font-display text-4xl font-bold text-slate-900 tabular-nums">{product.stock}</p>
              <p className="mt-1 text-sm text-slate-600">
                unidades em estoque · mínimo {product.minStock}
              </p>
              {stockLevel(product) !== "ok" && (
                <p className={`mt-3 rounded-xl px-3 py-2 text-sm font-medium ${
                  stockLevel(product) === "zerado"
                    ? "bg-rose-50 text-rose-800"
                    : "bg-amber-50 text-amber-900"
                }`}>
                  {stockLevel(product) === "zerado"
                    ? "Sem saldo disponível para novas ordens."
                    : "No limite do estoque mínimo — vale repor."}
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Valores" />
            <dl className="divide-y divide-slate-200/70">
              <Metric label="Preço de custo" value={formatCurrency(product.costPrice)} />
              <Metric label="Preço de venda" value={formatCurrency(product.salePrice)} />
              <Metric
                label="Margem"
                value={margin.unknown ? "—" : `${formatCurrency(margin.value)} · ${margin.percent.toFixed(1)}%`}
                tone={margin.negative ? "danger" : margin.unknown ? "neutral" : "success"}
              />
              <Metric label="Valor em estoque" value={formatCurrency((Number(product.stock) || 0) * (Number(product.costPrice) || 0))} />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Uso em ordens" description="Onde este produto já foi aplicado." />
            {usage.orderCount === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Nunca usado"
                description="Este produto ainda não entrou em nenhuma ordem de serviço."
              />
            ) : (
              <>
                <dl className="divide-y divide-slate-200/70">
                  <Metric label="Ordens" value={usage.orderCount} />
                  <Metric label="Unidades aplicadas" value={usage.totalQty} />
                  <Metric label="Valor faturado" value={formatCurrency(usage.totalValue)} />
                </dl>
                <ul className="divide-y divide-slate-200/70 border-t border-slate-200/80">
                  {usage.rows.map(({ order, qty }) => (
                    <li key={order.id} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/ordens/${order.id}`}
                          className="block font-mono text-xs font-semibold text-slate-500 hover:text-blue-700"
                        >
                          {formatOrderNumber(order.number, new Date(order.openedAt).getFullYear())}
                        </Link>
                        <p className="text-xs text-slate-500">{formatDate(order.openedAt)}</p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-slate-900 tabular-nums">
                        {qty} un.
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
        </div>
      </div>

      <StockDialog
        open={moving}
        product={product}
        busy={busy}
        defaultMethod={data.method}
        onConfirm={confirmMovement}
        onClose={() => setMoving(false)}
      />

      <ConfirmDialog
        open={confirmingDelete}
        busy={busy}
        title="Excluir produto"
        description={`"${product.name}" será removido do catálogo. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`mt-0.5 text-sm text-slate-900 ${mono ? "font-mono" : ""}`}>{value || "—"}</dd>
    </div>
  );
}

function Metric({ label, value, tone = "neutral" }) {
  const tones = {
    neutral: "text-slate-900",
    success: "text-emerald-700",
    danger: "text-rose-700",
  };
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className={`text-sm font-semibold tabular-nums ${tones[tone] ?? tones.neutral}`}>{value}</dd>
    </div>
  );
}
