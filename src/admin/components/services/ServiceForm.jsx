import { useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { billingTypes, recordStatus, serviceCategories } from "../../models";
import { emptyService, validateService } from "../../services/serviceCatalog";
import { Alert, Card, Spinner } from "../ui/primitives";
import { Field, FormSection, SelectField, TextareaField } from "../ui/form";

/** Sugestões de tempo estimado — texto livre, porque "a definir" é resposta válida. */
const timeSuggestions = ["30min", "1h", "2h", "3h", "4h", "1 dia", "A definir"];

/**
 * Formulário de serviço, usado no cadastro e na edição.
 *
 * Quando a cobrança é sob orçamento o campo de valor sai de cena: o preço
 * passa a ser definido na ordem de serviço, caso a caso.
 */
export default function ServiceForm({
  initialValues = emptyService,
  submitLabel = "Salvar serviço",
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => ({
    ...emptyService,
    ...initialValues,
    price: initialValues.price === undefined ? "" : String(initialValues.price ?? ""),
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

  const quoted = values.billing === "orcamento";

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateService(values);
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
        <FormSection title="Identificação" description="Como o serviço aparece no catálogo e nas ordens.">
          <Field label="Nome" required className="sm:col-span-2" {...text("name")} />
          <Field
            label="Categoria"
            required
            list="service-categories"
            placeholder="Manutenção"
            hint="Escolha uma sugestão ou escreva uma nova."
            {...text("category")}
          />
        </FormSection>

        <FormSection title="Cobrança" description="Define se o serviço tem valor de tabela ou vai a orçamento.">
          <SelectField
            label="Forma de cobrança"
            required
            value={values.billing}
            onChange={(event) => update("billing", event.target.value)}
          >
            {billingTypes.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          {quoted ? (
            <div className="self-end">
              <p className="mb-1.5 text-sm font-medium text-slate-700">Valor</p>
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-[15px] font-medium text-blue-800">
                Definido na ordem
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Serviços sob orçamento não têm valor de tabela.
              </p>
            </div>
          ) : (
            <Field
              label={values.billing === "hora" ? "Valor por hora" : "Valor"}
              required
              inputMode="decimal"
              placeholder="0,00"
              {...text("price")}
            />
          )}

          <Field
            label="Tempo estimado"
            list="service-times"
            placeholder="2h"
            hint="Texto livre: serve para orientar o agendamento."
            {...text("estimatedTime")}
          />

          <SelectField
            label="Situação"
            required
            value={values.status}
            onChange={(event) => update("status", event.target.value)}
            hint="Serviços inativos não aparecem para seleção em novas ordens."
          >
            {Object.values(recordStatus).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
        </FormSection>

        <FormSection title="Descrição" description="O que está incluído no serviço.">
          <TextareaField
            label="Descrição"
            className="sm:col-span-2 lg:col-span-3"
            rows={3}
            placeholder="Etapas, o que está incluído, condições de atendimento…"
            {...text("description")}
          />
        </FormSection>
      </Card>

      <datalist id="service-categories">
        {serviceCategories.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>
      <datalist id="service-times">
        {timeSuggestions.map((option) => (
          <option key={option} value={option} />
        ))}
      </datalist>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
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
