import { useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { formatCurrency } from "../../lib/format";
import { productCategories, recordStatus } from "../../models";
import { emptyProduct, productMargin, validateProduct } from "../../services/products";
import { Alert, Card, Spinner } from "../ui/primitives";
import { Field, FormSection, SelectField, TextareaField } from "../ui/form";

/**
 * Formulário de produto, usado no cadastro e na edição.
 *
 * Na edição o saldo de estoque não aparece como campo: ele muda apenas por
 * movimentação registrada, para o número sempre ter uma explicação atrás.
 */
export default function ProductForm({
  initialValues = emptyProduct,
  mode = "create",
  submitLabel = "Salvar produto",
  onSubmit,
  onCancel,
}) {
  const [values, setValues] = useState(() => ({
    ...emptyProduct,
    ...initialValues,
    // números viram texto para o campo não brigar com a digitação
    costPrice: initialValues.costPrice === undefined ? "" : String(initialValues.costPrice ?? ""),
    salePrice: initialValues.salePrice === undefined ? "" : String(initialValues.salePrice ?? ""),
    stock: String(initialValues.stock ?? 0),
    minStock: String(initialValues.minStock ?? 0),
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

  const margin = productMargin({ salePrice: values.salePrice, costPrice: values.costPrice });

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateProduct(values);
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
        <FormSection title="Identificação" description="Como o produto aparece no catálogo e nas ordens.">
          <Field label="Nome" required className="sm:col-span-2" {...text("name")} />
          <Field
            label="Código"
            required
            placeholder="SSD-480-SATA"
            hint="Identificador único do item. Vira maiúsculas ao salvar."
            {...text("sku")}
          />
          <Field
            label="Categoria"
            required
            list="product-categories"
            placeholder="Componentes"
            hint="Escolha uma sugestão ou escreva uma nova."
            {...text("category")}
          />
          <Field label="Marca" {...text("brand")} />
          <Field label="Modelo" {...text("model")} />
        </FormSection>

        <FormSection title="Valores" description="O custo serve para acompanhar a margem; só o preço de venda é obrigatório.">
          <Field
            label="Preço de custo"
            inputMode="decimal"
            placeholder="0,00"
            hint="Quanto o item custa para a JNunes Tech."
            {...text("costPrice")}
          />
          <Field
            label="Preço de venda"
            required
            inputMode="decimal"
            placeholder="0,00"
            {...text("salePrice")}
          />
          <div className="self-end">
            <p className="mb-1.5 text-sm font-medium text-slate-700">Margem</p>
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-[15px] ${
                margin.negative
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : margin.unknown
                    ? "border-slate-200 bg-slate-50 text-slate-500"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {margin.unknown ? (
                "Informe o custo"
              ) : (
                <span className="font-semibold tabular-nums">
                  {formatCurrency(margin.value)} · {margin.percent.toFixed(1)}%
                </span>
              )}
            </div>
            {margin.negative && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                O preço de venda está abaixo do custo.
              </p>
            )}
          </div>
        </FormSection>

        <FormSection title="Estoque" description="O alerta do painel usa o estoque mínimo como gatilho.">
          {mode === "create" ? (
            <Field
              label="Estoque inicial"
              inputMode="numeric"
              hint="Depois do cadastro, o saldo muda só por movimentação."
              {...text("stock")}
            />
          ) : (
            <div>
              <p className="mb-1.5 text-sm font-medium text-slate-700">Estoque atual</p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[15px] font-semibold text-slate-700 tabular-nums">
                {values.stock}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Alterado apenas por movimentação, na ficha do produto.
              </p>
            </div>
          )}
          <Field
            label="Estoque mínimo"
            inputMode="numeric"
            hint="Abaixo ou igual a este número, o produto entra no alerta."
            {...text("minStock")}
          />
          <SelectField
            label="Situação"
            required
            value={values.status}
            onChange={(event) => update("status", event.target.value)}
            hint="Produtos inativos não aparecem para seleção em novas ordens."
          >
            {Object.values(recordStatus).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
        </FormSection>

        <FormSection title="Descrição" description="Detalhes que ajudam a escolher o item certo.">
          <TextareaField
            label="Descrição"
            className="sm:col-span-2 lg:col-span-3"
            rows={3}
            placeholder="Especificações, compatibilidade, observações de uso…"
            {...text("description")}
          />
        </FormSection>
      </Card>

      <datalist id="product-categories">
        {productCategories.map((option) => (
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
