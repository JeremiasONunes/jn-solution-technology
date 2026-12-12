import { formatCep, formatCpf, formatCurrency, formatDate, formatDateTime, formatPhone } from "../../lib/format";
import { attendanceTypes, billingTypes, orderStatus, paymentMethods } from "../../models";
import { companyContactLines, defaultCompany } from "../../config/company";
import { defaultTerms, storageTermLines } from "../../config/terms";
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
 *
 * É denso de propósito, para fechar em uma folha. O que foi feito para isso,
 * porque cada decisão aqui parece arbitrária sozinha:
 *
 * - Cadastro e equipamento em três colunas, não duas: são campos curtos, e em
 *   duas colunas cada um consumia meia linha inteira.
 * - Diagnóstico e solução lado a lado: é o par mais longo da folha.
 * - Serviços e produtos em uma tabela só, com coluna de tipo: duas tabelas
 *   custavam dois cabeçalhos, dois subtotais e dois títulos de seção, e os
 *   subtotais já aparecem na faixa de totais.
 * - Recebimentos em uma linha corrida: eram três campos por lançamento, e uma
 *   tabela para isso gastava mais em cabeçalho do que em conteúdo.
 * - Totais na horizontal: na vertical a metade esquerda da folha ficava vazia.
 *
 * Ainda assim uma ordem muito preenchida passa de uma folha. Quem imprime
 * resolve o resto: `useFitToPage`, em OrderPrint, encolhe o documento até ele
 * caber.
 */
