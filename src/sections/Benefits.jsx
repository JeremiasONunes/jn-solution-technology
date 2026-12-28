import BenefitCard from "../components/BenefitCard";
import Container from "../components/Container";
import Reveal from "../components/Reveal";
import SectionTitle from "../components/SectionTitle";
import { benefits } from "../data/company";

export default function Benefits() {
  return (
    <section
      id="diferenciais"
      aria-labelledby="diferenciais-title"
      /* Branca, não canvas: vindo da faixa funda, o corte precisa ser nítido,
         e esta seção é a única sem cartão de vidro — que sumiria no branco. */
      className="relative bg-white py-16 sm:py-20"
    >
      <Container>
        <SectionTitle
          id="diferenciais-title"
          align="center"
          title="Por que escolher a JNunes?"
          description="Atendimento próximo em Pouso Alegre e região, orientação honesta e capacidade técnica para cuidar do que você precisa."
        />

        <ul className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((benefit, index) => (
            <Reveal as="li" key={benefit.title} delay={index * 90}>
              <BenefitCard benefit={benefit} />
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
