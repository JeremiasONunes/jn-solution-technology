import { Construction } from "lucide-react";
import { EmptyState, PageHeader } from "../components/ui/primitives";

/**
 * Espaço reservado dos módulos ainda não construídos.
 *
 * Diz com todas as letras o que falta, em vez de simular uma tela pronta:
 * uma interface falsa custa mais caro de corrigir do que um aviso honesto.
 */
export default function ModulePending({ title, description, phase }) {
  return (
    <div className="space-y-6">
      <PageHeader title={title} description={description} />
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60">
        <EmptyState
          icon={Construction}
          title="Módulo ainda não implementado"
          description={`Previsto para a ${phase}. Nada aqui é interface de demonstração — a tela chega junto com as funcionalidades.`}
        />
      </div>
    </div>
  );
}
