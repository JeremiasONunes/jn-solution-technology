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

        {/* Duas colunas, e não quatro: em 1440 cada item tinha 230px e a seção
            lia-se como quatro fios de texto soltos. Em duas, cada um fica com o
            dobro da largura e a descrição cabe em duas linhas em vez de cinco. */}
        <ul className="mt-12 grid gap-x-14 gap-y-10 sm:grid-cols-2">
          {/* min-w-0 no item da grade, e não só no filho: min-width:0 no
              conteúdo deixa ele encolher, mas a largura mínima da coluna ainda
              soma a maior palavra de dentro. */}
          {benefits.map((benefit, index) => (
            <Reveal as="li" key={benefit.title} delay={index * 90} className="min-w-0">
              <BenefitCard benefit={benefit} />
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
