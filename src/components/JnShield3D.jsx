
import { useEffect, useState } from "react";
import { useInView } from "../hooks/useInView";
import shield380 from "../assets/images/jn-escudo-3d-380.webp";
import shield560 from "../assets/images/jn-escudo-3d-560.webp";

export default function JnShield3D({ className = "" }) {
  const [inViewRef, inView] = useInView({ threshold: 0.2 });
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const sync = () => setReduced(motion.matches);

    sync();
    motion.addEventListener("change", sync);

    return () => {
      motion.removeEventListener("change", sync);
    };
  }, []);

  const shown = inView || reduced;

  return (
    <div
      ref={inViewRef}
      /* De lg para cima o escudo divide a primeira tela com o título, e aí o
         teto de largura passa a depender da altura da janela: a imagem é 1,284
         vez mais alta que larga, então a largura que cabe é (altura livre) x
         0,778. Os 19rem descontados são o recuo do topo mais uma folga.

         Sem isso ele era cortado pela dobra em 1600x820, 1536x760, 1440x820 e
         1366x660 — medido, não estimado. Em tela alta o min() devolve o
         tamanho cheio e nada muda. */
      className={`relative mx-auto w-full max-w-[19.2rem] sm:max-w-[21.6rem] lg:max-w-[min(23.6rem,calc((100svh-19rem)*0.778))] xl:max-w-[min(26.4rem,calc((100svh-19rem)*0.778))] ${className}`}
    >
      {/* Iluminação ambiente */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[-14%] -z-10 rounded-full bg-radial from-sky-200/70 via-indigo-100/40 to-transparent blur-2xl transition-opacity duration-1000"
        style={{
          opacity: shown ? 1 : 0,
          transitionDelay: reduced ? "0ms" : "200ms",
        }}
      />

      {/* Logo 3D */}
      <img
        src={shield380}
        srcSet={`${shield380} 380w, ${shield560} 560w`}
        /* Os mesmos valores do max-w acima, na mesma ordem. É deste sizes que
           o React 19 monta o preload: se os dois discordarem, o navegador
           escolhe o arquivo errado e a imagem vem embaçada ou vem duas vezes.

           O teto por altura fica de fora de propósito: em tela baixa o sizes
           declara mais do que a imagem ocupa, e declarar a mais só faz o
           navegador escolher o arquivo maior — declarar a menos traria uma
           imagem embaçada, que é o erro que importa. */
        sizes="(min-width: 1280px) 26.4rem, (min-width: 1024px) 23.6rem, (min-width: 640px) 21.6rem, 19.2rem"
        width="380"
        height="488"
        alt="Escudo JN, marca da JNunes Tech, em três dimensões"
        fetchPriority="high"
        decoding="async"
        draggable="false"
        className="block h-auto w-full select-none transition-[opacity,transform,filter] ease-[cubic-bezier(.22,1,.36,1)]"
        style={{
          opacity: shown ? 1 : 0,
          transform: shown
            ? "scale(1) rotate(0deg)"
            : "scale(.9) rotate(-3deg)",
          filter: shown
            ? "drop-shadow(0 25px 25px rgb(15 23 42 / 0.22))"
            : "none",
          transitionDuration: reduced ? "0ms" : "1100ms",
        }}
      />

      {/* Sombra de contato */}
      <div
        aria-hidden="true"
        className="pointer-events-none mx-auto -mt-1 h-6 w-4/5 rounded-[50%] bg-slate-900/20 blur-lg transition-opacity duration-1000"
        style={{
          opacity: shown ? 1 : 0,
          transitionDelay: reduced ? "0ms" : "800ms",
        }}
      />
    </div>
  );
}
