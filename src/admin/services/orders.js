import { formatOrderNumber, parseDecimal } from "../lib/format";
import {
  closedOrderStatuses, orderStatus, orderStatusNext, orderStatusTransitions,
} from "../models";
import { cashRepo, clientsRepo, currentUid, ordersRepo, productsRepo, servicesRepo, withTransaction } from "./db";
import { prepararContador, tomarNumeroNaTransacao } from "./counters";
import { stockMovement } from "./products";

/**
 * Regras das ordens de serviço.
 *
 * Os totais são sempre derivados dos itens — nunca gravados. Assim o valor
 * exibido não tem como divergir das linhas que o compõem. O status só muda
 * por transição permitida, e toda mudança entra no histórico.
 */

const trim = (value) => String(value ?? "").trim();
const toQty = (value) => Math.max(Math.trunc(parseDecimal(value)), 0);

const sumItems = (items = []) =>
  items.reduce((total, item) => total + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);

export function orderTotals(order) {
  const services = sumItems(order?.services);
  const products = sumItems(order?.products);
  const discount = Number(order?.discount) || 0;
  return { services, products, subtotal: services + products, discount, total: Math.max(services + products - discount, 0) };
}

/** Próximo número sequencial, contínuo mesmo após exclusões. */
/** Número legível da ordem, no ano em que ela foi aberta. */
export function orderLabel(order) {
  const year = order?.openedAt ? new Date(order.openedAt).getFullYear() : new Date().getFullYear();
  return formatOrderNumber(order?.number, year);
}

export const emptyOrder = {
  clientId: "",
  attendanceType: "balcao",
  equipment: { description: "", brand: "", model: "", serial: "" },
  reportedProblem: "",
  diagnosis: "",
  solution: "",
  notes: "",
  discount: "",
  services: [],
  products: [],
};

/* ------------------------------- validação -------------------------------- */

export function validateOrder(values) {
  const errors = {};
  if (!trim(values.clientId)) errors.clientId = "Escolha o cliente.";
  if (!trim(values.equipment?.description)) {
    errors.equipmentDescription = "Descreva o equipamento ou o serviço a ser feito.";
  }
  if (!trim(values.reportedProblem)) errors.reportedProblem = "Registre o serviço solicitado.";

  const items = [...(values.services ?? []), ...(values.products ?? [])];
  if (items.some((item) => toQty(item.qty) < 1)) {
    errors.items = "Todo item precisa de quantidade igual ou maior que 1.";
  } else if (items.some((item) => parseDecimal(item.price) < 0)) {
    errors.items = "Nenhum item pode ter valor negativo.";
  }

  const discount = parseDecimal(values.discount);
  const subtotal = sumItems(values.services) + sumItems(values.products);
  if (discount < 0) errors.discount = "Desconto não pode ser negativo.";
  else if (discount > subtotal) errors.discount = "O desconto não pode passar do subtotal dos itens.";

  return errors;
}

const normalizeItems = (items = [], key) =>
  items
    .filter((item) => item?.[key])
    .map((item) => ({
      [key]: item[key],
      name: trim(item.name),
      price: parseDecimal(item.price),
      qty: Math.max(toQty(item.qty), 1),
    }));

function normalize(values) {
  return {
    clientId: trim(values.clientId),
    attendanceType: trim(values.attendanceType) || "balcao",
    equipment: {
      description: trim(values.equipment?.description),
      brand: trim(values.equipment?.brand),
      model: trim(values.equipment?.model),
      serial: trim(values.equipment?.serial),
    },
    reportedProblem: trim(values.reportedProblem),
    diagnosis: trim(values.diagnosis),
    solution: trim(values.solution),
    notes: trim(values.notes),
    discount: parseDecimal(values.discount),
    services: normalizeItems(values.services, "serviceId"),
    products: normalizeItems(values.products, "productId"),
  };
}

/* --------------------------------- escrita -------------------------------- */


export async function getOrder(id) {
  return ordersRepo.get(id);
}

