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
 *
 * Campos por rota:
 *   path            caminho servido, sem barra final
 *   title           <title> e base do og:title
 *   description     meta description e base do og:description
 *   ogTitle         só quando o texto de compartilhamento difere do título
 *   ogDescription   idem, para a descrição
 *   twitterTitle    só quando o Twitter pede algo mais curto que o Open Graph
 *   twitterDescription  idem
 *   breadcrumb      nome curto da página na trilha; a home não tem
 *   preloadHero     a rota mostra o escudo 3D e quer o preload dele
 *   indexable       false tira a rota do sitemap e marca noindex
 *   lastmod         data da última mudança de conteúdo, à mão
 */

export const siteUrl = "https://jnunestech.com.br";

export const adminPrefix = "/admin";

export const routes = [
  {
    path: "/",
    title: "JNunes Tech | Consultoria de TI em Pouso Alegre",
    description:
      "A JNunes Tech oferece consultoria de TI, desenvolvimento de sistemas personalizados, automação de processos e suporte tecnológico para pequenas empresas em Pouso Alegre e região.",
    ogTitle: "JNunes Tech | Consultoria de TI e Soluções Tecnológicas",
    ogDescription:
      "Tecnologia que resolve. Consultoria de TI, sistemas personalizados e automação de processos para pequenas empresas em Pouso Alegre e região.",
    twitterTitle: "JNunes Tech | Consultoria de TI",
    twitterDescription:
      "Consultoria de TI, desenvolvimento de sistemas e automação para pequenas empresas em Pouso Alegre e região.",
    /** O escudo 3D é o LCP desta página, e só dela: o preload vai junto. */
    preloadHero: true,
    /**
     * Data da última mudança de conteúdo, à mão de propósito. Carimbar a data
     * do build diria ao Google que a página mudou toda vez que publicamos
     * qualquer coisa — e ele aprende a ignorar o campo.
     */
    lastmod: "2026-12-11",
  },
  {
    path: "/servicos",
    title: "Serviços de TI em Pouso Alegre | JNunes Tech",
    description:
      "Manutenção de computadores, infraestrutura de TI e desenvolvimento de sites e sistemas. Veja o que cada serviço inclui e fale com a JNunes Tech.",
    breadcrumb: "Serviços",
    lastmod: "2026-12-11",
  },
  {
    path: "/cases",
    title: "Cases | Sistemas desenvolvidos pela JNunes Tech em Pouso Alegre",
    description:
      "Sistemas que desenvolvemos em Pouso Alegre e região e que hoje estão em operação, com o problema que cada um resolve e as tecnologias usadas.",
    breadcrumb: "Cases",
    lastmod: "2026-12-11",
  },
  {
    path: "/sobre",
    title: "Sobre a JNunes Tech | Consultoria de TI no Sul de Minas",
    description:
      "Como a JNunes Tech trabalha: entender o cenário antes de propor solução. Conheça os princípios e as etapas de atendimento em Pouso Alegre e região.",
    breadcrumb: "Sobre",
    lastmod: "2026-12-11",
  },
  {
    path: "/contato",
    title: "Contato | JNunes Tech em Pouso Alegre e Sul de Minas",
    description:
      "Fale com a JNunes Tech pelo WhatsApp. Atendimento presencial em Pouso Alegre e remoto para o Sul de Minas.",
    breadcrumb: "Contato",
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
