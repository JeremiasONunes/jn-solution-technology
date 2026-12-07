import { formatCep, formatCpf, formatCurrency, formatDate, formatDateTime, formatPhone } from "../../lib/format";
import { attendanceTypes, billingTypes, orderStatus, paymentMethods } from "../../models";
import { companyContactLines, defaultCompany } from "../../config/company";
import PrintLogo from "../brand/PrintLogo";

/**
 * Ordem de serviço em folha A4, para entregar ao cliente.
 *
 * O desenho usa bordas em vez de fundos coloridos: muitas impressoras saem com
 * "gráficos de fundo" desligado, e um documento que depende de preenchimento
 * viraria um bloco branco. Aqui a estrutura se mantém de qualquer jeito.
 *
 * Não imprime as observações internas nem o histórico de status: o primeiro é
 * anotação sua, o segundo mistura recado interno com andamento. Este documento
 * é o que o cliente leva.
 */
/** `company`, `payment` e `generatedAt` vêm de fora: o documento é função pura das suas props. */
export default function OrderDocument({ order, company = defaultCompany, payment = null, generatedAt }) {
  const client = order.client;
  const status = orderStatus[order.status];
  const attendance = attendanceTypes.find((item) => item.value === order.attendanceType);
  const contact = companyContactLines(company);

  const address = client
    ? [
        [client.street, client.number].filter(Boolean).join(", "),
        client.complement,
        client.district,
        [client.city, client.state].filter(Boolean).join(" / "),
        client.cep ? `CEP ${formatCep(client.cep)}` : "",
      ].filter(Boolean).join(" · ")
    : "";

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
          <p className="font-display text-[13pt] font-bold tracking-wide">ORDEM DE SERVIÇO</p>
          <p className="mt-0.5 font-mono text-[15pt] font-bold">{order.label}</p>
          <p className="mt-1.5 text-[9pt] text-slate-700">
            Abertura: <span className="font-semibold">{formatDateTime(order.openedAt)}</span>
          </p>
          <p className="text-[9pt] text-slate-700">
            Situação: <span className="font-semibold">{status?.label ?? order.status}</span>
          </p>
          {attendance && (
            <p className="text-[9pt] text-slate-700">
              Atendimento: <span className="font-semibold">{attendance.label}</span>
            </p>
          )}
        </div>
      </header>

      <Section title="Cliente">
        {client ? (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5">
            <Row label="Nome" value={client.name} wide />
            {client.company && <Row label="Empresa" value={client.company} wide />}
            <Row label="CPF" value={formatCpf(client.cpf)} />
            <Row label="Telefone" value={formatPhone(client.phone)} />
            {client.email && <Row label="E-mail" value={client.email} wide />}
            {address && <Row label="Endereço" value={address} wide />}
          </dl>
        ) : (
          <p className="text-slate-600">Cliente não cadastrado.</p>
        )}
      </Section>

      <Section title="Equipamento">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5">
          <Row label="Descrição" value={order.equipment?.description} wide />
          <Row label="Marca" value={order.equipment?.brand} />
          <Row label="Modelo" value={order.equipment?.model} />
          {order.equipment?.serial && <Row label="Número de série" value={order.equipment.serial} wide />}
        </dl>
      </Section>

      <Section title="Serviço solicitado">
        <Paragraph value={order.reportedProblem} />
      </Section>

      {order.diagnosis && (
        <Section title="Diagnóstico técnico">
          <Paragraph value={order.diagnosis} />
        </Section>
      )}

      {order.solution && (
        <Section title="Solução aplicada">
          <Paragraph value={order.solution} />
        </Section>
      )}

      {order.services?.length > 0 && (
        <Section title="Serviços">
          <ItemTable items={order.services} idKey="serviceId" showBilling />
        </Section>
      )}

      {order.products?.length > 0 && (
        <Section title="Produtos aplicados">
          <ItemTable items={order.products} idKey="productId" />
        </Section>
      )}

      {payment && payment.entries.length > 0 && (
        <Section title="Recebimentos">
          <table className="w-full border-collapse text-[10pt]">
            <thead>
              <tr className="border-b border-slate-400 text-left text-[8.5pt] tracking-wide text-slate-600 uppercase">
                <th scope="col" className="py-1.5 font-semibold">Data</th>
                <th scope="col" className="py-1.5 font-semibold">Forma de pagamento</th>
                <th scope="col" className="w-28 py-1.5 text-right font-semibold">Valor</th>
              </tr>
            </thead>
            <tbody>
              {payment.entries.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-200">
                  <td className="py-1.5 tabular-nums">{formatDate(entry.date)}</td>
                  <td className="py-1.5">
                    {paymentMethods.find((item) => item.value === entry.method)?.label ?? entry.method}
                  </td>
                  <td className="py-1.5 text-right font-medium tabular-nums">
                    {formatCurrency(entry.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <section className="mt-5 flex justify-end break-inside-avoid">
        <dl className="w-[85mm]">
          <Total label="Serviços" value={formatCurrency(order.totals.services)} />
          <Total label="Produtos" value={formatCurrency(order.totals.products)} />
          <Total label="Subtotal" value={formatCurrency(order.totals.subtotal)} />
          {order.totals.discount > 0 && (
            <Total label="Desconto" value={`− ${formatCurrency(order.totals.discount)}`} />
          )}
          <div className="mt-1 flex items-center justify-between border-t-2 border-slate-900 pt-2">
            <dt className="font-display text-[11pt] font-bold">TOTAL</dt>
            <dd className="font-display text-[14pt] font-bold tabular-nums">
              {formatCurrency(order.totals.total)}
            </dd>
          </div>

          {payment && payment.paid > 0 && (
            <>
              <Total label="Recebido" value={`− ${formatCurrency(payment.paid)}`} />
              <div className="flex items-center justify-between border-t border-slate-400 pt-1.5">
                <dt className="font-display text-[10pt] font-bold">
                  {payment.settled ? "QUITADO" : "EM ABERTO"}
                </dt>
                <dd className="font-display text-[12pt] font-bold tabular-nums">
                  {formatCurrency(payment.balance)}
                </dd>
              </div>
            </>
          )}
        </dl>
      </section>

      <section className="mt-10 break-inside-avoid">
        <div className="grid grid-cols-2 gap-10">
          <Signature label="Assinatura do cliente" caption={client?.name} />
          <Signature label="Responsável técnico" caption={company.name} />
        </div>
        <p className="mt-6 border-t border-slate-200 pt-3 text-center text-[8pt] text-slate-500">
          Documento gerado pelo painel da {company.name} em {formatDate(generatedAt)}.
          {order.updatedAt && ` Última atualização da ordem: ${formatDateTime(order.updatedAt)}.`}
        </p>
      </section>
    </article>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-5 break-inside-avoid">
      <h2 className="mb-2 border-b border-slate-300 pb-1 font-display text-[10pt] font-bold tracking-wide uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Row({ label, value, wide = false }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <dt className="inline text-[9pt] text-slate-500">{label}: </dt>
      <dd className="inline font-medium">{value || "—"}</dd>
    </div>
  );
}

function Paragraph({ value }) {
  return <p className="whitespace-pre-line">{value || "—"}</p>;
}

function Total({ label, value }) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <dt className="text-slate-600">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Signature({ label, caption }) {
  return (
    <div className="text-center">
      <div className="h-10 border-b border-slate-900" />
      <p className="mt-1.5 text-[9pt] font-semibold">{label}</p>
      {caption && <p className="text-[8.5pt] text-slate-600">{caption}</p>}
    </div>
  );
}

/** Linhas de item com quantidade, valor unitário e total. */
function ItemTable({ items, idKey, showBilling = false }) {
  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
    0,
  );

  return (
    <table className="w-full border-collapse text-[10pt]">
      <thead>
        <tr className="border-b border-slate-400 text-left text-[8.5pt] tracking-wide text-slate-600 uppercase">
          <th scope="col" className="py-1.5 font-semibold">Descrição</th>
          <th scope="col" className="w-16 py-1.5 text-center font-semibold">Qtd.</th>
          <th scope="col" className="w-28 py-1.5 text-right font-semibold">Unitário</th>
          <th scope="col" className="w-28 py-1.5 text-right font-semibold">Total</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item, index) => (
          <tr key={`${item[idKey]}-${index}`} className="border-b border-slate-200 align-top">
            <td className="py-1.5 pr-3">
              {item.name}
              {showBilling && item.billing && (
                <span className="text-[8.5pt] text-slate-500">
                  {" "}
                  ({billingTypes.find((b) => b.value === item.billing)?.label})
                </span>
              )}
            </td>
            <td className="py-1.5 text-center tabular-nums">{item.qty}</td>
            <td className="py-1.5 text-right tabular-nums">{formatCurrency(item.price)}</td>
            <td className="py-1.5 text-right font-medium tabular-nums">
              {formatCurrency((Number(item.price) || 0) * (Number(item.qty) || 0))}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3} className="pt-1.5 pr-3 text-right text-[9pt] text-slate-600">Subtotal</td>
          <td className="pt-1.5 text-right font-semibold tabular-nums">{formatCurrency(subtotal)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
