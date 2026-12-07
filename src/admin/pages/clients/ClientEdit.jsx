import { ArrowLeft, UserX } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ClientForm from "../../components/clients/ClientForm";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { getClient, updateClient } from "../../services/clients";

export default function ClientEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(() => getClient(id), [id]);
  const { data: client, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando cadastro…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!client) return <NotFound icon={UserX} title="Cliente não encontrado"
      description="O cadastro pode ter sido excluído ou o endereço está incorreto."
      backTo="/admin/clientes" backLabel="Voltar para os clientes" />;

  return (
    <div className="space-y-6">
      <PageHeader title="Editar cliente" description={client.name}>
        <Link to={`/admin/clientes/${id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <ClientForm
        initialValues={client}
        submitLabel="Salvar alterações"
        onCancel={() => navigate(`/admin/clientes/${id}`)}
        onSubmit={async (values) => {
          const saved = await updateClient(id, values);
          toast.success(`Cadastro de ${saved.name} atualizado.`);
          navigate(`/admin/clientes/${id}`);
        }}
      />
    </div>
  );
}
