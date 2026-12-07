import { ExternalLink, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { buttonClass } from "../../../components/buttonStyles";
import { formatPhone } from "../../lib/format";
import { buildMessage, messageTemplates, whatsappLink, whatsappNumber } from "../../services/whatsapp";
import { SelectField, TextareaField } from "../ui/form";
import { Alert } from "../ui/primitives";

/**
 * Compõe a mensagem e abre a conversa no WhatsApp.
 *
 * O painel não envia nada por conta própria: monta o texto, mostra para quem
 * vai e entrega a conversa pronta ao WhatsApp, onde você confere e envia.
 *
 * O conteúdo é um componente separado, montado só enquanto o diálogo está
 * aberto: assim o texto já nasce com o modelo certo, sem efeito para
 * sincronizar estado com as props — e cada abertura começa limpa.
 */
export default function WhatsAppDialog({ client, open, template = "livre", onClose }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      aria-labelledby="whatsapp-title"
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      {open && client && <Composer client={client} template={template} onClose={onClose} />}
    </dialog>
  );
}

function Composer({ client, template, onClose }) {
  const [templateId, setTemplateId] = useState(template);
  const [message, setMessage] = useState(() => buildMessage(template, client));

  const number = whatsappNumber(client);
  const link = whatsappLink(client, message);

  function pickTemplate(id) {
    setTemplateId(id);
    setMessage(buildMessage(id, client));
  }

  return (
    <>
      <div className="flex items-start gap-3 border-b border-slate-200/80 px-6 py-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
          <MessageCircle className="size-5" aria-hidden="true" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <h2 id="whatsapp-title" className="font-display text-base font-bold text-slate-900">
            Enviar WhatsApp
          </h2>
          <p className="mt-0.5 truncate text-sm text-slate-600">
            {client.name}
            {number && <span className="tabular-nums"> · {formatPhone(number)}</span>}
          </p>
        </div>
      </div>

      <div className="space-y-4 px-6 py-5">
        {number ? (
          <>
            <SelectField
              label="Modelo de mensagem"
              value={templateId}
              onChange={(event) => pickTemplate(event.target.value)}
            >
              {messageTemplates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </SelectField>

            <TextareaField
              label="Mensagem"
              rows={5}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Escreva a mensagem que será aberta no WhatsApp…"
              hint="O texto abre já digitado na conversa. O envio continua sendo feito por você, no WhatsApp."
            />
          </>
        ) : (
          <Alert tone="warning" title="Sem número cadastrado">
            <p>Informe o telefone ou o WhatsApp no cadastro do cliente para enviar a mensagem.</p>
          </Alert>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200/80 px-6 py-4">
        <button type="button" onClick={onClose} className={buttonClass({ variant: "secondary", size: "sm" })}>
          Fechar
        </button>
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            onClick={onClose}
            className={buttonClass({
              size: "sm",
              className: "bg-emerald-600 shadow-emerald-600/25 hover:bg-emerald-700 hover:shadow-emerald-600/30",
            })}
          >
            <ExternalLink className="size-4" aria-hidden="true" />
            Abrir no WhatsApp
          </a>
        ) : (
          <span className={buttonClass({ size: "sm", className: "pointer-events-none opacity-50" })}>
            Abrir no WhatsApp
          </span>
        )}
      </div>
    </>
  );
}
