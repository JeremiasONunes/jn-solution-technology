import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
// Fontes hospedadas no próprio site: a CSP declara font-src 'self', então
// pedido ao Google Fonts seria bloqueado. Sora nos títulos, Roboto no corpo.
import "@fontsource-variable/roboto";
import "@fontsource-variable/sora";
import "./styles/globals.css";
import AdminBoot from "./AdminBoot.jsx";
import { pageFor } from "./pages.jsx";
import { findRoute, isAdminPath } from "./routes.js";

/**
 * Entrada do navegador, para o site e para o painel.
 *
 * O painel monta do zero: a casca dele é gravada vazia no build, justamente
 * para não piscar a página inicial antes de carregar.
 *
 * A página pública hidrata o HTML que veio pronto do servidor — mas só se ele
 * estiver lá. Decide por `firstElementChild`, e não por `hasChildNodes`,
 * porque em desenvolvimento o `#root` carrega o comentário marcador do
 * pré-renderizador: há nó filho, e conteúdo nenhum para hidratar.
 */
const container = document.getElementById("root");
const path = window.location.pathname;

if (isAdminPath(path)) {
  createRoot(container).render(
    <StrictMode>
      <AdminBoot />
    </StrictMode>,
  );
} else {
  // Caminho fora do mapa só acontece em desenvolvimento: em produção a Vercel
  // serve a 404.html, que nem carrega este script.
  const route = findRoute(path) ?? findRoute("/");
  const Page = pageFor(route);
  const app = (
    <StrictMode>
      <Page route={route} />
    </StrictMode>
  );

  if (container.firstElementChild) hydrateRoot(container, app);
  else createRoot(container).render(app);
}
