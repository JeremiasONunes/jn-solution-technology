import { Download, RotateCcw, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { downloadJson } from "../../lib/download";
import { formatDateTime } from "../../lib/format";
import {
  backupFileName, exportData, importData, parseBackup, restoreDemo, wipeRecords,
} from "../../services/backup";
import { Alert, Card, CardHeader, Spinner } from "../ui/primitives";
import ConfirmDialog from "../ui/ConfirmDialog";
import { useToast } from "../ui/toastContext";

/**
 * Cópia de segurança e reinício dos dados.
 *
 * As três ações destrutivas passam pelo mesmo diálogo de confirmação, com o
 * texto trocado: um só caminho para confirmar, e nenhuma delas acontece a um
 * clique de distância.
 *
 * Depois de substituir a base a página é recarregada de propósito. Todas as
 * telas leem os dados ao montar, então as que já estavam na memória ficariam
 * mostrando o cadastro antigo — recarregar é a forma honesta de garantir que
 * o painel inteiro reflita o que acabou de entrar.
 */
export default function DataManager({ counts }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [action, setAction] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const total = counts.reduce((sum, item) => sum + item.count, 0);

  async function handleExport() {
    setExporting(true);
    try {
      downloadJson(await exportData(), backupFileName());
      toast.success("Backup gerado. Guarde o arquivo fora deste computador.");
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
    } finally {
      setExporting(false);
    }
  }

  async function handleFile(event) {
    const file = event.target.files?.[0];
    // Limpa o campo: sem isso, escolher o mesmo arquivo de novo não dispara nada.
    event.target.value = "";
    if (!file) return;

    try {
      setPending(parseBackup(await file.text()));
      setAction("import");
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
    }
  }

  const dialogs = {
    import: {
      title: "Substituir os dados por este backup?",
      description: pending
        ? `O arquivo traz ${pending.summary.map((s) => `${s.count} ${s.label.toLowerCase()}`).join(", ")}` +
          `${pending.exportedAt ? `, exportados em ${formatDateTime(pending.exportedAt)}` : ""}. ` +
          "Todo o cadastro atual deste navegador será apagado e substituído."
        : "",
      confirmLabel: "Importar e substituir",
      run: () => importData(pending.data),
    },
    demo: {
      title: "Voltar aos dados de demonstração?",
      description:
        "Clientes, produtos, serviços e ordens voltam ao conteúdo de exemplo. " +
        "Tudo o que você cadastrou será perdido. Os dados da empresa não são afetados.",
      confirmLabel: "Restaurar demonstração",
      run: restoreDemo,
    },
    wipe: {
      title: "Apagar todos os registros?",
      description:
        `Os ${total} registros de clientes, produtos, serviços e ordens serão apagados e o painel ` +
        "ficará vazio. Os dados da empresa não são afetados. Exporte um backup antes se tiver dúvida.",
      confirmLabel: "Apagar tudo",
      run: wipeRecords,
    },
  };

  const current = action ? dialogs[action] : null;

  async function confirm() {
    setBusy(true);
    try {
      await current.run();
      window.location.reload();
    } catch (failure) {
      toast.error(failure?.message ?? String(failure));
      setBusy(false);
      setAction(null);
      setPending(null);
    }
  }

  function cancel() {
    setAction(null);
    setPending(null);
  }

  return (
    <>
      <Card>
        <CardHeader
          title="Dados do painel"
          description={`${total} ${total === 1 ? "registro guardado" : "registros guardados"} neste navegador.`}
        />

        <div className="space-y-5 px-5 py-5">
          <Alert tone="warning" title="Os dados existem só neste navegador">
            <p>
              Nada é enviado para um servidor. Limpar os dados do site, trocar de navegador ou de
              computador apaga o cadastro. Exporte um backup com frequência — é também como você
              leva os dados para outra máquina.
            </p>
          </Alert>

          <dl className="grid gap-3 sm:grid-cols-4">
            {counts.map(({ key, label, count }) => (
              <div key={key} className="rounded-xl border border-slate-200/80 px-3.5 py-3">
                <dt className="text-xs font-medium text-slate-600">{label}</dt>
                <dd className="font-display text-xl font-bold text-slate-900 tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>

          <div className="divide-y divide-slate-200/80 border-t border-slate-200/80">
            <Row
              title="Exportar backup"
              description="Baixa um arquivo JSON com todo o cadastro e as configurações."
            >
              <button
                type="button"
                onClick={handleExport}
                disabled={exporting}
                className={buttonClass({ size: "sm", className: "disabled:opacity-60" })}
              >
                {exporting ? <Spinner className="size-4 border-white/40 border-t-white" /> : <Download className="size-4" aria-hidden="true" />}
                Exportar
              </button>
            </Row>

            <Row
              title="Importar backup"
              description="Substitui todo o cadastro atual pelo conteúdo do arquivo. Mostra o que será importado antes de aplicar."
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                <Upload className="size-4" aria-hidden="true" />
                Escolher arquivo
              </button>
            </Row>

            <Row
              title="Restaurar demonstração"
              description="Devolve o conteúdo de exemplo usado na apresentação do painel."
            >
              <button
                type="button"
                onClick={() => setAction("demo")}
                className={buttonClass({ variant: "secondary", size: "sm" })}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Restaurar
              </button>
            </Row>

            <Row
              title="Apagar todos os registros"
              description="Deixa o painel vazio para começar o cadastro real. Não dá para desfazer."
            >
              <button
                type="button"
                onClick={() => setAction("wipe")}
                disabled={total === 0}
                className={buttonClass({
                  variant: "danger",
                  size: "sm",
                  className: "disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0",
                })}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Apagar
              </button>
            </Row>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(current)}
        title={current?.title ?? ""}
        description={current?.description ?? ""}
        confirmLabel={current?.confirmLabel ?? "Confirmar"}
        busy={busy}
        onConfirm={confirm}
        onCancel={cancel}
      />
    </>
  );
}

function Row({ title, description, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-5 last:pb-0">
      <div className="min-w-0 max-w-xl">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="mt-0.5 text-sm text-slate-600">{description}</p>
      </div>
      {children}
    </div>
  );
}
