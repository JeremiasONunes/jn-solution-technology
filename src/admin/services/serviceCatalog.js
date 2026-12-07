import { formatCurrency, parseDecimal } from "../lib/format";
import { ordersRepo, servicesRepo } from "./db";

/**
 * Regras do catálogo de serviços.
 *
 * Serviço cobrado sob orçamento não tem preço fixo — o valor é definido na
 * ordem, caso a caso. Por isso o preço só é obrigatório nas cobranças fixa
 * e por hora, e aparece como "sob orçamento" no resto do painel.
 */

export const emptyService = {
  name: "",
  category: "",
  description: "",
  price: "",
  estimatedTime: "",
  billing: "fixo",
  status: "ativo",
};

const trim = (value) => String(value ?? "").trim();
const toNumber = parseDecimal;

function normalize(values) {
  const billing = ["fixo", "hora", "orcamento"].includes(values.billing) ? values.billing : "fixo";
  return {
    ...values,
    name: trim(values.name),
    category: trim(values.category),
    description: trim(values.description),
    // Sob orçamento o preço fica zerado de propósito: a tela mostra "sob
    // orçamento" em vez de um valor que não vale.
    price: billing === "orcamento" ? 0 : toNumber(values.price),
    estimatedTime: trim(values.estimatedTime),
    billing,
    status: values.status === "inativo" ? "inativo" : "ativo",
  };
}

/**
 * Valor de tabela como aparece na tela. Sob orçamento não há preço fixo, e
 * cobrança por hora precisa dizer que o valor é por hora.
 */
export function servicePriceLabel(service) {
  if (service?.billing === "orcamento") return "Sob orçamento";
  return formatCurrency(service?.price) + (service?.billing === "hora" ? " / h" : "");
}

export function validateService(values) {
  const errors = {};
  if (!trim(values.name)) errors.name = "Nome é obrigatório.";
  if (!trim(values.category)) errors.category = "Categoria é obrigatória.";

  if (values.billing !== "orcamento") {
    if (trim(values.price) === "") errors.price = "Informe o valor ou mude a cobrança para sob orçamento.";
    else if (toNumber(values.price) < 0) errors.price = "Valor não pode ser negativo.";
  }
  return errors;
}

/** Dois serviços com o mesmo nome confundiriam a escolha na ordem de serviço. */
async function assertUniqueName(name, exceptId) {
  const target = trim(name).toLowerCase();
  if (!target) return;
  const rows = await servicesRepo.list();
  const clash = rows.find((row) => trim(row.name).toLowerCase() === target && row.id !== exceptId);
  if (clash) throw new Error(`Já existe um serviço chamado "${clash.name}".`);
}

async function assertNotInOrders(id, name) {
  const orders = await ordersRepo.list();
  const used = orders.filter((order) => (order.services ?? []).some((item) => item.serviceId === id));
  if (used.length > 0) {
    const many = used.length > 1;
    throw new Error(
      `"${name}" aparece em ${used.length} ${many ? "ordens" : "ordem"} de serviço. ` +
        "Inative o serviço em vez de excluir, para não apagar o histórico.",
    );
  }
}

export async function listServices() {
  return servicesRepo.list();
}

export async function getService(id) {
  return servicesRepo.get(id);
}

export async function createService(values) {
  const data = normalize(values);
  await assertUniqueName(data.name);
  return servicesRepo.create(data);
}

export async function updateService(id, values) {
  const data = normalize(values);
  await assertUniqueName(data.name, id);
  return servicesRepo.update(id, data);
}

export async function removeService(id) {
  const service = await servicesRepo.get(id);
  if (!service) return false;
  await assertNotInOrders(id, service.name);
  return servicesRepo.remove(id);
}

export async function setServiceStatus(id, status) {
  return servicesRepo.update(id, { status: status === "inativo" ? "inativo" : "ativo" });
}

/** Ordens em que o serviço foi prestado, para medir o que mais sai. */
export async function getServiceUsage(id) {
  const orders = await ordersRepo.list();
  const rows = orders
    .map((order) => {
      const item = (order.services ?? []).find((entry) => entry.serviceId === id);
      return item ? { order, qty: Number(item.qty) || 0, price: Number(item.price) || 0 } : null;
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.order.openedAt ?? 0) - new Date(a.order.openedAt ?? 0));

  return {
    rows,
    orderCount: rows.length,
    totalQty: rows.reduce((sum, row) => sum + row.qty, 0),
    totalValue: rows.reduce((sum, row) => sum + row.qty * row.price, 0),
  };
}

/* -------------------------------- consulta -------------------------------- */

export const serviceFilterDefaults = { term: "", category: "todas", billing: "todas", status: "todos" };

export function filterServices(rows, filters = serviceFilterDefaults) {
  const { term, category, billing, status } = { ...serviceFilterDefaults, ...filters };
  const text = trim(term).toLowerCase();

  return rows.filter((row) => {
    if (category !== "todas" && row.category !== category) return false;
    if (billing !== "todas" && row.billing !== billing) return false;
    if (status !== "todos" && row.status !== status) return false;
    if (!text) return true;
    return [row.name, row.category, row.description, row.estimatedTime]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(text);
  });
}

export const serviceSorts = {
  nome: { label: "Nome (A–Z)", compare: (a, b) => String(a.name).localeCompare(String(b.name), "pt-BR") },
  recentes: { label: "Mais recentes", compare: (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0) },
  categoria: {
    label: "Categoria",
    compare: (a, b) =>
      String(a.category).localeCompare(String(b.category), "pt-BR") ||
      String(a.name).localeCompare(String(b.name), "pt-BR"),
  },
  maiorPreco: { label: "Maior valor", compare: (a, b) => toNumber(b.price) - toNumber(a.price) },
  menorPreco: { label: "Menor valor", compare: (a, b) => toNumber(a.price) - toNumber(b.price) },
};

export function sortServices(rows, key) {
  return [...rows].sort((serviceSorts[key] ?? serviceSorts.nome).compare);
}

export function serviceCategoryOptions(rows) {
  return [...new Set(rows.map((row) => row.category).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

export function serviceStats(rows) {
  const active = rows.filter((row) => row.status === "ativo");
  const priced = active.filter((row) => row.billing !== "orcamento" && toNumber(row.price) > 0);
  return {
    total: rows.length,
    active: active.length,
    quoted: active.filter((row) => row.billing === "orcamento").length,
    categories: new Set(active.map((row) => row.category).filter(Boolean)).size,
    averagePrice: priced.length
      ? priced.reduce((sum, row) => sum + toNumber(row.price), 0) / priced.length
      : 0,
  };
}
