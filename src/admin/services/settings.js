import { defaultCompany, localPhoneDigits, withCountryCode } from "../config/company";
import { defaultStorageClause, defaultTerms } from "../config/terms";
import { parseDecimal } from "../lib/format";
import { settingsStore } from "./db";

/**
 * Configurações do painel.
 *
 * Guardadas como um registro único, com os padrões aplicados na leitura: uma
 * preferência nova criada depois não quebra uma configuração já salva, porque
 * o valor que falta vem do padrão em vez de virar `undefined`.
 *
 * Passa pelo `settingsStore`, que é localStorage ou um documento no Firestore
 * conforme o backend configurado. Esta camada não sabe qual dos dois é.
 */

/** Preferências que realmente mudam o comportamento do painel. */
export const defaultPreferences = {
  /** Tipo de atendimento já selecionado ao abrir uma ordem. */
  defaultAttendance: "balcao",
  /** Mostrar a faixa de aniversariantes no dashboard. */
  showBirthdays: true,
  /** Forma de pagamento já selecionada ao registrar um lançamento no caixa. */
  defaultPaymentMethod: "pix",
};

export async function loadSettings() {
  const saved = await settingsStore.read(null);
  return {
    company: { ...defaultCompany, ...(saved?.company ?? {}) },
    preferences: { ...defaultPreferences, ...(saved?.preferences ?? {}) },
    terms: { ...defaultTerms, ...(saved?.terms ?? {}) },
  };
}

/** Grava apenas as partes recebidas; o resto fica como está. */
export async function saveSettings(patch) {
  const current = await loadSettings();
  const next = {
    company: { ...current.company, ...(patch.company ?? {}) },
    preferences: { ...current.preferences, ...(patch.preferences ?? {}) },
    terms: { ...current.terms, ...(patch.terms ?? {}) },
  };
  await settingsStore.write(next);
  return next;
}

export function validateCompany(values) {
  const errors = {};
  if (!String(values.name ?? "").trim()) errors.name = "Nome da empresa é obrigatório.";

  const phone = localPhoneDigits(values.whatsapp);
  if (phone && (phone.length < 10 || phone.length > 11)) {
    errors.whatsapp = "Informe DDD e número, com 10 ou 11 dígitos.";
  }

  const email = String(values.email ?? "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = "E-mail inválido.";

  const site = String(values.site ?? "").trim();
  if (site && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}/i.test(site)) errors.site = "Endereço de site inválido.";

  return errors;
}

/** Guarda o WhatsApp sempre como 55 + DDD + número, só dígitos. */
export function normalizeCompany(values) {
  return {
    name: String(values.name ?? "").trim(),
    tagline: String(values.tagline ?? "").trim(),
    whatsapp: withCountryCode(values.whatsapp),
    email: String(values.email ?? "").trim().toLowerCase(),
    document: String(values.document ?? "").trim(),
    address: String(values.address ?? "").trim(),
    city: String(values.city ?? "").trim(),
    site: String(values.site ?? "").trim(),
  };
}

/* --------------------------- termos da impressão -------------------------- */

export function validateTerms(values) {
  const errors = {};

  const prazo = daysError(values.storageGraceDays);
  if (prazo) errors.storageGraceDays = prazo;

  const extra = daysError(values.storageFinalNoticeDays);
  if (extra) errors.storageFinalNoticeDays = extra;

  if (parseDecimal(values.storageDailyFee) < 0) {
    errors.storageDailyFee = "A taxa não pode ser negativa.";
  }

  if (!clauseItems(values.storageClause).length) {
    errors.storageClause = "A cláusula não pode ficar vazia. Use \"Voltar ao texto padrão\" se quiser recomeçar.";
  }

  return errors;
}

function daysError(value) {
  const days = Math.trunc(Number(value));
  if (!Number.isFinite(days) || days < 1) return "Informe o prazo em dias, a partir de 1.";
  if (days > 365) return "O prazo não pode passar de 365 dias.";
  return null;
}

/** Uma linha preenchida é um item; linha em branco não vira item numerado. */
const clauseItems = (text) =>
  String(text ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function normalizeTerms(values) {
  const items = clauseItems(values.storageClause);
  return {
    storageGraceDays: Math.trunc(Number(values.storageGraceDays)) || defaultTerms.storageGraceDays,
    storageFinalNoticeDays: Math.trunc(Number(values.storageFinalNoticeDays)) || defaultTerms.storageFinalNoticeDays,
    storageDailyFee: parseDecimal(values.storageDailyFee),
    storageClause: items.length ? items.join("\n") : defaultStorageClause,
  };
}
