import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { absoluteUrl, adminPrefix, routes } from "../src/routes.js";

/**
 * Confere o que foi gravado em `dist`, rota por rota.
 *
 * Existe para a verificação ser comando, e não inspeção manual: página nova
 * que nasça sem H1, sem canonical ou sem texto derruba o build em vez de ir
 * para o ar vazia e só aparecer semanas depois no Search Console.
 */

const MINIMO_CARACTERES = 1000;

/*
  Cores de texto que sobrevivem a uma seção de superfície funda.

  A medição está no comentário do token em globals.css; o que não cabe lá é
  impedir o descuido. A falha típica não é escolher a cor errada, é esquecer o
  par: alguém acrescenta um parágrafo dentro da faixa funda, escreve o
  text-slate-600 de sempre, e o texto fica a 1,82:1 contra o painel — ilegível,
  e invisível na revisão, porque quem escreveu estava olhando a página clara.

  Lista fechada de propósito: cor nova passa a reprovar até alguém medi-la, que
  é o comportamento certo para uma regra de contraste.
*/
const CORES_NA_FUNDA = new Set([
  "text-white",
  "text-slate-300",
  "text-deep-accent",
  "text-blue-300",
  "text-inherit",
  "text-current",
]);

/*
  Fundos que fazem do próprio elemento uma ilha clara dentro da faixa escura.
  A captura do case e o botão secundário são isso de propósito: texto escuro
  sobre branco próprio, e é justamente o contraste entre a ilha e o escuro que
  dá o efeito. bg-white/5 não entra — 5% de branco sobre azul escuro continua
  azul escuro, e o texto ali precisa ser claro.
*/
const ILHAS_CLARAS = /^bg-(white(\/(5\d|[6-9]\d|100))?|slate-(50|100)|blue-50)$/;

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const falhas = [];

