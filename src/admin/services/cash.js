import { formatCurrency, parseDecimal } from "../lib/format";
import { cashPeriods, cashTypes, paymentMethods, posCategory } from "../models";
import { cashRepo, clientsRepo, ordersRepo, productsRepo, withTransaction } from "./db";
import { orderLabel, orderTotals } from "./orders";
import { stockMovement } from "./products";

/**
 * Caixa: entradas e saídas de dinheiro.
 *
 * O lançamento é a única fonte de verdade sobre dinheiro. Um recebimento de
 * ordem de serviço é um lançamento com `orderId`; uma despesa é um lançamento
 * sem vínculo. O que falta receber nunca é gravado — é derivado do total da
 * ordem menos os lançamentos ligados a ela.
 *
 * Guardar "pago: sim/não" na ordem *e* lançar no caixa colocaria o mesmo
 * dinheiro em dois lugares, que divergiriam no primeiro estorno.
 *
 * O lançamento aponta para o que lhe deu origem, e no máximo um destes vem
 * preenchido: `orderId` (recebimento de ordem), `productId` (compra de
 * estoque) ou `saleId` (venda no balcão). São vínculos de rastreio — só o de
 * ordem participa de cálculo, porque é dele que sai o saldo a receber.
 *
 * A data é texto "AAAA-MM-DD", comparada como texto. Nenhuma conta de período
 * passa por `new Date(iso)`, que leria a data como meia-noite em UTC e jogaria
 * o lançamento para o dia anterior em qualquer fuso a oeste de Greenwich.
 */

const trim = (value) => String(value ?? "").trim();

/* ------------------------------- datas ----------------------------------- */

/** Data local no formato de armazenamento, sem passar por UTC. */
export function toDateKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const today = () => toDateKey();

/**
 * Faixa do período como duas datas-texto inclusivas, ou null para "todos".
 * Mês e ano usam a virada real do calendário; as janelas em dias contam para
 * trás a partir de hoje, com hoje incluído.
 */
export function cashPeriodRange(period, reference = new Date()) {
  if (period === "todos") return null;

  const year = reference.getFullYear();
  const month = reference.getMonth();

  if (period === "mes") {
    return { from: toDateKey(new Date(year, month, 1)), to: toDateKey(new Date(year, month + 1, 0)) };
  }
  if (period === "mes-anterior") {
    return { from: toDateKey(new Date(year, month - 1, 1)), to: toDateKey(new Date(year, month, 0)) };
  }
  if (period === "ano") {
    return { from: toDateKey(new Date(year, 0, 1)), to: toDateKey(new Date(year, 11, 31)) };
  }

  const days = Number(period);
  if (!Number.isFinite(days) || days <= 0) return null;
  const start = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate() - (days - 1));
  return { from: toDateKey(start), to: toDateKey(reference) };
}

export const cashPeriodLabel = (period) =>
  cashPeriods.find((item) => item.value === period)?.label ?? "Período";

/* ------------------------------ lançamento -------------------------------- */

export const emptyEntry = {
  type: "entrada",
  date: today(),
  amount: "",
  method: "dinheiro",
  category: "",
  description: "",
  notes: "",
  orderId: "",
  productId: "",
  saleId: "",
};

export function validateEntry(values) {
  const errors = {};

  if (!cashTypes[values.type]) errors.type = "Escolha entrada ou saída.";

  const date = trim(values.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.date = "Informe a data do lançamento.";
  } else if (date > today()) {
    // O caixa registra o que já aconteceu. Data futura seria previsão, e
    // previsão no meio do saldo faria o caixa mentir sobre o que existe.
    errors.date = "A data não pode ser no futuro: o caixa registra o que já entrou ou saiu.";
  }

  const amount = parseDecimal(values.amount);
  if (!trim(values.amount)) errors.amount = "Informe o valor.";
  else if (amount <= 0) errors.amount = "O valor precisa ser maior que zero.";

  if (!paymentMethods.some((item) => item.value === values.method)) {
    errors.method = "Escolha a forma de pagamento.";
  }
  if (!trim(values.category)) errors.category = "Informe a categoria.";
  else if (isPosCategory(values.category) && !trim(values.saleId)) {
    errors.category = `"${posCategory}" é a categoria das vendas do PDV e não se lança à mão. Registre a venda no PDV: ela baixa o estoque e lança a entrada aqui.`;
  }
  if (!trim(values.description)) errors.description = "Descreva o lançamento.";

  return errors;
}

