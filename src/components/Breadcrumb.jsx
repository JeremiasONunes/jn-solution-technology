import { ChevronRight } from "lucide-react";
import Container from "./Container";

/** Trilha visível. O BreadcrumbList do schema já dizia isto ao Google, não a quem olha. */
export default function Breadcrumb({ label }) {
  return (
    <nav aria-label="Trilha de navegação" className="pb-2" data-trilha data-enter>
      <Container>
        {/* slate-600 e não slate-500: sobre o fundo do site, slate-500 dá 4,48:1 e o
            mínimo é 4,5. Sobre branco passaria, mas a trilha nunca fica sobre branco. */}
        <ol className="flex items-center gap-1.5 text-sm text-slate-600">
          <li>
            <a href="/" className="block py-1 transition-colors hover:text-slate-900">
              Início
            </a>
          </li>
          <ChevronRight className="size-3.5 text-slate-400" aria-hidden="true" />
          {/* Texto, não link: a página atual não leva a lugar nenhum. aria-current
              continua valendo — ele não exige âncora. */}
          <li aria-current="page" className="py-1 font-medium text-slate-700">
            {label}
          </li>
        </ol>
      </Container>
    </nav>
  );
}
