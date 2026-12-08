import { useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { clauseTokens, defaultStorageClause, defaultTerms, storageTermLines } from "../../config/terms";
import { parseDecimal } from "../../lib/format";
import { normalizeTerms, saveSettings, validateTerms } from "../../services/settings";
import { Alert, Card, CardHeader, Spinner } from "../ui/primitives";
import { Field, FormSection, TextareaField } from "../ui/form";
import { useToast } from "../ui/toastContext";

/**
 * Prazo, taxa e texto da cláusula de guarda que saem na ordem impressa.
 *
 * Mostra a cláusula montada com os valores do formulário, porque é esse texto
 * que o cliente assina: conferir o número depois de impresso é tarde.
 *
 * O texto é livre, mas os números entram por marcação. Deixar o prestador
 * digitar "60 dias" dentro da frase criaria duas verdades sobre o mesmo
 * prazo, e um dia o campo diria uma coisa e a folha outra.
 *
 * Enquanto a taxa estiver em zero a cláusula sai com uma lacuna no lugar do
 * valor, e o aviso diz isso. Cobrança de guarda precisa de valor dado a
 * conhecer antes da contratação (CDC, arts. 46 e 54) — um número que só
 * aparece na hora de cobrar não vale.
 */
export default function TermsForm({ terms, company }) {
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
  const noPadrao = String(values.storageClause ?? "").trim() === defaultStorageClause;
  const preview = storageTermLines(normalizeTerms(values), company?.name);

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

  function restoreClause() {
    update("storageClause", defaultStorageClause);
    toast.success("Texto voltou ao padrão. Salve para confirmar.");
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
          description="A ordem impressa traz esta cláusula em destaque, acima da assinatura do cliente."
        />
        <div className="space-y-6 px-5 py-5">
          <FormSection
            title="Prazos e taxa"
            description="O prazo conta do aviso de que o equipamento está pronto, não da entrada: o tempo de bancada é seu."
          >
            <Field
              label="Dias de guarda sem custo"
              inputMode="numeric"
              placeholder="60"
              hint="Prazo para retirar sem pagar nada."
              {...text("storageGraceDays")}
            />
            <Field
              label="Dias da notificação final"
              inputMode="numeric"
              placeholder="10"
              hint="Prazo extra concedido no segundo aviso."
              {...text("storageFinalNoticeDays")}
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
            <Alert tone="warning" title="A cláusula vai sair com o valor em branco">
              <p>
                Com a taxa em zero, a folha imprime uma lacuna no lugar do valor. Para cobrar
                de fato, o cliente precisa ter conhecido o valor antes de deixar o
                equipamento — então preencha a taxa aqui.
              </p>
            </Alert>
          )}

          <FormSection
            title="Texto da cláusula"
            description="Uma linha por item. As linhas viram a lista numerada que sai na folha."
          >
            <TextareaField
              label="Itens"
              rows={12}
              className="sm:col-span-2"
              hint="Linha em branco é ignorada."
              {...text("storageClause")}
            />
            <div className="sm:col-span-2">
              <p className="text-xs text-slate-600">
                Escreva os números por marcação, não à mão — assim mudar o campo acima muda a
                folha junto:
              </p>
              <ul className="mt-1 space-y-0.5 text-xs text-slate-600">
                {clauseTokens.map((item) => (
                  <li key={item.token}>
                    <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-slate-800">
                      {item.token}
                    </code>{" "}
                    {item.describe}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={restoreClause}
                disabled={noPadrao}
                className={buttonClass({
                  variant: "secondary",
                  size: "sm",
                  className: "mt-3 disabled:opacity-50 disabled:hover:translate-y-0",
                })}
              >
                {noPadrao ? "O texto já é o padrão" : "Voltar ao texto padrão"}
              </button>
            </div>
          </FormSection>

          <section>
            <h3 className="text-sm font-semibold text-slate-800">Como sai na folha</h3>
            <ol className="mt-2 list-decimal space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 py-3 pr-4 pl-8 text-xs leading-relaxed text-slate-700">
              {preview.map((line, index) => (
                <li key={`${index}-${line.slice(0, 24)}`}>{line}</li>
              ))}
            </ol>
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