/** O número sai do contador dentro da transação: `max + 1` repetia número. */
export async function createOrder(values) {
  const data = normalize(values);
  const openedAt = new Date().toISOString();
  await prepararContador("orderNumber");

  return withTransaction(async (tx) => {
    const number = await tomarNumeroNaTransacao(tx, "orderNumber");
    return tx.create("orders", {
      ...data,
      number,
      openedAt,
      status: "aberta",
      stockWithdrawn: false,
      history: [{ at: openedAt, status: "aberta", note: "Ordem aberta.", by: currentUid() }],
    });
  });
}

/** A edição não mexe em status, número nem histórico: cada um tem sua via. */
export async function updateOrder(id, values) {
  return ordersRepo.update(id, normalize(values));
}

/**
 * Ordem concluída ou entregue é registro financeiro: não se apaga.
 * Para desfazer uma ordem que não deu em nada, o caminho é cancelar.
 */
export async function removeOrder(id) {
  const order = await ordersRepo.get(id);
  if (!order) return false;
  if (order.status === "concluida" || order.status === "entregue") {
    throw new Error(
      `A ${orderLabel(order)} está ${orderStatus[order.status]?.label.toLowerCase()} e faz parte do ` +
        "histórico de faturamento. Ordens concluídas ou entregues não podem ser excluídas.",
    );
  }

  // Excluir a ordem deixaria o lançamento do caixa apontando para o vazio, e
  // o dinheiro recebido sem origem. O estorno tem de ser explícito, no caixa.
  const entries = (await cashRepo.list()).filter((entry) => entry.orderId === id);
  if (entries.length > 0) {
    const many = entries.length > 1;
    throw new Error(
      `A ${orderLabel(order)} tem ${entries.length} ${many ? "lançamentos" : "lançamento"} de caixa ` +
        `${many ? "vinculados" : "vinculado"}. Exclua ${many ? "os lançamentos" : "o lançamento"} ` +
        "no caixa antes de excluir a ordem.",
    );
  }

  return ordersRepo.remove(id);
}

export function canTransitionTo(from, to) {
  return (orderStatusTransitions[from] ?? []).includes(to);
}

/** Status para onde a ordem pode ir a partir de onde está. */
export function nextStatusOptions(from) {
  return (orderStatusTransitions[from] ?? []).map((value) => orderStatus[value]).filter(Boolean);
}

/** O passo mais provável a partir de onde a ordem está, ou null no fim do fluxo. */
export function primaryNextStatus(status) {
  const next = orderStatusNext[status];
  return next && canTransitionTo(status, next) ? orderStatus[next] : null;
}

/**
 * Próximos status na ordem em que fazem sentido na tela: o passo natural
 * primeiro, cancelar por último — cancelar nunca deve ser o botão mais fácil.
 */
export function orderedNextStatuses(status) {
  const primary = orderStatusNext[status];
  const rank = (option) => (option.value === primary ? 0 : option.value === "cancelada" ? 2 : 1);
  return nextStatusOptions(status).sort((a, b) => rank(a) - rank(b));
}

/** Muda o status e registra a mudança no histórico, numa operação só. */
export async function changeOrderStatus(id, status, note = "") {
  const order = await ordersRepo.get(id);
  if (!order) throw new Error("Ordem não encontrada.");
  if (order.status === status) throw new Error("A ordem já está neste status.");

  if (!canTransitionTo(order.status, status)) {
    const from = orderStatus[order.status]?.label ?? order.status;
    const to = orderStatus[status]?.label ?? status;
    const allowed = nextStatusOptions(order.status);
    throw new Error(
      allowed.length === 0
        ? `A ordem está ${from.toLowerCase()} e não pode mudar de status.`
        : `Não é possível ir de "${from}" para "${to}". Opções: ${allowed.map((s) => s.label).join(", ")}.`,
    );
  }

  const entry = { at: new Date().toISOString(), status, note: trim(note), by: currentUid() };
  return ordersRepo.update(id, { status, history: [...(order.history ?? []), entry] });
}

