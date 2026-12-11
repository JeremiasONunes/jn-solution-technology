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
 */
const formas = [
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
  {
    icon: MessageCircle,
    title: "Começa com uma conversa",
    description:
      "Você descreve o cenário pelo WhatsApp. Entendemos o problema antes de falar de solução, e dizemos o que precisa ser verificado.",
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

        <ul className="mt-12 grid gap-8 sm:grid-cols-3">
          {formas.map(({ icon: Icon, title, description }, index) => (
            <Reveal as="li" key={title} delay={index * 90}>
              <Icon className="size-6 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
              <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-slate-600">{description}</p>
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}
