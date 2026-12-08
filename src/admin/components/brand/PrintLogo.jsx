import { jnShieldPath, jnShieldViewBox } from "../../../components/icons/jnShield";
import { defaultCompany } from "../../config/company";

/**
 * Marca para documentos impressos.
 *
 * Usa o escudo em vetor, não a arte 3D: em vetor a marca sai nítida em
 * qualquer impressora e não depende de fundo escuro para funcionar.
 *
 * O nome e a assinatura vêm das configurações salvas, por prop, para o
 * documento refletir o que você cadastrou em Configurações.
 *
 * `compact` encolhe a marca para a ordem de serviço, que disputa cada
 * milímetro para fechar em uma folha. O recibo de venda continua no tamanho
 * cheio, porque sobra espaço nele.
 */
export default function PrintLogo({ company = defaultCompany, compact = false, className = "" }) {
  return (
    <div className={`flex items-center ${compact ? "gap-2.5" : "gap-3"} ${className}`}>
      <svg
        viewBox={jnShieldViewBox}
        role="img"
        aria-label={`Marca da ${company.name}`}
        className={`w-auto shrink-0 text-blue-700 ${compact ? "h-9" : "h-12"}`}
      >
        <path d={jnShieldPath} fill="currentColor" />
      </svg>
      <div className="leading-tight">
        <p
          className={`font-display font-bold tracking-[-0.01em] text-slate-900 ${
            compact ? "text-[13pt]" : "text-xl"
          }`}
        >
          {company.name}
        </p>
        {company.tagline && (
          <p className={`text-slate-600 ${compact ? "text-[8pt]" : "text-[11px]"}`}>
            {company.tagline}
          </p>
        )}
      </div>
    </div>
  );
}
