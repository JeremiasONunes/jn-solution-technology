import {
  ArrowLeft, ClipboardList, Clock, Pencil, ToggleLeft, ToggleRight, Trash2, Wrench,
} from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import NotFound from "../../components/ui/NotFound";
import { Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatCurrency, formatDate, formatDateTime, formatOrderNumber } from "../../lib/format";
import { billingTypes, recordStatus } from "../../models";
import {
  getService, getServiceUsage, removeService, servicePriceLabel, setServiceStatus,
} from "../../services/serviceCatalog";

/** Ficha do serviço: cobrança, valor, tempo estimado e onde já foi prestado. */
export default function ServiceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(async () => {
    const service = await getService(id);
    if (!service) return { service: null, usage: null };
    return { service, usage: await getServiceUsage(id) };
  }, [id]);

  const { data, loading, error, reload } = useAsync(loader);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading label="Carregando serviço…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.service) {
    return (
      <NotFound
        icon={Wrench}
        title="Serviço não encontrado"
        description="O serviço pode ter sido excluído ou o endereço está incorreto."
        backTo="/admin/servicos"
        backLabel="Voltar para os serviços"
      />
    );
  }

  const { service, usage } = data;
  const active = service.status === "ativo";

  async function toggleStatus() {
    setBusy(true);
    try {
      await setServiceStatus(service.id, active ? "inativo" : "ativo");
      toast.success(active ? "Serviço inativado." : "Serviço reativado.");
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
      await removeService(service.id);
      toast.success(`Serviço ${service.name} excluído.`);
      navigate("/admin/servicos", { replace: true });
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setConfirmingDelete(false);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={service.name}>
        <Link to="/admin/servicos" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
        <button type="button" onClick={toggleStatus} disabled={busy}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}>
          {active ? <ToggleRight className="size-4" aria-hidden="true" /> : <ToggleLeft className="size-4" aria-hidden="true" />}
          {active ? "Inativar" : "Reativar"}
        </button>
        <Link to={`/admin/servicos/${service.id}/editar`} className={buttonClass({ size: "sm" })}>
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={recordStatus[service.status]?.tone}>{recordStatus[service.status]?.label}</Badge>
        {service.category && <Badge tone="info">{service.category}</Badge>}
        <span className="text-xs text-slate-500">
          Cadastrado em {formatDate(service.createdAt)}
          {service.updatedAt && ` · atualizado em ${formatDateTime(service.updatedAt)}`}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="O que está incluído" />
            {service.description ? (
              <p className="px-5 py-5 text-sm whitespace-pre-line text-slate-700">{service.description}</p>
            ) : (
              <p className="px-5 py-5 text-sm text-slate-500">Nenhuma descrição cadastrada.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Ordens de serviço" description="Onde este serviço já foi prestado." />
            {usage.orderCount === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Nunca prestado"
                description="Este serviço ainda não entrou em nenhuma ordem de serviço."
              />
            ) : (
              <ul className="divide-y divide-slate-200/70">
                {usage.rows.map(({ order, qty, price }) => (
                  <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/ordens/${order.id}`}
                        className="block font-mono text-xs font-semibold text-slate-500 hover:text-blue-700"
                      >
                        {formatOrderNumber(order.number, new Date(order.openedAt).getFullYear())}
                      </Link>
                      <p className="mt-0.5 truncate text-sm text-slate-700">
                        {order.equipment?.description || "Sem equipamento informado"}
                      </p>
                      <p className="text-xs text-slate-500">{formatDate(order.openedAt)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(qty * price)}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {qty} × {formatCurrency(price)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="border-rose-200/80 bg-rose-50/40">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">Excluir serviço</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  Permanente. Serviços usados em ordens não podem ser excluídos — inative no lugar.
                </p>
              </div>
              <button type="button" onClick={() => setConfirmingDelete(true)} disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60">
                <Trash2 className="size-4" aria-hidden="true" />
                Excluir
              </button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Cobrança" />
            <div className="px-5 py-5">
              <p className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                {servicePriceLabel(service)}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {billingTypes.find((item) => item.value === service.billing)?.label ?? service.billing}
              </p>
              <p className="mt-4 flex items-center gap-2 text-sm text-slate-700">
                <Clock className="size-4 text-slate-400" aria-hidden="true" />
                Tempo estimado: <span className="font-semibold">{service.estimatedTime || "não informado"}</span>
              </p>
            </div>
          </Card>

          <Card>
            <CardHeader title="Desempenho" description="Calculado a partir das ordens." />
            <dl className="divide-y divide-slate-200/70">
              <Metric label="Ordens" value={usage.orderCount} />
              <Metric label="Vezes prestado" value={usage.totalQty} />
              <Metric label="Valor faturado" value={formatCurrency(usage.totalValue)} />
            </dl>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        busy={busy}
        title="Excluir serviço"
        description={`"${service.name}" será removido do catálogo. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="text-sm font-semibold text-slate-900 tabular-nums">{value}</dd>
    </div>
  );
}
