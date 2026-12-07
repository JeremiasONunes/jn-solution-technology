import { formatSaleNumber, parseDecimal } from "../lib/format";
import { paymentMethods, posCategory } from "../models";
import { cashRepo, clientsRepo, productsRepo, salesRepo } from "./db";
import { createEntry, today } from "./cash";
import { adjustStock } from "./products";

/**
 * Venda de balcão (PDV).
 *
 * Uma venda produz três efeitos, nesta ordem: o registro da venda, a saída dos
 * produtos do estoque e a entrada do dinheiro no caixa. O lançamento do caixa
 * continua sendo a verdade sobre o dinheiro — a venda guarda o que foi vendido.
 *
 * Nada é gravado antes de o estoque inteiro ser conferido: vender cinco itens
 * e descobrir no quarto que faltou saldo deixaria três produtos já baixados e
 * uma venda pela metade.
 *
 * Cancelar devolve os produtos e apaga o lançamento do caixa. É a única forma
 * de desfazer uma venda, de propósito: editar o valor por fora deixaria a
 * venda e o dinheiro recebido diferentes para sempre.
 */

const trim = (value) => String(value ?? "").trim();
const count = (value) => Math.trunc(Number(value) || 0);

export function saleTotals(sale) {
  const items = sale?.items ?? [];
  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
    0,
  );
  const discount = Number(sale?.discount) || 0;
  return {
    units: items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0),
    lines: items.length,
    subtotal,
    discount,
    total: Math.max(subtotal - discount, 0),
  };
}

export const saleLabel = (sale) =>
  formatSaleNumber(sale?.number ?? 0, new Date(sale?.createdAt ?? Date.now()).getFullYear());

export async function nextSaleNumber() {
  const rows = await salesRepo.list();
  return rows.reduce((max, row) => Math.max(max, Number(row.number) || 0), 0) + 1;
}

export const emptySale = {
  date: today(),
  clientId: "",
  method: "dinheiro",
  discount: "",
  notes: "",
  items: [],
};

/* ------------------------------- validação -------------------------------- */

