import { ChevronRight } from "lucide-react";
import Container from "./Container";

/** Trilha visível. O BreadcrumbList do schema já dizia isto ao Google, não a quem olha. */
export default function Breadcrumb({ label, path }) {
  return (
    <nav aria-label="Trilha de navegação" className="pb-2">
      <Container>
        <ol className="flex items-center gap-1.5 text-sm text-slate-500">
          <li>
            <a href="/" className="transition-colors hover:text-slate-900">
              Início
            </a>
          </li>
          <ChevronRight className="size-3.5 text-slate-400" aria-hidden="true" />
          <li>
            <a href={path} aria-current="page" className="font-medium text-slate-700">
              {label}
            </a>
          </li>
        </ol>
      </Container>
    </nav>
  );
}
