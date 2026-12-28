import CaseCard from "../components/CaseCard";
import Container from "../components/Container";
import Reveal from "../components/Reveal";
import SectionTitle from "../components/SectionTitle";
import { cases } from "../data/cases";

export default function Cases({
  as = "h2",
  title = "Soluções que já estão em operação.",
  description = "Conheça na prática algumas soluções digitais desenvolvidas pela JN.",
  action = null,
}) {
  return (
    <section
      id="cases"
      aria-labelledby="cases-title"
      /* A única faixa funda da página, e a de maior respiração: é aqui que a
         rolagem muda de ritmo, e a captura clara de cada case passa a ter um
         fundo escuro para se destacar em vez de se diluir em outro branco. */
      className="secao-funda relative bg-deep py-24 sm:py-28"
    >
      <Container>
        <SectionTitle
          as={as}
          id="cases-title"
          title={title}
          description={description}
          action={action}
        />

        <ul className="mt-10 space-y-8">
          {cases.map((item, index) => (
            <Reveal as="li" key={item.id}>
              <CaseCard item={item} reversed={index % 2 === 1} as={as === "h1" ? "h2" : "h3"} />
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
