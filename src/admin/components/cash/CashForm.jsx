import { useState } from "react";
import { Link } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import { formatCurrency } from "../../lib/format";
import { cashTypeList, expenseCategories, incomeCategories, paymentMethods, posCategory } from "../../models";
import { emptyEntry, isPosCategory, today, validateEntry } from "../../services/cash";
import { Alert, Card, Spinner } from "../ui/primitives";
import { Field, FormSection, SelectField, TextareaField } from "../ui/form";

/**
 * Formulário de lançamento do caixa, usado no registro e na edição.
 *
 * O tipo governa a tela: saída não tem ordem de serviço para vincular, e as
 * categorias sugeridas trocam junto. Trocar o tipo limpa o vínculo, senão uma
 * despesa ficaria apontando para uma ordem como se fosse recebimento dela.
 *
 * Venda de produto não se lança aqui: é do PDV, que baixa o estoque junto. A
 * tela avisa assim que você digita a categoria, em vez de deixar você preencher
 * tudo para recusar no fim.
 */
export default function CashForm({
  initialValues = emptyEntry,
  options = { orders: [], categories: { entrada: [], saida: [] } },
  submitLabel = "Salvar lançamento",
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => ({
    ...emptyEntry,
    ...initialValues,
    amount: initialValues.amount === undefined ? "" : String(initialValues.amount ?? ""),
    orderId: initialValues.orderId ?? "",
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const update = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => (current[name] ? { ...current, [name]: null } : current));
  };

  const text = (name) => ({
    value: values[name] ?? "",
    onChange: (event) => update(name, event.target.value),
    error: errors[name] ?? undefined,
  });

  const income = values.type === "entrada";
  const selected = options.orders.find((row) => row.id === values.orderId) ?? null;

  /** Despesa não se vincula a ordem: trocar o tipo solta o vínculo. */
  function changeType(type) {
    setValues((current) => ({
      ...current,
      type,
      orderId: type === "entrada" ? current.orderId : "",
      category: "",
    }));
    setErrors({});
  }

  const suggestions = [
    ...new Set([
      ...(income ? options.categories.entrada : options.categories.saida),
      ...(income ? incomeCategories : expenseCategories),
    ]),
  ].filter((option) => !isPosCategory(option));

  // Aviso imediato, antes de tentar salvar: a recusa vem do serviço de todo
  // jeito, mas descobrir no fim do formulário é desperdício do seu tempo.
  const reserved = isPosCategory(values.category) && !values.saleId;

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateEntry(values);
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

      <Card className="space-y-6 p-5 sm:p-6">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Tipo de lançamento</legend>
          <div className="flex gap-2">
            {cashTypeList.map((option) => {
              const active = values.type === option.value;
              const skin = option.value === "entrada"
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-rose-300 bg-rose-50 text-rose-800";
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => changeType(option.value)}
                  aria-pressed={active}
                  className={`h-10 flex-1 rounded-xl border text-sm font-semibold transition-colors sm:flex-none sm:px-6 ${
                    active ? skin : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {errors.type && <p className="mt-1.5 text-xs font-medium text-rose-600">{errors.type}</p>}
        </fieldset>

        <FormSection title="Movimento" description="Quanto, quando e por qual meio o dinheiro passou.">
          <Field
            label="Valor"
            required
            inputMode="decimal"
            placeholder="0,00"
            {...text("amount")}
          />
          <Field
            label="Data"
            required
            type="date"
            max={today()}
            hint="O caixa registra o que já aconteceu."
            {...text("date")}
          />
          <SelectField
            label="Forma de pagamento"
            required
            value={values.method}
            error={errors.method ?? undefined}
            onChange={(event) => update("method", event.target.value)}
          >
            {paymentMethods.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </SelectField>
        </FormSection>

        <FormSection title="Classificação" description="Serve para o relatório dizer onde o dinheiro entrou ou foi.">
          <Field
            label="Categoria"
            required
            list="cash-categories"
            placeholder={income ? "Serviço prestado" : "Peças e componentes"}
            hint="Escolha uma sugestão ou escreva uma nova."
            {...text("category")}
            error={errors.category ?? (reserved ? `"${posCategory}" é do PDV.` : undefined)}
          />
          <Field
            label="Descrição"
            required
            className="sm:col-span-2"
            placeholder={income ? "Recebimento, venda, serviço avulso…" : "O que foi pago e para quem"}
            {...text("description")}
          />
        </FormSection>

        {reserved && (
          <Alert tone="info" title="Venda de produto é registrada no PDV">
            <p>
              O PDV baixa o estoque e lança a entrada no caixa no mesmo ato. Lançado à mão aqui, o
              dinheiro apareceria e a mercadoria não sairia do estoque.
            </p>
            <p className="mt-2">
              <Link to="/admin/pdv" className="font-semibold text-blue-800 underline hover:no-underline">
                Abrir o PDV
              </Link>
            </p>
          </Alert>
        )}

        {income && (
          <FormSection
            title="Ordem de serviço"
            description="Opcional. Vincule quando a entrada é o recebimento de uma ordem — é assim que o painel sabe o que ainda falta receber."
          >
            <SelectField
              label="Ordem"
              className="sm:col-span-2"
              value={values.orderId}
              onChange={(event) => update("orderId", event.target.value)}
            >
              <option value="">Sem vínculo (entrada avulsa)</option>
              {options.orders.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.label} — {row.clientName} · falta {formatCurrency(row.balance)}
                </option>
              ))}
            </SelectField>

            {selected && (
              <div className="self-end">
                <p className="mb-1.5 text-sm font-medium text-slate-700">Em aberto na ordem</p>
                <button
                  type="button"
                  onClick={() => update("amount", String(selected.balance).replace(".", ","))}
                  className={buttonClass({ variant: "secondary", size: "sm", className: "w-full justify-between" })}
                >
                  <span className="tabular-nums">{formatCurrency(selected.balance)}</span>
                  <span className="text-xs font-medium text-slate-500">usar este valor</span>
                </button>
              </div>
            )}
          </FormSection>
        )}

        <FormSection title="Observações" description="Anotação interna. Não sai em documento do cliente.">
          <TextareaField
            label="Observações"
            className="sm:col-span-2 lg:col-span-3"
            rows={2}
            placeholder="Combinado de pagamento, número do comprovante…"
            {...text("notes")}
          />
        </FormSection>
      </Card>

      <datalist id="cash-categories">
        {suggestions.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving || reserved}
          className={buttonClass({ size: "sm", className: "disabled:opacity-60 disabled:hover:translate-y-0" })}
        >
          {saving && <Spinner className="size-4 border-white/40 border-t-white" />}
          {saving ? "Salvando…" : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
