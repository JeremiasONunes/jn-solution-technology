import { existsSync } from "node:fs";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

/*
  Prepara o Node para rodar a camada de serviços do painel, que foi escrita
  para o navegador e para o Vite.

  Carregado por --import no `npm test`, antes de qualquer módulo: gancho de
  resolução precisa existir antes de o Node resolver os imports do teste.
*/

/* Fuso fixo: as suítes de data comparam texto formatado, e o resultado muda
   com o fuso da máquina. Definido aqui, e não no script do npm, porque
   `TZ=... node` não funciona no PowerShell. */
process.env.TZ = "America/Sao_Paulo";

/* O adaptador local grava em window.localStorage, dentro de um try/catch que
   devolve o padrão em silêncio. Sem este dublê o teste não falharia: ele
   passaria lendo sempre coleção vazia, que é pior. */
const guardado = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (guardado.has(k) ? guardado.get(k) : null),
    setItem: (k, v) => guardado.set(k, String(v)),
    removeItem: (k) => guardado.delete(k),
    clear: () => guardado.clear(),
  },
};
/** Base limpa entre testes, para um não herdar o que o outro gravou. */
globalThis.limparBase = () => guardado.clear();

/* O painel importa sem extensão ("./repository") e por pasta ("../models"),
   que o Vite resolve e o Node não. O gancho tenta os mesmos sufixos que o Vite
   antes de desistir, e só para caminho relativo: pacote que não existe tem de
   continuar falhando com o erro do Node. */
register(
  `data:text/javascript,
  const SUFIXOS = [".js", ".jsx", ".mjs", "/index.js", "/index.jsx"];
  export async function resolve(spec, ctx, next) {
    try { return await next(spec, ctx); } catch (erro) {
      if (!spec.startsWith(".")) throw erro;
      for (const sufixo of SUFIXOS) {
        try { return await next(spec + sufixo, ctx); } catch {}
      }
      throw erro;
    }
  }`,
  import.meta.url,
);

/* Confere que o gancho chegou: se --import não propagar para o processo filho
   do node --test, o teste falharia com erro de módulo e a causa ficaria
   escondida atrás de uma pilha do Node. */
const raiz = fileURLToPath(new URL("../src/admin/services/", import.meta.url));
if (!existsSync(raiz)) throw new Error(`camada de serviços não encontrada em ${raiz}`);
export const servicosUrl = pathToFileURL(raiz).href;
