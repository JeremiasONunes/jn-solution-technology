import { absoluteUrl, siteUrl } from "../routes.js";

/**
 * Tags de <head> de uma rota, como texto, para o pré-renderizador injetar.
 *
 * Sem biblioteca de cabeçalho. Cada página é um documento gravado no build,
 * então não há `<head>` para gerenciar em tempo de execução — e metadado que
 * depende de JavaScript é metadado que parte dos robôs não lê.
 *
 * Só o que varia por página mora aqui. Charset, ícones, manifest, tema e
 * identidade da marca são iguais em todo lugar e ficam fixos no `index.html`.
 */

/**
 * "JNunes Tech" é o nome curto, usado em título e compartilhamento.
 * "JNunes Tech Solution" é a razão pela qual existe `alternateName` no schema:
 * é o nome que ainda aparece em material antigo, e declarar os dois evita que
 * o Google trate as duas formas como empresas diferentes.
 */
const brandName = "JNunes Tech";
const brandAltName = "JNunes Tech Solution";

/** Mesmo número de `siteConfig.whatsapp`, no formato que o schema.org pede. */
const brandPhone = "+55-35-98419-7011";

const escape = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export function headTags(route, { preload = "" } = {}) {
  const url = absoluteUrl(route.path);

  // Open Graph cai no título da página quando não há texto próprio, e o
  // Twitter cai no Open Graph. Assim uma rota nova precisa de dois campos, não
  // de seis — e nenhuma fica sem metadado de compartilhamento.
  const ogTitle = route.ogTitle ?? route.title;
  const ogDescription = route.ogDescription ?? route.description;
  const twitterTitle = route.twitterTitle ?? ogTitle;
  const twitterDescription = route.twitterDescription ?? ogDescription;

  // `indexable: false` existe para rota que precisa ser servida mas não
  // procurada. Hoje nenhuma pública usa; a casca do painel é escrita pelo
  // pré-renderizador, que não passa por aqui.
  const robots = route.indexable === false ? "noindex, nofollow" : "index, follow";

  return [
    `<title>${escape(route.title)}</title>`,
    `<meta name="description" content="${escape(route.description)}" />`,
    `<link rel="canonical" href="${escape(url)}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<meta name="googlebot" content="${robots}" />`,
    "",
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="pt_BR" />',
    `<meta property="og:site_name" content="${brandName}" />`,
    `<meta property="og:url" content="${escape(url)}" />`,
    `<meta property="og:title" content="${escape(ogTitle)}" />`,
    `<meta property="og:description" content="${escape(ogDescription)}" />`,
    `<meta property="og:image" content="${siteUrl}/og-image.jpg" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:type" content="image/jpeg" />',
    `<meta property="og:image:alt" content="${escape(
      `${brandName} — consultoria de TI, desenvolvimento de sistemas e automação empresarial.`,
    )}" />`,
    "",
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${escape(twitterTitle)}" />`,
    `<meta name="twitter:description" content="${escape(twitterDescription)}" />`,
    `<meta name="twitter:image" content="${siteUrl}/og-image.jpg" />`,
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
 * empresa em cada página. O `@id` é `#business` porque é o que já foi
 * publicado e indexado: trocar o identificador faria o Google tratar como
 * entidade nova e perder o histórico.
 *
 * `ProfessionalService` sem `address`: é o enquadramento certo para quem
 * atende por área e não por balcão, e `areaServed` é o campo que descreve
 * isso. Nada de `geo`, `aggregateRating`, `openingHours` ou `priceRange` —
 * não tenho esses dados verificáveis, e schema inventado é motivo de
 * penalidade, não só de ser ignorado.
 */
export function schemaFor(route) {
  const empresa = {
    "@type": "ProfessionalService",
    "@id": `${siteUrl}/#business`,
    name: brandName,
    alternateName: brandAltName,
    url: `${siteUrl}/`,
    logo: `${siteUrl}/apple-touch-icon.png`,
    image: `${siteUrl}/og-image.jpg`,
    description:
      "Consultoria em tecnologia para pequenas empresas, com desenvolvimento de sistemas personalizados, automação de processos, suporte técnico e infraestrutura de TI.",
    telephone: brandPhone,
    areaServed: [
      {
        "@type": "City",
        name: "Pouso Alegre",
        containedInPlace: { "@type": "State", name: "Minas Gerais" },
      },
      { "@type": "AdministrativeArea", name: "Sul de Minas" },
    ],
    contactPoint: {
      "@type": "ContactPoint",
      telephone: brandPhone,
      contactType: "customer service",
      availableLanguage: "pt-BR",
    },
    knowsAbout: [
      "Consultoria de TI",
      "Tecnologia para pequenas empresas",
      "Desenvolvimento de sistemas personalizados",
      "Desenvolvimento de aplicações web",
      "Automação de processos empresariais",
      "Suporte técnico empresarial",
      "Manutenção de computadores",
      "Infraestrutura de TI",
      "Redes de computadores",
      "Transformação digital",
    ],
  };

  const pagina = {
    "@type": "WebPage",
    "@id": `${absoluteUrl(route.path)}#pagina`,
    url: absoluteUrl(route.path),
    name: route.title,
    description: route.description,
    inLanguage: "pt-BR",
    isPartOf: { "@id": `${siteUrl}/#site` },
    about: { "@id": `${siteUrl}/#business` },
  };

  /*
    Trilha de dois níveis: Início > esta página. O site é raso de propósito, e
    declarar um nível que não existe na navegação seria descrever uma
    hierarquia inventada.

    A home não tem trilha. Ela é o primeiro nível, e uma BreadcrumbList com um
    item só não diz nada que a URL já não diga.
  */
  const trilha = route.breadcrumb
    ? [
        {
          "@type": "BreadcrumbList",
          "@id": `${absoluteUrl(route.path)}#trilha`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Início", item: `${siteUrl}/` },
            {
              "@type": "ListItem",
              position: 2,
              name: route.breadcrumb,
              item: absoluteUrl(route.path),
            },
          ],
        },
      ]
    : [];

  if (trilha.length) pagina.breadcrumb = { "@id": `${absoluteUrl(route.path)}#trilha` };

  return {
    "@context": "https://schema.org",
    "@graph": [
      empresa,
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#site`,
        url: `${siteUrl}/`,
        name: brandName,
        inLanguage: "pt-BR",
        publisher: { "@id": `${siteUrl}/#business` },
      },
      pagina,
      ...trilha,
    ],
  };
}
