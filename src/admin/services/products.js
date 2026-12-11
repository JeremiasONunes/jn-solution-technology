import { parseDecimal } from "../lib/format";
import { ordersRepo, productsRepo, salesRepo, withTransaction } from "./db";

/**
 * Regras do catálogo de produtos.
 *
 * Estoque só muda por aqui: a tela nunca escreve o saldo direto. Cada
 * movimentação registra de quanto para quanto foi e por quê, de forma que o
 * número na tela sempre tenha explicação.
 */

export const emptyProduct = {
  name: "",
  sku: "",
  category: "",
  brand: "",
  model: "",
  description: "",
  costPrice: "",
  salePrice: "",
  stock: "0",
  minStock: "0",
  status: "ativo",
};

const trim = (value) => String(value ?? "").trim();
const toNumber = parseDecimal;
const toCount = (value) => Math.max(Math.trunc(toNumber(value)), 0);

/** Guarda número como número e texto sem sobra de espaço. */
function normalize(values) {
  return {
    ...values,
    name: trim(values.name),
    sku: trim(values.sku).toUpperCase(),
    category: trim(values.category),
    brand: trim(values.brand),
    model: trim(values.model),
    description: trim(values.description),
    costPrice: toNumber(values.costPrice),
    salePrice: toNumber(values.salePrice),
    stock: toCount(values.stock),
    minStock: toCount(values.minStock),
    status: values.status === "inativo" ? "inativo" : "ativo",
  };
}

/* ------------------------------- validação -------------------------------- */

export function validateProduct(values) {
  const errors = {};
  if (!trim(values.name)) errors.name = "Nome é obrigatório.";
  if (!trim(values.sku)) errors.sku = "Código é obrigatório.";
  if (!trim(values.category)) errors.category = "Categoria é obrigatória.";

  const sale = toNumber(values.salePrice);
  if (trim(values.salePrice) === "") errors.salePrice = "Preço de venda é obrigatório.";
  else if (sale < 0) errors.salePrice = "Preço de venda não pode ser negativo.";

  if (trim(values.costPrice) !== "" && toNumber(values.costPrice) < 0) {
    errors.costPrice = "Preço de custo não pode ser negativo.";
  }
  if (toNumber(values.stock) < 0) errors.stock = "Estoque não pode ser negativo.";
  if (toNumber(values.minStock) < 0) errors.minStock = "Estoque mínimo não pode ser negativo.";

  return errors;
}

/**
 * Margem sobre o preço de venda. Não é erro vender abaixo do custo — pode ser
 * queima de estoque — então a tela avisa em vez de impedir.
 */
export function productMargin(product) {
  const sale = toNumber(product?.salePrice);
  const cost = toNumber(product?.costPrice);
  const value = sale - cost;
  return {
    value,
    percent: sale > 0 ? (value / sale) * 100 : 0,
    negative: cost > 0 && value < 0,
    unknown: cost === 0,
  };
}

/** Situação do saldo: sem estoque, abaixo do mínimo, ou em ordem. */
export function stockLevel(product) {
  const stock = toCount(product?.stock);
  const min = toCount(product?.minStock);
  if (stock <= 0) return "zerado";
  if (stock <= min) return "baixo";
  return "ok";
}

/* --------------------------------- escrita -------------------------------- */

/** O código do produto identifica o item no catálogo e não pode repetir. */
async function assertUniqueSku(sku, exceptId) {
  const target = trim(sku).toUpperCase();
  if (!target) return;
  const rows = await productsRepo.list();
  const clash = rows.find((row) => trim(row.sku).toUpperCase() === target && row.id !== exceptId);
  if (clash) throw new Error(`O código ${target} já está em uso pelo produto "${clash.name}".`);
}

/** Produto usado em ordem não pode ser excluído: a ordem perderia o item. */
/**
 * Produto vendido no balcão também não sai do cadastro.
 *
 * Sem isso, cancelar uma venda antiga tentaria devolver ao estoque um produto
 * que não existe mais, e o cancelamento pararia no meio.
 */
async function assertNotInSales(id, name) {
  const sales = await salesRepo.list();
  const used = sales.filter((sale) => (sale.items ?? []).some((item) => item.productId === id));
  if (used.length > 0) {
    const many = used.length > 1;
    throw new Error(
      `"${name}" aparece em ${used.length} ${many ? "vendas" : "venda"} de balcão. ` +
        "Inative o produto em vez de excluir, para não apagar o histórico.",
    );
  }
}

async function assertNotInOrders(id, name) {
  const orders = await ordersRepo.list();
  const used = orders.filter((order) => (order.products ?? []).some((item) => item.productId === id));
  if (used.length > 0) {
    const many = used.length > 1;
    throw new Error(
      `"${name}" aparece em ${used.length} ${many ? "ordens" : "ordem"} de serviço. ` +
        "Inative o produto em vez de excluir, para não apagar o histórico.",
    );
  }
}

export async function listProducts() {
  return productsRepo.list();
}

export async function getProduct(id) {
  return productsRepo.get(id);
}

export async function createProduct(values) {
  const data = normalize(values);
  await assertUniqueSku(data.sku);
  return productsRepo.create({ ...data, stockLog: [] });
}

