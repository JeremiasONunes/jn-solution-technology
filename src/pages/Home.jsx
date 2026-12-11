import { SpeedInsights } from "@vercel/speed-insights/react";
import Footer from "../components/Footer";
import Header from "../components/Header";
import ChatWidget from "../components/chat/ChatWidget";
import About from "../sections/About";
import Benefits from "../sections/Benefits";
import Cases from "../sections/Cases";
import Contact from "../sections/Contact";
import Hero from "../sections/Hero";
import Offers from "../sections/Offers";
import Services from "../sections/Services";

/**
 * Site institucional.
 *
 * O Speed Insights fica só aqui, e não no painel: ele mede a experiência de
 * visitante real, que é o que pesa em busca e conversão. No painel a métrica
 * não decidiria nada — e as URLs de lá carregam identificadores de cliente,
 * que não têm por que sair daqui.
 *
 * Fora da Vercel ele não faz nada, então não atrapalha o desenvolvimento.
 *
 * A rota vem por prop em vez de ficar escrita aqui: com mais de uma página,
 * um valor fixo faria todas reportarem como "/" e a métrica não diria nada.
 */
export default function Home({ route }) {
  return (
    <>
      <Header />
      <main id="conteudo" tabIndex={-1} className="outline-none">
        <Hero />
        <Services />
        <Cases />
        <About />
        <Benefits />
        <Contact />
        <Offers />
      </main>
      <Footer />
      <ChatWidget />
      <SpeedInsights route={route?.path ?? "/"} />
    </>
  );
}
