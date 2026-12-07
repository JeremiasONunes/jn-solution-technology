import { useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { digits, maskCep, maskCpf, maskPhone } from "../../lib/format";
import { brazilianStates, clientTypes, recordStatus } from "../../models";
import { emptyClient, maxBirthDate, validateClient } from "../../services/clients";
import { Alert, Card, Spinner } from "../ui/primitives";
import { Field, FormSection, SelectField, TextareaField } from "../ui/form";

/**
 * Formulário de cliente, usado tanto no cadastro quanto na edição.
 *
 * Guarda os campos mascarados como dígitos puros e deixa a máscara só na
 * exibição. Validações de formato ficam aqui; as regras de negócio (CPF já
 * cadastrado) vêm do serviço e aparecem como erro do formulário.
 */

export default function ClientForm({
  initialValues = emptyClient,
  submitLabel = "Salvar cliente",
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState({ ...emptyClient, ...initialValues });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  const update = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }));
    // O erro do campo sai no primeiro toque: não faz sentido insistir no aviso
    // enquanto a pessoa está justamente corrigindo.
    setErrors((current) => (current[name] ? { ...current, [name]: null } : current));
  };

  const text = (name) => ({
    value: values[name] ?? "",
    onChange: (event) => update(name, event.target.value),
    error: errors[name] ?? undefined,
  });

  const masked = (name, mask, max) => ({
    value: mask(values[name] ?? ""),
    onChange: (event) => update(name, digits(event.target.value).slice(0, max)),
    error: errors[name] ?? undefined,
    inputMode: "numeric",
  });

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateClient(values);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setFormError("Revise os campos destacados antes de salvar.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(values);
    } catch (error) {
      setFormError(error?.message ?? String(error));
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
        <FormSection title="Identificação" description="Como o cliente é identificado no sistema.">
          <SelectField
            label="Tipo de cliente"
            required
            value={values.type}
            onChange={(event) => update("type", event.target.value)}
          >
            {Object.values(clientTypes).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>

          <Field label="Nome completo" required autoComplete="name" {...text("name")} />

          {values.type === "pj" ? (
            <Field
              label="Empresa"
              required
              autoComplete="organization"
              placeholder="Razão social ou nome fantasia"
              {...text("company")}
            />
          ) : (
            <div aria-hidden="true" className="hidden lg:block" />
          )}

          <Field
            label="CPF"
            required
            placeholder="000.000.000-00"
            {...masked("cpf", maskCpf, 11)}
          />

          <Field
            label="Data de nascimento"
            type="date"
            max={maxBirthDate()}
            {...text("birthDate")}
          />

          <SelectField
            label="Situação"
            required
            value={values.status}
            hint="Inativos seguem no histórico e podem ser filtrados na listagem."
            onChange={(event) => update("status", event.target.value)}
          >
            {Object.values(recordStatus).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
        </FormSection>

        <FormSection title="Contato" description="Por onde a JNunes Tech fala com o cliente.">
          <Field
            label="Telefone"
            required
            autoComplete="tel"
            placeholder="(35) 99999-9999"
            {...masked("phone", maskPhone, 11)}
          />
          <Field
            label="WhatsApp"
            placeholder="(35) 99999-9999"
            hint="Deixe vazio se for o mesmo telefone."
            {...masked("whatsapp", maskPhone, 11)}
          />
          <Field label="E-mail" required type="email" autoComplete="email" {...text("email")} />
        </FormSection>

        <FormSection title="Endereço" description="Necessário para atendimentos em domicílio.">
          <Field label="CEP" placeholder="00000-000" {...masked("cep", maskCep, 8)} />
          <Field label="Logradouro" autoComplete="address-line1" {...text("street")} />
          <Field label="Número" {...text("number")} />
          <Field label="Complemento" placeholder="Apto, bloco, sala" {...text("complement")} />
          <Field label="Bairro" {...text("district")} />
          <Field label="Cidade" autoComplete="address-level2" {...text("city")} />
          <SelectField
            label="Estado"
            value={values.state}
            onChange={(event) => update("state", event.target.value)}
          >
            {brazilianStates.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </SelectField>
        </FormSection>

        <FormSection title="Observações" description="Informações que ajudam no atendimento.">
          <TextareaField
            label="Anotações internas"
            className="sm:col-span-2 lg:col-span-3"
            placeholder="Horário de atendimento, equipamentos, preferências de contato…"
            {...text("notes")}
          />
        </FormSection>
      </Card>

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
