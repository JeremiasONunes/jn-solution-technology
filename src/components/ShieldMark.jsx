import { jnShieldPath, jnShieldViewBox } from "./icons/jnShield";

/**
 * Escudo JN em traço, como marca de abertura das páginas internas.
 *
 * O escudo é o único elemento distintivo da identidade e aparecia uma vez, no
 * Hero da home. Aqui ele vira motivo: abre /servicos, /cases, /sobre e
 * /contato, nas quatro páginas, sempre na mesma posição.
 *
 * Vetor e não a imagem 3D do Hero: toma a cor do texto, fica nítido em
 * qualquer tamanho e não custa pedido de rede.
 */
export default function ShieldMark({ className = "size-7", ...resto }) {
  return (
    <svg
      viewBox={jnShieldViewBox}
      className={className}
      fill="currentColor"
      aria-hidden="true"
      {...resto}
    >
      <path d={jnShieldPath} />
    </svg>
  );
}
