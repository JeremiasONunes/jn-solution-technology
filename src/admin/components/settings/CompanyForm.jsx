import { useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { maskPhone } from "../../lib/format";
import { defaultCompany, localPhoneDigits } from "../../config/company";
import { normalizeCompany, saveSettings, validateCompany } from "../../services/settings";
import { Alert, Card, CardHeader, Spinner } from "../ui/primitives";
import { Field, FormSection } from "../ui/form";
import { useToast } from "../ui/toastContext";

/** O número é guardado com o 55 na frente; no campo você digita só DDD e número. */
const toField = (whatsapp) => maskPhone(localPhoneDigits(whatsapp));

/**
 * Dados da empresa que saem no documento entregue ao cliente.
 *
 * O estado é iniciado uma vez, na montagem, a partir do que veio salvo — o
 * formulário é dono do que você está digitando e não é reescrito por fora.
 */
export default function CompanyForm({ company }) {
  const toast = useToast();
  const [values, setValues] = useState(() => ({
    ...defaultCompany,
    ...company,
    whatsapp: toField(company?.whatsapp),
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

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateCompany(values);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setFormError("Revise os campos destacados antes de salvar.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const saved = await saveSettings({ company: normalizeCompany(values) });
      setValues({ ...saved.company, whatsapp: toField(saved.company.whatsapp) });
      toast.success("Dados da empresa salvos.");
    } catch (failure) {
      setFormError(failure?.message ?? String(failure));
    } finally {
      setSaving(false);
    }
  }

  function restoreDefaults() {
    setValues({ ...defaultCompany, whatsapp: toField(defaultCompany.whatsapp) });
    setErrors({});
    setFormError(null);
    toast.success("Campos voltaram ao padrão. Salve para confirmar.");
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && (
        <Alert title="Não foi possível salvar">
          <p>{formError}</p>
        </Alert>
      )}

      <Card>
        <CardHeader
          title="Dados da empresa"
          description="Saem no cabeçalho e no rodapé da ordem de serviço em PDF. Campo em branco não aparece no documento."
        />
        <div className="space-y-6 px-5 py-5">
          <FormSection title="Identificação" description="Como a empresa se apresenta no documento.">
            <Field label="Nome" required className="sm:col-span-2" {...text("name")} />
            <Field
              label="Assinatura"
              placeholder="Infraestrutura de TI e soluções digitais"
              hint="Linha curta sob o nome."
              {...text("tagline")}
            />
            <Field
              label="CNPJ ou CPF"
              placeholder="00.000.000/0000-00"
              hint="Fica em branco no documento se não for preenchido."
              {...text("document")}
            />
          </FormSection>

          <FormSection title="Contato" description="Como o cliente chega até você depois do atendimento.">
            <Field
              label="WhatsApp"
              inputMode="tel"
              placeholder="(35) 98419-7011"
              value={values.whatsapp}
              onChange={(event) => update("whatsapp", maskPhone(event.target.value))}
              error={errors.whatsapp ?? undefined}
            />
            <Field label="E-mail" type="email" placeholder="contato@empresa.com.br" {...text("email")} />
            <Field label="Site" placeholder="jnunestech.com.br" {...text("site")} />
          </FormSection>

          <FormSection title="Endereço" description="Opcional — use se o cliente precisa saber onde deixar o equipamento.">
            <Field
              label="Logradouro e número"
              className="sm:col-span-2"
              placeholder="Rua Exemplo, 100 — Centro"
              {...text("address")}
            />
            <Field label="Cidade e estado" placeholder="Pouso Alegre / MG" {...text("city")} />
          </FormSection>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className={buttonClass({ size: "sm", className: "disabled:opacity-60 disabled:hover:translate-y-0" })}
        >
          {saving && <Spinner className="size-4 border-white/40 border-t-white" />}
          {saving ? "Salvando…" : "Salvar dados da empresa"}
        </button>
        <button
          type="button"
          onClick={restoreDefaults}
          disabled={saving}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}
        >
          Voltar ao padrão
        </button>
      </div>
    </form>
  );
}
