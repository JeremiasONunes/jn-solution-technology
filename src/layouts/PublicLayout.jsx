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
 * Hero já faz isso no padding dele; as outras páginas começam por uma seção
 * comum, cujo `py-16` passaria por baixo da pílula.
 */
export default function PublicLayout({ route, children, heroFirst = false }) {
  const path = route?.path ?? "/";

  return (
    <>
      <Header current={path} />
      <main
        id="conteudo"
        tabIndex={-1}
        className={heroFirst ? "outline-none" : "pt-10 outline-none sm:pt-16"}
      >
        {route?.breadcrumb && <Breadcrumb label={route.breadcrumb} path={route.path} />}
        {children}
      </main>
      <Footer />
      <ChatWidget />
      <SpeedInsights route={path} />
    </>
  );
}
