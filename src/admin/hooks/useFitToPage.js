import { useCallback, useEffect, useRef, useState } from "react";

/** 1 mm em pixels de CSS: o navegador imprime a 96 dpi. */
const PX_PER_MM = 96 / 25.4;

/**
 * Encolhe um documento até ele caber na altura de uma folha.
 *
 * Usa `zoom`, e não `transform: scale`, porque só o `zoom` encolhe a caixa de
 * layout. Com `transform` o documento sai desenhado menor mas continua
 * ocupando a altura original, e a impressão quebra a página do mesmo jeito —
 * medido aqui: uma ordem de 504 mm reduzida a 72% ainda saía em três folhas.
 *
 * O `zoom` é aplicado direto no nó, por isso o `ref`. Não dá para passar pelo
 * JSX: a medição tem de ler a altura sem redução, e um valor vindo do estado
 * entraria em laço com a altura que ele mesmo muda. Aqui a redução é limpa
 * antes de cada leitura, no mesmo quadro, então ninguém vê o documento piscar.
 *
 * O nó vive num ref e o estado só conta as montagens: é o ref que pode ser
 * mexido, e é o contador que faz o efeito rodar quando o documento aparece —
 * o `ref` do React não avisa ninguém quando recebe o elemento.
 *
 * Tem um piso: abaixo dele o texto fica pequeno demais para um documento que
 * alguém vai assinar, e é melhor usar duas folhas. `overflows` avisa quando
 * foi esse o caso, para a tela poder dizer isso a quem imprime.
 */
export function useFitToPage({ pageHeightMm = 296, minScale = 0.75, signature = null } = {}) {
  const nodeRef = useRef(null);
  const [attached, setAttached] = useState(0);
  const [fit, setFit] = useState({ scale: 1, overflows: false, ready: false });

  const ref = useCallback((element) => {
    nodeRef.current = element;
    setAttached((count) => count + 1);
  }, []);

  useEffect(() => {
    const node = nodeRef.current;
    if (!node) return;
    let live = true;

    const measure = () => {
      if (!live) return;

      // Sem redução para medir: com o zoom aplicado, a altura lida já é a reduzida.
      node.style.zoom = "";
      const natural = node.scrollHeight;
      if (natural <= 0) return;

      const available = Math.floor(pageHeightMm * PX_PER_MM);
      // Trunca para baixo: arredondar para cima devolve um documento um pixel
      // mais alto que a folha, e um pixel já abre a segunda página.
      const exact = Math.floor((available / natural) * 1000) / 1000;
      const scale = Math.min(1, Math.max(minScale, exact));

      node.style.zoom = scale < 1 ? String(scale) : "";
      setFit({ scale, overflows: natural * scale > available, ready: true });
    };

    measure();
    // Fonte ainda carregando mede com a de reserva, que dá outra altura.
    document.fonts?.ready?.then(measure).catch(() => {});

    return () => {
      live = false;
    };
    // `signature` remede quando o documento passa a ser outro.
  }, [attached, signature, pageHeightMm, minScale]);

  return { ref, ...fit };
}
