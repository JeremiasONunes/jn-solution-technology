import {
  ArrowLeft, Cake, Calendar, ClipboardList, Mail, MapPin, MessageCircle, Pencil,
  Phone, Plus, ToggleLeft, ToggleRight, Trash2, UserX, Wallet,
} from "lucide-react";
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import NotFound from "../../components/ui/NotFound";
import WhatsAppDialog from "../../components/clients/WhatsAppDialog";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import {
  digits, formatCep, formatCpf, formatCurrency, formatDate, formatDateTime,
  formatOrderNumber, formatPhone,
} from "../../lib/format";
import { attendanceTypes, clientTypes, orderStatus, recordStatus } from "../../models";
import {
  getClient, getClientHistory, isBirthdayToday, removeClient, setClientStatus,
} from "../../services/clients";

/** Ficha completa do cliente, com o histórico de ordens calculado na hora. */
export default function ClientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(async () => {
    const client = await getClient(id);
    if (!client) return { client: null, history: null };
    return { client, history: await getClientHistory(id) };
  }, [id]);

  const { data, loading, error, reload } = useAsync(loader);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading label="Carregando cadastro…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.client) return <NotFound icon={UserX} title="Cliente não encontrado"
      description="O cadastro pode ter sido excluído ou o endereço está incorreto."
      backTo="/admin/clientes" backLabel="Voltar para os clientes" />;

  const { client, history } = data;
  const active = client.status === "ativo";
  const whatsapp = digits(client.whatsapp || client.phone);
  const birthday = isBirthdayToday(client);

  async function toggleStatus() {
    setBusy(true);
    try {
      await setClientStatus(client.id, active ? "inativo" : "ativo");
      toast.success(active ? "Cliente inativado." : "Cliente reativado.");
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
      await removeClient(client.id);
      toast.success(`Cliente ${client.name} excluído.`);
      navigate("/admin/clientes", { replace: true });
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setConfirmingDelete(false);
      setBusy(false);
    }
  }

  const address = [
    [client.street, client.number].filter(Boolean).join(", "),
    client.complement,
    client.district,
    [client.city, client.state].filter(Boolean).join(" / "),
    client.cep ? `CEP ${formatCep(client.cep)}` : "",
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        title={client.name}
        description={client.type === "pj" && client.company ? client.company : undefined}
      >
        <Link to="/admin/clientes" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
        <button
          type="button"
          onClick={toggleStatus}
          disabled={busy}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}
        >
          {active ? <ToggleRight className="size-4" aria-hidden="true" /> : <ToggleLeft className="size-4" aria-hidden="true" />}
          {active ? "Inativar" : "Reativar"}
        </button>
        <Link to={`/admin/clientes/${client.id}/editar`} className={buttonClass({ size: "sm" })}>
          <Pencil className="size-4" aria-hidden="true" />
          Editar
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={recordStatus[client.status]?.tone}>{recordStatus[client.status]?.label}</Badge>
        <Badge tone="info">{clientTypes[client.type]?.label}</Badge>
        {birthday && (
          <Badge tone="warning">
            <Cake className="size-3.5" aria-hidden="true" />
            Aniversário hoje
          </Badge>
        )}
        <span className="text-xs text-slate-500">
          Cadastrado em {formatDate(client.createdAt)}
          {client.updatedAt && ` · atualizado em ${formatDateTime(client.updatedAt)}`}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Dados cadastrais" />
            <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2">
              <Row label="CPF" value={formatCpf(client.cpf)} mono />
              <Row label="Data de nascimento" value={formatDate(client.birthDate)} />
              <Row label="Tipo" value={clientTypes[client.type]?.label} />
              <Row label="Empresa" value={client.company || "—"} />
            </dl>
          </Card>

          <Card>
            <CardHeader
              title="Contato"
              action={
                <button
                  type="button"
                  onClick={() => setMessaging(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[13px] font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                  Enviar WhatsApp
                </button>
              }
            />
            <div className="grid gap-3 px-5 py-5 sm:grid-cols-2">
              <ContactLink
                icon={Phone}
                label="Telefone"
                value={formatPhone(client.phone)}
                href={client.phone ? `tel:+55${digits(client.phone)}` : null}
              />
              <ContactLink
                icon={Mail}
                label="E-mail"
                value={client.email || "—"}
                href={client.email ? `mailto:${client.email}` : null}
              />
              <ContactLink
                icon={Phone}
                label="WhatsApp"
                value={formatPhone(client.whatsapp || client.phone)}
                href={whatsapp ? `https://wa.me/55${whatsapp}` : null}
                external
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Endereço" />
            <div className="px-5 py-5">
              {address.length > 0 ? (
                <p className="flex items-start gap-2.5 text-sm text-slate-700">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>{address.join(" · ")}</span>
                </p>
              ) : (
                <p className="text-sm text-slate-500">Endereço não informado.</p>
              )}
            </div>
          </Card>

          {client.notes && (
            <Card>
              <CardHeader title="Anotações internas" />
              <p className="px-5 py-5 text-sm whitespace-pre-line text-slate-700">{client.notes}</p>
            </Card>
          )}

          <Card className="border-rose-200/80 bg-rose-50/40">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <p className="font-display text-sm font-bold text-slate-900">Excluir cadastro</p>
                <p className="mt-0.5 text-sm text-slate-600">
                  Permanente. Clientes com ordens de serviço não podem ser excluídos — inative no lugar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Excluir
              </button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Atendimento" description="Calculado a partir das ordens vinculadas." />
            <dl className="divide-y divide-slate-200/70">
              <Metric icon={ClipboardList} label="Ordens de serviço" value={history.count} />
              <Metric icon={ClipboardList} label="Em aberto" value={history.openCount} />
              <Metric icon={Wallet} label="Total faturado" value={formatCurrency(history.billed)} />
              <Metric icon={Calendar} label="Última ordem" value={formatDate(history.lastOrderAt)} />
            </dl>
          </Card>

          <Card>
            <CardHeader
              title="Ordens de serviço"
              action={
                <Link
                  to={`/admin/ordens/nova?cliente=${client.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[13px] font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Nova ordem
                </Link>
              }
            />
            {history.orders.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Nenhuma ordem"
                description="Este cliente ainda não tem ordens de serviço registradas."
              />
            ) : (
              <ul className="divide-y divide-slate-200/70">
                {history.orders.map((order) => (
                  <li key={order.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/ordens/${order.id}`}
                          className="block font-mono text-xs font-semibold text-slate-500 hover:text-blue-700"
                        >
                          {formatOrderNumber(order.number, new Date(order.openedAt).getFullYear())}
                        </Link>
                        <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                          {order.equipment?.description || "Sem equipamento informado"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDate(order.openedAt)}
                          {order.attendanceType &&
                            ` · ${attendanceTypes.find((t) => t.value === order.attendanceType)?.label ?? order.attendanceType}`}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <Badge tone={orderStatus[order.status]?.tone}>{orderStatus[order.status]?.label}</Badge>
                        <p className="mt-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                          {formatCurrency(order.totals.total)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        busy={busy}
        title="Excluir cliente"
        description={`O cadastro de ${client.name} será removido definitivamente. Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setConfirmingDelete(false)}
      />

      <WhatsAppDialog
        open={messaging}
        client={client}
        template={birthday ? "aniversario" : "livre"}
        onClose={() => setMessaging(false)}
      />
    </div>
  );
}

function Row({ label, value, mono = false }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`mt-0.5 text-sm text-slate-900 ${mono ? "font-mono tabular-nums" : ""}`}>{value || "—"}</dd>
    </div>
  );
}

function ContactLink({ icon: Icon, label, value, href, external = false }) {
  const content = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-500">
        <Icon className="size-[18px]" aria-hidden="true" strokeWidth={1.75} />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-slate-500">{label}</span>
        <span className="block truncate text-sm font-medium text-slate-900">{value}</span>
      </span>
    </>
  );

  if (!href) {
    return <div className="flex items-center gap-3 rounded-xl px-1 py-1">{content}</div>;
  }

  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
      className="flex items-center gap-3 rounded-xl px-1 py-1 transition-colors hover:bg-slate-50"
    >
      {content}
    </a>
  );
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center justify-between gap-3 px-5 py-3.5">
      <dt className="flex items-center gap-2.5 text-sm text-slate-600">
        <Icon className="size-4 text-slate-400" aria-hidden="true" strokeWidth={1.75} />
        {label}
      </dt>
      <dd className="text-sm font-semibold text-slate-900 tabular-nums">{value}</dd>
    </div>
  );
}
