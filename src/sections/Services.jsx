import Container from "../components/Container";
import { GlassGlow } from "../components/glass";
import Reveal from "../components/Reveal";
import SectionTitle from "../components/SectionTitle";
import ServiceCard from "../components/ServiceCard";
import { services } from "../data/services";

/**
 * Lista completa dos serviços, com o que cada um inclui.
 *
 * Mora em /servicos. A home mostra `ServicesSummary`, que é o resumo: título,
 * uma linha e link para cá. Os dois saem do mesmo `services`, então o detalhe
 * não existe em dois lugares.
 *
 * Título e descrição entram por prop porque a página própria precisa de um h1
 * que diga qual é o serviço e onde ele é prestado, e a home precisa da frase
 * de abertura.
 */
export default function Services({
  as = "h2",
  title = "A tecnologia da sua rotina, em boas mãos.",
  description = "Do equipamento que você usa todos os dias aos sistemas que movem o seu negócio: suporte técnico e desenvolvimento com o mesmo cuidado.",
}) {
  return (
    <section
      id="servicos"
      aria-labelledby="servicos-title"
      className="relative isolate overflow-hidden py-16 sm:py-20 lg:py-16"
    >
      <Container>
        <SectionTitle as={as} id="servicos-title" title={title} description={description} />

        <div className="relative mt-10">
          {/* luzes em degradê que o vidro dos cards desfoca */}
          <GlassGlow className="top-1/4 -left-24 size-[26rem]" />
          <GlassGlow tone="lavender" className="-right-24 bottom-0 size-[22rem]" />

          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <Reveal
                as="li"
                key={service.id}
                delay={index * 100}
                className={index === services.length - 1 ? "md:col-span-2 lg:col-span-1" : undefined}
              >
                <ServiceCard service={service} as={as === "h1" ? "h2" : "h3"} />
              </Reveal>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
