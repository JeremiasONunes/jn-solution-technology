import {
  AlertTriangle, ArrowDownCircle, ArrowUpCircle, Cake, CheckCircle2, ClipboardList,
  Clock, Hourglass, Package, Scale, TriangleAlert, Users, Wallet, Wrench,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card, CardHeader, EmptyState, ErrorState, Loading, PageHeader, StatCard } from "../components/ui/primitives";
import { useAsync } from "../hooks/useAsync";
import { formatCurrency, formatDate, formatDateTime, formatMonthName, formatOrderNumber } from "../lib/format";
import { orderStatus } from "../models";
import { cashPeriodRange, cashTotals, receivableOrders } from "../services/cash";
import { birthdaysInMonth } from "../services/clients";
import { cashRepo, clientsRepo, ordersRepo, productsRepo, servicesRepo } from "../services/db";
import { orderTotals } from "../services/orders";
import { loadSettings } from "../services/settings";

/** Tudo é derivado do que está salvo — nada aqui é número fixo. */
async function loadOverview() {
  const [clients, products, services, orders, entries, settings] = await Promise.all([
    clientsRepo.list(), productsRepo.list(), servicesRepo.list(), ordersRepo.list(),
    cashRepo.list(), loadSettings(),
  ]);

  // Caixa do mês corrente: dinheiro que de fato entrou e saiu, diferente do
  // faturado, que é só o total das ordens fechadas.
  const month = cashPeriodRange("mes");
  const monthEntries = entries.filter((row) => row.date >= month.from && row.date <= month.to);
  const receivables = receivableOrders(orders, entries);

  const byGroup = (group) => orders.filter((o) => orderStatus[o.status]?.group === group);
  const recent = (rows, key) =>
    [...rows].sort((a, b) => new Date(b[key] ?? 0) - new Date(a[key] ?? 0));

  const concluded = byGroup("concluida");
  const activity = orders
    .flatMap((o) => (o.history ?? []).map((h) => ({ ...h, order: o })))
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 6);

  return {
    clients, products, services, orders,
    counts: {
      clients: clients.filter((c) => c.status === "ativo").length,
      products: products.filter((p) => p.status === "ativo").length,
      services: services.filter((s) => s.status === "ativo").length,
      abertas: byGroup("aberta").length,
      andamento: byGroup("andamento").length,
      concluidas: concluded.length,
      aprovacao: byGroup("aprovacao").length,
    },
    billed: concluded.reduce((sum, o) => sum + orderTotals(o).total, 0),
    cash: cashTotals(monthEntries),
    receivable: receivables.reduce((sum, row) => sum + row.balance, 0),
    receivableCount: receivables.length,
    lowStock: products.filter((p) => p.status === "ativo" && p.stock <= p.minStock),
    recentOrders: recent(orders, "openedAt").slice(0, 5),
    recentClients: recent(clients, "createdAt").slice(0, 5),
    // Desligada nas preferências, a lista nem é calculada.
    birthdays: settings.preferences.showBirthdays ? birthdaysInMonth(clients) : [],
    activity,
  };
}

