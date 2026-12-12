import { SpeedInsights } from "@vercel/speed-insights/react";
import Breadcrumb from "../components/Breadcrumb";
import Footer from "../components/Footer";
import Header from "../components/Header";
import ChatWidget from "../components/chat/ChatWidget";

/**
 * Casca de toda página pública: cabeçalho, conteúdo, rodapé e os dois widgets.
 *
 * O Speed Insights fica só aqui, e não no painel: ele mede a experiência de
 * visitante real, que é o que pesa em busca e conversão. No painel a métrica
 * não decidiria nada — e as URLs de lá carregam identificadores de cliente,
 * que não têm por que sair daqui.
 *
 * Fora da Vercel ele não faz nada, então não atrapalha o desenvolvimento.
 *
 * A rota vem por prop em vez de ser lida de `window.location`: o mesmo código
 * roda na pré-renderização, onde não existe `window`, e um valor fixo faria
 * todas as páginas reportarem como "/".
 *
 * `heroFirst` resolve o cabeçalho flutuante. Ele é `fixed`, então não empurra
 * nada: o primeiro bloco da página precisa abrir espaço por conta própria. O
 * Hero já faz isso no padding dele; as outras páginas dependem deste recuo.
 *
 * A pílula mede 76px (12 de recuo + 64 de altura) e 80px a partir de 640px. O
 * recuo precisa passar disso com folga, senão o primeiro filho do `main` fica
 * por baixo dela — era o que acontecia com a trilha, que não tem respiro
 * próprio no topo e sumia atrás do cabeçalho.
 */
export default function PublicLayout({ route, children, heroFirst = false }) {
  const path = route?.path ?? "/";

  return (
    <>
      <Header current={path} />
      <main
        id="conteudo"
        tabIndex={-1}
        className={heroFirst ? "outline-none" : "pt-24 outline-none sm:pt-28"}
      >
        {route?.breadcrumb && <Breadcrumb label={route.breadcrumb} />}
        {children}
      </main>
      <Footer />
      <ChatWidget />
      <SpeedInsights route={path} />
    </>
  );
}
