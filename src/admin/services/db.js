import { seedCash } from "../data/seedCash";
import { seedClients } from "../data/seedClients";
import { seedOrders } from "../data/seedOrders";
import { seedProducts } from "../data/seedProducts";
import { seedSales } from "../data/seedSales";
import { seedServices } from "../data/seedServices";
import { createRepository } from "./repository";

/**
 * Ponto único de acesso aos dados do painel.
 *
 * As telas importam daqui e nunca do localStorage. Para migrar para uma API,
 * basta trocar `createRepository` por um cliente HTTP com os mesmos métodos.
 */
export const clientsRepo = createRepository("clients");
export const productsRepo = createRepository("products");
export const servicesRepo = createRepository("services");
export const ordersRepo = createRepository("orders");
export const cashRepo = createRepository("cash");
export const salesRepo = createRepository("sales");

let bootstrapped = false;

/** Semeia a demonstração só na primeira visita; nunca sobrescreve dados salvos. */
export async function bootstrapDatabase() {
  if (bootstrapped) return;
  bootstrapped = true;
  await Promise.all([
    clientsRepo.seedOnce(seedClients),
    productsRepo.seedOnce(seedProducts),
    servicesRepo.seedOnce(seedServices),
    ordersRepo.seedOnce(seedOrders),
    cashRepo.seedOnce(seedCash),
    salesRepo.seedOnce(seedSales),
  ]);
}
