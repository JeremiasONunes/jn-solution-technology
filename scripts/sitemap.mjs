import { writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { absoluteUrl, routes } from "../src/routes.js";

/**
 * Gera o sitemap a partir do mesmo mapa de rotas que o pré-renderizador usa.
 *
 * Por isso ele não pode listar página que não existe nem esquecer página que
 * existe — e o painel não aparece por construção, porque não está no mapa.
 *
 * Uma rota com `indexable: false` fica de fora: serve para publicar uma
 * página antes de ela merecer busca.
 */

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");

const publicas = routes.filter((route) => route.indexable !== false);

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...publicas.map((route) =>
    [
      "  <url>",
      `    <loc>${absoluteUrl(route.path)}</loc>`,
      route.lastmod ? `    <lastmod>${route.lastmod}</lastmod>` : null,
      "  </url>",
    ]
      .filter(Boolean)
      .join("\n"),
  ),
  "</urlset>",
  "",
].join("\n");

await writeFile(join(dist, "sitemap.xml"), xml, "utf8");
console.log(`[sitemap] ${publicas.length} URL(s) em dist/sitemap.xml`);
