import { UserX } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import { Card, EmptyState } from "../ui/primitives";

/** O cliente pode ter sido excluído em outra aba, ou a URL pode estar errada. */
export default function ClientNotFound() {
  return (
    <Card>
      <EmptyState
        icon={UserX}
        title="Cliente não encontrado"
        description="O cadastro pode ter sido excluído ou o endereço está incorreto."
        action={
          <Link to="/admin/clientes" className={buttonClass({ size: "sm" })}>
            Voltar para a lista
          </Link>
        }
      />
    </Card>
  );
}
