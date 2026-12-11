import { seedCash } from "../data/seedCash";
import { seedClients } from "../data/seedClients";
import { seedOrders } from "../data/seedOrders";
import { seedProducts } from "../data/seedProducts";
import { seedSales } from "../data/seedSales";
import { seedServices } from "../data/seedServices";
import { cashRepo, clientsRepo, ordersRepo, productsRepo, salesRepo, servicesRepo, settingsStore } from "./db";
import { reiniciarReservas } from "./uniques";

/**
 * Cópia de segurança dos dados do painel.
 *
 * No navegador, exportar é a única forma de não perder o cadastro: limpar os
 * dados do site ou trocar de computador apaga tudo. Na nuvem o Firebase já
 * guarda, mas o arquivo continua valendo — é o que permite sair do Firebase se
 * um dia você quiser, e é por ele que os dados do navegador sobem para lá.
 *
 * Passa pelos repositórios, não pelo armazenamento: é o mesmo código exportando
 * e importando nos dois backends.
 *
 * A importação substitui, não mistura: juntar duas bases geraria ids repetidos
 * e ordens apontando para clientes que não existem.
 */

/** Sobe quando o formato do arquivo mudar, para a importação saber recusar. */
export const BACKUP_VERSION = 1;

const collections = [
  { key: "clients", label: "Clientes", seed: seedClients, repo: clientsRepo },
  { key: "products", label: "Produtos", seed: seedProducts, repo: productsRepo },
  { key: "services", label: "Serviços", seed: seedServices, repo: servicesRepo },
  { key: "orders", label: "Ordens de serviço", seed: seedOrders, repo: ordersRepo },
  { key: "sales", label: "Vendas de balcão", seed: seedSales, repo: salesRepo },
  { key: "cash", label: "Lançamentos de caixa", seed: seedCash, repo: cashRepo },
];

const clone = (value) => JSON.parse(JSON.stringify(value));

/** Quantos registros existem hoje em cada coleção. */
export async function countRecords() {
  return Promise.all(
    collections.map(async ({ key, label, repo }) => ({
      key,
      label,
      count: (await repo.list()).length,
    })),
  );
}

export async function exportData() {
  const data = {};
  for (const { key, repo } of collections) data[key] = await repo.list();
  const settings = await settingsStore.read(null);
  if (settings) data.settings = settings;

  return {
    app: "JNunes Tech - Painel",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  };
}

/** Nome do arquivo com a data local, para os backups ficarem em ordem na pasta. */
export function backupFileName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `painel-jnunes-tech-${stamp}.json`;
}

/**
 * Lê o arquivo escolhido e confere o formato antes de deixar importar.
 *
 * O arquivo vem de fora, então nada é assumido: cada coleção precisa ser uma
 * lista de registros com `id`, senão a base entraria quebrada e o erro só
 * apareceria depois, numa tela qualquer.
 */
export function parseBackup(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("O arquivo não é um JSON válido. Selecione um backup gerado pelo painel.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Formato não reconhecido. Selecione um backup gerado pelo painel.");
  }

  if (typeof parsed.version === "number" && parsed.version > BACKUP_VERSION) {
    throw new Error(
      `Este backup foi gerado por uma versão mais nova do painel (formato ${parsed.version}). Atualize o painel antes de importar.`,
    );
  }

  const data = parsed.data;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("O arquivo não tem a seção de dados. Selecione um backup gerado pelo painel.");
  }

  const found = [];
  for (const { key, label } of collections) {
    const rows = data[key];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new Error(`A lista de ${label.toLowerCase()} está corrompida.`);
    const invalid = rows.some(
      (row) => !row || typeof row !== "object" || Array.isArray(row) || typeof row.id !== "string",
    );
    if (invalid) throw new Error(`Há registros sem identificador em ${label.toLowerCase()}.`);
    found.push({ key, label, count: rows.length });
  }

  if (found.length === 0) {
    throw new Error("O arquivo não traz nenhuma coleção conhecida do painel.");
  }

  return { exportedAt: parsed.exportedAt ?? null, summary: found, data };
}

/**
 * Substitui a base pelo conteúdo do backup.
 *
 * Coleção ausente no arquivo é esvaziada, não mantida: metade dos dados novos
 * com metade dos antigos deixaria ordens apontando para clientes que saíram.
 */
export async function importData(data) {
  for (const { key, repo } of collections) {
    await repo.replaceAll(Array.isArray(data[key]) ? data[key] : []);
  }
  if (data.settings && typeof data.settings === "object") await settingsStore.write(data.settings);
  await reiniciarReservas();
  return countRecords();
}

/** Volta aos dados de demonstração. Não mexe nas configurações da empresa. */
export async function restoreDemo() {
  for (const { seed, repo } of collections) await repo.replaceAll(clone(seed));
  await reiniciarReservas();
  return countRecords();
}

/** Esvazia todas as coleções. Não mexe nas configurações da empresa. */
export async function wipeRecords() {
  for (const { repo } of collections) await repo.replaceAll([]);
  await reiniciarReservas();
  return countRecords();
}
