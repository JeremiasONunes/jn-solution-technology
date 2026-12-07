import { digits } from "../lib/format";

/**
 * Montagem dos links de conversa do WhatsApp.
 *
 * Usa o endereço oficial wa.me, que abre o aplicativo no celular e o WhatsApp
 * Web no computador. Nada é enviado pelo painel: o link leva a conversa já
 * escrita até a tela do WhatsApp, e o envio continua sendo um ato seu.
 */

const COUNTRY_CODE = "55";

/** Prefere o WhatsApp cadastrado; na falta dele, usa o telefone. */
export function whatsappNumber(client) {
  return digits(client?.whatsapp || client?.phone || "");
}

export function whatsappLink(client, message = "") {
  const number = whatsappNumber(client);
  if (!number) return null;
  const url = `https://wa.me/${COUNTRY_CODE}${number}`;
  return message.trim() ? `${url}?text=${encodeURIComponent(message)}` : url;
}

const firstName = (name = "") => String(name).trim().split(/\s+/)[0] ?? "";

const greeting = (client) => `Olá, ${firstName(client?.name) || "tudo bem"}!`;

/**
 * Modelos de mensagem do atendimento. São textos de partida — a tela deixa
 * editar antes de abrir o WhatsApp.
 */
export const messageTemplates = [
  {
    id: "livre",
    label: "Mensagem livre",
    build: () => "",
  },
  {
    id: "saudacao",
    label: "Primeiro contato",
    build: (client) =>
      `${greeting(client)} Aqui é da JNunes Tech. ` +
      "Estou à disposição para o que você precisar em informática, manutenção e redes.",
  },
  {
    id: "aniversario",
    label: "Felicitação de aniversário",
    build: (client) =>
      `${greeting(client)} A JNunes Tech passa para desejar um feliz aniversário. ` +
      "Muita saúde e um ótimo ano para você!",
  },
  {
    id: "orcamento",
    label: "Orçamento pronto",
    build: (client) =>
      `${greeting(client)} O orçamento do seu atendimento na JNunes Tech já está pronto. ` +
      "Posso te enviar os valores para aprovação?",
  },
  {
    id: "pronto",
    label: "Equipamento pronto",
    build: (client) =>
      `${greeting(client)} Seu equipamento ficou pronto aqui na JNunes Tech e já pode ser retirado. ` +
      "Qual o melhor horário para você?",
  },
  {
    id: "preventiva",
    label: "Manutenção preventiva",
    build: (client) =>
      `${greeting(client)} Faz um tempo desde o seu último atendimento na JNunes Tech. ` +
      "Quer agendar uma manutenção preventiva para evitar problemas mais à frente?",
  },
];

export function buildMessage(templateId, client) {
  return messageTemplates.find((item) => item.id === templateId)?.build(client) ?? "";
}
