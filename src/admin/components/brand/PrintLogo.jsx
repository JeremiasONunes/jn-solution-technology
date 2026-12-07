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
 */
export default function PrintLogo({ company = defaultCompany, className = "" }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <svg
        viewBox={jnShieldViewBox}
        role="img"
        aria-label={`Marca da ${company.name}`}
        className="h-12 w-auto shrink-0 text-blue-700"
      >
        <path d={jnShieldPath} fill="currentColor" />
      </svg>
      <div className="leading-tight">
        <p className="font-display text-xl font-bold tracking-[-0.01em] text-slate-900">
          {company.name}
        </p>
        {company.tagline && <p className="text-[11px] text-slate-600">{company.tagline}</p>}
      </div>
    </div>
  );
}
