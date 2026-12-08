import { ArrowLeft, ClipboardX, Printer } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { buttonClass } from "../../../components/buttonStyles";
import OrderDocument from "../../components/orders/OrderDocument";
import NotFound from "../../components/ui/NotFound";
import { ErrorState, Loading } from "../../components/ui/primitives";
import { useAsync } from "../../hooks/useAsync";
import { useFitToPage } from "../../hooks/useFitToPage";
import { getOrderPayment } from "../../services/cash";
import { getOrderView } from "../../services/orders";
import { loadSettings } from "../../services/settings";

/**
 * Folha da ordem pronta para imprimir ou salvar em PDF.
 *
 * Fica fora do layout do painel: sem barra lateral, a folha ocupa a tela toda
 * e o que sai na impressão é só o documento. O PDF vem do próprio navegador
 * ("Salvar como PDF" no destino da impressão), então o texto sai vetorial e
 * selecionável, sem nenhuma biblioteca a mais no pacote.
 */
export default function OrderPrint() {
  const { id } = useParams();
  // Ordem e dados da empresa juntos: a folha só aparece quando os dois estão
  // prontos, para o cabeçalho não piscar com o nome padrão antes do salvo.
  const loader = useCallback(
    async () => {
      const [order, settings, payment] = await Promise.all([
        getOrderView(id), loadSettings(), getOrderPayment(id),
      ]);
      return { order, company: settings.company, terms: settings.terms, payment };
    },
    [id],
  );
  const { data, loading, error, reload } = useAsync(loader);
  const order = data?.order;
  const fit = useFitToPage({ signature: id });
  // Fixa o momento da geração: reimprimir a mesma folha não muda a data.
  const [generatedAt] = useState(() => new Date().toISOString());

  // O título da janela vira o nome sugerido do arquivo PDF no Chrome.
  useEffect(() => {
    if (!order) return;
    const previous = document.title;
    document.title = order.label;
    return () => {
      document.title = previous;
    };
  }, [order]);

  if (loading) return <Loading label="Montando o documento…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!order) {
    return (
      <div className="p-6">
        <NotFound
          icon={ClipboardX}
          title="Ordem não encontrada"
          description="A ordem pode ter sido excluída ou o endereço está incorreto."
          backTo="/admin/ordens"
          backLabel="Voltar para as ordens"
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-slate-100 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-5 flex w-[210mm] max-w-[calc(100vw-2rem)] flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to={`/admin/ordens/${id}`} className={buttonClass({ variant: "secondary", size: "sm" })}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar para a ordem
        </Link>

        <div className="flex flex-wrap items-center gap-3">
          <p className="max-w-xs text-xs text-slate-600">
            {fit.overflows ? (
              <>
                A ordem é longa e vai usar <strong className="font-semibold">duas folhas</strong>.
                Encurtar o diagnóstico ou a solução traz tudo para uma.
              </>
            ) : fit.scale < 1 ? (
              <>
                Reduzida a <strong className="font-semibold">{Math.round(fit.scale * 100)}%</strong>{" "}
                para caber em uma folha.
              </>
            ) : (
              <>
                Para gerar o PDF, escolha{" "}
                <strong className="font-semibold">Salvar como PDF</strong> no destino da impressão.
              </>
            )}
          </p>
          <button type="button" onClick={() => window.print()} className={buttonClass({ size: "sm" })}>
            <Printer className="size-4" aria-hidden="true" />
            Imprimir ou salvar PDF
          </button>
        </div>
      </div>

      {/*
        A folha mantém os 210 mm reais do A4 para ser fiel ao que sai impresso;
        em tela estreita ela rola na horizontal.

        `useFitToPage` é dono do `zoom` deste nó: quando o conteúdo passa da
        altura da folha, ele encolhe o documento até caber. A redução vale para
        a tela também, de propósito — o que se vê aqui é o que sai impresso.
      */}
      <div className="overflow-x-auto pb-4 print:overflow-visible print:pb-0">
        <div ref={fit.ref} className="mx-auto w-[210mm]">
          <OrderDocument
            order={order}
            company={data.company}
            terms={data.terms}
            payment={data.payment}
            generatedAt={generatedAt}
          />
        </div>
      </div>
    </div>
  );
}