export function validateSale(values) {
  const errors = {};
  const items = values.items ?? [];

  if (items.length === 0) errors.items = "Adicione pelo menos um produto à venda.";
  else if (items.some((item) => count(item.qty) <= 0)) {
    errors.items = "Toda linha precisa de quantidade maior que zero.";
  } else if (items.some((item) => parseDecimal(item.price) < 0)) {
    errors.items = "O valor unitário não pode ser negativo.";
  }

  const date = trim(values.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.date = "Informe a data da venda.";
  else if (date > today()) errors.date = "A data não pode ser no futuro.";

  if (!paymentMethods.some((item) => item.value === values.method)) {
    errors.method = "Escolha a forma de pagamento.";
  }

  const totals = saleTotals({ items: normalizeItems(items), discount: parseDecimal(values.discount) });
  if (parseDecimal(values.discount) < 0) errors.discount = "O desconto não pode ser negativo.";
  else if (totals.discount > totals.subtotal) {
    errors.discount = "O desconto não pode passar do subtotal.";
  } else if (!errors.items && totals.total <= 0) {
    // Venda de total zero não é dinheiro entrando. Para tirar do estoque sem
    // cobrar — brinde, garantia, perda — a movimentação do produto é o lugar.
    errors.discount = "Com este desconto a venda fica sem valor. Para dar baixa sem cobrar, use a movimentação de estoque do produto.";
  }

  return errors;
}

export function normalizeItems(items = []) {
  return items
    .filter((item) => item.productId && count(item.qty) > 0)
    .map((item) => ({
      productId: item.productId,
      name: trim(item.name),
      sku: trim(item.sku),
      price: parseDecimal(item.price),
      qty: count(item.qty),
    }));
}

function normalize(values) {
  return {
    date: trim(values.date),
    clientId: trim(values.clientId) || null,
    method: values.method,
    discount: parseDecimal(values.discount),
    notes: trim(values.notes),
    items: normalizeItems(values.items),
  };
}

/* -------------------------------- escrita --------------------------------- */

/** Confere o saldo de todas as linhas antes de qualquer gravação. */
async function assertStockForItems(items) {
  const products = await productsRepo.list();
  const problems = [];

  // Duas linhas do mesmo produto somam contra o mesmo saldo.
  const needed = new Map();
  for (const item of items) {
    needed.set(item.productId, (needed.get(item.productId) ?? 0) + item.qty);
  }

  for (const [productId, qty] of needed) {
    const product = products.find((row) => row.id === productId);
    if (!product) {
      problems.push("um produto que não existe mais");
      continue;
    }
    const stock = count(product.stock);
    if (stock < qty) problems.push(`${product.name} (pedido ${qty}, saldo ${stock})`);
  }

  if (problems.length > 0) {
    throw new Error(`Saldo insuficiente em: ${problems.join("; ")}. Ajuste a venda ou reponha o estoque.`);
  }
}

export async function createSale(values) {
  const data = normalize(values);
  const errors = validateSale({ ...values, items: data.items });
  const first = Object.values(errors)[0];
  if (first) throw new Error(first);

  await assertStockForItems(data.items);

  const totals = saleTotals(data);
  const sale = await salesRepo.create({
    ...data,
    number: await nextSaleNumber(),
    status: "concluida",
  });
  const label = saleLabel(sale);

  for (const item of data.items) {
    await adjustStock(item.productId, { type: "saida", quantity: item.qty, note: `Venda ${label}` });
  }

  const client = data.clientId
    ? (await clientsRepo.list()).find((row) => row.id === data.clientId)
    : null;

  await createEntry({
    type: "entrada",
    date: data.date,
    amount: totals.total,
    method: data.method,
    category: posCategory,
    description: client ? `Venda ${label} — ${client.name}` : `Venda ${label}`,
    notes: data.notes,
    saleId: sale.id,
  });

  return sale;
}

/** Devolve os produtos ao estoque, apaga o lançamento e marca a venda. */
export async function cancelSale(id, reason = "") {
  const sale = await salesRepo.get(id);
  if (!sale) throw new Error("Venda não encontrada.");
  if (sale.status === "cancelada") throw new Error("Esta venda já está cancelada.");

  const label = saleLabel(sale);
  for (const item of sale.items ?? []) {
    await adjustStock(item.productId, {
      type: "entrada",
      quantity: item.qty,
      note: `Cancelamento da venda ${label}`,
    });
  }

  // Vai direto ao repositório: `removeEntry` recusa lançamentos de venda, e é
  // exatamente este caminho que deve ser a exceção à regra.
  const entries = await cashRepo.list();
  for (const entry of entries.filter((row) => row.saleId === id)) {
    await cashRepo.remove(entry.id);
  }

  return salesRepo.update(id, {
    status: "cancelada",
    cancelledAt: new Date().toISOString(),
    cancelReason: trim(reason),
  });
}

/* -------------------------------- leitura --------------------------------- */

function decorate(sale, clients) {
  return {
    ...sale,
    label: saleLabel(sale),
    totals: saleTotals(sale),
    clientName: sale.clientId
      ? clients.find((row) => row.id === sale.clientId)?.name ?? "Cliente removido"
      : null,
  };
}

export async function listSalesView() {
  const [sales, clients] = await Promise.all([salesRepo.list(), clientsRepo.list()]);
  return sales.map((sale) => decorate(sale, clients));
}

export async function getSaleView(id) {
  const sale = await salesRepo.get(id);
  if (!sale) return null;
  return decorate(sale, await clientsRepo.list());
}

export const saleFilterDefaults = { term: "", method: "todos", situation: "todas", period: "mes" };

export function filterSales(rows, filters = saleFilterDefaults, range = null) {
  const { term, method, situation } = { ...saleFilterDefaults, ...filters };
  const text = trim(term).toLowerCase();

  return rows.filter((row) => {
    if (situation !== "todas" && row.status !== situation) return false;
    if (method !== "todos" && row.method !== method) return false;
    if (range && (row.date < range.from || row.date > range.to)) return false;
    if (!text) return true;

    const haystack = [row.label, row.clientName, row.notes, ...(row.items ?? []).flatMap((i) => [i.name, i.sku])]
      .filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(text);
  });
}

export const saleSorts = [
  { value: "recentes", label: "Mais recentes" },
  { value: "antigos", label: "Mais antigos" },
  { value: "maior", label: "Maior valor" },
  { value: "menor", label: "Menor valor" },
];

export function sortSales(rows, sort = "recentes") {
  const copy = [...rows];
  const total = (row) => saleTotals(row).total;
  const byDate = (a, b) =>
    a.date === b.date ? (Number(a.number) || 0) - (Number(b.number) || 0) : a.date.localeCompare(b.date);

  switch (sort) {
    case "antigos": return copy.sort(byDate);
    case "maior": return copy.sort((a, b) => total(b) - total(a));
    case "menor": return copy.sort((a, b) => total(a) - total(b));
    default: return copy.sort((a, b) => byDate(b, a));
  }
}

export function saleStats(rows) {
  const done = rows.filter((row) => row.status !== "cancelada");
  const revenue = done.reduce((sum, row) => sum + saleTotals(row).total, 0);
  return {
    total: rows.length,
    done: done.length,
    cancelled: rows.length - done.length,
    revenue,
    units: done.reduce((sum, row) => sum + saleTotals(row).units, 0),
    ticket: done.length ? revenue / done.length : 0,
  };
}

/** Produtos disponíveis para venda e clientes, para o PDV. */
export async function loadPosOptions() {
  const [products, clients] = await Promise.all([productsRepo.list(), clientsRepo.list()]);

  return {
    products: products
      .filter((row) => row.status === "ativo")
      .map((row) => ({
        id: row.id,
        name: row.name,
        sku: row.sku,
        category: row.category,
        price: Number(row.salePrice) || 0,
        stock: count(row.stock),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    clients: clients
      .filter((row) => row.status === "ativo")
      .map((row) => ({ id: row.id, name: row.name }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}

/** Mensagem de saldo para a tela do PDV, antes de tentar gravar. */
export function stockWarning(items, products) {
  const needed = new Map();
  for (const item of items) {
    if (!item.productId) continue;
    needed.set(item.productId, (needed.get(item.productId) ?? 0) + count(item.qty));
  }

  const over = [];
  for (const [productId, qty] of needed) {
    const product = products.find((row) => row.id === productId);
    if (product && qty > product.stock) {
      over.push(`${product.name} (pedido ${qty}, saldo ${product.stock})`);
    }
  }
  return over.length > 0 ? `Saldo insuficiente em: ${over.join("; ")}.` : null;
}
