import { useMemo, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { formatCurrency, parseDecimal } from "../../lib/format";
import { attendanceTypes, clientTypes } from "../../models";
import { emptyOrder, validateOrder } from "../../services/orders";
import OrderItemsEditor from "./OrderItemsEditor";
import { Alert, Card, Spinner } from "../ui/primitives";
import { Field, SelectField, TextareaField } from "../ui/form";

/**
 * Formulário da ordem de serviço, usado na abertura e na edição.
 *
 * Não edita status, número nem histórico: cada um tem sua via própria, para
 * uma correção de texto não virar mudança de etapa sem registro.
 */
export default function OrderForm({
  initialValues = emptyOrder,
  options,
  submitLabel = "Salvar ordem",
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => ({
    ...emptyOrder,
    ...initialValues,
    equipment: { ...emptyOrder.equipment, ...(initialValues.equipment ?? {}) },
    discount: initialValues.discount ? String(initialValues.discount) : "",
    services: (initialValues.services ?? []).map((item) => ({ ...item, price: String(item.price ?? "") })),
    products: (initialValues.products ?? []).map((item) => ({ ...item, price: String(item.price ?? "") })),
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const update = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: null } : current));
  };

  const updateEquipment = (name, value) => {
    setValues((current) => ({ ...current, equipment: { ...current.equipment, [name]: value } }));
    if (name === "description") {
      setErrors((current) => (current.equipmentDescription ? { ...current, equipmentDescription: null } : current));
    }
  };

  const text = (name) => ({
    value: values[name] ?? "",
    onChange: (event) => update(name, event.target.value),
    error: errors[name] ?? undefined,
  });

  // Os valores digitados ficam como texto; a prévia já usa a leitura em pt-BR.
  const totals = useMemo(() => {
    const sum = (list) =>
      list.reduce((acc, item) => acc + parseDecimal(item.price) * (Number(item.qty) || 0), 0);
    const services = sum(values.services);
    const products = sum(values.products);
    const discount = parseDecimal(values.discount);
    return {
      services,
      products,
      subtotal: services + products,
      discount,
      total: Math.max(services + products - discount, 0),
    };
  }, [values.services, values.products, values.discount]);

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateOrder(values);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setFormError("Revise os campos destacados antes de salvar.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(values);
    } catch (failure) {
      setFormError(failure?.message ?? String(failure));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && (
        <Alert title="Não foi possível salvar">
          <p>{formError}</p>
        </Alert>
      )}

      <Card className="space-y-8 p-5 sm:p-6">
        <Block title="Cliente e atendimento" description="Quem é o cliente e como o atendimento acontece.">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Cliente"
              required
              value={values.clientId}
              error={errors.clientId}
              onChange={(event) => update("clientId", event.target.value)}
              hint={options.clients.length === 0 ? "Nenhum cliente ativo cadastrado." : undefined}
            >
              <option value="">Selecione o cliente…</option>
              {options.clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name}
                  {client.type === "pj" && client.company ? ` — ${client.company}` : ` — ${clientTypes[client.type]?.label}`}
                </option>
              ))}
            </SelectField>

            <SelectField
              label="Tipo de atendimento"
              required
              value={values.attendanceType}
              onChange={(event) => update("attendanceType", event.target.value)}
            >
              {attendanceTypes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </SelectField>
          </div>
        </Block>

        <Block title="Equipamento" description="O que foi recebido, ou o alvo do serviço.">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field
              label="Descrição"
              required
              className="sm:col-span-2 lg:col-span-4"
              placeholder="Notebook pessoal, rede do escritório, estação da recepção…"
              value={values.equipment.description}
              error={errors.equipmentDescription}
              onChange={(event) => updateEquipment("description", event.target.value)}
            />
            <Field label="Marca" value={values.equipment.brand}
              onChange={(event) => updateEquipment("brand", event.target.value)} />
            <Field label="Modelo" value={values.equipment.model}
              onChange={(event) => updateEquipment("model", event.target.value)} />
            <Field label="Número de série" className="sm:col-span-2" value={values.equipment.serial}
              onChange={(event) => updateEquipment("serial", event.target.value)} />
          </div>
        </Block>

        <Block title="Solicitação e diagnóstico" description="A solicitação é do cliente; o diagnóstico e a solução são seus.">
          <div className="grid gap-4">
            <TextareaField
              label="Serviço solicitado"
              required
              rows={3}
              placeholder="O que o cliente pediu, nas palavras dele."
              {...text("reportedProblem")}
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <TextareaField label="Diagnóstico técnico" rows={3}
                placeholder="O que foi encontrado na avaliação." {...text("diagnosis")} />
              <TextareaField label="Solução aplicada" rows={3}
                placeholder="O que foi feito para resolver." {...text("solution")} />
            </div>
          </div>
        </Block>

        <Block title="Serviços" description="Mão de obra e atendimentos desta ordem.">
          <OrderItemsEditor
            kind="services"
            catalog={options.services}
            items={values.services}
            error={errors.items}
            onChange={(items) => update("services", items)}
          />
        </Block>

        <Block title="Produtos" description="Peças e insumos aplicados. A baixa no estoque é uma ação separada, na ficha da ordem.">
          <OrderItemsEditor
            kind="products"
            catalog={options.products}
            items={values.products}
            onChange={(items) => update("products", items)}
          />
        </Block>

        <Block title="Valores" description="O total é sempre calculado a partir dos itens.">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <div className="space-y-4">
              <Field
                label="Desconto"
                inputMode="decimal"
                placeholder="0,00"
                hint="Em reais, abatido do subtotal."
                {...text("discount")}
              />
              <TextareaField
                label="Observações internas"
                rows={3}
                placeholder="Combinados, prazos, pendências com o cliente…"
                {...text("notes")}
              />
            </div>

            <dl className="self-start rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <Line label="Serviços" value={formatCurrency(totals.services)} />
              <Line label="Produtos" value={formatCurrency(totals.products)} />
              <Line label="Subtotal" value={formatCurrency(totals.subtotal)} />
              <Line label="Desconto" value={`− ${formatCurrency(totals.discount)}`} tone="muted" />
              <div className="mt-2 flex items-center justify-between border-t border-slate-300/70 pt-2.5">
                <dt className="font-display text-sm font-bold text-slate-900">Total</dt>
                <dd className="font-display text-xl font-bold text-slate-900 tabular-nums">
                  {formatCurrency(totals.total)}
                </dd>
              </div>
            </dl>
          </div>
        </Block>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={saving}
          className={buttonClass({ size: "sm", className: "disabled:opacity-60 disabled:hover:translate-y-0" })}>
          {saving && <Spinner className="size-4 border-white/40 border-t-white" />}
          {saving ? "Salvando…" : submitLabel}
        </button>
        <button type="button" onClick={onCancel} disabled={saving}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Bloco de largura cheia — as seções da ordem não cabem na grade de 3 colunas. */
function Block({ title, description, children }) {
  return (
    <fieldset className="border-t border-slate-200/80 pt-6 first:border-0 first:pt-0">
      <legend className="sr-only">{title}</legend>
      <div className="mb-4">
        <h3 className="font-display text-sm font-bold text-slate-900">{title}</h3>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      {children}
    </fieldset>
  );
}

function Line({ label, value, tone = "default" }) {
  return (
    <div className="flex items-center justify-between py-1">
      <dt className={`text-sm ${tone === "muted" ? "text-slate-500" : "text-slate-600"}`}>{label}</dt>
      <dd className={`text-sm tabular-nums ${tone === "muted" ? "text-slate-500" : "font-medium text-slate-900"}`}>
        {value}
      </dd>
    </div>
  );
}
