import { seedCash } from "../data/seedCash";
import { seedClients } from "../data/seedClients";
import { seedOrders } from "../data/seedOrders";
import { seedProducts } from "../data/seedProducts";
import { seedSales } from "../data/seedSales";
import { seedServices } from "../data/seedServices";
import { firebaseEnabled, currentUid as firebaseUid } from "./firebase";
import {
  createFirestoreDocStore,
  createFirestoreRepository,
  withTransaction as firestoreTransaction,
} from "./firestoreRepository";
import {
  createDocStore,
  createRepository,
  withTransaction as localTransaction,
} from "./repository";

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

/**
 * Transação, para o que lê um saldo e grava contra ele.
 *
 * Não pertence a uma coleção: uma venda mexe em produto, venda e caixa de uma
 * vez, e é justamente isso que precisa valer ou falhar junto. As restrições e
 * o porquê de cada uma estão em `repository.js`.
 */
export const withTransaction = firebaseEnabled ? firestoreTransaction : localTransaction;

/* Quem está gravando, para a autoria das entradas de histórico que o serviço
   monta. O dublê local não tem login, e lá a regra também não vale. */
export const currentUid = firebaseEnabled ? firebaseUid : () => "";

export const clientsRepo = makeRepo("clients");
export const productsRepo = makeRepo("products");
export const servicesRepo = makeRepo("services");
export const ordersRepo = makeRepo("orders");
export const cashRepo = makeRepo("cash");
export const salesRepo = makeRepo("sales");

/** Configurações da empresa e preferências: registro único, não lista. */
export const settingsStore = makeDocStore("settings");

/* Coleção de controle: contadores e marcas de semeadura. Não é cadastro, e
   nenhuma tela lista. Existe como repositório para que a leitura de fora da
   transação caia no mesmo lugar que `tx.get("meta", ...)` lê. */
export const metaRepo = makeRepo("meta");

/* Reservas de valor único: um documento por CPF, código ou nome tomado. Também
   é controle, e tem regra própria no firestore.rules — criar e apagar sim,
   editar nunca. Ver `uniques.js`. */
export const uniquesRepo = makeRepo("uniques");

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
