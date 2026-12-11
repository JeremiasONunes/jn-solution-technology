import CasesPage from "./pages/Cases.jsx";
import Contato from "./pages/Contato.jsx";
import Home from "./pages/Home.jsx";
import Servicos from "./pages/Servicos.jsx";
import Sobre from "./pages/Sobre.jsx";

/**
 * Componente de cada rota pública, pela chave do caminho.
 *
 * Separado de `routes.js` porque aquele arquivo precisa ser carregável por
 * `node` nos scripts de build, e isto aqui é JSX.
 */
export const pages = {
  "/": Home,
  "/servicos": Servicos,
  "/cases": CasesPage,
  "/sobre": Sobre,
  "/contato": Contato,
};

export const pageFor = (route) => (route ? (pages[route.path] ?? null) : null);
