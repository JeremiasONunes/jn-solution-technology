import { MapPin, MessageCircle, Wifi } from "lucide-react";
import Container from "../components/Container";
import Reveal from "../components/Reveal";
import SectionTitle from "../components/SectionTitle";

/**
 * Como e onde a empresa atende. Mora em /contato, que sem isto seria só um
 * botão de WhatsApp — página curta demais para o Google tratar como resposta
 * a "empresa de TI em Pouso Alegre".
 *
 * Nada aqui é promessa de prazo ou de horário: não tenho esses dados, e
 * compromisso inventado em página pública é compromisso que alguém vai cobrar.
 *
 * Dois lugares e um próximo passo, não três colunas iguais: presencial e
 * remoto respondem "onde", e a conversa responde "como começa". Eram coisas
 * de ordens diferentes na mesma grade, e a grade dizia que eram a mesma.
 */
const lugares = [
  {
    icon: MapPin,
    title: "Presencial em Pouso Alegre",
    description:
      "Manutenção, instalação e serviços de infraestrutura feitos no local, no seu escritório ou na sua casa.",
  },
  {
    icon: Wifi,
    title: "Remoto no Sul de Minas",
    description:
      "Suporte, configuração e acompanhamento de sistemas à distância, para quem está fora da cidade.",
  },
];

export default function Coverage() {
  return (
    <section
      id="atendimento"
      aria-labelledby="atendimento-title"
      className="relative border-y border-slate-200/80 bg-white py-16 sm:py-20"
    >
      <Container>
        <SectionTitle
          id="atendimento-title"
          align="center"
          title="Como atendemos"
          description="Presencial na cidade, remoto na região. O primeiro passo é o mesmo nos dois casos."
        />

        <ul className="mx-auto mt-12 grid max-w-3xl gap-8 sm:grid-cols-2 sm:gap-12">
          {lugares.map(({ icon: Icon, title, description }, index) => (
            <Reveal as="li" key={title} delay={index * 90}>
              <Icon className="size-6 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{description}</p>
            </Reveal>
          ))}
        </ul>

        <Reveal
          delay={180}
          className="mx-auto mt-10 flex max-w-3xl gap-5 rounded-3xl border border-slate-200/80 bg-canvas p-6 sm:p-8"
        >
          <MessageCircle className="size-6 shrink-0 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900">Começa com uma conversa</h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">
              Você descreve o cenário pelo WhatsApp. Entendemos o problema antes de falar de
              solução, e dizemos o que precisa ser verificado.
            </p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
