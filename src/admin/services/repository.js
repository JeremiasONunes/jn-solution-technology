import { hasKey, readKey, writeKey } from "./storage";

/**
 * CRUD genérico sobre uma coleção, guardado no navegador.
 *
 * Este é um dos dois adaptadores do mesmo contrato; o outro é
 * `firestoreRepository.js`. `db.js` escolhe qual usar. Os métodos são
 * assíncronos porque o outro lado é uma chamada de rede de verdade — manter a
 * assinatura idêntica é o que permite trocar o backend sem tocar em tela.
 *
 * Qualquer método novo aqui tem de nascer nos dois adaptadores no mesmo
 * commit, senão o painel quebra só na nuvem.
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

    /** Troca o conteúdo inteiro da coleção. Base da importação de backup. */
    async replaceAll(rows) {
      write(clone(rows));
      return rows.length;
    },
  };
}

/**
 * Registro único, para o que não é lista — hoje só as configurações.
 *
 * Existe para que `settings.js` pare de falar com o localStorage direto: na
 * nuvem o mesmo registro é um documento só, e a tela não precisa saber disso.
 */
export function createDocStore(key) {
  return {
    async read(fallback = null) {
      return readKey(key, fallback);
    },
    async write(value) {
      writeKey(key, clone(value));
      return value;
    },
  };
}