export default function Dashboard() {
  const { data, loading, error, reload } = useAsync(loadOverview);

  if (loading) return <Loading label="Calculando indicadores…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const { counts, billed, cash, receivable, receivableCount, lowStock, recentOrders,
    recentClients, birthdays, activity, clients, orders } = data;
  const clientName = (id) => clients.find((c) => c.id === id)?.name ?? "Cliente removido";

  // distribuição por etapa, para leitura rápida da carga de trabalho
  const groups = [
    { key: "aberta", label: "Abertas", value: counts.abertas, bar: "bg-blue-500" },
    { key: "aprovacao", label: "Aguardando aprovação", value: counts.aprovacao, bar: "bg-amber-500" },
    { key: "andamento", label: "Em andamento", value: counts.andamento, bar: "bg-indigo-500" },
    { key: "concluida", label: "Concluídas", value: counts.concluidas, bar: "bg-emerald-500" },
  ];
  const groupTotal = groups.reduce((sum, g) => sum + g.value, 0) || 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visão geral"
        description="Indicadores calculados a partir dos registros do painel."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} tone="info" label="Clientes ativos" value={counts.clients}
          hint={`${data.clients.length} no total`} />
        <StatCard icon={Package} tone="neutral" label="Produtos ativos" value={counts.products}
          hint={lowStock.length ? `${lowStock.length} com estoque baixo` : "Estoque em dia"} />
        <StatCard icon={Wrench} tone="neutral" label="Serviços disponíveis" value={counts.services} />
        <StatCard icon={ClipboardList} tone="info" label="Ordens de serviço" value={orders.length}
          hint={`${formatCurrency(billed)} faturados`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Clock} tone="info" label="OS abertas" value={counts.abertas} />
        <StatCard icon={Hourglass} tone="warning" label="Aguardando aprovação" value={counts.aprovacao} />
        <StatCard icon={AlertTriangle} tone="info" label="Em andamento" value={counts.andamento} />
        <StatCard icon={CheckCircle2} tone="success" label="Concluídas" value={counts.concluidas} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={ArrowUpCircle} tone="success" label={`Entradas de ${formatMonthName()}`}
          value={formatCurrency(cash.income)} hint="dinheiro recebido no mês" />
        <StatCard icon={ArrowDownCircle} tone="danger" label={`Saídas de ${formatMonthName()}`}
          value={formatCurrency(cash.expense)} hint="despesas pagas no mês" />
        <StatCard icon={Scale} tone={cash.result < 0 ? "warning" : "success"} label="Resultado do mês"
          value={formatCurrency(cash.result)}
          hint={cash.result < 0 ? "saídas acima das entradas" : "entradas acima das saídas"} />
        <StatCard icon={Wallet} tone={receivable > 0 ? "warning" : "neutral"} label="A receber"
          value={formatCurrency(receivable)}
          hint={receivableCount === 1 ? "1 ordem com saldo" : `${receivableCount} ordens com saldo`} />
      </div>

      <Card>
        <CardHeader title="Distribuição das ordens" description="Onde está a carga de trabalho agora." />
        <div className="space-y-4 px-5 py-5">
          {groups.map(({ key, label, value, bar }) => (
            <div key={key}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-slate-700">{label}</span>
                <span className="font-display font-bold text-slate-900 tabular-nums">{value}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${bar}`} style={{ width: `${(value / groupTotal) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {birthdays.length > 0 && (
        <Card>
          <CardHeader
            title={`Aniversariantes de ${formatMonthName()}`}
            description="Uma boa razão para retomar o contato."
            action={
              <Link to="/admin/clientes" className="text-sm font-semibold text-blue-700 hover:text-blue-800">
                Ver na lista
              </Link>
            }
          />
          <div className="flex flex-wrap gap-2 px-5 py-4">
            {birthdays.map((person) => (
              <Link
                key={person.id}
                to={`/admin/clientes/${person.id}`}
                className={`inline-flex items-center gap-2 rounded-full border py-1.5 pr-3 pl-1.5 text-sm transition-colors ${
                  person.isToday
                    ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`grid size-7 place-items-center rounded-full text-xs font-bold tabular-nums ${
                    person.isToday ? "bg-amber-200 text-amber-900" : "bg-slate-100 text-slate-600"
                  }`}
                  aria-hidden="true"
                >
                  {String(person.birthDay).padStart(2, "0")}
                </span>
                <span className="font-medium">{person.name}</span>
                {person.isToday && <Cake className="size-4" aria-hidden="true" />}
              </Link>
            ))}
          </div>
        </Card>
      )}

      {lowStock.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/60">
          <div className="flex items-start gap-3 px-5 py-4">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-amber-900">
                {lowStock.length} {lowStock.length === 1 ? "produto atingiu" : "produtos atingiram"} o estoque mínimo
              </p>
              <p className="mt-0.5 text-sm text-amber-800">
                {lowStock.map((p) => `${p.name} (${p.stock})`).join(" · ")}
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Ordens recentes"
            action={<Link to="/admin/ordens" className="text-sm font-semibold text-blue-700 hover:text-blue-800">Ver todas</Link>}
          />
          {recentOrders.length === 0 ? (
            <EmptyState icon={ClipboardList} title="Nenhuma ordem registrada"
              description="As ordens de serviço aparecem aqui assim que forem abertas." />
          ) : (
            <ul className="divide-y divide-slate-200/80">
              {recentOrders.map((order) => {
                const status = orderStatus[order.status];
                return (
                  <li key={order.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link
                        to={`/admin/ordens/${order.id}`}
                        className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                      >
                        <span className="font-mono text-xs text-slate-500">
                          {formatOrderNumber(order.number, new Date(order.openedAt).getFullYear())}
                        </span>
                        <span className="mx-2 text-slate-300">·</span>
                        {clientName(order.clientId)}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {formatDate(order.openedAt)} — {order.equipment?.description || "Sem equipamento informado"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-display text-sm font-bold text-slate-900 tabular-nums">
                        {formatCurrency(orderTotals(order).total)}
                      </span>
                      <Badge tone={status?.tone}>{status?.label ?? order.status}</Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Últimos clientes"
            action={<Link to="/admin/clientes" className="text-sm font-semibold text-blue-700 hover:text-blue-800">Ver todos</Link>}
          />
          {recentClients.length === 0 ? (
            <EmptyState icon={Users} title="Nenhum cliente cadastrado" />
          ) : (
            <ul className="divide-y divide-slate-200/80">
              {recentClients.map((client) => (
                <li key={client.id} className="px-5 py-3.5">
                  <Link
                    to={`/admin/clientes/${client.id}`}
                    className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-700"
                  >
                    {client.name}
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {client.company || (client.type === "pj" ? "Pessoa jurídica" : "Pessoa física")}
                    <span className="mx-1.5 text-slate-300">·</span>
                    {formatDate(client.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader title="Atividade recente" description="Últimas mudanças de status nas ordens." />
        {activity.length === 0 ? (
          <EmptyState icon={Clock} title="Sem atividade registrada" />
        ) : (
          <ol className="divide-y divide-slate-200/80">
            {activity.map((item, i) => (
              <li key={`${item.order.id}-${i}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <Link
                  to={`/admin/ordens/${item.order.id}`}
                  className="min-w-0 text-sm text-slate-700 hover:text-blue-700"
                >
                  <span className="font-mono text-xs text-slate-500">
                    {formatOrderNumber(item.order.number, new Date(item.order.openedAt).getFullYear())}
                  </span>
                  <span className="mx-2 text-slate-300">·</span>
                  {item.note || orderStatus[item.status]?.label}
                </Link>
                <span className="text-xs text-slate-500">{formatDateTime(item.at)}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
