import { ArrowLeft } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import OrderForm from "../../components/orders/OrderForm";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { createOrder, emptyOrder, loadOrderOptions } from "../../services/orders";
import { loadSettings } from "../../services/settings";

export default function OrderNew() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  // Permite abrir a ordem já com o cliente escolhido, vindo da ficha dele.
  const presetClient = params.get("cliente") ?? "";

  const loader = useCallback(async () => {
    const [options, settings] = await Promise.all([
      loadOrderOptions(presetClient || null),
      loadSettings(),
    ]);
    return { options, defaultAttendance: settings.preferences.defaultAttendance };
  }, [presetClient]);
  const { data, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando catálogos…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nova ordem de serviço"
        description="A ordem nasce com status Aberta e o número é atribuído automaticamente."
      >
        <Link to="/admin/ordens" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <OrderForm
        initialValues={{
          ...emptyOrder,
          clientId: presetClient,
          attendanceType: data.defaultAttendance,
        }}
        options={data.options}
        submitLabel="Abrir ordem"
        onCancel={() => navigate("/admin/ordens")}
        onSubmit={async (values) => {
          const created = await createOrder(values);
          toast.success(`Ordem aberta com o número ${created.number}.`);
          navigate(`/admin/ordens/${created.id}`, { replace: true });
        }}
      />
    </div>
  );
}
