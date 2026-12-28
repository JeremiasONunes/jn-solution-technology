import Container from "../components/Container";
import Reveal from "../components/Reveal";
import SectionTitle from "../components/SectionTitle";
import { workSteps } from "../data/company";

/**
 * Como o trabalho acontece, na home.
 *
 * O diferencial declarado da empresa é entender o problema antes de propor a
 * solução, e isso não aparecia na home em lugar nenhum — estava enterrado
 * dentro do cartão de compromisso do /sobre, em lista vertical.
 *
 * Veio para cá, e não foi copiado: duplicar a lista faria as duas páginas
 * disputarem a mesma busca. O /sobre continua dizendo a mesma coisa em prosa,
 * na frase do compromisso, que é outra forma e não concorre.
 *
 * Caminho na horizontal, com a linha ligando os passos sobre papel
 * quadriculado: é a mesma linguagem dos esquemas dos serviços. Em tela
 * estreita a linha vira vertical, porque caminho que quebra em três colunas
 * empilhadas deixa de ser caminho.
 */
export default function Process() {
  return (
    <section id="processo" aria-labelledby="processo-title" className="relative py-16 sm:py-20">
      <Container>
        <SectionTitle
          id="processo-title"
          title="Como trabalhamos"
          description="O mesmo caminho em qualquer serviço: entender o cenário antes de propor a solução."
        />

        <div className="mt-12 rounded-3xl border border-slate-200/70 bg-white/50 bg-grid p-7 [--grid-color:rgb(37_99_235/0.08)] [mask-image:none] sm:p-10">
          <ol className="grid gap-8 sm:grid-cols-3 sm:gap-10">
            {workSteps.map(({ title, description }, index) => (
              <Reveal as="li" key={title} delay={index * 110} className="relative">
                {index < workSteps.length - 1 && (
                  <span
                    className="absolute top-14 left-[1.4375rem] h-[calc(100%-2rem)] w-px bg-blue-200 sm:top-[1.4375rem] sm:left-14 sm:h-px sm:w-[calc(100%-2rem)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative flex size-12 items-center justify-center rounded-full border border-blue-200 bg-white font-display text-base font-bold text-blue-600 tabular-nums">
                  {index + 1}
                </span>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{description}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}
