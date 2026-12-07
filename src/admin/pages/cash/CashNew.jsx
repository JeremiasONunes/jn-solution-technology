import { ArrowLeft } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import CashForm from "../../components/cash/CashForm";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { createEntry, emptyEntry, loadEntryOptions } from "../../services/cash";
import { loadSettings } from "../../services/settings";

export default function CashNew() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  // Permite abrir já recebendo uma ordem, vindo da ficha dela ou de "A receber".
  const presetOrder = params.get("ordem") ?? "";
  const presetType = params.get("tipo") === "saida" ? "saida" : "entrada";

  const loader = useCallback(
    async () => {
      const [options, settings] = await Promise.all([loadEntryOptions(presetOrder || null), loadSettings()]);
      return { options, method: settings.preferences.defaultPaymentMethod };
    },
    [presetOrder],
  );
  const { data, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando o caixa…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  const linked = presetOrder ? data.options.orders.find((row) => row.id === presetOrder) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={linked ? `Receber ${linked.label}` : "Novo lançamento"}
        description={linked
          ? `${linked.clientName} — o valor já vem com o que falta receber, e você pode trocar se o pagamento foi parcial.`
          : "Registre uma entrada ou uma saída de dinheiro já realizada."}
      >
        <Link to="/admin/caixa" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <CashForm
        initialValues={{
          ...emptyEntry,
          type: linked ? "entrada" : presetType,
          method: data.method,
          orderId: linked ? linked.id : "",
          amount: linked ? String(linked.balance).replace(".", ",") : "",
          category: linked ? "Serviço prestado" : "",
          description: linked ? `Recebimento da ${linked.label}` : "",
        }}
        options={data.options}
        submitLabel={linked ? "Registrar recebimento" : "Registrar lançamento"}
        onCancel={() => navigate("/admin/caixa")}
        onSubmit={async (values) => {
          await createEntry(values);
          toast.success(linked ? "Recebimento registrado." : "Lançamento registrado.");
          navigate(linked ? `/admin/ordens/${linked.id}` : "/admin/caixa", { replace: true });
        }}
      />
    </div>
  );
}
