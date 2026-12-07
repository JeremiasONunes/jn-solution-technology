import { ArrowLeft, ClipboardX } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import OrderForm from "../../components/orders/OrderForm";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { getOrder, loadOrderOptions, orderLabel, updateOrder } from "../../services/orders";

export default function OrderEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(async () => {
    const order = await getOrder(id);
    if (!order) return { order: null, options: null };
    return { order, options: await loadOrderOptions(order.clientId) };
  }, [id]);

  const { data, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando ordem…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.order) {
    return (
      <NotFound
        icon={ClipboardX}
        title="Ordem não encontrada"
        description="A ordem pode ter sido excluída ou o endereço está incorreto."
        backTo="/admin/ordens"
        backLabel="Voltar para as ordens"
      />
    );
  }

  const { order, options } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Editar ${orderLabel(order)}`}
        description="Status, número e histórico não mudam por aqui — cada um tem sua própria ação."
      >
        <Link to={`/admin/ordens/${id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <OrderForm
        initialValues={order}
        options={options}
        submitLabel="Salvar alterações"
        onCancel={() => navigate(`/admin/ordens/${id}`)}
        onSubmit={async (values) => {
          await updateOrder(id, values);
          toast.success(`${orderLabel(order)} atualizada.`);
          navigate(`/admin/ordens/${id}`);
        }}
      />
    </div>
  );
}