export async function updateProduct(id, values) {
  const data = normalize(values);
  await assertUniqueSku(data.sku, id);
  // O saldo não vem do formulário: estoque muda apenas por movimentação,
  // que registra de quanto para quanto foi e por quê.
  delete data.stock;
  return productsRepo.update(id, data);
}

export async function removeProduct(id) {
  const product = await productsRepo.get(id);
  if (!product) return false;
  await assertNotInOrders(id, product.name);
  await assertNotInSales(id, product.name);
  return productsRepo.remove(id);
}

export async function setProductStatus(id, status) {
  return productsRepo.update(id, { status: status === "inativo" ? "inativo" : "ativo" });
}

/** Limite do histórico guardado por produto, para o localStorage não crescer sem fim. */
const STOCK_LOG_LIMIT = 30;

/**
 * Calcula o saldo novo e a linha do histórico, sem gravar nada.
 *
 * Fica separado da gravação porque a venda, a baixa da ordem e a compra
 * movimentam estoque dentro das próprias transações, e cada uma repetir estas
 * contas seria quatro lugares para a regra divergir. Função pura: pode rodar
 * de novo quando o Firestore reexecuta a transação.
 *
 * "entrada" soma, "saida" subtrai e "ajuste" define o saldo contado. Saída que
 * deixaria o estoque negativo é recusada: saldo negativo não existe na prateleira.
 */
export function stockMovement(product, { type, quantity, note = "", at = new Date().toISOString() }) {
  if (!product) throw new Error("Produto não encontrado.");

  const amount = Math.trunc(toNumber(quantity));
  if (amount < 0) throw new Error("A quantidade não pode ser negativa.");
  if (type !== "ajuste" && amount === 0) throw new Error("Informe uma quantidade maior que zero.");

  const before = toCount(product.stock);
  let after;
  if (type === "entrada") after = before + amount;
  else if (type === "saida") after = before - amount;
  else if (type === "ajuste") after = amount;
  else throw new Error("Tipo de movimentação inválido.");

  if (after < 0) {
    throw new Error(`Saída de ${amount} deixaria o estoque negativo — saldo atual: ${before}.`);
  }

  const entry = { at, type, quantity: amount, before, after, note: trim(note) };
  return {
    patch: { stock: after, stockLog: [...(product.stockLog ?? []), entry].slice(-STOCK_LOG_LIMIT) },
    entry,
  };
}

/**
 * Movimenta o estoque e registra o motivo.
 *
 * Numa transação: entre ler o saldo e gravar o novo cabia outro dispositivo, e
 * duas saídas simultâneas do mesmo produto podiam deixar o estoque negativo.
 */
export async function adjustStock(id, { type, quantity, note = "" }) {
  const at = new Date().toISOString();
  return withTransaction(async (tx) => {
    const product = await tx.get("products", id);
    const { patch } = stockMovement(product, { type, quantity, note, at });
    tx.update("products", id, patch);
    return { ...product, ...patch, id, updatedAt: at };
  });
}

/** Ordens em que o produto foi usado, com a quantidade de cada uma. */
export async function getProductUsage(id) {
  const orders = await ordersRepo.list();
  const rows = orders
    .map((order) => {
      const item = (order.products ?? []).find((entry) => entry.productId === id);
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

export const productFilterDefaults = { term: "", category: "todas", status: "todos", stock: "todos" };

export function filterProducts(rows, filters = productFilterDefaults) {
  const { term, category, status, stock } = { ...productFilterDefaults, ...filters };
  const text = trim(term).toLowerCase();

  return rows.filter((row) => {
    if (category !== "todas" && row.category !== category) return false;
    if (status !== "todos" && row.status !== status) return false;
    if (stock !== "todos" && stockLevel(row) !== stock) return false;
    if (!text) return true;
    return [row.name, row.sku, row.brand, row.model, row.category, row.description]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(text);
  });
}

export const productSorts = {
  nome: { label: "Nome (A–Z)", compare: (a, b) => String(a.name).localeCompare(String(b.name), "pt-BR") },
  recentes: { label: "Mais recentes", compare: (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0) },
  estoque: { label: "Menor estoque", compare: (a, b) => toCount(a.stock) - toCount(b.stock) },
  maiorPreco: { label: "Maior preço", compare: (a, b) => toNumber(b.salePrice) - toNumber(a.salePrice) },
  menorPreco: { label: "Menor preço", compare: (a, b) => toNumber(a.salePrice) - toNumber(b.salePrice) },
};

export function sortProducts(rows, key) {
  return [...rows].sort((productSorts[key] ?? productSorts.nome).compare);
}

/** Categorias presentes na base, para o filtro refletir o catálogo real. */
export function productCategoryOptions(rows) {
  return [...new Set(rows.map((row) => row.category).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

/** Indicadores do catálogo, todos derivados das linhas. */
export function productStats(rows) {
  const active = rows.filter((row) => row.status === "ativo");
  return {
    total: rows.length,
    active: active.length,
    low: active.filter((row) => stockLevel(row) === "baixo").length,
    zero: active.filter((row) => stockLevel(row) === "zerado").length,
    units: rows.reduce((sum, row) => sum + toCount(row.stock), 0),
    costValue: rows.reduce((sum, row) => sum + toCount(row.stock) * toNumber(row.costPrice), 0),
    saleValue: rows.reduce((sum, row) => sum + toCount(row.stock) * toNumber(row.salePrice), 0),
  };
}