function normalize(values) {
  return {
    type: values.type,
    date: trim(values.date),
    amount: parseDecimal(values.amount),
    method: values.method,
    category: trim(values.category),
    description: trim(values.description),
    notes: trim(values.notes),
    orderId: trim(values.orderId) || null,
    productId: trim(values.productId) || null,
    saleId: trim(values.saleId) || null,
  };
}

export const getEntry = (id) => cashRepo.get(id);

/** Comparação tolerante: maiúsculas e espaços não devem servir de atalho. */
export const isPosCategory = (category) =>
  String(category ?? "").trim().toLowerCase() === posCategory.toLowerCase();

/**
 * A categoria das vendas do PDV só entra acompanhada do vínculo com a venda.
 *
 * A checagem vive aqui, no serviço, e não só no formulário: regra de negócio
 * guardada na tela é sugestão, não regra.
 */
function assertCategoryAllowed(data) {
  if (isPosCategory(data.category) && !data.saleId) {
    throw new Error(
      `"${posCategory}" é a categoria das vendas do PDV e não pode ser lançada à mão. ` +
        "Registre a venda no PDV — ela dá baixa no estoque e lança a entrada no caixa.",
    );
  }
}

/**
 * Lançamento no caixa. Vinculado a ordem, dentro de uma transação.
 *
 * O limite de recebimento é a parte difícil: "soma dos recebimentos ≤ total da
 * ordem" precisava varrer o caixa inteiro, e dentro de transação do Firestore
 * não existe consulta. Por isso o quanto já foi recebido mora na própria
 * ordem, em `paidAmount`, somado no mesmo ato que grava o lançamento.
 */
export async function createEntry(values) {
  const data = normalize(values);
  assertCategoryAllowed(data);
  if (!data.orderId) return cashRepo.create(data);

  await prepararRecebido(data.orderId);
  return withTransaction(async (tx) => {
    const order = await tx.get("orders", data.orderId);
    assertWithinBalance(order, recebidoDe(order), data.amount);
    const entry = tx.create("cash", data);
    if (contaComoRecebimento(data)) {
      tx.update("orders", data.orderId, { paidAmount: recebidoDe(order) + data.amount });
    }
    return entry;
  });
}

export async function updateEntry(id, values) {
  await assertNotFromSale(id, "editar");
  const data = normalize(values);
  assertCategoryAllowed(data);

  const antigo = await cashRepo.get(id);
  if (!antigo) throw new Error(`Registro ${id} não encontrado em cash.`);
  if (!antigo.orderId && !data.orderId) return cashRepo.update(id, data);

  /* Trocar a ordem do lançamento mexe em duas: a antiga devolve o valor, a
     nova recebe. Fora da transação só a migração, que é consulta. */
  for (const orderId of new Set([antigo.orderId, data.orderId].filter(Boolean))) {
    await prepararRecebido(orderId);
  }

  return withTransaction(async (tx) => {
    const afetadas = [...new Set([antigo.orderId, data.orderId].filter(Boolean))];
    const ordens = new Map();
    for (const orderId of afetadas) ordens.set(orderId, await tx.get("orders", orderId));

    /* Quanto cada ordem perde do valor antigo e ganha do novo. Separar em
       diferenças resolve de uma vez os três casos: mudou o valor, mudou de
       ordem, ou deixou de ser recebimento. */
    const diferenca = new Map(afetadas.map((orderId) => [orderId, 0]));
    const valorAntigo = contaComoRecebimento(antigo) ? Number(antigo.amount) || 0 : 0;
    if (antigo.orderId && valorAntigo) {
      diferenca.set(antigo.orderId, diferenca.get(antigo.orderId) - valorAntigo);
    }
    if (data.orderId && contaComoRecebimento(data)) {
      diferenca.set(data.orderId, diferenca.get(data.orderId) + data.amount);
    }

    if (data.orderId) {
      const destino = ordens.get(data.orderId);
      /* O valor antigo do próprio lançamento não conta contra o próprio
         limite, senão aumentar um recebimento já lançado seria sempre
         recusado. */
      const jaRecebido = recebidoDe(destino) - (data.orderId === antigo.orderId ? valorAntigo : 0);
      assertWithinBalance(destino, jaRecebido, data.amount);
    }

    tx.update("cash", id, data);
    for (const [orderId, delta] of diferenca) {
      const order = ordens.get(orderId);
      /* Ordem excluída não impede corrigir o lançamento: não há onde somar. */
      if (!delta || !order) continue;
      tx.update("orders", orderId, { paidAmount: Math.max(recebidoDe(order) + delta, 0) });
    }

    return { ...antigo, ...data, id };
  });
}