// Divide pela tag inteira: partir em "<body" deixaria o ">" solto no texto,
// e um caractere sobrando faz a casca do painel parecer ter conteúdo.
const texto = (html) =>
  html
    .split(/<body[^>]*>/)[1]
    ?.replace(/<script[\s\S]*?<\/script>/g, " ")
    // O aviso de JavaScript desligado é igual em toda página e não é conteúdo
    // indexável: sai junto, senão a casca do painel parece ter texto. Recortar
    // a tag, e não a frase, para a verificação não quebrar quando o aviso
    // mudar de redação — foi o que aconteceu uma vez.
    .replace(/<noscript[\s\S]*?<\/noscript>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim() ?? "";

const ler = async (caminho) => {
  const arquivo = caminho === "/" ? join(dist, "index.html") : join(dist, caminho, "index.html");
  try {
    return await readFile(arquivo, "utf8");
  } catch {
    falhas.push(`${caminho}: arquivo não gerado (${arquivo})`);
    return null;
  }
};

/** O que cada rota declarou, para conferir unicidade depois da varredura. */
const vistos = { title: new Map(), description: new Map() };
/** Destino interno -> rotas que apontam para ele, para achar link quebrado. */
const destinos = new Map();

for (const route of routes) {
  const html = await ler(route.path);
  if (!html) continue;

  const exigir = (condicao, queixa) => {
    if (!condicao) falhas.push(`${route.path}: ${queixa}`);
  };

  const corpo = texto(html);
  const corpo_html = html.split(/<body[^>]*>/)[1] ?? "";
  exigir(html.includes(`<title>${route.title}</title>`), "title ausente ou diferente do mapa de rotas");
  exigir(html.includes(`content="${route.description}"`), "meta description ausente ou diferente");
  exigir(html.includes(`<link rel="canonical" href="${absoluteUrl(route.path)}"`), "canonical ausente ou errado");
  exigir((html.match(/<h1[\s>]/g) ?? []).length === 1, "deve existir exatamente um h1");

  /*
    Nível de título não pode pular. A seção vira h1 em página própria e h2 na
    home, e os cards dentro dela têm de acompanhar — regra espalhada por quatro
    componentes é regra que volta a divergir. Já aconteceu: /servicos, /cases e
    /sobre saíram com h1 seguido de h3.
  */
  const niveis = [...corpo_html.matchAll(/<(h[1-6])[\s>]/g)].map((m) => Number(m[1][1]));
  const pulos = niveis
    .map((n, i) => (i > 0 && n > niveis[i - 1] + 1 ? `h${niveis[i - 1]} para h${n}` : null))
    .filter(Boolean);
  exigir(pulos.length === 0, `hierarquia de títulos pula nível: ${pulos.join(", ")}`);
  exigir(html.includes("application/ld+json"), "dados estruturados ausentes");
  exigir(!html.includes("<!--jn:app-->"), "marcador jn:app não foi substituído");
  exigir(!html.includes("<!--jn:head-->"), "bloco jn:head não foi substituído");
  exigir(
    corpo.length >= MINIMO_CARACTERES,
    `só ${corpo.length} caracteres de texto no HTML inicial (mínimo ${MINIMO_CARACTERES})`,
  );

  // Trilha só nas internas: a home é o primeiro nível e não tem o que trilhar.
  exigir(
    Boolean(route.breadcrumb) === html.includes('"BreadcrumbList"'),
    route.breadcrumb ? "falta BreadcrumbList" : "home não deveria ter BreadcrumbList",
  );

  for (const campo of ["title", "description"]) {
    const anterior = vistos[campo].get(route[campo]);
    if (anterior) falhas.push(`${route.path}: ${campo} igual ao de ${anterior}`);
    else vistos[campo].set(route[campo], route.path);
  }

  // Todo href que começa com uma barra e não é do painel: ou é rota do mapa,
  // ou é arquivo em dist. Link interno quebrado não aparece em build nem em
  // lint — só em quem clica.
  for (const [, destino] of html.matchAll(/href="(\/[^"#?]*)[^"]*"/g)) {
    if (!destinos.has(destino)) destinos.set(destino, new Set());
    destinos.get(destino).add(route.path);
  }

  /*
    Dentro da faixa funda, todo elemento que declara cor de texto ou já traz
    uma cor que serve no escuro, ou traz o par `funda:`. O recorte vai até a
    próxima <section: errar para mais torna a regra mais rígida, nunca mais
    frouxa, que é o lado certo para errar aqui.
  */
  const funda = corpo_html.split('class="secao-funda')[1]?.split("<section")[0];
  if (funda) {
    for (const [, classes] of funda.matchAll(/class="([^"]*)"/g)) {
      const lista = classes.split(/\s+/);
      const claras = lista.filter(
        (c) => /^text-(slate|blue|sky|indigo|ink)-\d+$/.test(c) && !CORES_NA_FUNDA.has(c),
      );
      const ilha = lista.some((c) => ILHAS_CLARAS.test(c));
      if (claras.length && !ilha && !lista.some((c) => c.startsWith("funda:text-"))) {
        exigir(false, `na faixa funda, "${claras[0]}" sem par funda: — ilegível sobre o escuro`);
      }
    }
  }

  console.log(
    `[seo] ${route.path.padEnd(28)} ${corpo.length} caracteres, h1 presente${funda ? ", faixa funda conferida" : ""}`,
  );
}

/*
  O 404 entra na varredura de links porque é página de verdade, com menu
  próprio, e foi exatamente ali que os links antigos de âncora sobreviveram
  mais tempo: ela não é gerada pelo pré-renderizador, então nada a obrigava a
  acompanhar o mapa de rotas.
*/
const pagina404 = await readFile(join(dist, "404.html"), "utf8").catch(() => null);
if (!pagina404) falhas.push("404.html: arquivo não gerado");
else {
  if (!pagina404.includes("noindex")) falhas.push("404.html: falta noindex");
  for (const [, destino] of pagina404.matchAll(/href="(\/[^"#?]*)[^"]*"/g)) {
    if (!destinos.has(destino)) destinos.set(destino, new Set());
    destinos.get(destino).add("404.html");
  }
}

const caminhos = new Set(routes.map((route) => route.path));
let quebrados = 0;
for (const [destino, origens] of destinos) {
  if (caminhos.has(destino) || destino.startsWith(adminPrefix)) continue;
  const existe = await readFile(join(dist, destino))
    .then(() => true)
    .catch(() => false);
  if (!existe) {
    quebrados += 1;
    falhas.push(`link interno quebrado: ${destino} (em ${[...origens].join(", ")})`);
  }
}
if (!quebrados) {
  console.log(`[seo] ${"links internos".padEnd(28)} ${destinos.size} destino(s), nenhum quebrado`);
}

// A casca do painel tem de ser o oposto: sem conteúdo e fora do índice.
const painel = await ler(adminPrefix);
if (painel) {
  const antes = falhas.length;
  if (!painel.includes('content="noindex, nofollow"')) falhas.push(`${adminPrefix}: falta noindex`);
  if (/<h1[\s>]/.test(painel)) falhas.push(`${adminPrefix}: não pode ter h1 — está servindo conteúdo público`);
  const sobra = texto(painel);
  if (sobra) falhas.push(`${adminPrefix}: a casca deveria estar vazia, e tem "${sobra.slice(0, 60)}"`);
  // Só anuncia quando passou: linha verde com falha logo abaixo esconde o erro.
  if (falhas.length === antes) console.log(`[seo] ${adminPrefix.padEnd(28)} casca vazia e noindex`);
}

/*
  O pacote de servidor não pode conter o painel. Procura identificadores que
  só existem em código de verdade — procurar a palavra "firebase" daria
  positivo no comentário do próprio entry-server, como já deu uma vez.
*/
const servidor = await readFile(join(dirname(dist), "dist-ssr", "entry-server.js"), "utf8").catch(() => null);
if (servidor === null) {
  console.log("[seo] pacote de servidor   ausente (rode o build antes)");
} else {
  const proibidos = ["initializeApp", "getFirestore", "signInWithEmailAndPassword", "BrowserRouter"];
  const achados = proibidos.filter((marca) => servidor.includes(marca));
  if (achados.length) falhas.push(`dist-ssr: o pacote de servidor traz o painel (${achados.join(", ")})`);
  else console.log("[seo] pacote de servidor   sem Firebase e sem roteador");
}

const sitemap = await readFile(join(dist, "sitemap.xml"), "utf8").catch(() => "");
if (!sitemap) falhas.push("sitemap.xml não gerado");
else if (sitemap.includes(adminPrefix)) falhas.push("sitemap.xml lista rota administrativa");
else console.log(`[seo] sitemap.xml          ${(sitemap.match(/<loc>/g) ?? []).length} URL(s), sem /admin`);

if (falhas.length) {
  console.error(`\n${falhas.length} falha(s):`);
  for (const falha of falhas) console.error(`  - ${falha}`);
  process.exit(1);
}
console.log("\nTudo certo.");
