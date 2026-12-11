/** Vocabulário do domínio: status, tipos e rótulos usados pelos módulos. */

/**
 * Papéis do painel. O mesmo critério do `firestore.rules`: só "operador"
 * restringe, e qualquer outro valor — inclusive campo ausente — pode tudo.
 * Documento de acesso gravado antes de o campo existir não pode trancar o dono
 * fora do próprio painel, com conserto só pelo console.
 */
export const userRoles = {
  admin: { value: "admin", label: "Administrador" },
  operador: { value: "operador", label: "Operador" },
};

export const clientTypes = {
  pf: { value: "pf", label: "Pessoa física" },
  pj: { value: "pj", label: "Pessoa jurídica" },
};

export const recordStatus = {
  ativo: { value: "ativo", label: "Ativo", tone: "success" },
  inativo: { value: "inativo", label: "Inativo", tone: "neutral" },
};

/** Status da ordem de serviço, na ordem do fluxo de atendimento. */
export const orderStatus = {
  aberta: { value: "aberta", label: "Aberta", tone: "info", group: "aberta" },
  avaliacao: { value: "avaliacao", label: "Aguardando avaliação", tone: "info", group: "andamento" },
  aprovacao: { value: "aprovacao", label: "Aguardando aprovação", tone: "warning", group: "aprovacao" },
  aprovada: { value: "aprovada", label: "Aprovada", tone: "info", group: "andamento" },
  execucao: { value: "execucao", label: "Em execução", tone: "info", group: "andamento" },
  peca: { value: "peca", label: "Aguardando peça", tone: "warning", group: "andamento" },
  concluida: { value: "concluida", label: "Concluída", tone: "success", group: "concluida" },
  entregue: { value: "entregue", label: "Entregue", tone: "success", group: "concluida" },
  cancelada: { value: "cancelada", label: "Cancelada", tone: "danger", group: "cancelada" },
};

export const orderStatusList = Object.values(orderStatus);

export const serviceCategories = [
  "Manutenção",
  "Infraestrutura",
  "Redes",
  "Suporte",
  "Consultoria",
  "Desenvolvimento",
];

export const productCategories = [
  "Periféricos",
  "Componentes",
  "Armazenamento",
  "Redes",
  "Cabos e adaptadores",
  "Software",
];

export const billingTypes = [
  { value: "fixo", label: "Valor fixo" },
  { value: "hora", label: "Por hora" },
  { value: "orcamento", label: "Sob orçamento" },
];

export const attendanceTypes = [
  { value: "balcao", label: "Balcão" },
  { value: "domicilio", label: "Em domicílio" },
  { value: "remoto", label: "Remoto" },
  { value: "empresa", label: "Na empresa" },
];

/** Unidades federativas, para o seletor de endereço. */
export const brazilianStates = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS",
  "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC",
  "SP", "SE", "TO",
];

/** Movimentações de estoque. "ajuste" define o saldo; os outros somam e subtraem. */
export const stockMovementTypes = [
  { value: "entrada", label: "Entrada", tone: "success", hint: "Compra, devolução ou reposição." },
  { value: "saida", label: "Saída", tone: "warning", hint: "Uso em atendimento, perda ou venda avulsa." },
  { value: "ajuste", label: "Ajuste de saldo", tone: "info", hint: "Corrige o estoque para o valor contado." },
];

/** Situação do estoque de um produto, derivada do saldo e do mínimo. */
export const stockLevels = {
  zerado: { value: "zerado", label: "Sem estoque", tone: "danger" },
  baixo: { value: "baixo", label: "Estoque baixo", tone: "warning" },
  ok: { value: "ok", label: "Em estoque", tone: "success" },
};

/**
 * Fluxo permitido entre os status da ordem.
 *
 * Não é uma trilha única: do balcão uma ordem pode ir direto para execução, e
 * de execução pode voltar para "aguardando peça". O que o fluxo impede é o
 * salto sem sentido — por exemplo, entregar uma ordem que nunca foi concluída.
 * "entregue" é o fim da linha; "cancelada" pode ser reaberta.
 */
export const orderStatusTransitions = {
  aberta: ["avaliacao", "aprovacao", "aprovada", "execucao", "cancelada"],
  avaliacao: ["aprovacao", "aprovada", "execucao", "cancelada"],
  aprovacao: ["aprovada", "avaliacao", "cancelada"],
  aprovada: ["execucao", "peca", "cancelada"],
  execucao: ["peca", "concluida", "cancelada"],
  peca: ["execucao", "cancelada"],
  concluida: ["entregue", "execucao"],
  entregue: [],
  cancelada: ["aberta"],
};

