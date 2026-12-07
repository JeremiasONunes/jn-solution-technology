import { ArrowLeft, PackageX } from "lucide-react";
import { useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ProductForm from "../../components/products/ProductForm";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { useAsync } from "../../hooks/useAsync";
import { getProduct, updateProduct } from "../../services/products";

export default function ProductEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const loader = useCallback(() => getProduct(id), [id]);
  const { data: product, loading, error, reload } = useAsync(loader);

  if (loading) return <Loading label="Carregando produto…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!product) {
    return (
      <NotFound
        icon={PackageX}
        title="Produto não encontrado"
        description="O produto pode ter sido excluído ou o endereço está incorreto."
        backTo="/admin/produtos"
        backLabel="Voltar para os produtos"
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Editar produto" description={product.name}>
        <Link to={`/admin/produtos/${id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <ProductForm
        initialValues={product}
        mode="edit"
        submitLabel="Salvar alterações"
        onCancel={() => navigate(`/admin/produtos/${id}`)}
        onSubmit={async (values) => {
          const saved = await updateProduct(id, values);
          toast.success(`Produto ${saved.name} atualizado.`);
          navigate(`/admin/produtos/${id}`);
        }}
      />
    </div>
  );
}
