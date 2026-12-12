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

const moldeBruto = await readFile(join(dist, "index.html"), "utf8");

if (!BLOCO_HEAD.test(moldeBruto) || !moldeBruto.includes(MARCA_APP)) {
  throw new Error("index.html sem os marcadores jn:head e jn:app — o build não pode continuar.");
}

/**
 * Preload da fonte dos títulos, com a URL lida do CSS construído.
 *
 * Sem ele a fonte só é descoberta depois de baixar e interpretar o CSS, e o
 * HTML que já vem pronto pinta na fonte do sistema e troca depois — o defeito
 * mais visível da primeira impressão num site pré-renderizado.
 *
 * A URL é derivada, nunca escrita à mão: foi um `sizes` escrito à mão que fez
 * o preload do escudo apontar para o arquivo errado. Só o subconjunto latino,
 * que é o que o português usa; o estendido fica para o navegador pedir se
 * precisar. `crossorigin` é obrigatório em preload de fonte mesmo na mesma
 * origem — sem ele o navegador baixa duas vezes.
 */
async function preloadDaFonte() {
  const cssUrl = moldeBruto.match(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+\.css)"/)?.[1];
  if (!cssUrl) return "";
  const css = await readFile(join(dist, cssUrl.replace(/^\//, "")), "utf8");
  const arquivo = css.match(/url\((\/assets\/sora-latin-wght-normal-[^)]+\.woff2)\)/)?.[1];
  if (!arquivo) {
    console.warn("[prerender] fonte dos títulos não encontrada no CSS: as páginas sairão sem preload dela.");
    return "";
  }
  return `    <link rel="preload" as="font" type="font/woff2" href="${arquivo}" crossorigin />\n`;
}

/* Vai no molde e não por rota: toda página tem h1 na fonte de display. */
const molde = moldeBruto.replace("<!--jn:head-->", `${await preloadDaFonte()}    <!--jn:head-->`);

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
  const resultado = render(route.path);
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
