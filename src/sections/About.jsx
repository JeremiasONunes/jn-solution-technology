import aboutImage from "../assets/images/sobre-tecnologia.webp";
import Container from "../components/Container";
import Reveal from "../components/Reveal";
import SectionTitle from "../components/SectionTitle";
import { pillars } from "../data/company";

export default function About({
  as = "h2",
  title = "Mais do que tecnologia. Parceria para evoluir.",
  description = null,
}) {
  // A frase de abertura entra na prosa, e não no slot de descrição do
  // SectionTitle: aqui o título mora numa coluna de meia largura ao lado da
  // foto, e a divisão em duas colunas espremia "Sobre a JNunes Tech" em três
  // linhas. Como parágrafo, ela fica com o mesmo tamanho de antes.
  // Um nível abaixo da seção.
  const Sub = as === "h1" ? "h2" : "h3";

  return (
    <section
      id="sobre"
      aria-labelledby="sobre-title"
      className="relative border-y border-slate-200/80 bg-white py-16 sm:py-20 lg:py-16"
    >

      {/* min-w-0 nos dois filhos: item de grade nasce com min-width:auto, e a
          coluna então nunca encolhe abaixo da maior palavra que carrega. Com a
          fonte padrão do navegador em 20px, "responsabilidade" no cartão de
          compromisso empurrava a coluna para 319px num espaço de 270, e a
          página ganhava rolagem horizontal em 320px — WCAG 1.4.10. */}
      <Container className="grid gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="min-w-0">
          <SectionTitle as={as} id="sobre-title" title={title} />

          <Reveal delay={100} className="mt-6 space-y-5 text-base leading-relaxed text-slate-600 sm:text-lg">
            {description && <p>{description}</p>}
            <p>
              A <strong className="font-semibold text-slate-900">JNunes Tech</strong> nasceu
              para aproximar pessoas e empresas de soluções tecnológicas práticas e eficientes.
            </p>
            <p>
              Unimos conhecimento em infraestrutura de TI e desenvolvimento de software para atender
              necessidades do dia a dia e desafios de negócio em Pouso Alegre e no Sul de Minas.
            </p>
          </Reveal>

          <Reveal delay={180} as="ul" className="mt-10 grid gap-4 sm:grid-cols-2">
            {pillars.map(({ icon: Icon, title, description }) => (
              <li key={title} className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5">
                <Icon className="size-6 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
                <Sub className="mt-4 font-bold text-slate-900">{title}</Sub>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
              </li>
            ))}
          </Reveal>
        </div>

        <Reveal delay={120} className="min-w-0">
          <figure className="relative aspect-[16/9] overflow-hidden rounded-[20px] border-4 border-white shadow-[0_20px_25px_-5px_rgb(15_23_42/0.08)] ring-1 ring-slate-200/70">
            <img
              src={aboutImage}
              width="437"
              height="300"
              loading="lazy"
              decoding="async"
              alt="Profissional trabalhando em um notebook, com elementos gráficos de tecnologia sobrepostos"
              className="size-full object-cover"
            />
          </figure>

          {/* Cartão sobreposto à base da foto */}
          <div className="relative mx-3 -mt-16 rounded-3xl border border-slate-200/80 bg-white p-6 sm:mx-6 sm:-mt-20 sm:p-7">
            <Sub className="text-sm font-semibold text-blue-600">
              Nosso compromisso
            </Sub>
            <p className="mt-3 font-display text-xl leading-snug font-bold text-slate-900">
              Entender cada cenário, propor caminhos viáveis e entregar soluções com clareza,
              responsabilidade e atenção aos detalhes.
            </p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
