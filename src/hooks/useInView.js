import { useEffect, useRef, useState } from "react";

const supportsObserver = () => typeof window !== "undefined" && "IntersectionObserver" in window;

/**
 * Indica quando o elemento entra na área visível, para a entrada progressiva.
 *
 * Começa visível, dos dois lados. É isso que torna a página pré-renderizada
 * utilizável: o `<h1>` está dentro de um `Reveal`, e nascer escondido deixaria
 * o maior elemento da tela em opacidade zero até o JavaScript carregar — além
 * de apagar a página inteira para quem não executa JavaScript.
 *
 * Quem esconde é o observador, no primeiro aviso depois da montagem, e só para
 * o que está fora da tela. Assim ninguém vê nada sumir: o que está à vista
 * permanece, e o que está abaixo da dobra é escondido enquanto não dá para ver
 * e entra animado na rolagem.
 *
 * O preço é que o bloco já visível no carregamento não toca a animação de
 * entrada — ele já está no lugar. Qualquer alternativa exigiria renderizar a
 * página escondida, que é o que não se pode fazer aqui.
 *
 * Sem suporte a IntersectionObserver o efeito sai cedo e tudo fica visível.
 */
export function useInView({ threshold = 0.15, rootMargin = "0px 0px -8% 0px" } = {}) {
  const ref = useRef(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const node = ref.current;
    if (!node || !supportsObserver()) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          setInView(false);
          return;
        }
        setInView(true);
        observer.disconnect();
      },
      { threshold, rootMargin },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  return [ref, inView];
}
