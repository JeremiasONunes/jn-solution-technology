/** Formatação de exibição. Os dados ficam guardados crus; a máscara é só visual. */

const digits = (value = "") => String(value).replace(/\D/g, "");

export const formatCurrency = (value) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(value) || 0);

/**
 * Datas "YYYY-MM-DD" (nascimento, por exemplo) são lidas como meia-noite UTC
 * pelo construtor Date e, no horário de Brasília, voltariam um dia na tela.
 * Por isso a data sem hora é montada no fuso local, componente por componente.
 */
export function formatDate(value) {
  if (!value) return "—";
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  const date = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(value);
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

/** Nome do mês em pt-BR, para títulos como "Aniversariantes de dezembro". */
export const formatMonthName = (date = new Date()) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long" }).format(date);

export const formatDateTime = (iso) =>
  iso
    ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso))
    : "—";

export function formatCpf(value) {
  const d = digits(value).slice(0, 11);
  if (d.length !== 11) return value || "—";
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatPhone(value) {
  const d = digits(value).slice(0, 11);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return value || "—";
}

export function formatCep(value) {
  const d = digits(value).slice(0, 8);
  return d.length === 8 ? `${d.slice(0, 5)}-${d.slice(5)}` : value || "—";
}

/** Nº da OS legível e ordenável: OS-2026-0007 */
export const formatOrderNumber = (n, year = new Date().getFullYear()) =>
  `OS-${year}-${String(n).padStart(4, "0")}`;

export const formatSaleNumber = (n, year = new Date().getFullYear()) =>
  `VD-${year}-${String(n).padStart(4, "0")}`;

export const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("");

export { digits };

/**
 * Máscaras progressivas, para uso em campos durante a digitação: diferente das
 * funções de exibição acima, formatam valores incompletos em vez de desistir.
 * O formulário guarda apenas os dígitos; a máscara existe só na tela.
 */
export function maskCpf(value) {
  const d = digits(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function maskPhone(value) {
  const d = digits(value).slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function maskCep(value) {
  const d = digits(value).slice(0, 8);
  return d.length <= 5 ? d : `${d.slice(0, 5)}-${d.slice(5)}`;
}

/**
 * Lê um número digitado em português.
 *
 * "1.234,56" chega com ponto de milhar e vírgula decimal; "1234.56" chega no
 * formato da máquina. Quando há vírgula, o ponto é separador de milhar e sai;
 * sem vírgula, o ponto é o decimal e fica. Texto inválido vira 0.
 */
export function parseDecimal(value) {
  let raw = String(value ?? "").trim();
  if (!raw) return 0;
  if (raw.includes(",")) raw = raw.replace(/\./g, "").replace(",", ".");
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}