/** Status que encerram a ordem: não contam como trabalho pendente. */
export const closedOrderStatuses = ["concluida", "entregue", "cancelada"];

/** Recortes de período da listagem de ordens. */
export const orderPeriods = [
  { value: "todos", label: "Todo o período", days: null },
  { value: "30", label: "Últimos 30 dias", days: 30 },
  { value: "90", label: "Últimos 90 dias", days: 90 },
  { value: "365", label: "Últimos 12 meses", days: 365 },
];

/** Etapas do atendimento: leitura mais larga que o status individual. */
export const orderStatusGroups = [
  { value: "aberta", label: "Abertas" },
  { value: "aprovacao", label: "Aguardando aprovação" },
  { value: "andamento", label: "Em andamento" },
  { value: "concluida", label: "Concluídas" },
  { value: "cancelada", label: "Canceladas" },
];

/**
 * Passo natural depois de cada status, para a ação de um clique.
 * Não é o único caminho possível — é o mais comum.
 */
export const orderStatusNext = {
  aberta: "avaliacao",
  avaliacao: "aprovacao",
  aprovacao: "aprovada",
  aprovada: "execucao",
  execucao: "concluida",
  peca: "execucao",
  concluida: "entregue",
  entregue: null,
  cancelada: null,
};

/** Rótulo em forma de ação: o botão diz o que faz, não só onde chega. */
export const orderStatusActions = {
  aberta: "Reabrir ordem",
  avaliacao: "Enviar para avaliação",
  aprovacao: "Enviar orçamento",
  aprovada: "Marcar como aprovada",
  execucao: "Iniciar execução",
  peca: "Aguardar peça",
  concluida: "Concluir",
  entregue: "Registrar entrega",
  cancelada: "Cancelar ordem",
};

/* ---------------------------------- caixa --------------------------------- */

/**
 * Um lançamento é dinheiro que já entrou ou já saiu, na data em que isso
 * aconteceu. Não existe lançamento previsto: o que está por receber é
 * derivado das ordens, não lançado no caixa.
 */
export const cashTypes = {
  entrada: { value: "entrada", label: "Entrada", tone: "success", sign: 1 },
  saida: { value: "saida", label: "Saída", tone: "danger", sign: -1 },
};

export const cashTypeList = Object.values(cashTypes);

export const paymentMethods = [
  { value: "dinheiro", label: "Dinheiro" },
  { value: "pix", label: "Pix" },
  { value: "debito", label: "Cartão de débito" },
  { value: "credito", label: "Cartão de crédito" },
  { value: "transferencia", label: "Transferência" },
  { value: "boleto", label: "Boleto" },
];

/**
 * Categoria das vendas de produto. É do sistema, não sugestão: só o PDV
 * escreve nela.
 *
 * Venda de produto lançada à mão no caixa não baixa estoque e não deixa
 * registro do que foi vendido — o dinheiro aparece e a mercadoria não sai.
 * Fechar essa porta é o que mantém o estoque e o caixa contando a mesma
 * história.
 */
export const posCategory = "Venda de produto";

/**
 * Sugestões de categoria de entrada. São texto livre: a lista orienta, não
 * limita — com a exceção de `posCategory`, que o caixa recusa.
 */
export const incomeCategories = [
  "Serviço prestado",
  "Contrato de suporte",
  "Aporte do sócio",
  "Outras receitas",
];

export const expenseCategories = [
  "Peças e componentes",
  "Aluguel",
  "Energia e internet",
  "Combustível e deslocamento",
  "Ferramentas e equipamentos",
  "Impostos e taxas",
  "Pró-labore",
  "Outras despesas",
];

/**
 * Períodos do caixa. Mês fechado é a leitura que o dono do negócio faz, então
 * não dá para oferecer só janela corrida de dias como nas ordens.
 */
export const cashPeriods = [
  { value: "mes", label: "Este mês" },
  { value: "mes-anterior", label: "Mês passado" },
  { value: "7", label: "Últimos 7 dias" },
  { value: "30", label: "Últimos 30 dias" },
  { value: "ano", label: "Este ano" },
  { value: "todos", label: "Todo o período" },
];

/* ------------------------------ venda (PDV) ------------------------------- */

/**
 * A venda do balcão só tem dois estados. Não existe "aberta": no balcão o
 * pagamento e a entrega acontecem no mesmo ato — o que existe é desfazer.
 */
export const saleStatus = {
  concluida: { value: "concluida", label: "Concluída", tone: "success" },
  cancelada: { value: "cancelada", label: "Cancelada", tone: "danger" },
};

export const saleStatusList = Object.values(saleStatus);
