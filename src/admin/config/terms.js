
import { formatCurrency } from "../lib/format";

/**
 * Termos contratuais impressos na ordem de serviço.
 *
 * O prazo de retirada é configurável.
 * A taxa de armazenamento permanece desabilitada por padrão,
 * podendo ser utilizada somente quando juridicamente admissível
 * e previamente informada ao cliente.
 */
export const defaultTerms = {
  /** Dias de guarda gratuita, contados da comunicação ao cliente. */
  storageGraceDays: 60,

  /** Taxa diária de guarda por equipamento. Zero = sem cobrança configurada. */
  storageDailyFee: 0,

  /** Prazo adicional concedido após a segunda notificação. */
  storageFinalNoticeDays: 10,
};

/**
 * Cláusulas contratuais referentes à conclusão do serviço,
 * retirada e guarda do equipamento.
 *
 * A contagem do prazo começa após a comunicação ao cliente
 * de que o serviço foi concluído ou de que o orçamento não
 * foi aprovado.
 *
 * Não presume abandono, transferência de propriedade ou
 * autorização automática para descarte do equipamento.
 */
export function storageTermLines(terms = defaultTerms) {
  const days = storageGraceDays(terms);
  const noticeDays = storageFinalNoticeDays(terms);
  const fee = storageDailyFee(terms);

  const feeNotice = fee > 0
    ? ` Eventuais despesas de guarda somente poderão ser cobradas quando legalmente admissíveis, previamente informadas e devidamente justificadas e comprovadas, observada a legislação de proteção ao consumidor.`
    : "";

  return [
    `Após a conclusão do serviço ou a comunicação da não aprovação do orçamento, o cliente será notificado pelos meios de contato informados no cadastro, devendo providenciar a retirada do equipamento no prazo de ${days} dias corridos, contados da efetiva comunicação.`,

    `Durante esse período, a JNunes Tech manterá o equipamento sob sua guarda, sem cobrança de taxa adicional de armazenamento, responsabilizando-se por sua conservação, observadas as condições e limitações legais aplicáveis.`,

    `Decorrido o prazo de ${days} dias sem a retirada do equipamento, a JNunes Tech poderá encaminhar nova notificação ao cliente, concedendo prazo adicional de ${noticeDays} dias corridos para a retirada e informando as providências cabíveis.`,

    `Passado esse prazo, a guarda deixa de ser gratuita e passa a incidir taxa de R$ ${fee} por dia, nos termos dos arts. 627 e 628 do Código Civil, que presumem onerosa a guarda exercida por quem a pratica por profissão ou atividade negocial." `,

    "A ausência de retirada do equipamento não será interpretada, por si só, como abandono ou transferência de propriedade, ficando vedadas sua venda, apropriação ou destinação sem autorização do cliente ou fundamento legal.",

    "Em caso de inadimplemento dos valores referentes aos serviços previamente autorizados, a JNunes Tech poderá adotar as medidas legais cabíveis para a cobrança dos valores devidos, inclusive eventual direito de retenção, quando permitido pela legislação aplicável.",
  ];
}

export const storageGraceDays = (terms = defaultTerms) => {
  const days = Math.trunc(Number(terms?.storageGraceDays));

  return Number.isFinite(days) && days > 0
    ? days
    : defaultTerms.storageGraceDays;
};

export const storageDailyFee = (terms = defaultTerms) => {
  const fee = Number(terms?.storageDailyFee);

  return Number.isFinite(fee) && fee > 0
    ? fee
    : 0;
};

export const storageFinalNoticeDays = (terms = defaultTerms) => {
  const days = Math.trunc(Number(terms?.storageFinalNoticeDays));

  return Number.isFinite(days) && days > 0
    ? days
    : defaultTerms.storageFinalNoticeDays;
};
