import ServicesSummary from "../components/ServicesSummary";
import PublicLayout from "../layouts/PublicLayout";
import Benefits from "../sections/Benefits";
import Cases from "../sections/Cases";
import Contact from "../sections/Contact";
import Hero from "../sections/Hero";
import Process from "../sections/Process";
import Offers from "../sections/Offers";

/**
 * Home.
 *
 * Resume e encaminha, em vez de conter tudo: serviços entram como resumo com
 * link para /servicos, e "Sobre" saiu daqui para /sobre. Repetir o conteúdo
 * das páginas internas aqui faria as duas disputarem a mesma busca.
 *
 * Os cases ainda aparecem inteiros, porque são dois e cortá-los deixaria a
 * home sem nenhuma prova de que os sistemas existem. Quando houver mais, eles
 * viram resumo como os serviços.
 */
export default function Home({ route }) {
  return (
    <PublicLayout route={route} heroFirst>
      <Hero />
      <ServicesSummary />
      <Process />
      <Cases action={{ href: "/cases", label: "Ver todos os cases" }} />
      <Benefits />
      <Contact />
      <Offers />
    </PublicLayout>
  );
}
