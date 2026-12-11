import Home from "./pages/Home.jsx";

/**
 * Componente de cada rota pública, pela chave do caminho.
 *
 * Separado de `routes.js` porque aquele arquivo precisa ser carregável por
 * `node` nos scripts de build, e isto aqui é JSX.
 */
export const pages = {
  "/": Home,
};

export const pageFor = (route) => (route ? (pages[route.path] ?? null) : null);
