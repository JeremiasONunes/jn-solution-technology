import { useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { defaultTerms, storageTermLines } from "../../config/terms";
import { parseDecimal } from "../../lib/format";
import { normalizeTerms, saveSettings, validateTerms } from "../../services/settings";
import { Alert, Card, CardHeader, Spinner } from "../ui/primitives";
import { Field, FormSection } from "../ui/form";
import { useToast } from "../ui/toastContext";

/**
 * Prazo e taxa de guarda que saem impressos na ordem de serviço.
 *
 * Mostra a cláusula montada com os valores do formulário, porque é esse texto
 * que o cliente assina: conferir o número depois de impresso é tarde.
 *
 * Enquanto a taxa estiver em zero a cláusula sai sem valor, e o aviso diz
 * isso. Cobrança de guarda precisa de valor dado a conhecer antes da
 * contratação (CDC, arts. 46 e 54) — um número só no momento da cobrança não
 * vale.
 */
export default function TermsForm({ terms }) {
  const toast = useToast();
  const [values, setValues] = useState(() => ({ ...defaultTerms, ...terms }));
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

  const semTaxa = parseDecimal(values.storageDailyFee) <= 0;
  const preview = storageTermLines(normalizeTerms(values));

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateTerms(values);
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setFormError("Revise os campos destacados antes de salvar.");
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const saved = await saveSettings({ terms: normalizeTerms(values) });
      setValues(saved.terms);
      toast.success("Termos da ordem salvos.");
    } catch (failure) {
      setFormError(failure?.message ?? String(failure));
    } finally {
      setSaving(false);
    }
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
          title="Guarda do equipamento"
          description="A ordem impressa traz uma cláusula de retirada e guarda, acima da assinatura do cliente. Estes dois valores entram nela."
        />
        <div className="space-y-6 px-5 py-5">
          <FormSection
            title="Prazo e taxa"
            description="O prazo conta do aviso de que o equipamento está pronto, não da entrada: o tempo de bancada é seu."
          >
            <Field
              label="Dias de guarda sem custo"
              inputMode="numeric"
              placeholder="60"
              hint="Prazo para o cliente retirar sem pagar nada."
              {...text("storageGraceDays")}
            />
            <Field
              label="Taxa por dia de atraso"
              inputMode="decimal"
              placeholder="0,00"
              hint="Por equipamento, a cada dia depois do prazo."
              {...text("storageDailyFee")}
            />
          </FormSection>

          {semTaxa && (
            <Alert tone="warning" title="A cláusula vai sair sem valor">
              <p>
                Com a taxa em zero, o documento diz apenas que a guarda passa a ser cobrada
                pelo valor vigente. Para cobrar de fato, o cliente precisa ter conhecido o
                valor antes de deixar o equipamento — então preencha a taxa aqui.
              </p>
            </Alert>
          )}

          <section>
            <h3 className="text-sm font-semibold text-slate-800">Como sai na folha</h3>
            <ol className="mt-2 list-decimal space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-8 text-xs leading-relaxed text-slate-700">
              {preview.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-slate-500">
              O texto cita os arts. 627, 628 e 644 do Código Civil. Vale passar a redação por
              um advogado antes de usar em volume — cláusula de contrato de adesão abusiva é
              nula, e a nulidade só aparece quando o cliente contesta.
            </p>
          </section>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className={buttonClass({ size: "sm", className: "disabled:opacity-60 disabled:hover:translate-y-0" })}
        >
          {saving && <Spinner className="size-4 border-white/40 border-t-white" />}
          {saving ? "Salvando…" : "Salvar termos"}
        </button>
      </div>
    </form>
  );
}
