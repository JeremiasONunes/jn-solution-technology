/** Vocabulário do domínio: status, tipos e rótulos usados pelos módulos. */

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
