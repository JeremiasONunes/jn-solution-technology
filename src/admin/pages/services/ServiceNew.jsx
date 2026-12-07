import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ServiceForm from "../../components/services/ServiceForm";
import { PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { createService } from "../../services/serviceCatalog";

export default function ServiceNew() {
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo serviço"
        description="Serviços sob orçamento não têm valor de tabela — o preço é definido na ordem."
      >
        <Link to="/admin/servicos" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <ServiceForm
        submitLabel="Cadastrar serviço"
        onCancel={() => navigate("/admin/servicos")}
        onSubmit={async (values) => {
          const created = await createService(values);
          toast.success(`Serviço ${created.name} cadastrado.`);
          navigate(`/admin/servicos/${created.id}`, { replace: true });
        }}
      />
    </div>
  );
}