export async function removeEntry(id) {
  await assertNotFromSale(id, "excluir");
  const entry = await cashRepo.get(id);
  if (!entry) return false;
  if (!entry.orderId || !contaComoRecebimento(entry)) return cashRepo.remove(id);

  await prepararRecebido(entry.orderId);
  return withTransaction(async (tx) => {
    const order = await tx.get("orders", entry.orderId);
    const atual = await tx.get("cash", id);
    if (!atual) return false;
    tx.remove("cash", id);
    /* Ordem já excluída não impede apagar o lançamento: o valor tem de sair do
       caixa de qualquer jeito. */
    if (order) {
      tx.update("orders", order.id, {
        paidAmount: Math.max(recebidoDe(order) - (Number(atual.amount) || 0), 0),
      });
    }
    return true;
  });
}

/**
 * O lançamento de uma venda é o espelho dela em dinheiro: mexer nele por fora
 * deixaria o valor da venda e o valor recebido diferentes para sempre. O
 * caminho é cancelar a venda, que desfaz o lançamento e devolve o estoque.
 *
 * A compra de estoque não entra nesta regra: o vínculo com o produto é de
 * rastreio, e a mercadoria continua na prateleira mesmo se a despesa for
 * corrigida ou apagada.
 */
async function assertNotFromSale(id, action) {
  const entry = await cashRepo.get(id);
  if (entry?.saleId) {
    throw new Error(
      `Este lançamento pertence a uma venda do balcão e não pode ser ${action === "editar" ? "editado" : "excluído"} aqui. ` +
        "Cancele a venda para desfazer o recebimento e devolver os produtos ao estoque.",
    );
  }
}

/* --------------------------- ordens e recebimento ------------------------- */

/** Quanto já foi recebido de uma ordem e quanto ainda falta. */
export function orderPayment(order, entries) {
  const total = orderTotals(order).total;
  const linked = (entries ?? []).filter(
    (entry) => entry.orderId === order.id && entry.type === "entrada",
  );
  const paid = linked.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  const balance = Math.max(total - paid, 0);

  return {
    total,
    paid,
    balance,
    entries: linked,
    settled: balance === 0 && total > 0,
    partial: paid > 0 && balance > 0,
  };
}

/** Recebimento de uma ordem, já com a leitura pronta para a tela. */
export async function getOrderPayment(orderId) {
  const [order, entries] = await Promise.all([ordersRepo.get(orderId), cashRepo.list()]);
  if (!order) return null;
  return orderPayment(order, entries);
}

/** Só entrada soma ao recebido, igual ao que `orderPayment` conta para a tela. */
const contaComoRecebimento = (entry) => entry?.type === "entrada";

/** Quanto a ordem já recebeu, pelo campo que a transação mantém. */
const recebidoDe = (order) => Number(order?.paidAmount) || 0;

/**
 * Impede receber mais do que a ordem vale.
 *
 * Vale para qualquer lançamento vinculado a ordem, entrada ou saída, que é
 * como era antes desta etapa: despesa amarrada a uma ordem já recebida também
 * era recusada, e mudar isso agora seria mexer em regra que ninguém pediu.
 */
function assertWithinBalance(order, jaRecebido, amount) {
  if (!order) throw new Error("A ordem de serviço deste recebimento não existe mais.");

  const balance = Math.max(orderTotals(order).total - jaRecebido, 0);
  if (amount > balance + 0.005) {
    const label = orderLabel(order);
    throw new Error(
      balance === 0
        ? `A ${label} já está totalmente recebida.`
        : `O valor passa do que falta receber da ${label}: ${formatCurrency(balance)}.`,
    );
  }
}

/**
 * Preenche `paidAmount` na ordem a partir dos lançamentos que já existem.
 *
 * Migração preguiçosa: a varredura do caixa é consulta e não cabe na
 * transação, então acontece antes e só na primeira vez de cada ordem. A
 * gravação é condicional dentro de uma transação, para duas sessões fazendo
 * isso ao mesmo tempo não se atropelarem.
 */
async function prepararRecebido(orderId) {
  const order = await ordersRepo.get(orderId);
  if (!order) throw new Error("A ordem de serviço deste recebimento não existe mais.");
  if (Number.isFinite(Number(order.paidAmount))) return;

  const { paid } = orderPayment(order, await cashRepo.list());
  await withTransaction(async (tx) => {
    const atual = await tx.get("orders", orderId);
    if (Number.isFinite(Number(atual?.paidAmount))) return;
    tx.update("orders", orderId, { paidAmount: paid });
  });
}