/** `company`, `terms`, `payment` e `generatedAt` vêm de fora: o documento é função pura das suas props. */
export default function OrderDocument({
  order,
  company = defaultCompany,
  terms = defaultTerms,
  payment = null,
  generatedAt,
}) {
  const client = order.client;
  const status = orderStatus[order.status];
  const attendance = attendanceTypes.find((item) => item.value === order.attendanceType);
  const contact = companyContactLines(company);
  const identity = [company.document && `CNPJ/CPF ${company.document}`, ...contact].filter(Boolean);

  const address = client
    ? [
        [client.street, client.number].filter(Boolean).join(", "),
        client.complement,
        client.district,
        [client.city, client.state].filter(Boolean).join(" / "),
        client.cep ? `CEP ${formatCep(client.cep)}` : "",
      ].filter(Boolean).join(" · ")
    : "";

  const items = [
    ...(order.services ?? []).map((item, index) => ({
      key: `servico-${item.serviceId}-${index}`,
      kind: "Serviço",
      name: item.name,
      detail: billingTypes.find((row) => row.value === item.billing)?.label,
      price: item.price,
      qty: item.qty,
    })),
    ...(order.products ?? []).map((item, index) => ({
      key: `produto-${item.productId}-${index}`,
      kind: "Produto",
      name: item.name,
      detail: null,
      price: item.price,
      qty: item.qty,
    })),
  ];

  const received = (payment?.entries ?? []).map((entry) => {
    const method = paymentMethods.find((row) => row.value === entry.method)?.label ?? entry.method;
    return `${formatDate(entry.date)} ${method} ${formatCurrency(entry.amount)}`;
  });

  return (
    <article className="mx-auto w-[210mm] bg-white p-[14mm] text-[9.5pt] leading-snug text-slate-900 shadow-xl print:shadow-none">
      <header className="flex items-start justify-between gap-6 border-b-2 border-slate-900 pb-2.5">
        <div>
          <PrintLogo company={company} compact />
          {identity.length > 0 && (
            <p className="mt-1.5 text-[8pt] text-slate-600">{identity.join(" · ")}</p>
          )}
        </div>

        <div className="shrink-0 text-right">
          {/* font-sans e não font-display em todo o documento: display é a fonte
              da marca na tela, mais larga, e aqui a altura é medida para caber em
              A4 e o papel é assinado pelo cliente. */}
          <p className="font-sans text-[11pt] font-bold tracking-wide">ORDEM DE SERVIÇO</p>
          <p className="font-mono text-[14pt] font-bold">{order.label}</p>
          <p className="mt-0.5 text-[8pt] text-slate-700">
            Abertura <span className="font-semibold">{formatDateTime(order.openedAt)}</span>
            {" · "}
            <span className="font-semibold">{status?.label ?? order.status}</span>
            {attendance && <> {" · "}<span className="font-semibold">{attendance.label}</span></>}
          </p>
        </div>
      </header>

      <Section title="Cliente">
        {client ? (
          <dl className="grid grid-cols-3 gap-x-5 gap-y-0.5">
            <Row label="Nome" value={client.name} span={client.company ? 2 : 3} />
            {client.company && <Row label="Empresa" value={client.company} />}
            <Row label="CPF" value={formatCpf(client.cpf)} />
            <Row label="Telefone" value={formatPhone(client.phone)} />
            {client.email && <Row label="E-mail" value={client.email} />}
            {address && <Row label="Endereço" value={address} span={3} />}
          </dl>
        ) : (
          <p className="text-slate-600">Cliente não cadastrado.</p>
        )}
      </Section>

      <Section title="Equipamento">
        <dl className="grid grid-cols-3 gap-x-5 gap-y-0.5">
          <Row label="Descrição" value={order.equipment?.description} span={3} />
          <Row label="Marca" value={order.equipment?.brand} />
          <Row label="Modelo" value={order.equipment?.model} />
          {order.equipment?.serial && <Row label="Série" value={order.equipment.serial} />}
        </dl>
      </Section>

      <Section title="Serviço solicitado">
        <Paragraph value={order.reportedProblem} />
      </Section>

      {(order.diagnosis || order.solution) && (
        <div className={order.diagnosis && order.solution ? "grid grid-cols-2 gap-x-5" : ""}>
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
        </div>
      )}

      {items.length > 0 && (
        <Section title="Serviços e produtos">
          <table className="w-full border-collapse text-[9pt]">
            <thead>
              <tr className="border-b border-slate-400 text-left text-[8pt] tracking-wide text-slate-600 uppercase">
                <th scope="col" className="w-16 py-1 font-semibold">Tipo</th>
                <th scope="col" className="py-1 font-semibold">Descrição</th>
                <th scope="col" className="w-12 py-1 text-center font-semibold">Qtd.</th>
                <th scope="col" className="w-24 py-1 text-right font-semibold">Unitário</th>
                <th scope="col" className="w-24 py-1 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.key} className="border-b border-slate-200 align-top">
                  <td className="py-1 pr-2 text-[8pt] text-slate-600">{item.kind}</td>
                  <td className="py-1 pr-3">
                    {item.name}
                    {item.detail && <span className="text-[8pt] text-slate-500"> ({item.detail})</span>}
                  </td>
                  <td className="py-1 text-center tabular-nums">{item.qty}</td>
                  <td className="py-1 text-right tabular-nums">{formatCurrency(item.price)}</td>
                  <td className="py-1 text-right font-medium tabular-nums">
                    {formatCurrency((Number(item.price) || 0) * (Number(item.qty) || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {received.length > 0 && (
        <Section title="Recebimentos">
          <p className="text-[9pt] tabular-nums">{received.join("  ·  ")}</p>
        </Section>
      )}

      <section className="mt-3 flex items-end justify-between gap-6 border-t-2 border-slate-900 pt-2 break-inside-avoid">
        <dl className="flex flex-wrap items-baseline gap-x-5 gap-y-0.5 text-[8.5pt] text-slate-700">
          <Amount label="Serviços" value={formatCurrency(order.totals.services)} />
          <Amount label="Produtos" value={formatCurrency(order.totals.products)} />
          <Amount label="Subtotal" value={formatCurrency(order.totals.subtotal)} />
          {order.totals.discount > 0 && (
            <Amount label="Desconto" value={`− ${formatCurrency(order.totals.discount)}`} />
          )}
          {payment?.paid > 0 && (
            <Amount label="Recebido" value={`− ${formatCurrency(payment.paid)}`} />
          )}
        </dl>

        <div className="shrink-0 text-right">
          <p className="font-sans text-[8pt] font-bold tracking-wide text-slate-600">TOTAL</p>
          <p className="font-sans text-[14pt] leading-none font-bold tabular-nums">
            {formatCurrency(order.totals.total)}
          </p>
          {payment && payment.paid > 0 && (
            <p className="mt-0.5 font-sans text-[9pt] font-bold">
              {payment.settled ? "QUITADO" : `EM ABERTO ${formatCurrency(payment.balance)}`}
            </p>
          )}
        </div>
      </section>

      {/*
        Em caixa com borda, e acima da assinatura, de propósito: cláusula que
        limita direito do consumidor em contrato de adesão só vale com destaque
        e conhecimento prévio (CDC, arts. 46 e 54, § 4º). Embaixo da assinatura
        ela não teria sido lida antes de assinar.
      */}
      <section className="mt-3 break-inside-avoid rounded-sm border border-slate-900 px-3 py-2">
        <h2 className="font-sans text-[8pt] font-bold tracking-wide uppercase">
          Termo de retirada e guarda do equipamento
        </h2>
        <ol className="mt-1 columns-2 gap-x-5 list-decimal pl-4 text-[8pt] leading-tight text-slate-800">
          {storageTermLines(terms, company.name).map((line, index) => (
            <li key={`${index}-${line.slice(0, 24)}`} className="mb-1 break-inside-avoid">
              {line}
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-3 break-inside-avoid">
        <p className="text-[7.5pt] text-slate-700">
          Ao assinar, o cliente declara ciência e concordância com os termos desta ordem de
          serviço, inclusive com o prazo de retirada e a taxa de guarda acima.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-10">
          <Signature label="Assinatura do cliente" caption={client?.name} />
          <Signature label="Responsável técnico" caption={company.name} />
        </div>
        <p className="mt-3 border-t border-slate-200 pt-1.5 text-center text-[7.5pt] text-slate-500">
          Documento gerado pelo painel da {company.name} em {formatDate(generatedAt)}.
          {order.updatedAt && ` Última atualização da ordem: ${formatDateTime(order.updatedAt)}.`}
        </p>
      </section>
    </article>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-3 break-inside-avoid">
      <h2 className="mb-1 border-b border-slate-300 pb-0.5 font-sans text-[8.5pt] font-bold tracking-wide uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

const spans = { 1: "", 2: "col-span-2", 3: "col-span-3" };

function Row({ label, value, span = 1 }) {
  return (
    <div className={spans[span] ?? ""}>
      <dt className="inline text-[8pt] text-slate-500">{label}: </dt>
      <dd className="inline font-medium">{value || "—"}</dd>
    </div>
  );
}

function Paragraph({ value }) {
  return <p className="whitespace-pre-line">{value || "—"}</p>;
}

function Amount({ label, value }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-slate-500">{label}</dt>
      <dd className="font-medium tabular-nums text-slate-900">{value}</dd>
    </div>
  );
}

function Signature({ label, caption }) {
  return (
    <div className="text-center">
      <div className="h-8 border-b border-slate-900" />
      <p className="mt-1 text-[8.5pt] font-semibold">{label}</p>
      {caption && <p className="text-[8pt] text-slate-600">{caption}</p>}
    </div>
  );
}
