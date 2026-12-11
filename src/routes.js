/**
 * Rotas públicas do site.
 *
 * Fonte única: quem lê daqui é o pré-renderizador, o gerador de sitemap, o
 * verificador de SEO e a entrada do cliente. Página nova é um objeto nesta
 * lista mais um componente em `pages.jsx` — nada de metadado espalhado por
 * arquivo de página, que é como `title` e `canonical` acabam divergindo.
 *
 * Arquivo sem nenhum import de propósito: os scripts de build o carregam com
 * `node` puro, e qualquer JSX aqui quebraria isso.
 *
 * O painel não entra. Ele não é pré-renderizado nem indexado — só precisa que
 * `isAdminPath` o reconheça para o cliente montar a aplicação certa.
 */

export const siteUrl = "https://jnunestech.com.br";

export const adminPrefix = "/admin";

export const routes = [
  {
    path: "/",
    title: "JNunes Tech Solution | Suporte de TI e Desenvolvimento de Software",
    description:
      "Manutenção de computadores, infraestrutura de TI e desenvolvimento de sites, sistemas e automações para pessoas e empresas. Fale com a JNunes Tech Solution.",
    ogDescription:
      "Da manutenção do seu computador ao desenvolvimento de sistemas para sua empresa.",
    /** O escudo 3D é o LCP desta página, e só dela: o preload vai junto. */
    preloadHero: true,
    /**
     * Data da última mudança de conteúdo, à mão de propósito. Carimbar a data
     * do build diria ao Google que a página mudou toda vez que publicamos
     * qualquer coisa — e ele aprende a ignorar o campo.
     */
    lastmod: "2026-12-11",
  },
];

export const isAdminPath = (pathname) => String(pathname ?? "").startsWith(adminPrefix);

/** Caminho sem query, sem âncora e sem barra final — "/" continua "/". */
export function normalizePath(pathname) {
  const path = String(pathname ?? "/").split(/[?#]/)[0] || "/";
  return path !== "/" && path.endsWith("/") ? path.slice(0, -1) : path;
}

export const findRoute = (pathname) => {
  const path = normalizePath(pathname);
  return routes.find((route) => route.path === path) ?? null;
};

/** URL absoluta da rota, para canonical, Open Graph e sitemap. */
export const absoluteUrl = (path) => (path === "/" ? `${siteUrl}/` : `${siteUrl}${path}`);
