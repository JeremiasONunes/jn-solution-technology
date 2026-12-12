import { SpeedInsights } from "@vercel/speed-insights/react";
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
 * A pílula mede 76px (12 de recuo + 64 de altura) e 80px a partir de 640px, e
 * o recuo precisa passar disso: a primeira seção de /sobre tem fundo branco e
 * borda no topo, que ficariam cruzando por trás do cabeçalho.
 *
 * São os mesmos 5,5rem e 6rem de `scroll-padding-top` no globals.css — a folga
 * abaixo da pílula é a mesma coisa, chegando pela URL ou por âncora.
 */
export default function PublicLayout({ route, children, heroFirst = false }) {
  const path = route?.path ?? "/";

  return (
    <>
      <Header current={path} />
      <main
        id="conteudo"
        tabIndex={-1}
        className={heroFirst ? "outline-none" : "pt-22 outline-none sm:pt-24"}
      >
        {children}
      </main>
      <Footer />
      <ChatWidget />
      <SpeedInsights route={path} />
    </>
  );
}
