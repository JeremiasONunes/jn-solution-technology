import { ordersRepo } from "./db";

/**
 * Regras de cálculo e numeração das ordens de serviço.
 *
 * Os totais são sempre derivados dos itens — nunca gravados. Assim o valor
 * exibido não tem como divergir das linhas que o compõem.
 */

const sumItems = (items = []) =>
  items.reduce((total, item) => total + (Number(item.price) || 0) * (Number(item.qty) || 0), 0);

export function orderTotals(order) {
  const services = sumItems(order?.services);
  const products = sumItems(order?.products);
  const discount = Number(order?.discount) || 0;
  return { services, products, discount, total: Math.max(services + products - discount, 0) };
}

/** Próximo número sequencial, contínuo mesmo após exclusões. */
export async function nextOrderNumber() {
  const rows = await ordersRepo.list();
  return rows.reduce((max, row) => Math.max(max, Number(row.number) || 0), 0) + 1;
}

/** Registra a mudança de status junto com o histórico, numa operação só. */
export async function changeOrderStatus(order, status, note = "") {
  const entry = { at: new Date().toISOString(), status, note };
  return ordersRepo.update(order.id, {
    status,
    history: [...(order.history ?? []), entry],
  });
}
