import { ArrowLeft, Wallet } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import CashForm from "../../components/cash/CashForm";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { getEntry, loadEntryOptions, updateEntry } from "../../services/cash";

export default function CashEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(async () => {
    const entry = await getEntry(id);
    // As opções precisam incluir a ordem já vinculada, senão o seletor perderia
    // o vínculo atual só porque aquela ordem não tem mais saldo em aberto.
    const options = await loadEntryOptions(entry?.orderId ?? null);
    return { entry, options };
  }, [id]);
  const { data, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando lançamento…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data.entry) {
    return (
      <NotFound
        icon={Wallet}
        title="Lançamento não encontrado"
        description="O lançamento pode ter sido excluído ou o endereço está incorreto."
        backTo="/admin/caixa"
        backLabel="Voltar para o caixa"
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Editar lançamento"
        description="Corrigir um lançamento recalcula o saldo das ordens ligadas a ele."
      >
        <Link to="/admin/caixa" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <CashForm
        initialValues={data.entry}
        options={data.options}
        submitLabel="Salvar alterações"
        onCancel={() => navigate("/admin/caixa")}
        onSubmit={async (values) => {
          await updateEntry(id, values);
          toast.success("Lançamento atualizado.");
          navigate("/admin/caixa", { replace: true });
        }}
      />
    </div>
  );
}
