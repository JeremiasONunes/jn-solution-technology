import { useCallback, useRef, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { useCepLookup } from "../../hooks/useCepLookup";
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
 *
 * O CEP completo busca o endereço no ViaCEP e preenche o resto. É atalho, não
 * condição: tudo continua editável à mão, e CEP que não responde não impede
 * de salvar.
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
  const numberField = useRef(null);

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

  /*
    O CEP manda no logradouro, no bairro, na cidade e no estado — se ele mudou,
    o endereço anterior é de outro lugar. Número e complemento ficam: eles não
    vêm do CEP, e apagá-los obrigaria a redigitar o que já estava certo.

    Campo que volta vazio não apaga o que está na tela: CEP de cidade inteira
    responde sem logradouro e sem bairro, e limpar nesse caso seria perder o
    endereço por causa de uma resposta que não trouxe nada.
  */
  const fillAddress = useCallback((address) => {
    setValues((current) => ({
      ...current,
      street: address.street || current.street,
      district: address.district || current.district,
      city: address.city || current.city,
      state: address.state || current.state,
    }));
    // Número é o único campo que sobra para digitar; levar o cursor até ele
    // poupa o passo mais previsível do cadastro.
    numberField.current?.focus();
  }, []);

  const cep = useCepLookup(fillAddress);

  function handleCep(event) {
    const value = digits(event.target.value).slice(0, 8);
    update("cep", value);
    if (value.length === 8) cep.find(value);
    else cep.reset();
  }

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
          <Field
            label="CEP"
            placeholder="00000-000"
            inputMode="numeric"
            value={maskCep(values.cep ?? "")}
            onChange={handleCep}
            onBlur={(event) => cep.find(event.target.value)}
            /*
              Falha da consulta sai como erro, em vermelho: na prática é erro
              de digitação. Não trava o salvamento — `validateClient` só exige
              oito dígitos, e um CEP novo demais para a base ainda é válido.
            */
            error={errors.cep ?? (cep.status === "erro" ? cep.message : undefined)}
            hint={cep.status === "erro" ? undefined : (cep.message ?? "Preenche o endereço sozinho.")}
          />
          {/* O aviso do CEP é a única coisa que muda sem a pessoa ter digitado. */}
          <p role="status" aria-live="polite" className="sr-only">
            {cep.message ?? ""}
          </p>
          <Field label="Logradouro" autoComplete="address-line1" {...text("street")} />
          <Field label="Número" ref={numberField} {...text("number")} />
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
