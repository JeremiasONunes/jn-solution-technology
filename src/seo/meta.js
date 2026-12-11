import { absoluteUrl, siteUrl } from "../routes.js";

/**
 * Tags de <head> de uma rota, como texto, para o pré-renderizador injetar.
 *
 * Sem biblioteca de cabeçalho. Cada página é um documento gravado no build,
 * então não há `<head>` para gerenciar em tempo de execução — e metadado que
 * depende de JavaScript é metadado que parte dos robôs não lê.
 *
 * Só o que varia por página mora aqui. Charset, ícones, manifest e tema são
 * iguais em todo lugar e ficam fixos no `index.html`.
 */

const escape = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function headTags(route, { preload = "" } = {}) {
  const url = absoluteUrl(route.path);
  const ogDescription = route.ogDescription ?? route.description;

  return [
    `<title>${escape(route.title)}</title>`,
    `<meta name="description" content="${escape(route.description)}" />`,
    `<link rel="canonical" href="${escape(url)}" />`,
    "",
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="pt_BR" />',
    '<meta property="og:site_name" content="JNunes Tech Solution" />',
    `<meta property="og:url" content="${escape(url)}" />`,
    `<meta property="og:title" content="${escape(route.title)}" />`,
    `<meta property="og:description" content="${escape(ogDescription)}" />`,
    `<meta property="og:image" content="${siteUrl}/og-image.jpg" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="JNunes Tech Solution: Tecnologia que resolve. Soluções que fazem avançar." />',
    '<meta name="twitter:card" content="summary_large_image" />',
    "",
    `<script type="application/ld+json">${JSON.stringify(schemaFor(route))}</script>`,
    route.preloadHero ? preload : "",
  ]
    .filter((line) => line !== null && line !== undefined)
    .join("\n")
    .trimEnd();
}

/**
 * Dados estruturados da rota.
 *
 * Uma entidade só, referenciada por `@id`, em vez de repetir os dados da
 * empresa em cada página. Nada de `address`, `geo`, `aggregateRating` ou
 * `openingHours`: não tenho esses dados verificáveis, e schema inventado é
 * motivo de penalidade, não só de ser ignorado.
 */
export function schemaFor(route) {
  const organizacao = {
    "@type": "Organization",
    "@id": `${siteUrl}/#organizacao`,
    name: "JNunes Tech Solution",
    url: `${siteUrl}/`,
    logo: `${siteUrl}/apple-touch-icon.png`,
    image: `${siteUrl}/og-image.jpg`,
    telephone: "+55-35-99850-0813",
    areaServed: [
      { "@type": "City", name: "Pouso Alegre" },
      { "@type": "AdministrativeArea", name: "Sul de Minas" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+55-35-99850-0813",
      contactType: "customer service",
      availableLanguage: "Portuguese",
    },
    knowsAbout: [
      "Manutenção de computadores",
      "Infraestrutura de TI",
      "Redes",
      "Desenvolvimento de sites",
      "Sistemas web",
      "Automação de processos",
    ],
  };

  return {
    "@context": "https://schema.org",
    "@graph": [
      organizacao,
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#site`,
        url: `${siteUrl}/`,
        name: "JNunes Tech Solution",
        inLanguage: "pt-BR",
        publisher: { "@id": `${siteUrl}/#organizacao` },
      },
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl(route.path)}#pagina`,
        url: absoluteUrl(route.path),
        name: route.title,
        description: route.description,
        inLanguage: "pt-BR",
        isPartOf: { "@id": `${siteUrl}/#site` },
        about: { "@id": `${siteUrl}/#organizacao` },
      },
    ],
  };
}
