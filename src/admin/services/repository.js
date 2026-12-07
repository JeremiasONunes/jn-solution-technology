import { hasKey, readKey, writeKey } from "./storage";

/**
 * CRUD genérico sobre uma coleção.
 *
 * Todos os métodos são assíncronos de propósito: hoje resolvem na hora, lendo
 * do localStorage, mas a assinatura é a mesma de uma chamada HTTP. Trocar por
 * `fetch` depois não exige mexer em nenhuma tela.
 */

const uid = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const clone = (value) => JSON.parse(JSON.stringify(value));

export function createRepository(collection) {
  const read = () => readKey(collection, []);
  const write = (rows) => writeKey(collection, rows);

  return {
    collection,

    /** Semeia apenas se a coleção nunca existiu: não sobrescreve o que o usuário criou. */
    async seedOnce(rows) {
      if (hasKey(collection)) return false;
      write(clone(rows));
      return true;
    },

    async list() {
      return read();
    },

    async get(id) {
      return read().find((row) => row.id === id) ?? null;
    },

    async create(data) {
      const rows = read();
      const row = { ...clone(data), id: uid(), createdAt: new Date().toISOString() };
      rows.push(row);
      write(rows);
      return row;
    },

    async update(id, patch) {
      const rows = read();
      const i = rows.findIndex((row) => row.id === id);
      if (i === -1) throw new Error(`Registro ${id} não encontrado em ${collection}.`);
      rows[i] = { ...rows[i], ...clone(patch), id, updatedAt: new Date().toISOString() };
      write(rows);
      return rows[i];
    },

    async remove(id) {
      const rows = read();
      const next = rows.filter((row) => row.id !== id);
      if (next.length === rows.length) return false;
      write(next);
      return true;
    },
  };
}
