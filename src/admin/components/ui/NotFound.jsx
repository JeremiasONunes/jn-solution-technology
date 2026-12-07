import { FileQuestion } from "lucide-react";
import { Link } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import { Card, EmptyState } from "./primitives";

/** Registro inexistente: pode ter sido excluído em outra aba, ou a URL está errada. */
export default function NotFound({
  icon = FileQuestion,
  title = "Registro não encontrado",
  description = "O registro pode ter sido excluído ou o endereço está incorreto.",
  backTo,
  backLabel = "Voltar para a lista",
}) {
  return (
    <Card>
      <EmptyState
        icon={icon}
        title={title}
        description={description}
        action={
          backTo && (
            <Link to={backTo} className={buttonClass({ size: "sm" })}>
              {backLabel}
            </Link>
          )
        }
      />
    </Card>
  );
}
