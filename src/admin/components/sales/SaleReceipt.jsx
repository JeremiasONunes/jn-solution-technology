import { formatCurrency, formatDate, formatDateTime } from "../../lib/format";
import { paymentMethods } from "../../models";
import { companyContactLines, defaultCompany } from "../../config/company";
import PrintLogo from "../brand/PrintLogo";

/**
 * Comprovante de venda de balcão.
 *
 * Curto de propósito: a venda do balcão não tem diagnóstico nem histórico, só
 * o que saiu, por quanto e como foi pago. Mesma folha A4 da ordem de serviço
 * para não precisar de outra configuração de impressão.
 */
export default function SaleReceipt({ sale, company = defaultCompany, generatedAt }) {
  const contact = companyContactLines(company);
  const method = paymentMethods.find((item) => item.value === sale.method);
  const cancelled = sale.status === "cancelada";

  return (
    <article className="mx-auto w-[210mm] bg-white p-[14mm] text-[10.5pt] leading-snug text-slate-900 shadow-xl print:w-auto print:p-0 print:shadow-none">
      <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-4">
        <div>
          <PrintLogo company={company} />
          {company.document && (
            <p className="mt-2 text-[9pt] text-slate-600">CNPJ/CPF: {company.document}</p>
          )}
          {contact.length > 0 && (
            <p className="mt-1 text-[9pt] text-slate-600">{contact.join(" · ")}</p>
          )}
        </div>

        <div className="shrink-0 text-right">
          <p className="font-display text-[13pt] font-bold tracking-wide">COMPROVANTE DE VENDA</p>
          <p className="mt-0.5 font-mono text-[15pt] font-bold">{sale.label}</p>
          <p className="mt-1.5 text-[9pt] text-slate-700">
            Data: <span className="font-semibold">{formatDate(sale.date)}</span>
          </p>
          <p className="text-[9pt] text-slate-700">
            Pagamento: <span className="font-semibold">{method?.label ?? sale.method}</span>
          </p>
        </div>
      </header>

      {cancelled && (
        <p className="mt-4 border-2 border-slate-900 px-4 py-2 text-center font-display text-[12pt] font-bold tracking-wide">
          VENDA CANCELADA
          {sale.cancelledAt && (
            <span className="ml-2 text-[9pt] font-normal">em {formatDateTime(sale.cancelledAt)}</span>
          )}
        </p>
      )}

      <section className="mt-5">
        <h2 className="mb-2 border-b border-slate-300 pb-1 font-display text-[10pt] font-bold tracking-wide uppercase">
          Cliente
        </h2>
        <p className="font-medium">{sale.clientName ?? "Consumidor não identificado"}</p>
      </section>

      <section className="mt-5">
        <h2 className="mb-2 border-b border-slate-300 pb-1 font-display text-[10pt] font-bold tracking-wide uppercase">
          Produtos
        </h2>
        <table className="w-full border-collapse text-[10pt]">
          <thead>
            <tr className="border-b border-slate-400 text-left text-[8.5pt] tracking-wide text-slate-600 uppercase">
              <th scope="col" className="py-1.5 font-semibold">Produto</th>
              <th scope="col" className="w-24 py-1.5 font-semibold">Código</th>
              <th scope="col" className="w-14 py-1.5 text-center font-semibold">Qtd.</th>
              <th scope="col" className="w-28 py-1.5 text-right font-semibold">Unitário</th>
              <th scope="col" className="w-28 py-1.5 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {(sale.items ?? []).map((item) => (
              <tr key={item.productId} className="border-b border-slate-200 align-top">
                <td className="py-1.5 pr-3">{item.name}</td>
                <td className="py-1.5 font-mono text-[9pt]">{item.sku}</td>
                <td className="py-1.5 text-center tabular-nums">{item.qty}</td>
                <td className="py-1.5 text-right tabular-nums">{formatCurrency(item.price)}</td>
                <td className="py-1.5 text-right font-medium tabular-nums">
                  {formatCurrency((Number(item.price) || 0) * (Number(item.qty) || 0))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-5 flex justify-end break-inside-avoid">
        <dl className="w-[85mm]">
          <div className="flex items-center justify-between py-0.5">
            <dt className="text-slate-600">Subtotal</dt>
            <dd className="tabular-nums">{formatCurrency(sale.totals.subtotal)}</dd>
          </div>
          {sale.totals.discount > 0 && (
            <div className="flex items-center justify-between py-0.5">
              <dt className="text-slate-600">Desconto</dt>
              <dd className="tabular-nums">− {formatCurrency(sale.totals.discount)}</dd>
            </div>
          )}
          <div className="mt-1 flex items-center justify-between border-t-2 border-slate-900 pt-2">
            <dt className="font-display text-[11pt] font-bold">TOTAL</dt>
            <dd className="font-display text-[14pt] font-bold tabular-nums">
              {formatCurrency(sale.totals.total)}
            </dd>
          </div>
        </dl>
      </section>

      {sale.notes && (
        <section className="mt-5">
          <h2 className="mb-2 border-b border-slate-300 pb-1 font-display text-[10pt] font-bold tracking-wide uppercase">
            Observações
          </h2>
          <p className="whitespace-pre-line">{sale.notes}</p>
        </section>
      )}

      <p className="mt-10 border-t border-slate-200 pt-3 text-center text-[8pt] text-slate-500">
        Documento gerado pelo painel da {company.name} em {formatDate(generatedAt)}.
        {" "}Este comprovante não substitui documento fiscal.
      </p>
    </article>
  );
}
