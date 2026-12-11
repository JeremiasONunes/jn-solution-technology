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

for (const route of routes) {
  const html = await ler(route.path);
  if (!html) continue;

  const exigir = (condicao, queixa) => {
    if (!condicao) falhas.push(`${route.path}: ${queixa}`);
  };

  const corpo = texto(html);
  exigir(html.includes(`<title>${route.title}</title>`), "title ausente ou diferente do mapa de rotas");
  exigir(html.includes(`content="${route.description}"`), "meta description ausente ou diferente");
  exigir(html.includes(`<link rel="canonical" href="${absoluteUrl(route.path)}"`), "canonical ausente ou errado");
  exigir((html.match(/<h1[\s>]/g) ?? []).length === 1, "deve existir exatamente um h1");
  exigir(html.includes("application/ld+json"), "dados estruturados ausentes");
  exigir(!html.includes("<!--jn:app-->"), "marcador jn:app não foi substituído");
  exigir(!html.includes("<!--jn:head-->"), "bloco jn:head não foi substituído");
  exigir(
    corpo.length >= MINIMO_CARACTERES,
    `só ${corpo.length} caracteres de texto no HTML inicial (mínimo ${MINIMO_CARACTERES})`,
  );

  console.log(`[seo] ${route.path.padEnd(28)} ${corpo.length} caracteres, h1 presente`);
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
