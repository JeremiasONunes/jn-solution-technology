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

/**
 * Transação sobre o armazenamento local.
 *
 * O `localStorage` é síncrono e de uma thread só, então aqui não há corrida
 * para coordenar: a função roda uma vez e pronto. O trabalho deste dublê é
 * reproduzir as restrições do Firestore, senão o código passa no teste e
 * quebra na nuvem — que é o pior dos dois mundos.
 *
 * 1. **Toda leitura antes de toda escrita.** `get` depois de uma escrita
 *    estoura, mesmo sendo inofensivo aqui.
 * 2. **As escritas só valem no fim.** Erro no meio da função não deixa nada
 *    gravado, igual à transação que não chega ao commit.
 * 3. **Leitura é de documento, nunca de consulta.** `get` pede coleção e id;
 *    não existe "procure quem casa com este filtro" dentro de transação.
 *
 * A função pode rodar mais de uma vez no Firestore, quando há conflito. Então
 * nada de efeito colateral lá dentro: sem aviso na tela, sem navegação, sem
 * gravar fora da transação.
 */
export async function withTransaction(fn) {
  const pendentes = [];
  let escreveu = false;

  const exigeLeituraAntes = () => {
    if (escreveu) {
      throw new Error("Transação: toda leitura tem de vir antes de toda escrita.");
    }
  };

  const tx = {
    async get(collection, id) {
      exigeLeituraAntes();
      return readKey(collection, []).find((row) => row.id === id) ?? null;
    },
    create(collection, data) {
      escreveu = true;
      const row = { ...clone(data), id: uid(), createdAt: new Date().toISOString() };
      pendentes.push({ collection, tipo: "set", id: row.id, data: row });
      return row;
    },
    /** Grava o documento com exatamente estes campos, no id escolhido por quem chama. */
    set(collection, id, data) {
      escreveu = true;
      pendentes.push({ collection, tipo: "set", id, data: { ...clone(data), id } });
    },
    update(collection, id, patch) {
      escreveu = true;
      pendentes.push({ collection, tipo: "update", id, data: clone(patch) });
    },
    remove(collection, id) {
      escreveu = true;
      pendentes.push({ collection, tipo: "remove", id });
    },
  };

  const resultado = await fn(tx);

  /* Aplica tudo de uma vez, no fim. As coleções são lidas agora e não quando a
     operação foi enfileirada, para que duas escritas no mesmo documento dentro
     da mesma transação se somem em vez de a segunda apagar a primeira. */
  const porColecao = new Map();
  const linhas = (collection) => {
    if (!porColecao.has(collection)) porColecao.set(collection, readKey(collection, []));
    return porColecao.get(collection);
  };

  for (const op of pendentes) {
    const rows = linhas(op.collection);
    const i = rows.findIndex((row) => row.id === op.id);

    if (op.tipo === "set") {
      if (i === -1) rows.push(op.data);
      else rows[i] = op.data;
    } else if (op.tipo === "update") {
      /* Igual ao `transaction.update` do Firestore, que recusa documento
         inexistente em vez de criar um. */
      if (i === -1) throw new Error(`Registro ${op.id} não encontrado em ${op.collection}.`);
      rows[i] = { ...rows[i], ...op.data, id: op.id, updatedAt: new Date().toISOString() };
    } else if (i !== -1) {
      rows.splice(i, 1);
    }
  }

  for (const [collection, rows] of porColecao) writeKey(collection, rows);
  return resultado;
}
