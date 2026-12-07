import {
  collection as collectionRef,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getDb } from "./firebase";

/**
 * O mesmo contrato de `repository.js`, servido pelo Firestore.
 *
 * Os dois adaptadores têm de ser indistinguíveis para a camada de serviços,
 * incluindo detalhes que parecem bobos: `remove` devolve `false` quando o
 * registro não existia, `update` estoura com a mesma mensagem, e `create`
 * devolve o registro já com `id` e `createdAt`. Qualquer divergência aqui
 * aparece como bug numa tela, longe da causa.
 *
 * O `id` mora no identificador do documento e em nenhum outro lugar: guardá-lo
 * também como campo criaria duas verdades que podem divergir.
 */

/** Um lote do Firestore aceita 500 operações; 450 deixa margem com folga. */
const CHUNK = 450;

const META = "meta";
const SEEDS = "seeds";

const withId = (snapshot) => ({ ...snapshot.data(), id: snapshot.id });

/** Nunca gravar `id` dentro do documento: ele é o nome do documento. */
function stripId(data) {
  const { id: _omit, ...rest } = data ?? {};
  return rest;
}

function chunk(rows) {
  const out = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

export function createFirestoreRepository(collection) {
  const col = () => collectionRef(getDb(), collection);
  const ref = (id) => doc(getDb(), collection, id);

  /** Apaga a coleção inteira em lotes. Usado pela importação e pela limpeza. */
  async function clear() {
    const snapshot = await getDocs(col());
    for (const part of chunk(snapshot.docs)) {
      const batch = writeBatch(getDb());
      for (const found of part) batch.delete(found.ref);
      await batch.commit();
    }
  }

  async function writeRows(rows) {
    for (const part of chunk(rows)) {
      const batch = writeBatch(getDb());
      for (const row of part) batch.set(ref(row.id), stripId(row));
      await batch.commit();
    }
  }

  return {
    collection,

    /**
     * Semeia apenas uma vez, de verdade.
     *
     * "Coleção vazia" não serve como critério: se o usuário apagar todos os
     * clientes, o próximo recarregamento traria a demonstração de volta. Por
     * isso a marca fica num documento à parte.
     *
     * A ordem importa: grava as linhas e só então marca. Marcar primeiro
     * deixaria a marca de pé com a coleção vazia se a gravação falhasse no
     * meio. Nesta ordem, uma falha só faz a próxima tentativa repetir — e
     * repetir é inofensivo, porque os ids do seed são fixos e `set` sobrescreve
     * o mesmo documento em vez de criar outro.
     */
    async seedOnce(rows) {
      const marker = doc(getDb(), META, SEEDS);
      const found = await getDoc(marker);
      if (found.exists() && found.data()?.[collection]) return false;
      await writeRows(rows);
      await setDoc(marker, { [collection]: new Date().toISOString() }, { merge: true });
      return true;
    },

    async list() {
      const snapshot = await getDocs(col());
      return snapshot.docs.map(withId);
    },

    async get(id) {
      const found = await getDoc(ref(id));
      return found.exists() ? withId(found) : null;
    },

    async create(data) {
      /* O identificador vem do Firestore, não de `crypto.randomUUID`: ele é
         gerado sem ida ao servidor e já é distribuído de forma a não criar
         ponto quente de escrita. */
      const created = doc(col());
      const row = { ...stripId(data), createdAt: new Date().toISOString() };
      await setDoc(created, row);
      return { ...row, id: created.id };
    },

    /**
     * `updateDoc` substitui campo de primeiro nível, igual ao espalhamento do
     * adaptador local — `setDoc` com `merge` faria fusão profunda e mudaria o
     * comportamento de campos aninhados sem ninguém pedir.
     */
    async update(id, patch) {
      const data = { ...stripId(patch), updatedAt: new Date().toISOString() };
      try {
        await updateDoc(ref(id), data);
      } catch (error) {
        if (error?.code === "not-found") {
          throw new Error(`Registro ${id} não encontrado em ${collection}.`);
        }
        throw error;
      }
      const found = await getDoc(ref(id));
      return found.exists() ? withId(found) : { ...data, id };
    },

    /* `deleteDoc` não reclama de documento inexistente, então a leitura antes
       existe só para devolver o `false` que o contrato promete. */
    async remove(id) {
      const found = await getDoc(ref(id));
      if (!found.exists()) return false;
      await deleteDoc(ref(id));
      return true;
    },

    /** Troca o conteúdo inteiro da coleção. Base da importação de backup. */
    async replaceAll(rows) {
      await clear();
      await writeRows(rows);
      return rows.length;
    },
  };
}

/**
 * Registro único na nuvem: um documento em `meta`.
 *
 * `setDoc` sem `merge` de propósito — `settings.js` já monta o registro
 * completo antes de gravar, e fundir deixaria para trás uma preferência que o
 * usuário desmarcou.
 */
export function createFirestoreDocStore(name) {
  const ref = () => doc(getDb(), META, name);

  return {
    async read(fallback = null) {
      const found = await getDoc(ref());
      return found.exists() ? found.data() : fallback;
    },
    async write(value) {
      await setDoc(ref(), value);
      return value;
    },
  };
}
