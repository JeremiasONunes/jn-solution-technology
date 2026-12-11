import {
  ArrowLeft, Boxes, ClipboardX, ExternalLink, FileText, MessageCircle,
  Pencil, Phone, Trash2, User, Wallet,
} from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import WhatsAppDialog from "../../components/clients/WhatsAppDialog";
import StatusDialog from "../../components/orders/StatusDialog";
import StatusFlow from "../../components/orders/StatusFlow";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import NotFound from "../../components/ui/NotFound";
import { Alert, Badge, Card, CardHeader, ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, formatDate, formatDateTime, formatPhone } from "../../lib/format";
import { attendanceTypes, orderStatus, paymentMethods } from "../../models";
import SoAdmin from "../../auth/SoAdmin";
import { getOrderPayment } from "../../services/cash";
import {
  changeOrderStatus, getOrderView, removeOrder, withdrawStock,
} from "../../services/orders";

/** Ficha completa da ordem: itens, valores, fluxo de status e histórico. */
export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  // Ordem e recebimento juntos: a ficha mostra os dois lados do mesmo valor.
  const loader = useCallback(
    async () => {
      const [order, payment] = await Promise.all([getOrderView(id), getOrderPayment(id)]);
      return { order, payment };
    },
    [id],
  );
  const { data, loading, error, reload } = useAsync(loader);
  const order = data?.order;
  const payment = data?.payment;

  const [changingStatus, setChangingStatus] = useState(false);
  // Cancelar nunca é de um clique: abre o diálogo já marcado, para ter motivo.
  const [preselect, setPreselect] = useState(undefined);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingWithdrawal, setConfirmingWithdrawal] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading label="Carregando ordem…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!order) {
    return (
      <NotFound
        icon={ClipboardX}
        title="Ordem não encontrada"
        description="A ordem pode ter sido excluída ou o endereço está incorreto."
        backTo="/admin/ordens"
        backLabel="Voltar para as ordens"
      />
    );
  }

  const status = orderStatus[order.status];
  const attendance = attendanceTypes.find((item) => item.value === order.attendanceType);
  const products = order.products ?? [];
  const services = order.services ?? [];
  const history = order.history ?? [];
  const finished = order.status === "concluida" || order.status === "entregue";

  function advance(target) {
    if (target === "cancelada") {
      setPreselect("cancelada");
      setChangingStatus(true);
      return;
    }
    applyStatus(target, "");
  }

  async function applyStatus(target, note) {
    setBusy(true);
    try {
      await changeOrderStatus(order.id, target, note);
      toast.success(`Status alterado para ${orderStatus[target]?.label}.`);
      setChangingStatus(false);
      setPreselect(undefined);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
    } finally {
      setBusy(false);
    }
  }

  async function applyWithdrawal() {
    setBusy(true);
    try {
      await withdrawStock(order.id);
      toast.success("Baixa de estoque registrada.");
      setConfirmingWithdrawal(false);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setConfirmingWithdrawal(false);
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await removeOrder(order.id);
      toast.success(`${order.label} excluída.`);
      navigate("/admin/ordens", { replace: true });
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setConfirmingDelete(false);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={order.label} description={order.equipment?.description || undefined}>
        <Link to="/admin/ordens" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
        <Link to={`/admin/ordens/${order.id}/imprimir`} target="_blank" rel="noreferrer"
          className={buttonClass({ variant: "secondary", size: "sm" })}>
          <FileText className="size-4" aria-hidden="true" />
          Gerar PDF
        </Link>
        <Link to={`/admin/ordens/${order.id}/editar`} className={buttonClass({ size: "sm" })}>
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={status?.tone}>{status?.label ?? order.status}</Badge>
        {attendance && <Badge tone="info">{attendance.label}</Badge>}
        <span className="text-xs text-slate-500">
          Aberta em {formatDateTime(order.openedAt)}
          {order.updatedAt && ` · atualizada em ${formatDateTime(order.updatedAt)}`}
        </span>
      </div>

      <StatusFlow
        order={order}
        busy={busy}
        onAdvance={advance}
        onOpenDialog={() => {
          setPreselect(undefined);
          setChangingStatus(true);
        }}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Equipamento" />
            <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2">
              <Row label="Descrição" value={order.equipment?.description} className="sm:col-span-2" />
              <Row label="Marca" value={order.equipment?.brand} />
              <Row label="Modelo" value={order.equipment?.model} />
              <Row label="Número de série" value={order.equipment?.serial} mono />
            </dl>
          </Card>

          <Card>
            <CardHeader title="Atendimento" />
            <div className="divide-y divide-slate-200/70">
              <Text label="Serviço solicitado" value={order.reportedProblem} />
              <Text label="Diagnóstico técnico" value={order.diagnosis} />
              <Text label="Solução aplicada" value={order.solution} />
              {order.notes && <Text label="Observações internas" value={order.notes} />}
            </div>
          </Card>

          <Card>
            <CardHeader title="Itens da ordem" description="Os totais são calculados a partir destas linhas." />
            <div className="space-y-5 px-5 py-5">
              <ItemTable title="Serviços" items={services} idKey="serviceId" linkBase="/admin/servicos" />
              <ItemTable title="Produtos" items={products} idKey="productId" linkBase="/admin/produtos" />
            </div>
          </Card>

          <Card>
            <CardHeader title="Histórico" description="Da abertura até agora, na ordem em que aconteceu." />
            <ol className="divide-y divide-slate-200/70">
              {history.map((entry, index) => {
                const kind = orderStatus[entry.status];
                const last = index === history.length - 1;
                return (
                  <li key={`${entry.at}-${index}`} className={`flex flex-wrap items-start justify-between gap-3 px-5 py-3.5 ${last ? "bg-blue-50/40" : ""}`}>
                    <div className="min-w-0">
                      <Badge tone={kind?.tone}>{kind?.label ?? entry.status}</Badge>
                      {entry.note && <p className="mt-1.5 text-sm text-slate-700">{entry.note}</p>}
                    </div>
                    <span className="text-xs text-slate-500">{formatDateTime(entry.at)}</span>
                  </li>
                );
              })}
            </ol>
          </Card>

          <SoAdmin>
          <Card className="border-rose-200/80 bg-rose-50/40">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">Excluir ordem</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  {finished
                    ? "Ordens concluídas ou entregues fazem parte do histórico de faturamento e não podem ser excluídas."
                    : "Remove a ordem e todo o histórico. Para desfazer um atendimento que não aconteceu, prefira cancelar."}
                </p>
              </div>
              <button type="button" onClick={() => setConfirmingDelete(true)} disabled={busy || finished}
                className={buttonClass({ variant: "danger", size: "sm", className: "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0" })}>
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
              title="Cliente"
              action={
                order.client && (
                  <button type="button" onClick={() => setMessaging(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100">
                    <MessageCircle className="size-4" aria-hidden="true" />
                    WhatsApp
                  </button>
                )
              }
            />
            <div className="px-5 py-5">
              {order.client ? (
                <>
                  <Link to={`/admin/clientes/${order.client.id}`}
                    className="font-display font-bold text-slate-900 hover:text-blue-700">
                    {order.client.name}
                  </Link>
                  {order.client.company && (
                    <p className="mt-0.5 text-sm text-slate-600">{order.client.company}</p>
                  )}
                  {order.client.phone && (
                    <a href={`tel:+55${order.client.phone}`}
                      className="mt-3 flex items-center gap-2 text-sm text-slate-700 hover:text-blue-700">
                      <Phone className="size-4 text-slate-400" aria-hidden="true" />
                      <span className="tabular-nums">{formatPhone(order.client.phone)}</span>
                    </a>
                  )}
                  <Link to={`/admin/clientes/${order.client.id}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800">
                    <User className="size-4" aria-hidden="true" />
                    Abrir ficha do cliente
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  O cliente desta ordem não está mais cadastrado. O registro da ordem foi preservado.
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Valores" />
            <dl className="px-5 py-5">
              <Line label="Serviços" value={formatCurrency(order.totals.services)} />
              <Line label="Produtos" value={formatCurrency(order.totals.products)} />
              <Line label="Subtotal" value={formatCurrency(order.totals.subtotal)} />
              <Line label="Desconto" value={`− ${formatCurrency(order.totals.discount)}`} muted />
              <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3">
                <dt className="font-display text-sm font-bold text-slate-900">Total</dt>
                <dd className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(order.totals.total)}
                </dd>
              </div>
            </dl>
          </Card>

          {order.totals.total > 0 && payment && (
            <Card className={!payment.settled && finished ? "border-amber-200 bg-amber-50/50" : ""}>
              <CardHeader
                title="Recebimento"
                action={
                  payment.settled
                    ? <Badge tone="success">Recebida</Badge>
                    : payment.partial
                      ? <Badge tone="warning">Parcial</Badge>
                      : <Badge tone="neutral">Em aberto</Badge>
                }
              />
              <div className="px-5 py-5">
                <dl>
                  <Line label="Recebido" value={formatCurrency(payment.paid)} />
                  <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-3">
                    <dt className="font-display text-sm font-bold text-slate-900">Em aberto</dt>
                    <dd className={`font-display text-xl font-bold tabular-nums ${
                      payment.balance > 0 ? "text-amber-700" : "text-emerald-700"
                    }`}>
                      {formatCurrency(payment.balance)}
                    </dd>
                  </div>
                </dl>

                {payment.entries.length > 0 && (
                  <ul className="mt-4 space-y-2 border-t border-slate-200/80 pt-4">
                    {payment.entries.map((entry) => (
                      <li key={entry.id} className="flex items-baseline justify-between gap-3 text-sm">
                        <SoAdmin fallback={
                          <span className="min-w-0 truncate text-slate-700">
                            {formatDate(entry.date)}
                            <span className="mx-1.5 text-slate-300">·</span>
                            {paymentMethods.find((m) => m.value === entry.method)?.label ?? entry.method}
                          </span>
                        }>
                          <Link
                            to={`/admin/caixa/${entry.id}/editar`}
                            className="min-w-0 truncate text-slate-700 hover:text-blue-700"
                          >
                            {formatDate(entry.date)}
                            <span className="mx-1.5 text-slate-300">·</span>
                            {paymentMethods.find((m) => m.value === entry.method)?.label ?? entry.method}
                          </Link>
                        </SoAdmin>
                        <span className="font-semibold whitespace-nowrap text-emerald-700 tabular-nums">
                          {formatCurrency(entry.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {payment.balance > 0 && (
                  <SoAdmin>
                    <Link
                      to={`/admin/caixa/novo?ordem=${order.id}`}
                      className={buttonClass({ size: "sm", className: "mt-4 w-full" })}
                    >
                      <Wallet className="size-4" aria-hidden="true" />
                      Registrar recebimento
                    </Link>
                  </SoAdmin>
                )}
              </div>
            </Card>
          )}

          {products.length > 0 && (
            <Card className={order.stockWithdrawn ? "" : "border-amber-200 bg-amber-50/50"}>
              <CardHeader title="Baixa de estoque" />
              <div className="px-5 py-5">
                {order.stockWithdrawn ? (
                  <p className="text-sm text-slate-700">
                    Baixa registrada em {formatDateTime(order.stockWithdrawnAt)}. As saídas estão no
                    histórico de cada produto.
                  </p>
                ) : (
                  <>
                    <p className="text-sm text-slate-700">
                      Os {products.length === 1 ? "produto desta ordem ainda não saiu" : "produtos desta ordem ainda não saíram"} do
                      estoque. A baixa gera uma saída registrada em cada produto, com o número da ordem
                      na observação, e só pode ser feita uma vez.
                    </p>
                    <button type="button" onClick={() => setConfirmingWithdrawal(true)} disabled={busy}
                      className={buttonClass({ size: "sm", className: "mt-4 disabled:opacity-60" })}>
                      <Boxes className="size-4" aria-hidden="true" />
                      Dar baixa no estoque
                    </button>
                  </>
                )}
              </div>
            </Card>
          )}

          {services.length === 0 && products.length === 0 && (
            <Alert tone="info" title="Ordem sem itens">
              <p>
                Esta ordem ainda não tem serviços nem produtos, então o total é zero. Adicione os itens
                na edição quando o orçamento estiver fechado.
              </p>
            </Alert>
          )}
        </div>
      </div>

      <StatusDialog
        open={changingStatus}
        order={order}
        busy={busy}
        preselect={preselect}
        onConfirm={applyStatus}
        onClose={() => {
          setChangingStatus(false);
          setPreselect(undefined);
        }}
      />

      <ConfirmDialog
        open={confirmingWithdrawal}
        busy={busy}
        title="Dar baixa no estoque"
        description={`Serão registradas saídas de ${products.length} ${products.length === 1 ? "produto" : "produtos"} no estoque, com a ${order.label} na observação. Esta ação não pode ser desfeita automaticamente — para corrigir, faça uma entrada manual.`}
        confirmLabel="Dar baixa"
        onConfirm={applyWithdrawal}
        onCancel={() => setConfirmingWithdrawal(false)}
      />

      <ConfirmDialog
        open={confirmingDelete}
        busy={busy}
        title="Excluir ordem de serviço"
        description={`A ${order.label} de ${order.clientName} será removida com todo o histórico. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />

      <WhatsAppDialog
        open={messaging}
        client={order.client}
        template={finished ? "pronto" : "livre"}
        onClose={() => setMessaging(false)}
      />
    </div>
  );
}

function Row({ label, value, mono = false, className = "" }) {
  return (
    <div className={className}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`mt-0.5 text-sm text-slate-900 ${mono ? "font-mono" : ""}`}>{value || "—"}</dd>
    </div>
  );
}

function Text({ label, value }) {
  return (
    <div className="px-5 py-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-1 text-sm whitespace-pre-line ${value ? "text-slate-800" : "text-slate-400"}`}>
        {value || "Ainda não registrado."}
      </p>
    </div>
  );
}

function Line({ label, value, muted = false }) {
  return (
    <div className="flex items-center justify-between py-1">
      <dt className={`text-sm ${muted ? "text-slate-500" : "text-slate-600"}`}>{label}</dt>
      <dd className={`text-sm tabular-nums ${muted ? "text-slate-500" : "font-medium text-slate-900"}`}>
        {value}
      </dd>
    </div>
  );
}

/** Linhas de itens, em leitura. O nome registrado na ordem é o que vale. */
function ItemTable({ title, items, idKey, linkBase }) {
  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
    0,
  );

  return (
    <div>
      <h3 className="mb-2 font-display text-sm font-bold text-slate-900">{title}</h3>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-center text-sm text-slate-500">
          Nenhum item de {title.toLowerCase()} nesta ordem.
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-slate-200/70">
              {items.map((item, index) => (
                <tr key={`${item[idKey]}-${index}`}>
                  <td className="px-4 py-2.5">
                    <Link to={`${linkBase}/${item[idKey]}`} className="text-slate-900 hover:text-blue-700">
                      {item.name}
                    </Link>
                  </td>
                  <td className="w-24 px-3 py-2.5 text-slate-600 tabular-nums">{item.qty} ×</td>
                  <td className="w-32 px-3 py-2.5 text-slate-600 tabular-nums">{formatCurrency(item.price)}</td>
                  <td className="w-32 px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                    {formatCurrency((Number(item.price) || 0) * (Number(item.qty) || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-slate-200 bg-slate-50">
              <tr>
                <td colSpan={3} className="px-4 py-2.5 text-sm font-medium text-slate-600">Subtotal</td>
                <td className="px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                  {formatCurrency(subtotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
