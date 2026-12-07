import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import ProductForm from "../../components/products/ProductForm";
import { PageHeader } from "../../components/ui/primitives";
import { useToast } from "../../components/ui/toastContext";
import { createProduct } from "../../services/products";

export default function ProductNew() {
  const navigate = useNavigate();
  const toast = useToast();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Novo produto"
        description="O código identifica o item no catálogo e não pode repetir."
      >
        <Link to="/admin/produtos" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar
        </Link>
      </PageHeader>

      <ProductForm
        mode="create"
        submitLabel="Cadastrar produto"
        onCancel={() => navigate("/admin/produtos")}
        onSubmit={async (values) => {
          const created = await createProduct(values);
          toast.success(`Produto ${created.name} cadastrado.`);
          navigate(`/admin/produtos/${created.id}`, { replace: true });
        }}
      />
    </div>
  );
}
