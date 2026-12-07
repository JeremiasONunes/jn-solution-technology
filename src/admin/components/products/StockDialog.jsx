import { Boxes } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { formatCurrency, parseDecimal } from "../../lib/format";
import { paymentMethods, stockMovementTypes } from "../../models";
import { today } from "../../services/cash";
import { Alert, Spinner } from "../ui/primitives";
import { CheckboxField, Field, SelectField, TextareaField } from "../ui/form";

/**
 * Movimentação de estoque.
 *
 * Mostra o saldo antes e o saldo que vai resultar antes de gravar, porque
 * errar o tipo da movimentação é fácil e o efeito é silencioso.
 *
 * Em entrada, oferece lançar a compra como saída no caixa. Fica como opção, e
 * não automático, porque entrada de estoque não é sempre compra: devolução de
 * cliente e acerto de contagem entram sem ninguém ter pago nada.
 */
export default function StockDialog({
  product, open, busy = false, defaultMethod = "pix", onConfirm, onClose,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      aria-labelledby="stock-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      {open && product && (
        <Movement
          product={product}
          busy={busy}
          defaultMethod={defaultMethod}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      )}
    </dialog>
  );
}

function Movement({ product, busy, defaultMethod, onConfirm, onClose }) {
  const [type, setType] = useState("entrada");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState(null);

  const [spend, setSpend] = useState(true);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState(defaultMethod);
  const [date, setDate] = useState(() => today());
  // Enquanto você não digita o valor, ele acompanha a quantidade pelo custo
  // cadastrado. Depois de editar, para de ser sobrescrito.
  const [amountTouched, setAmountTouched] = useState(false);

  const cost = parseDecimal(product.costPrice);
  const before = Number(product.stock) || 0;
  const count = Math.trunc(Number(String(quantity).replace(",", ".")) || 0);
  const after = type === "entrada" ? before + count : type === "saida" ? before - count : count;
  const invalid = after < 0;
  const empty = quantity.trim() === "";
  const purchase = type === "entrada" && spend;

  function changeQuantity(raw) {
    const digits = raw.replace(/\D/g, "");
    setQuantity(digits);
    setError(null);
    if (!amountTouched && cost > 0) {
      const total = cost * (Number(digits) || 0);
      setAmount(total > 0 ? total.toFixed(2).replace(".", ",") : "");
    }
  }

  function submit(event) {
    event.preventDefault();
    if (empty) return setError("Informe a quantidade.");
    if (count < 0) return setError("A quantidade não pode ser negativa.");
    if (type !== "ajuste" && count === 0) return setError("Informe uma quantidade maior que zero.");
    if (invalid) return setError(`A saída deixaria o estoque negativo — saldo atual: ${before}.`);

    let expense = null;
    if (purchase) {
      if (parseDecimal(amount) <= 0) return setError("Informe quanto você pagou, ou desmarque o lançamento no caixa.");
      expense = { amount, method, date, description: `Compra de estoque — ${product.name}` };
    }

    setError(null);
    onConfirm({ type, quantity: count, note, expense });
  }

  return (
    <form onSubmit={submit}>
      <div className="flex items-start gap-3 border-b border-slate-200/80 px-6 py-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600">
          <Boxes className="size-5" aria-hidden="true" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <h2 id="stock-title" className="font-display text-base font-bold text-slate-900">
            Movimentar estoque
          </h2>
          <p className="mt-0.5 truncate text-sm text-slate-600">{product.name}</p>
        </div>
      </div>

      <div className="space-y-4 px-6 py-5">
        {error && (
          <Alert>
            <p>{error}</p>
          </Alert>
        )}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">Tipo de movimentação</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {stockMovementTypes.map((option) => (
              <label
                key={option.value}
                className={`cursor-pointer rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                  type === option.value
                    ? "border-blue-400 bg-blue-50 text-blue-800 ring-1 ring-blue-200"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="movement"
                  value={option.value}
                  checked={type === option.value}
                  onChange={() => {
                    setType(option.value);
                    setError(null);
                  }}
                  className="sr-only"
                />
                <span className="block font-semibold">{option.label}</span>
                <span className="mt-0.5 block text-xs opacity-80">{option.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <Field
          label={type === "ajuste" ? "Saldo contado" : "Quantidade"}
          required
          inputMode="numeric"
          autoFocus
          value={quantity}
          onChange={(event) => changeQuantity(event.target.value)}
          placeholder="0"
        />

        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="text-sm text-slate-600">
            Saldo atual <span className="font-semibold text-slate-900 tabular-nums">{before}</span>
          </div>
          <div aria-hidden="true" className="text-slate-300">
            →
          </div>
          <div className="text-sm text-slate-600">
            Depois{" "}
            <span
              className={`font-semibold tabular-nums ${invalid ? "text-rose-600" : "text-slate-900"}`}
            >
              {empty ? "—" : after}
            </span>
          </div>
        </div>

        {type === "entrada" && (
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <CheckboxField
              label="Lançar a compra como saída no caixa"
              checked={spend}
              onChange={(event) => {
                setSpend(event.target.checked);
                setError(null);
              }}
              hint={cost > 0
                ? `Custo cadastrado: ${formatCurrency(cost)} por unidade.`
                : "Este produto não tem custo cadastrado — informe quanto você pagou."}
            />

            {spend && (
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Field
                  label="Valor pago"
                  required
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setAmountTouched(true);
                    setError(null);
                  }}
                  placeholder="0,00"
                />
                <SelectField
                  label="Forma"
                  value={method}
                  onChange={(event) => setMethod(event.target.value)}
                >
                  {paymentMethods.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </SelectField>
                <Field
                  label="Data do pagamento"
                  type="date"
                  max={today()}
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </div>
            )}
          </div>
        )}

        <TextareaField
          label="Observação"
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Nota fiscal, fornecedor, ordem de serviço, contagem física…"
          hint="Fica guardada no histórico do produto."
        />
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200/80 px-6 py-4">
        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className={buttonClass({ variant: "secondary", size: "sm", className: "disabled:opacity-60" })}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={busy || empty || invalid}
          className={buttonClass({ size: "sm", className: "disabled:opacity-60 disabled:hover:translate-y-0" })}
        >
          {busy && <Spinner className="size-4 border-white/40 border-t-white" />}
          Registrar movimentação
        </button>
      </div>
    </form>
  );
}
