import { ArrowLeft, Printer, ShoppingCart } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import SaleReceipt from "../../components/sales/SaleReceipt";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading } from "../../components/ui/primitives";
import { useAsync } from "../../hooks/useAsync";
import { getSaleView } from "../../services/sales";
import { loadSettings } from "../../services/settings";

/** Comprovante da venda, pronto para imprimir ou salvar em PDF. */
export default function SalePrint() {
  const { id } = useParams();
  const loader = useCallback(
    async () => {
      const [sale, settings] = await Promise.all([getSaleView(id), loadSettings()]);
      return { sale, company: settings.company };
    },
    [id],
  );
  const { data, loading, error, reload } = useAsync(loader);
  const sale = data?.sale;
  const [generatedAt] = useState(() => new Date().toISOString());

  // O título da janela vira o nome sugerido do arquivo PDF no Chrome.
  useEffect(() => {
    if (!sale) return;
    const previous = document.title;
    document.title = sale.label;
    return () => {
      document.title = previous;
    };
  }, [sale]);

  if (loading) return <Loading label="Montando o comprovante…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!sale) {
    return (
      <div className="p-6">
        <NotFound
          icon={ShoppingCart}
          title="Venda não encontrada"
          description="A venda pode ter sido excluída ou o endereço está incorreto."
          backTo="/admin/vendas"
          backLabel="Voltar para as vendas"
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-5 flex w-[210mm] max-w-[calc(100vw-2rem)] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/admin/vendas" className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar para as vendas
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-xs text-xs text-slate-600">
            Para gerar o PDF, escolha <strong className="font-semibold">Salvar como PDF</strong> no
            destino da impressão.
          </p>
          <button type="button" onClick={() => window.print()} className={buttonClass({ size: "sm" })}>
            <Printer className="size-4" aria-hidden="true" />
            Imprimir ou salvar PDF
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        <SaleReceipt sale={sale} company={data.company} generatedAt={generatedAt} />
      </div>
    </div>
  );
}