/* ---------------------------- baixa de estoque ---------------------------- */

/**
 * Dá baixa no estoque dos produtos da ordem.
 *
 * É uma ação explícita, não um efeito colateral de concluir a ordem: baixa
 * automática que dispara duas vezes corrompe o saldo em silêncio. O saldo de
 * todos os itens é conferido antes de mexer em qualquer um, e a ordem fica
 * marcada para a baixa não poder ser repetida.
 */
export async function withdrawStock(id) {
  const order = await ordersRepo.get(id);
  if (!order) throw new Error("Ordem não encontrada.");
  if (order.stockWithdrawn) throw new Error("A baixa de estoque desta ordem já foi registrada.");

  const items = (order.products ?? []).filter((item) => item.productId && Number(item.qty) > 0);
  if (items.length === 0) throw new Error("Esta ordem não tem produtos para dar baixa.");

  /* Quantidade por produto, somando itens repetidos: duas linhas do mesmo
     produto são uma saída só, contra o mesmo saldo. */
  const pedido = new Map();
  for (const item of items) {
    pedido.set(item.productId, (pedido.get(item.productId) ?? 0) + Number(item.qty));
  }
  const nomes = new Map(items.map((item) => [item.productId, item.name]));

  const label = orderLabel(order);
  const at = new Date().toISOString();

  return withTransaction(async (tx) => {
    const produtos = new Map();
    for (const productId of pedido.keys()) {
      produtos.set(productId, await tx.get("products", productId));
    }
    /* A marca é relida dentro da transação: sem isso duas baixas disparadas
       juntas passariam as duas pela checagem de fora e o estoque sairia em
       dobro. */
    const atual = await tx.get("orders", id);
    if (atual?.stockWithdrawn) throw new Error("A baixa de estoque desta ordem já foi registrada.");

    const problems = [];
    for (const [productId, qty] of pedido) {
      const product = produtos.get(productId);
      if (!product) problems.push(`${nomes.get(productId)} (não está mais no catálogo)`);
      else if ((Number(product.stock) || 0) < qty) {
        problems.push(`${product.name} (pede ${qty}, tem ${product.stock})`);
      }
    }
    if (problems.length > 0) {
      throw new Error(`Saldo insuficiente em: ${problems.join("; ")}. Reponha o estoque antes de dar baixa.`);
    }

    for (const [productId, qty] of pedido) {
      const { patch } = stockMovement(produtos.get(productId), {
        type: "saida",
        quantity: qty,
        note: `Baixa da ${label}`,
        at,
      });
      tx.update("products", productId, patch);
    }

    const patch = { stockWithdrawn: true, stockWithdrawnAt: at };
    tx.update("orders", id, patch);
    return { ...order, ...patch };
  });
}

/* -------------------------------- consulta -------------------------------- */

/** Ordem com cliente, totais e número legível já resolvidos para a tela. */
export async function listOrdersView() {
  const [orders, clients] = await Promise.all([ordersRepo.list(), clientsRepo.list()]);
  const byId = new Map(clients.map((client) => [client.id, client]));

  return orders.map((order) => ({
    ...order,
    client: byId.get(order.clientId) ?? null,
    clientName: byId.get(order.clientId)?.name ?? "Cliente removido",
    totals: orderTotals(order),
    label: orderLabel(order),
    open: !closedOrderStatuses.includes(order.status),
  }));
}

export async function getOrderView(id) {
  const order = await ordersRepo.get(id);
  if (!order) return null;
  const client = order.clientId ? await clientsRepo.get(order.clientId) : null;
  return {
    ...order,
    client,
    clientName: client?.name ?? "Cliente removido",
    totals: orderTotals(order),
    label: orderLabel(order),
    open: !closedOrderStatuses.includes(order.status),
  };
}

