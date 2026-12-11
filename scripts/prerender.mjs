import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { render } from "../dist-ssr/entry-server.js";
import { adminPrefix, routes } from "../src/routes.js";

/**
 * Grava um HTML por rota pública, com conteúdo já renderizado.
 *
 * Roda depois dos dois builds do Vite: o do cliente, que produz o molde e os
 * arquivos com hash, e o de servidor, que produz o renderizador. Lê o molde
 * de `dist/index.html` justamente porque ele já saiu do Vite com os caminhos
 * reescritos — montar o HTML do zero perderia isso.
 *
 * O painel ganha casca própria, vazia. Sem ela, `/admin` teria de cair no
 * `index.html`, que agora traz a página inicial inteira: quem abrisse o
 * painel veria a home aparecer e sumir antes de o painel montar.
 */

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(raiz, "dist");

const BLOCO_HEAD = /([ \t]*)<!--jn:head-->[\s\S]*?<!--\/jn:head-->/;
const MARCA_APP = "<!--jn:app-->";

const molde = await readFile(join(dist, "index.html"), "utf8");

if (!BLOCO_HEAD.test(molde) || !molde.includes(MARCA_APP)) {
  throw new Error("index.html sem os marcadores jn:head e jn:app — o build não pode continuar.");
}

/** A linha de preload já reescrita pelo Vite, para reaproveitar nas rotas que a pedem. */
const preload = molde.match(/<link\b[^>]*rel="preload"[^>]*>/s)?.[0] ?? "";
if (!preload) {
  console.warn("[prerender] nenhum <link rel=preload> no molde: as rotas sairão sem ele.");
}

/*
  As duas trocas usam função de substituição, e não texto: `String.replace`
  com texto interpreta `$&` e `$1`, e o HTML da página tem "R$" — o conteúdo
  sairia corrompido em silêncio.
*/
function montar({ head, html }) {
  return molde
    .replace(BLOCO_HEAD, (_, recuo) => recuo + head.split("\n").join(`\n${recuo}`))
    .replace(MARCA_APP, () => html);
}

async function gravar(caminho, conteudo) {
  const destino = caminho === "/" ? join(dist, "index.html") : join(dist, caminho, "index.html");
  await mkdir(dirname(destino), { recursive: true });
  await writeFile(destino, conteudo, "utf8");
  return destino;
}

for (const route of routes) {
  const resultado = render(route.path, { preload });
  const destino = await gravar(route.path, montar(resultado));
  const texto = resultado.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  console.log(`[prerender] ${route.path.padEnd(28)} ${texto.length} caracteres  ->  ${destino.replace(raiz, ".")}`);
}

// Casca do painel: sem conteúdo, sem canonical e fora do índice.
const cascaAdmin = montar({
  head: [
    "<title>Painel | JNunes Tech</title>",
    '<meta name="robots" content="noindex, nofollow" />',
  ].join("\n"),
  html: "",
});
await gravar(adminPrefix, cascaAdmin);
console.log(`[prerender] ${adminPrefix.padEnd(28)} casca vazia, noindex`);
