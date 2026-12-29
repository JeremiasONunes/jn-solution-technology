import { ArrowRight, MessageCircle } from "lucide-react";
import { buttonClass } from "../components/buttonStyles";
import Container from "../components/Container";
import { GlassGlow } from "../components/glass";
import JnShield3D from "../components/JnShield3D";
import Reveal from "../components/Reveal";
import WhatsAppLink from "../components/WhatsAppLink";
import { whatsappMessages } from "../config/site";
import { heroHighlights } from "../data/company";

export default function Hero() {
  return (
    <section
      id="inicio"
      aria-labelledby="hero-title"
      className="relative isolate overflow-x-clip border-b border-slate-200/70"
    >
      {/* fundo: quadriculado sutil + iluminação ambiente difusa.
          As auréolas ficam para trás na rolagem, em ritmos diferentes entre si;
          o quadriculado não se move, porque deslocá-lo abriria uma faixa vazia
          no topo da seção. */}
      <div className="absolute inset-0 -z-10 bg-grid [--grid-color:rgb(37_99_235/0.09)]" aria-hidden="true" />
      <GlassGlow className="-top-24 -left-32 size-[34rem]" data-depth style={{ "--depth-shift": "110px" }} />
      <GlassGlow
        tone="lavender"
        className="top-1/3 -right-24 size-[30rem]"
        data-depth
        style={{ "--depth-shift": "80px" }}
      />

      {/* O recuo do topo cede em tela baixa: em 1366x768 — notebook comum —
          os 160px de lg:pt-40 empurravam o escudo abaixo da dobra. A pílula do
          cabeçalho mede 80px, então sobram 48px de folga mesmo no valor curto.

          880px é onde o escudo inteiro cabe com o recuo alto: 312 de topo,
          542 de escudo e 24 de folga. Acima disso o recuo volta ao que era;
          abaixo, o teto por altura do próprio escudo assume. */}
      <Container className="pt-24 sm:pt-36 lg:pt-32 [@media(min-height:880px)]:lg:pt-40">
        {/* O título sai da grade e ocupa a largura toda. Dentro da coluna ele
            tinha 465px em 1440 e quebrava em "Tecnologia que / resolve.
            Soluções / que fazem avançar." — ponto final no meio da linha, com
            a frase seguinte começando ali. Fora da grade são 1040px, e cada
            frase cabe inteira sem o escudo ceder um pixel.

            Uma linha por frase, e não quebra automática: o slogan são duas
            frases, e é assim que ele é dito. Onde não couber, cada frase
            quebra dentro de si — o que nunca acontece é a segunda começar na
            linha da primeira. */}
        <Reveal>
          <h1
            id="hero-title"
            className="text-[2.35rem] leading-[1.08] font-bold tracking-[-0.02em] text-slate-900 sm:text-5xl xl:text-[3.25rem]"
          >
            <span className="block">
              Tecnologia <span className="text-blue-600">que resolve</span>.
            </span>
            <span className="block">
              Soluções que <span className="text-blue-600">fazem avançar</span>.
            </span>
          </h1>
        </Reveal>
      </Container>

      {/* items-start, e não center: o escudo é mais alto que a coluna de texto,
          e centralizar empurrava o parágrafo para o meio da linha, longe do
          título que ele explica. Alinhado ao topo, ele começa logo abaixo. */}
      <Container
        className="grid gap-12 pt-10 pb-16 sm:pb-20 lg:grid-cols-[1fr_1.1fr] lg:items-start lg:gap-16 lg:pb-24"
      >
        <div>
          <Reveal delay={120}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-600">
              Da manutenção do seu computador ao desenvolvimento de sistemas para a sua empresa,
              em Pouso Alegre e região. A JN conecta conhecimento técnico a soluções que funcionam.
            </p>
          </Reveal>

          <Reveal delay={180} className="mt-10 flex flex-col gap-3 sm:flex-row">
            <WhatsAppLink message={whatsappMessages.quote} className={buttonClass({ size: "lg" })}>
              <MessageCircle className="size-5" aria-hidden="true" />
              Solicitar orçamento
            </WhatsAppLink>
            {/* Vai direto para /servicos, e não rola até o resumo: a seta para
                baixo prometia conteúdo logo abaixo, mas o detalhe de cada
                serviço está na página, e um clique a menos é um clique a
                menos até o orçamento. */}
            <a href="/servicos" className={buttonClass({ variant: "secondary", size: "lg" })}>
              Conheça nossos serviços
              <ArrowRight className="size-4" aria-hidden="true" />
            </a>
          </Reveal>

          <Reveal delay={240}>
            <ul className="mt-10 flex flex-wrap gap-2.5">
              {heroHighlights.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/80 px-3.5 py-1.5 text-sm font-medium text-slate-700 shadow-sm shadow-slate-900/5"
                >
                  <Icon className="size-4 text-blue-600" strokeWidth={1.75} aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>

        {/* O escudo fica entre o fundo e o texto: anda menos que as auréolas e
            mais que a coluna de texto, que não se move. */}
        <div className="order-first lg:order-none" data-depth style={{ "--depth-shift": "34px" }}>
          <JnShield3D />
        </div>
      </Container>
    </section>
  );
}
