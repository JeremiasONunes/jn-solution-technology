import { siteConfig } from "../../config/site";

/**
 * Valores iniciais dos dados da empresa que saem nos documentos do cliente.
 *
 * Nome e WhatsApp vêm da configuração do site, para não existirem dois lugares
 * com a mesma informação. Os campos vazios não são inventados: ficam em branco
 * e não aparecem no documento até você preenchê-los em Configurações.
 */
export const defaultCompany = {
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

/**
 * Só o DDD e o número, sem o código do país.
 *
 * Decide pelo tamanho, não pelo prefixo: o DDD 55 existe (Santa Maria/RS), e
 * um "55…" de 11 dígitos é DDD 55 com celular, não código de país. Cortar o
 * prefixo faria o número de lá virar um telefone curto e inválido.
 */
export function localPhoneDigits(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length > 11 ? digits.replace(/^55/, "") : digits;
}

/** Número como vai para o armazenamento: 55 + DDD + número, só dígitos. */
export function withCountryCode(value) {
  const local = localPhoneDigits(value);
  return local ? `55${local}` : "";
}

/** Telefone do WhatsApp em formato de leitura, a partir dos dígitos salvos. */
export function formatCompanyPhone(whatsapp = "") {
  const digits = localPhoneDigits(whatsapp);
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}

/** Só as linhas de contato preenchidas, na ordem em que devem aparecer. */
export function companyContactLines(company = defaultCompany) {
  const phone = formatCompanyPhone(company?.whatsapp);
  return [
    phone && `WhatsApp ${phone}`,
    company?.email,
    company?.site,
    company?.address,
    company?.city,
  ].filter(Boolean);
}
