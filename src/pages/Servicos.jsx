import PublicLayout from "../layouts/PublicLayout";
import Contact from "../sections/Contact";
import Services from "../sections/Services";

/**
 * /servicos — a lista completa, com o que cada serviço inclui.
 *
 * O h1 nomeia o serviço e a região porque é o que a pessoa digita na busca; a
 * frase de efeito da home não diria nem uma coisa nem outra.
 */
export default function Servicos({ route }) {
  return (
    <PublicLayout route={route}>
      <Services
        as="h1"
        title="Serviços de TI em Pouso Alegre e no Sul de Minas"
        description="Do equipamento que você usa todos os dias aos sistemas que movem o seu negócio. Veja o que cada serviço inclui e fale direto sobre o seu caso."
      />
      <Contact />
    </PublicLayout>
  );
}
