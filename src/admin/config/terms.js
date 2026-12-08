import { formatCurrency } from "../lib/format";

/**
 * Termos contratuais que saem impressos na ordem de serviço.
 *
 * Prazo e valor ficam aqui e em Configurações, nunca escritos no meio do
 * documento: é cláusula de contrato, e o número precisa ser o mesmo em toda
 * folha emitida — inclusive nas que já foram assinadas.
 *
 * A taxa começa sem valor de propósito. Preço de guarda é decisão do
 * prestador, e um número inventado iria assinado para a mão do cliente.
 */
export const defaultTerms = {
  /** Dias de guarda sem custo, contados do aviso de que o equipamento está pronto. */
  storageGraceDays: 60,
  /** Taxa por dia de atraso, por equipamento. Zero significa "ainda não definida". */
  storageDailyFee: 0,
};

/**
 * Cláusula de guarda do equipamento, em linhas numeradas.
 *
 * O prazo conta do aviso de conclusão, e não da entrada do equipamento: o
 * tempo de bancada é do prestador, e cobrar guarda por ele seria cobrar o
 * cliente pela própria demora do serviço.
 *
 * A base é o Código Civil: os arts. 627 e 628 presumem onerosa a guarda
 * exercida por quem a pratica por profissão, e o art. 644 dá o direito de
 * retenção até o pagamento. Sem cláusula escrita e dada a conhecer antes da
 * contratação, a cobrança não se sustenta (CDC, arts. 46 e 54).
 */
export function storageTermLines(terms = defaultTerms) {
  const days = storageGraceDays(terms);
  const fee = storageDailyFee(terms);
  const valor = fee > 0
    ? `de ${formatCurrency(fee)} por dia e por equipamento`
    : "diária de armazenagem, no valor vigente informado pelo prestador";

  return [
    `Concluído o serviço — ou não aprovado o orçamento — o cliente é avisado pelos contatos registrados nesta ordem e tem ${days} dias corridos, contados desse aviso, para retirar o equipamento sem nenhum custo de guarda.`,
    `Passado esse prazo, a guarda deixa de ser gratuita e passa a incidir taxa ${valor}, nos termos dos arts. 627 e 628 do Código Civil, que presumem onerosa a guarda exercida por quem a pratica por profissão ou atividade negocial.`,
    "O equipamento pode ser retido até o pagamento do serviço e das despesas de guarda, na forma do art. 644 do Código Civil.",
    "Permanecendo o equipamento não retirado, o prestador notificará o cliente por escrito e poderá adotar as medidas legais cabíveis para a cobrança e a destinação do bem.",
  ];
}

export const storageGraceDays = (terms = defaultTerms) => {
  const days = Math.trunc(Number(terms?.storageGraceDays));
  return Number.isFinite(days) && days > 0 ? days : defaultTerms.storageGraceDays;
};

export const storageDailyFee = (terms = defaultTerms) => {
  const fee = Number(terms?.storageDailyFee);
  return Number.isFinite(fee) && fee > 0 ? fee : 0;
};
