/**
 * Esquemas dos serviços: desenhos de planta, não ícones.
 *
 * O ícone genérico dizia "é um serviço". Estes dizem qual: a máquina aberta,
 * a rede vista de cima, os dados alimentando as telas. Quem olhar sem ler o
 * texto entende do que a seção trata, que é o ponto — para uma empresa de TI,
 * o site não tinha nenhum vocabulário técnico visual.
 *
 * São `aria-hidden` porque o título ao lado já diz a mesma coisa: anunciar
 * duas vezes atrapalha quem usa leitor de tela em vez de ajudar.
 *
 * Duas cores e uma espessura, como planta técnica: o cinza é a estrutura, o
 * azul é a peça de que o serviço trata. O papel quadriculado é `<pattern>` do
 * próprio SVG, e não a utilidade bg-grid — assim ele escala junto com o
 * desenho e o recorte radial daquela, pensado para fundo de seção inteira,
 * não estraga um quadro deste tamanho.
 */

const TRACO = 1.5;

/** Moldura comum: proporção, papel quadriculado e as cores base. */
function Prancha({ children, id }) {
  return (
    <svg
      viewBox="0 0 240 100"
      className="block h-auto w-full text-slate-300"
      fill="none"
      stroke="currentColor"
      strokeWidth={TRACO}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <defs>
        <pattern id={`papel-${id}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <path d="M10 0H0v10" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
        </pattern>
      </defs>
      <rect width="240" height="100" fill={`url(#papel-${id})`} stroke="none" />
      {children}
    </svg>
  );
}

/** Manutenção: a máquina aberta, vista de cima. Os parafusos são o que diz "aberta". */
export function EsquemaManutencao() {
  return (
    <Prancha id="manutencao">
      <g className="text-slate-400">
        <rect x="16" y="14" width="208" height="72" rx="6" />
        {[
          [27, 25],
          [213, 25],
          [27, 75],
          [213, 75],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.5" />
        ))}
        <rect x="36" y="30" width="112" height="40" rx="3" />
        <g>
          <rect x="92" y="38" width="5" height="24" rx="1.5" />
          <rect x="102" y="38" width="5" height="24" rx="1.5" />
          <rect x="112" y="38" width="5" height="24" rx="1.5" />
        </g>
        <circle cx="186" cy="50" r="22" />
        <circle cx="186" cy="50" r="5" />
        <path d="M186 28c7 7 7 15 0 22M208 50c-7 7-15 7-22 0M186 72c-7-7-7-15 0-22M164 50c7-7 15-7 22 0" />
      </g>
      <g className="text-blue-600">
        <rect x="48" y="38" width="28" height="24" rx="2" />
        <rect x="56" y="45" width="12" height="10" rx="1" />
      </g>
    </Prancha>
  );
}

/** Infraestrutura: a planta da rede. O barramento vertical é como se desenha de verdade. */
export function EsquemaInfraestrutura() {
  return (
    <Prancha id="infraestrutura">
      <g className="text-slate-400">
        <circle cx="26" cy="50" r="11" />
        <path d="M15 50h22M26 39c4 4 4 18 0 22M26 39c-4 4-4 18 0 22" />
        <path d="M37 50h21" />
        <path d="M152 50h20M172 22v56M172 26h18M172 50h18M172 74h18" />
        <rect x="190" y="12" width="36" height="28" rx="2" />
        <path d="M197 21h22M197 27h22M197 33h12" />
        <rect x="190" y="40" width="36" height="20" rx="2" />
        <path d="M204 60v5M198 65h12" />
        <circle cx="200" cy="74" r="3" />
        <path d="M205 69c3 3 3 7 0 10M210 65c5 5 5 13 0 18" />
      </g>
      <g className="text-blue-600">
        <rect x="58" y="38" width="94" height="24" rx="4" />
        <path d="M78 38l-6-13M132 38l6-13" />
        <circle cx="78" cy="50" r="2.5" />
        <circle cx="90" cy="50" r="2.5" />
        <circle cx="102" cy="50" r="2.5" />
      </g>
    </Prancha>
  );
}

/** Desenvolvimento: os dados alimentando as telas — o site e o painel. */
export function EsquemaDesenvolvimento() {
  return (
    <Prancha id="desenvolvimento">
      <g className="text-slate-400">
        <path d="M70 50h26M96 28v44M96 28h16M96 72h16" />
        <rect x="112" y="12" width="76" height="32" rx="3" />
        <path d="M112 22h76" />
        <circle cx="119" cy="17" r="1.6" />
        <circle cx="125" cy="17" r="1.6" />
        <circle cx="131" cy="17" r="1.6" />
        <path d="M120 30h40M120 37h24" />
        <rect x="112" y="56" width="76" height="32" rx="3" />
        <path d="M112 66h76" />
        <circle cx="119" cy="61" r="1.6" />
        <path d="M122 82v-8M134 82v-12M146 82v-5M158 82v-10" />
      </g>
      <g className="text-blue-600">
        <path d="M18 28v44c0 5 11 9 26 9s26-4 26-9V28" />
        <ellipse cx="44" cy="28" rx="26" ry="9" />
        <path d="M18 50c0 5 11 9 26 9s26-4 26-9" />
      </g>
    </Prancha>
  );
}
