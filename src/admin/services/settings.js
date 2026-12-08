import { defaultCompany, localPhoneDigits, withCountryCode } from "../config/company";
import { defaultTerms } from "../config/terms";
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

  const days = Math.trunc(Number(values.storageGraceDays));
  if (!Number.isFinite(days) || days < 1) {
    errors.storageGraceDays = "Informe o prazo em dias, a partir de 1.";
  } else if (days > 365) {
    errors.storageGraceDays = "O prazo não pode passar de 365 dias.";
  }

  if (parseDecimal(values.storageDailyFee) < 0) {
    errors.storageDailyFee = "A taxa não pode ser negativa.";
  }

  return errors;
}

export function normalizeTerms(values) {
  return {
    storageGraceDays: Math.trunc(Number(values.storageGraceDays)) || defaultTerms.storageGraceDays,
    storageDailyFee: parseDecimal(values.storageDailyFee),
  };
}
