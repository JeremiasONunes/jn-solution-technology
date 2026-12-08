import { formatCurrency } from "../lib/format";

/**
 * Termos contratuais que saem impressos na ordem de serviço.
 *
 * O texto é editável em Configurações, e o padrão abaixo é o ponto de
 * partida. Os números não ficam escritos nele: entram por marcação, para
 * mudar o prazo ou a taxa em um lugar só e não existir folha emitida com um
 * número no campo e outro na cláusula.
 *
 * A taxa começa sem valor de propósito. Preço de guarda é decisão do
 * prestador, e um número inventado iria assinado para a mão do cliente.
 */

/** Marcações aceitas no texto da cláusula, com o que cada uma vira na folha. */
export const clauseTokens = [
  { token: "{empresa}", describe: "nome da empresa, como está em Configurações" },
  { token: "{prazo}", describe: "dias de guarda sem custo" },
  { token: "{prazoExtra}", describe: "dias da notificação final" },
  { token: "{taxa}", describe: "taxa por dia, já em reais" },
];

/**
 * Cláusula padrão de guarda do equipamento, um item por linha.
 *
 * A base é o Código Civil: os arts. 627 e 628 presumem onerosa a guarda
 * exercida por quem a pratica por profissão, e o art. 644 dá o direito de
 * retenção. Sem cláusula escrita e dada a conhecer antes da contratação, a
 * cobrança não se sustenta (CDC, arts. 46 e 54).
 *
 * O prazo conta do aviso de conclusão, e não da entrada do equipamento: o
 * tempo de bancada é do prestador, e cobrar guarda por ele seria cobrar o
 * cliente pela própria demora do serviço.
 *
 * O quinto item diz o que o prestador *não* pode fazer. Não é concessão: a
 * falta de retirada não transfere propriedade, e vender o equipamento sem
 * autorização ou ordem judicial é apropriação indébita, com ou sem cláusula.
 * Escrito na folha, evita a discussão.
 */
export const defaultStorageClause = [
  "Após a conclusão do serviço ou a comunicação da não aprovação do orçamento, o cliente será notificado pelos meios de contato informados no cadastro, devendo providenciar a retirada do equipamento no prazo de {prazo} dias corridos, contados da efetiva comunicação.",
  "Durante esse período, a {empresa} manterá o equipamento sob sua guarda, sem cobrança de taxa adicional de armazenamento, responsabilizando-se por sua conservação, observadas as condições e limitações legais aplicáveis.",
  "Decorrido o prazo de {prazo} dias sem a retirada do equipamento, a {empresa} poderá encaminhar nova notificação ao cliente, concedendo prazo adicional de {prazoExtra} dias corridos para a retirada e informando as providências cabíveis.",
  "Passado esse prazo, a guarda deixa de ser gratuita e passa a incidir taxa de {taxa} por dia, nos termos dos arts. 627 e 628 do Código Civil, que presumem onerosa a guarda exercida por quem a pratica por profissão ou atividade negocial.",
  "A ausência de retirada do equipamento não será interpretada, por si só, como abandono ou transferência de propriedade, ficando vedadas sua venda, apropriação ou destinação sem autorização do cliente ou fundamento legal.",
  "Em caso de inadimplemento dos valores referentes aos serviços previamente autorizados, a {empresa} poderá adotar as medidas legais cabíveis para a cobrança dos valores devidos, inclusive eventual direito de retenção, quando permitido pela legislação aplicável.",
].join("\n");

export const defaultTerms = {
  /** Dias de guarda sem custo, contados do aviso de que o equipamento está pronto. */
  storageGraceDays: 60,
  /** Dias concedidos na notificação final, depois de vencido o prazo. */
  storageFinalNoticeDays: 10,
  /** Taxa por dia de atraso, por equipamento. Zero significa "ainda não definida". */
  storageDailyFee: 0,
  /** Texto da cláusula, um item numerado por linha. */
  storageClause: defaultStorageClause,
};

/** Itens da cláusula já com as marcações resolvidas, prontos para a folha. */
export function storageTermLines(terms = defaultTerms, companyName = "") {
  const fee = positive(terms?.storageDailyFee);
  const values = {
    "{empresa}": String(companyName || "").trim() || "empresa prestadora",
    "{prazo}": String(whole(terms?.storageGraceDays, defaultTerms.storageGraceDays)),
    "{prazoExtra}": String(whole(terms?.storageFinalNoticeDays, defaultTerms.storageFinalNoticeDays)),
    // Sem taxa definida sai uma lacuna, e não "R$ 0,00": zero seria uma
    // promessa de guarda gratuita para sempre, que é o oposto da cláusula.
    "{taxa}": fee > 0 ? formatCurrency(fee) : "R$ ______",
  };

  return clauseText(terms)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/\{empresa\}|\{prazoExtra\}|\{prazo\}|\{taxa\}/g, (hit) => values[hit]));
}

const clauseText = (terms) => {
  const text = String(terms?.storageClause ?? "").trim();
  return text || defaultStorageClause;
};

const whole = (value, fallback) => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number > 0 ? number : fallback;
};

const positive = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};
