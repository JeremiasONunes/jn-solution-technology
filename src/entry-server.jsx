import { renderToString } from "react-dom/server";
import { pageFor } from "./pages.jsx";
import { findRoute } from "./routes.js";
import { headTags } from "./seo/meta.js";

/**
 * Renderiza uma rota pública para HTML, no build.
 *
 * Nunca importa nada do painel: o SDK do Firebase iria junto para o pacote de
 * servidor e tentaria inicializar fora do navegador.
 *
 * `renderToString` e não `renderToPipeableStream`: a saída é um arquivo em
 * disco, não uma resposta HTTP, e não há nada que valha enviar em partes.
 */
export function render(path, { preload = "" } = {}) {
  const route = findRoute(path);
  if (!route) throw new Error(`Rota pública desconhecida: ${path}`);

  const Page = pageFor(route);
  if (!Page) throw new Error(`Rota "${path}" não tem componente em pages.jsx.`);

  return {
    route,
    html: renderToString(<Page route={route} />),
    head: headTags(route, { preload }),
  };
}
