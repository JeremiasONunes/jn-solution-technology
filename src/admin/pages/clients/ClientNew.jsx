import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ClientForm from "../../components/clients/ClientForm";
import { PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { createClient } from "../../services/clients";

export default function ClientNew() {
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo cliente"
        description="Os campos marcados são obrigatórios. O CPF não pode repetir em dois cadastros."
      >
        <Link to="/admin/clientes" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <ClientForm
        submitLabel="Cadastrar cliente"
        onCancel={() => navigate("/admin/clientes")}
        onSubmit={async (values) => {
          const created = await createClient(values);
          toast.success(`Cliente ${created.name} cadastrado.`);
          navigate(`/admin/clientes/${created.id}`, { replace: true });
        }}
      />
    </div>
  );
}
