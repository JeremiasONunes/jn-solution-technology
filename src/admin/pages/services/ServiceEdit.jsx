import { ArrowLeft, Wrench } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ServiceForm from "../../components/services/ServiceForm";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { getService, updateService } from "../../services/serviceCatalog";

export default function ServiceEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(() => getService(id), [id]);
  const { data: service, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando serviço…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!service) {
    return (
      <NotFound
        icon={Wrench}
        title="Serviço não encontrado"
        description="O serviço pode ter sido excluído ou o endereço está incorreto."
        backTo="/admin/servicos"
        backLabel="Voltar para os serviços"
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Editar serviço" description={service.name}>
        <Link to={`/admin/servicos/${id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <ServiceForm
        initialValues={service}
        submitLabel="Salvar alterações"
        onCancel={() => navigate(`/admin/servicos/${id}`)}
        onSubmit={async (values) => {
          const saved = await updateService(id, values);
          toast.success(`Serviço ${saved.name} atualizado.`);
          navigate(`/admin/servicos/${id}`);
        }}
      />
    </div>
  );
}