/**
 * Confere `paidAmount` contra a soma de verdade dos lançamentos.
 *
 * Valor desnormalizado que desgarra é o modo de falha desta solução, e ele não
 * aparece em tela nenhuma: a ordem diria que está paga com o caixa discordando.
 * Devolve as ordens em desacordo, com os dois números, para a diferença ser
 * vista em vez de descoberta por reclamação de cliente.
 *
 * Nenhuma tela chama isto ainda — hoje serve ao teste e a quem for investigar.
 */
export async function conferirRecebidos() {
  const [orders, entries] = await Promise.all([ordersRepo.list(), cashRepo.list()]);
  return orders
    .map((order) => ({ order, guardado: recebidoDe(order), real: orderPayment(order, entries).paid }))
    .filter(({ order, guardado, real }) => order.paidAmount !== undefined && Math.abs(guardado - real) > 0.005);
}

/* --------------------------- compra de estoque ---------------------------- */

/**
 * Compra de estoque: a mercadoria entra e o dinheiro sai, num ato só.
 *
 * `expense` é opcional porque entrada de estoque não é sempre compra — pode
 * ser devolução de cliente ou acerto de contagem, e nesses casos não houve
 * pagamento. Quando vem, é validada antes de qualquer gravação: assim a
 * movimentação de estoque não acontece para depois a despesa ser recusada e
 * sobrar mercadoria sem o custo correspondente.
 */
export async function registerPurchase(productId, { quantity, note = "", expense = null }) {
  const product = await productsRepo.get(productId);
  if (!product) throw new Error("Produto não encontrado.");

  let values = null;
  if (expense) {
    values = {
      ...emptyEntry,
      ...expense,
      type: "saida",
      productId,
      category: trim(expense.category) || "Peças e componentes",
      description: trim(expense.description) || `Compra de estoque — ${product.name}`,
    };
    const errors = validateEntry(values);
    const first = Object.values(errors)[0];
    if (first) throw new Error(first);
  }

  /* A mercadoria e a despesa num ato só: entrar o estoque e falhar a despesa
     deixaria a compra sem registro de pagamento, e o contrário deixaria
     dinheiro saído sem mercadoria. */
  const at = new Date().toISOString();
  const data = values ? normalize(values) : null;
  if (data) assertCategoryAllowed(data);

  return withTransaction(async (tx) => {
    const atual = await tx.get("products", productId);
    const { patch } = stockMovement(atual, { type: "entrada", quantity, note, at });
    tx.update("products", productId, patch);
    /* Despesa de compra não se vincula a ordem, então não passa pelo limite de
       recebimento — que de todo modo é consulta e não cabe aqui. */
    const entry = data ? tx.create("cash", data) : null;
    return { product: { ...atual, ...patch, id: productId, updatedAt: at }, entry };
  });
}

/**
 * Ordens entregues ou concluídas que ainda têm saldo a receber.
 *
 * Canceladas ficam de fora: não há o que cobrar. Ordens ainda em andamento
 * também — o serviço não acabou, então não é cobrança atrasada.
 */
export function receivableOrders(orders, entries) {
  return orders
    .filter((order) => order.status === "concluida" || order.status === "entregue")
    .map((order) => ({ order, ...orderPayment(order, entries) }))
    .filter((row) => row.balance > 0)
    .sort((a, b) => b.balance - a.balance);
}

export async function listReceivables() {
  const [orders, entries, clients] = await Promise.all([
    ordersRepo.list(), cashRepo.list(), clientsRepo.list(),
  ]);
  return receivableOrders(orders, entries).map((row) => ({
    ...row,
    label: orderLabel(row.order),
    clientName: clients.find((client) => client.id === row.order.clientId)?.name ?? "Cliente removido",
  }));
}

/* -------------------------------- leitura -------------------------------- */

export function cashTotals(entries) {
  let income = 0;
  let expense = 0;
  for (const entry of entries ?? []) {
    const amount = Number(entry.amount) || 0;
    if (entry.type === "saida") expense += amount;
    else income += amount;
  }
  return { income, expense, result: income - expense, count: (entries ?? []).length };
}

