import { seedCash } from "../data/seedCash";
import { seedClients } from "../data/seedClients";
import { seedOrders } from "../data/seedOrders";
import { seedProducts } from "../data/seedProducts";
import { seedSales } from "../data/seedSales";
import { seedServices } from "../data/seedServices";
import { firebaseEnabled } from "./firebase";
import { createFirestoreDocStore, createFirestoreRepository } from "./firestoreRepository";
import { createDocStore, createRepository } from "./repository";

/**
 * Ponto único de acesso aos dados do painel, e o único lugar que decide onde
 * eles moram.
 *
 * As telas importam daqui e nunca do localStorage nem do Firestore. Com as
 * variáveis do Firebase preenchidas, os mesmos nomes passam a falar com a
 * nuvem; sem elas, continuam no navegador. Nenhuma tela percebe a diferença,
 * e é isso que permite ligar o backend sem reescrever o painel.
 */

const makeRepo = firebaseEnabled ? createFirestoreRepository : createRepository;
const makeDocStore = firebaseEnabled ? createFirestoreDocStore : createDocStore;

export const clientsRepo = makeRepo("clients");
export const productsRepo = makeRepo("products");
export const servicesRepo = makeRepo("services");
export const ordersRepo = makeRepo("orders");
export const cashRepo = makeRepo("cash");
export const salesRepo = makeRepo("sales");

/** Configurações da empresa e preferências: registro único, não lista. */
export const settingsStore = makeDocStore("settings");

/** Mostrado em Configurações, para não haver dúvida de onde o dado está. */
export const dataBackend = firebaseEnabled ? "firestore" : "local";

let bootstrapped = false;

/**
 * Semeia a demonstração só na primeira visita; nunca sobrescreve dados salvos.
 *
 * Na nuvem não semeia nada, de propósito: a base de lá é a da loja, e dado
 * fictício misturado com dado real é pior do que base vazia. Quem quiser ver a
 * demonstração usa o botão em Configurações.
 */
export async function bootstrapDatabase() {
  if (bootstrapped) return;
  bootstrapped = true;
  if (firebaseEnabled) return;
  await Promise.all([
    clientsRepo.seedOnce(seedClients),
    productsRepo.seedOnce(seedProducts),
    servicesRepo.seedOnce(seedServices),
    ordersRepo.seedOnce(seedOrders),
    cashRepo.seedOnce(seedCash),
    salesRepo.seedOnce(seedSales),
  ]);
}
