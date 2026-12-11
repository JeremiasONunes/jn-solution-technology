import { Eye, MessageCircle, Pencil, Plus, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SoAdmin from "../../auth/SoAdmin";
import BirthdayPanel from "../../components/clients/BirthdayPanel";
import WhatsAppDialog from "../../components/clients/WhatsAppDialog";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import { Field, SelectField } from "../../components/ui/form";
import { Badge, Card, EmptyState, ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { formatDate, formatPhone, initials } from "../../lib/format";
import { clientTypes, recordStatus } from "../../models";
import {
  cityOptions,
  clientSorts,
  filterClients,
  listClients,
  removeClient,
  sortClients,
} from "../../services/clients";

/**
 * Listagem de clientes com pesquisa, filtros e ordenação.
 *
 * O estado da consulta vive na URL: voltar do detalhe de um cliente devolve a
 * lista exatamente como estava, e um filtro pode ser guardado nos favoritos.
 */
export default function ClientsList() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(listClients);

  const [params, setParams] = useSearchParams();
  const term = params.get("q") ?? "";
  const type = params.get("tipo") ?? "todos";
  const status = params.get("situacao") ?? "todos";
  const city = params.get("cidade") ?? "todas";
  const order = params.get("ordem") ?? "recentes";

  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // { client, template }: de onde o diálogo do WhatsApp foi aberto define o modelo.
  const [messaging, setMessaging] = useState(null);

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params);
    if (!value || value === fallback) next.delete(key);
    else next.set(key, value);
    // replace: a digitação na busca não deve encher o histórico do navegador.
    setParams(next, { replace: true });
  };

  // sem useMemo, `data ?? []` devolveria um array novo a cada render e
  // invalidaria os filtros abaixo sem necessidade.
  const all = useMemo(() => data ?? [], [data]);
  const cities = useMemo(() => cityOptions(all), [all]);
  const rows = useMemo(
    () => sortClients(filterClients(all, { term, type, status, city }), order),
    [all, term, type, status, city, order],
  );

  const filtering = Boolean(term) || type !== "todos" || status !== "todos" || city !== "todas";
  const activeCount = all.filter((row) => row.status === "ativo").length;

  async function confirmDelete() {
    setDeleting(true);
    try {
      await removeClient(pendingDelete.id);
      toast.success(`Cliente ${pendingDelete.name} excluído.`);
      setPendingDelete(null);
      reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clientes"
        description="Cadastro, pesquisa e histórico de atendimento dos clientes da JNunes Tech."
      >
        <Link to="/admin/clientes/novo" className={buttonClass({ size: "sm" })}>
          <Plus className="size-4" aria-hidden="true" />
          Novo cliente
        </Link>
      </PageHeader>

      {!loading && !error && (
        <BirthdayPanel
          clients={all}
          onMessage={(client) => setMessaging({ client, template: "aniversario" })}
        />
      )}

      <Card className="p-4 sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Field
              label="Pesquisar"
              type="search"
              value={term}
              onChange={(event) => setParam("q", event.target.value, "")}
              placeholder="Nome, empresa, e-mail, CPF ou telefone"
              className="[&_input]:pl-10"
            />
          </div>

          <SelectField label="Tipo" value={type} onChange={(event) => setParam("tipo", event.target.value, "todos")}>
            <option value="todos">Todos</option>
            {Object.values(clientTypes).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Situação"
            value={status}
            onChange={(event) => setParam("situacao", event.target.value, "todos")}
          >
            <option value="todos">Todas</option>
            {Object.values(recordStatus).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Cidade"
            value={city}
            onChange={(event) => setParam("cidade", event.target.value, "todas")}
          >
            <option value="todas">Todas</option>
            {cities.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </SelectField>

          <SelectField label="Ordenar por" value={order} onChange={(event) => setParam("ordem", event.target.value, "recentes")}>
            {Object.entries(clientSorts).map(([key, sort]) => (
              <option key={key} value={key}>
                {sort.label}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4">
          <p className="text-sm text-slate-600">
            {loading ? (
              "Carregando…"
            ) : (
              <>
                <span className="font-semibold text-slate-900 tabular-nums">{rows.length}</span>
                {rows.length === 1 ? " cliente" : " clientes"}
                {filtering && <> de {all.length} no total</>}
                {!filtering && <> · {activeCount} ativos</>}
              </>
            )}
          </p>
          {filtering && (
            <button
              type="button"
              onClick={() => setParams(new URLSearchParams(), { replace: true })}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-50"
            >
              <X className="size-3.5" aria-hidden="true" />
              Limpar filtros
            </button>
          )}
        </div>
      </Card>

      <Card>
        {loading && <Loading label="Carregando clientes…" />}
        {!loading && error && <ErrorState message={error} onRetry={reload} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            icon={filtering ? Search : Users}
            title={filtering ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
            description={
              filtering
                ? "Ajuste a pesquisa ou limpe os filtros para ver a lista completa."
                : "Cadastre o primeiro cliente para começar a abrir ordens de serviço."
            }
            action={
              filtering ? (
                <button
                  type="button"
                  onClick={() => setParams(new URLSearchParams(), { replace: true })}
                  className={buttonClass({ variant: "secondary", size: "sm" })}
                >
                  Limpar filtros
                </button>
              ) : (
                <Link to="/admin/clientes/novo" className={buttonClass({ size: "sm" })}>
                  <UserPlus className="size-4" aria-hidden="true" />
                  Cadastrar cliente
                </Link>
              )
            }
          />
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            {/* Tabela a partir de lg; abaixo disso a mesma informação vira cartões,
                porque seis colunas num celular viram rolagem horizontal inútil. */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/80 text-xs tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">Cliente</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Contato</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Cidade</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Situação</th>
                    <th scope="col" className="px-5 py-3 font-semibold">Cadastro</th>
                    <th scope="col" className="px-5 py-3 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {rows.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blue-50 text-xs font-bold text-blue-700">
                            {initials(row.name)}
                          </span>
                          <div className="min-w-0">
                            <Link
                              to={`/admin/clientes/${row.id}`}
                              className="block truncate font-semibold text-slate-900 hover:text-blue-700"
                            >
                              {row.name}
                            </Link>
                            <p className="truncate text-xs text-slate-500">
                              {row.type === "pj" && row.company ? row.company : clientTypes[row.type]?.label}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <p className="text-slate-800 tabular-nums">{formatPhone(row.phone)}</p>
                        <p className="truncate text-xs text-slate-500">{row.email}</p>
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {row.city ? `${row.city}${row.state ? ` / ${row.state}` : ""}` : "—"}
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={recordStatus[row.status]?.tone}>{recordStatus[row.status]?.label}</Badge>
                      </td>
                      <td className="px-5 py-3 text-slate-600 tabular-nums">{formatDate(row.createdAt)}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setMessaging({ client: row, template: "livre" })}
                            aria-label={`Enviar WhatsApp para ${row.name}`}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                          >
                            <MessageCircle className="size-4" aria-hidden="true" />
                          </button>
                          <RowAction to={`/admin/clientes/${row.id}`} icon={Eye} label={`Ver ${row.name}`} />
                          <RowAction to={`/admin/clientes/${row.id}/editar`} icon={Pencil} label={`Editar ${row.name}`} />
                          <SoAdmin>
                          <SoAdmin>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(row)}
                            aria-label={`Excluir ${row.name}`}
                            className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          >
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
                      <Link
                        to={`/admin/clientes/${row.id}`}
                        className="font-display font-bold text-slate-900 hover:text-blue-700"
                      >
                        {row.name}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {row.type === "pj" && row.company ? row.company : clientTypes[row.type]?.label}
                      </p>
                    </div>
                    <Badge tone={recordStatus[row.status]?.tone}>{recordStatus[row.status]?.label}</Badge>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Telefone</dt>
                      <dd className="text-slate-800 tabular-nums">{formatPhone(row.phone)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-slate-500">Cidade</dt>
                      <dd className="truncate text-slate-800">{row.city || "—"}</dd>
                    </div>
                  </dl>
                  <div className="mt-3 flex items-center gap-2">
                    <Link
                      to={`/admin/clientes/${row.id}`}
                      className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}
                    >
                      <Eye className="size-4" aria-hidden="true" />
                      Ver
                    </Link>
                    <Link
                      to={`/admin/clientes/${row.id}/editar`}
                      className={buttonClass({ variant: "secondary", size: "sm", className: "h-9 flex-1 text-[13px]" })}
                    >
                      <Pencil className="size-4" aria-hidden="true" />
                      Editar
                    </Link>
                    <button
                      type="button"
                      onClick={() => setMessaging({ client: row, template: "livre" })}
                      aria-label={`Enviar WhatsApp para ${row.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100"
                    >
                      <MessageCircle className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(row)}
                      aria-label={`Excluir ${row.name}`}
                      className="grid size-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
                    >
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
        busy={deleting}
        title="Excluir cliente"
        description={
          pendingDelete
            ? `O cadastro de ${pendingDelete.name} será removido definitivamente. Clientes com ordens de serviço não podem ser excluídos — nesse caso, inative o cadastro.`
            : ""
        }
        confirmLabel="Excluir"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <WhatsAppDialog
        open={Boolean(messaging)}
        client={messaging?.client}
        template={messaging?.template ?? "livre"}
        onClose={() => setMessaging(null)}
      />
    </div>
  );
}

function RowAction({ to, icon: Icon, label }) {
  return (
    <Link
      to={to}
      aria-label={label}
      className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-blue-50 hover:text-blue-700"
    >
      <Icon className="size-4" aria-hidden="true" />
    </Link>
  );
}