/** Soma por categoria, da maior para a menor, para o relatório do período. */
export function groupByCategory(entries, type) {
  const map = new Map();
  for (const entry of entries ?? []) {
    if (entry.type !== type) continue;
    const key = entry.category || "Sem categoria";
    map.set(key, (map.get(key) ?? 0) + (Number(entry.amount) || 0));
  }
  return [...map.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

/** Soma por forma de pagamento — só das entradas, que é o que se concilia. */
export function groupByMethod(entries) {
  const totals = new Map();
  for (const entry of entries ?? []) {
    if (entry.type !== "entrada") continue;
    totals.set(entry.method, (totals.get(entry.method) ?? 0) + (Number(entry.amount) || 0));
  }
  return paymentMethods
    .map(({ value, label }) => ({ value, label, amount: totals.get(value) ?? 0 }))
    .filter((row) => row.amount > 0);
}

export const cashFilterDefaults = { term: "", type: "todos", method: "todos", period: "mes" };

export function filterEntries(rows, filters = cashFilterDefaults, reference = new Date()) {
  const { term, type, method, period } = { ...cashFilterDefaults, ...filters };
  const text = trim(term).toLowerCase();
  const range = cashPeriodRange(period, reference);

  return rows.filter((row) => {
    if (type !== "todos" && row.type !== type) return false;
    if (method !== "todos" && row.method !== method) return false;
    if (range && (row.date < range.from || row.date > range.to)) return false;
    if (!text) return true;

    const haystack = [row.description, row.category, row.notes, row.orderLabel, row.clientName, row.productName]
      .filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(text);
  });
}

export const cashSorts = [
  { value: "data-desc", label: "Mais recentes" },
  { value: "data-asc", label: "Mais antigos" },
  { value: "valor-desc", label: "Maior valor" },
  { value: "valor-asc", label: "Menor valor" },
];

export function sortEntries(rows, sort = "data-desc") {
  const copy = [...rows];
  const amount = (row) => Number(row.amount) || 0;
  // Empate na data cai para o momento do registro: dois lançamentos do mesmo
  // dia precisam sair sempre na mesma ordem, senão a lista "pula" entre cargas.
  const byDate = (a, b) =>
    a.date === b.date
      ? String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? ""))
      : a.date.localeCompare(b.date);

  switch (sort) {
    case "data-asc": return copy.sort(byDate);
    case "valor-desc": return copy.sort((a, b) => amount(b) - amount(a));
    case "valor-asc": return copy.sort((a, b) => amount(a) - amount(b));
    default: return copy.sort((a, b) => byDate(b, a));
  }
}

/** Categorias já usadas, para o seletor sugerir o que você mesmo escreveu. */
export function usedCategories(rows, type) {
  const found = new Set();
  for (const row of rows ?? []) {
    // Sem o filtro, as vendas já registradas trariam a categoria reservada de
    // volta para a lista de sugestões do formulário.
    if (row.type === type && row.category && !isPosCategory(row.category)) found.add(row.category);
  }
  return [...found].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Lançamentos com a ordem e o cliente resolvidos, para listar e pesquisar. */
export async function listEntriesView() {
  const [entries, orders, clients, products] = await Promise.all([
    cashRepo.list(), ordersRepo.list(), clientsRepo.list(), productsRepo.list(),
  ]);

  return entries.map((entry) => {
    const order = entry.orderId ? orders.find((row) => row.id === entry.orderId) : null;
    const product = entry.productId ? products.find((row) => row.id === entry.productId) : null;
    return {
      ...entry,
      orderLabel: order ? orderLabel(order) : null,
      // Produto excluído não apaga a despesa: o dinheiro saiu de verdade, e a
      // descrição do lançamento continua dizendo o que foi comprado.
      productName: product?.name ?? null,
      clientName: order ? clients.find((c) => c.id === order.clientId)?.name ?? null : null,
    };
  });
}

/** Opções para o formulário: ordens com saldo, para vincular um recebimento. */
export async function loadEntryOptions(currentOrderId = null) {
  const [orders, entries, clients] = await Promise.all([
    ordersRepo.list(), cashRepo.list(), clientsRepo.list(),
  ]);
  const name = (id) => clients.find((client) => client.id === id)?.name ?? "Cliente removido";

  const open = orders
    .filter((order) => order.status !== "cancelada")
    .map((order) => ({ order, ...orderPayment(order, entries) }))
    .filter((row) => row.balance > 0 || row.order.id === currentOrderId)
    .sort((a, b) => String(b.order.openedAt).localeCompare(String(a.order.openedAt)))
    .map((row) => ({
      id: row.order.id,
      label: orderLabel(row.order),
      clientName: name(row.order.clientId),
      balance: row.balance,
    }));

  return { orders: open, categories: { entrada: usedCategories(entries, "entrada"), saida: usedCategories(entries, "saida") } };
}
