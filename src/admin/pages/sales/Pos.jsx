import {
  Minus, Plus, Search, ShoppingCart, Trash2, TriangleAlert, X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import { Alert, Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader, Spinner } from "../../components/ui/primitives";
import { Field, SelectField, TextareaField } from "../../components/ui/form";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, parseDecimal } from "../../lib/format";
import { paymentMethods } from "../../models";
import { today } from "../../services/cash";
import { createSale, emptySale, loadPosOptions, saleTotals, stockWarning } from "../../services/sales";
import { loadSettings } from "../../services/settings";

async function loadPos() {
  const [options, settings] = await Promise.all([loadPosOptions(), loadSettings()]);
  return { options, method: settings.preferences.defaultPaymentMethod };
}

/**
 * PDV: venda de produto no balcão.
 *
 * Duas colunas: o catálogo à esquerda, a venda à direita. O saldo de cada
 * produto fica visível no momento de escolher, e a conferência do estoque
 * acontece de novo no serviço antes de gravar — a tela orienta, o serviço
 * decide.
 */
export default function Pos() {
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(loadPos);

  const [term, setTerm] = useState("");
  const [items, setItems] = useState([]);
  const [clientId, setClientId] = useState("");
  const [method, setMethod] = useState(null);
  const [date, setDate] = useState(() => today());
  const [discount, setDiscount] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const products = useMemo(() => data?.options.products ?? [], [data]);
  const clients = useMemo(() => data?.options.clients ?? [], [data]);
  // A preferência é o valor inicial; depois quem manda é a escolha da tela.
  const chosenMethod = method ?? data?.method ?? "dinheiro";

  const found = useMemo(() => {
    const text = term.trim().toLowerCase();
    if (!text) return products;
    return products.filter((row) =>
      [row.name, row.sku, row.category].filter(Boolean).join(" ").toLowerCase().includes(text),
    );
  }, [products, term]);

  const totals = saleTotals({ items: items.map((i) => ({ ...i, price: parseDecimal(i.price) })), discount: parseDecimal(discount) });
  const warning = stockWarning(items, products);

  function add(product) {
    setFormError(null);
    setItems((current) => {
      const at = current.findIndex((item) => item.productId === product.id);
      if (at === -1) {
        return [...current, {
          productId: product.id, name: product.name, sku: product.sku,
          price: String(product.price).replace(".", ","), qty: 1,
        }];
      }
      const next = [...current];
      next[at] = { ...next[at], qty: next[at].qty + 1 };
      return next;
    });
  }

  const patch = (index, values) =>
    setItems((current) => current.map((item, i) => (i === index ? { ...item, ...values } : item)));

  const drop = (index) => setItems((current) => current.filter((_, i) => i !== index));

  const stockOf = (productId) => products.find((row) => row.id === productId)?.stock ?? 0;

  async function finish() {
    setFormError(null);
    setSaving(true);
    try {
      const sale = await createSale({
        ...emptySale,
        date, clientId, method: chosenMethod, discount, notes, items,
      });
      toast.success(`Venda registrada. ${formatCurrency(totals.total)} lançados no caixa.`);
      navigate(`/admin/vendas/${sale.id}/comprovante`, { replace: true });
    } catch (failure) {
      setFormError(failure?.message ?? String(failure));
      setSaving(false);
    }
  }

  if (loading) return <Loading label="Abrindo o PDV…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="PDV — venda de balcão"
        description="Para vender produto sem abrir ordem de serviço. A venda baixa o estoque e lança a entrada no caixa."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        <Card>
          <CardHeader
            title="Produtos"
            description="Toque para adicionar. O saldo mostrado é o estoque atual."
            action={
              <span className="text-sm text-slate-600 tabular-nums">
                {found.length} de {products.length}
              </span>
            }
          />

          <div className="border-b border-slate-200/80 px-5 py-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Field
                label="Pesquisar produto"
                type="search"
                autoFocus
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Nome, código ou categoria"
                className="[&_input]:pl-10"
              />
            </div>
          </div>

          {found.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Nenhum produto encontrado"
              description="Ajuste a pesquisa. Produtos inativos não aparecem no PDV."
            />
          ) : (
            <ul className="grid gap-2 p-4 sm:grid-cols-2">
              {found.map((product) => {
                const out = product.stock <= 0;
                const inCart = items.find((item) => item.productId === product.id);
                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      onClick={() => add(product)}
                      disabled={out}
                      className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                        out
                          ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
                          : "border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 flex-1 text-sm font-semibold text-slate-900">{product.name}</p>
                        {inCart && <Badge tone="info">{inCart.qty}</Badge>}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">{product.sku}</p>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-display text-base font-bold text-slate-900 tabular-nums">
                          {formatCurrency(product.price)}
                        </span>
                        <span className={`text-xs tabular-nums ${out ? "font-semibold text-rose-600" : "text-slate-500"}`}>
                          {out ? "sem estoque" : `saldo ${product.stock}`}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="space-y-4 lg:sticky lg:top-20">
          <Card>
            <CardHeader
              title="Venda"
              description={items.length === 0 ? "Nenhum item ainda." : `${totals.units} ${totals.units === 1 ? "item" : "itens"} em ${totals.lines} ${totals.lines === 1 ? "linha" : "linhas"}.`}
              action={items.length > 0 && (
                <button
                  type="button"
                  onClick={() => { setItems([]); setDiscount(""); setFormError(null); }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  Limpar
                </button>
              )}
            />

            {items.length === 0 ? (
              <EmptyState
                icon={ShoppingCart}
                title="Carrinho vazio"
                description="Escolha os produtos ao lado para montar a venda."
              />
            ) : (
              <ul className="divide-y divide-slate-200/80">
                {items.map((item, index) => {
                  const stock = stockOf(item.productId);
                  const over = item.qty > stock;
                  return (
                    <li key={item.productId} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                          <p className="font-mono text-xs text-slate-500">{item.sku}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => drop(index)}
                          aria-label={`Remover ${item.name}`}
                          className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="mt-2 flex items-end gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => patch(index, { qty: Math.max(item.qty - 1, 1) })}
                            aria-label="Diminuir"
                            className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50"
                          >
                            <Minus className="size-3.5" aria-hidden="true" />
                          </button>
                          <span className={`w-8 text-center text-sm font-semibold tabular-nums ${over ? "text-rose-600" : "text-slate-900"}`}>
                            {item.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => patch(index, { qty: item.qty + 1 })}
                            aria-label="Aumentar"
                            className="grid size-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50"
                          >
                            <Plus className="size-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <Field
                          label="Unitário"
                          inputMode="decimal"
                          value={item.price}
                          onChange={(event) => patch(index, { price: event.target.value })}
                          className="flex-1 [&_input]:h-9 [&_input]:py-0 [&_label]:text-xs"
                        />

                        <p className="w-24 pb-2 text-right text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(parseDecimal(item.price) * item.qty)}
                        </p>
                      </div>

                      {over && (
                        <p className="mt-1.5 text-xs font-medium text-rose-600">
                          Saldo em estoque: {stock}.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField
                label="Forma de pagamento"
                value={chosenMethod}
                onChange={(event) => setMethod(event.target.value)}
              >
                {paymentMethods.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </SelectField>

              <Field
                label="Data"
                type="date"
                max={today()}
                value={date}
                onChange={(event) => setDate(event.target.value)}
              />

              <SelectField
                label="Cliente"
                className="sm:col-span-2"
                value={clientId}
                onChange={(event) => setClientId(event.target.value)}
                hint="Opcional. Serve para o comprovante e para o histórico."
              >
                <option value="">Sem identificação</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>{client.name}</option>
                ))}
              </SelectField>

              <Field
                label="Desconto"
                inputMode="decimal"
                value={discount}
                onChange={(event) => setDiscount(event.target.value)}
                placeholder="0,00"
                className="sm:col-span-2"
              />

              <TextareaField
                label="Observações"
                className="sm:col-span-2"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Combinado de desconto, garantia…"
              />
            </div>

            <dl className="mt-5 border-t border-slate-200/80 pt-4">
              <div className="flex items-center justify-between py-1 text-sm">
                <dt className="text-slate-600">Subtotal</dt>
                <dd className="text-slate-900 tabular-nums">{formatCurrency(totals.subtotal)}</dd>
              </div>
              {totals.discount > 0 && (
                <div className="flex items-center justify-between py-1 text-sm">
                  <dt className="text-slate-600">Desconto</dt>
                  <dd className="text-slate-600 tabular-nums">− {formatCurrency(totals.discount)}</dd>
                </div>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3">
                <dt className="font-display text-sm font-bold text-slate-900">Total</dt>
                <dd className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(totals.total)}
                </dd>
              </div>
            </dl>

            {warning && (
              <div className="mt-4">
                <Alert tone="warning" title="Estoque insuficiente">
                  <p>{warning}</p>
                </Alert>
              </div>
            )}

            {formError && (
              <div className="mt-4">
                <Alert title="Não foi possível fechar a venda">
                  <p>{formError}</p>
                </Alert>
              </div>
            )}

            <button
              type="button"
              onClick={finish}
              disabled={saving || items.length === 0 || Boolean(warning) || totals.total <= 0}
              className={buttonClass({
                className: "mt-4 w-full disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0",
              })}
            >
              {saving ? <Spinner className="size-4 border-white/40 border-t-white" /> : <ShoppingCart className="size-4" aria-hidden="true" />}
              {saving ? "Registrando…" : `Fechar venda — ${formatCurrency(totals.total)}`}
            </button>

            {items.length > 0 && totals.total <= 0 && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                Venda sem valor não entra no caixa. Para dar baixa sem cobrar, use a movimentação de
                estoque do produto.
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