/**
 * Catálogos para montar o formulário de ordem: só itens ativos, em ordem
 * alfabética. O cliente da própria ordem entra na lista mesmo se tiver sido
 * inativado depois da abertura — senão editar a ordem apagaria o vínculo.
 */
export async function loadOrderOptions(currentClientId = null) {
  const [clients, products, services] = await Promise.all([
    clientsRepo.list(), productsRepo.list(), servicesRepo.list(),
  ]);
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), "pt-BR");
  const active = (rows) => rows.filter((row) => row.status === "ativo").sort(byName);

  const clientOptions = active(clients);
  if (currentClientId && !clientOptions.some((row) => row.id === currentClientId)) {
    const current = clients.find((row) => row.id === currentClientId);
    if (current) clientOptions.unshift(current);
  }

  return { clients: clientOptions, products: active(products), services: active(services) };
}

export const orderFilterDefaults = { term: "", situation: "todas", attendance: "todos", period: "todos" };

/**
 * `situation` aceita "grupo:<etapa>" ou "status:<status>", porque a listagem
 * oferece as duas leituras no mesmo seletor.
 */
export function filterOrders(rows, filters = orderFilterDefaults) {
  const { term, situation, attendance, period } = { ...orderFilterDefaults, ...filters };
  const text = trim(term).toLowerCase();
  const numeric = text.replace(/\D/g, "");
  const limit = period === "todos" ? null : Date.now() - Number(period) * 86_400_000;

  return rows.filter((row) => {
    if (situation.startsWith("grupo:") && orderStatus[row.status]?.group !== situation.slice(6)) return false;
    if (situation.startsWith("status:") && row.status !== situation.slice(7)) return false;
    if (attendance !== "todos" && row.attendanceType !== attendance) return false;
    if (limit && new Date(row.openedAt ?? 0).getTime() < limit) return false;
    if (!text) return true;

    const haystack = [row.label, row.clientName, row.equipment?.description, row.equipment?.brand,
      row.equipment?.model, row.equipment?.serial, row.reportedProblem]
      .filter(Boolean).join(" ").toLowerCase();
    if (haystack.includes(text)) return true;
    return numeric.length > 0 && String(row.number).includes(numeric);
  });
}

export const orderSorts = {
  recentes: { label: "Mais recentes", compare: (a, b) => new Date(b.openedAt ?? 0) - new Date(a.openedAt ?? 0) },
  antigas: { label: "Mais antigas", compare: (a, b) => new Date(a.openedAt ?? 0) - new Date(b.openedAt ?? 0) },
  numero: { label: "Número", compare: (a, b) => (Number(b.number) || 0) - (Number(a.number) || 0) },
  maiorValor: { label: "Maior valor", compare: (a, b) => b.totals.total - a.totals.total },
};

export function sortOrders(rows, key) {
  return [...rows].sort((orderSorts[key] ?? orderSorts.recentes).compare);
}

/** Indicadores das ordens, todos derivados das linhas recebidas. */
export function orderStats(rows) {
  const byGroup = (group) => rows.filter((row) => orderStatus[row.status]?.group === group);
  const billed = rows.filter((row) => row.status === "concluida" || row.status === "entregue");
  const open = rows.filter((row) => row.open);

  return {
    total: rows.length,
    aberta: byGroup("aberta").length,
    andamento: byGroup("andamento").length,
    aprovacao: byGroup("aprovacao").length,
    concluida: byGroup("concluida").length,
    cancelada: byGroup("cancelada").length,
    open: open.length,
    openValue: open.reduce((sum, row) => sum + row.totals.total, 0),
    revenue: billed.reduce((sum, row) => sum + row.totals.total, 0),
    ticket: billed.length ? billed.reduce((sum, row) => sum + row.totals.total, 0) / billed.length : 0,
    pendingWithdrawal: rows.filter(
      (row) => !row.stockWithdrawn && (row.products ?? []).length > 0 &&
        (row.status === "concluida" || row.status === "entregue"),
    ).length,
  };
}
