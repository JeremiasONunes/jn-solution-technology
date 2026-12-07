import { siteConfig } from "../../config/site";

/**
 * Dados da empresa que saem nos documentos entregues ao cliente.
 *
 * Nome e WhatsApp vêm da configuração do site, para não existirem dois lugares
 * com a mesma informação. Os campos vazios abaixo não são inventados: ficam em
 * branco e simplesmente não aparecem no documento até serem preenchidos — é o
 * que a tela de Configurações vai editar na Fase 5.
 */
export const company = {
  name: siteConfig.name,
  tagline: "Infraestrutura de TI e soluções digitais",
  whatsapp: siteConfig.whatsapp,
  email: siteConfig.email,
  /** CNPJ ou CPF do prestador. */
  document: "",
  address: "",
  city: "",
  site: "",
};

/** Só as linhas de contato que existem, na ordem em que devem aparecer. */
export function companyContactLines() {
  const phone = company.whatsapp
    ? company.whatsapp.replace(/^55(\d{2})(\d{4,5})(\d{4})$/, "($1) $2-$3")
    : "";
  return [phone && `WhatsApp ${phone}`, company.email, company.site, company.address, company.city]
    .filter(Boolean);
}
