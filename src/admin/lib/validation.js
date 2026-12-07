import { digits } from "./format";

/**
 * Validações de formulário. Cada função devolve uma mensagem de erro ou null,
 * para que os formulários apenas montem um objeto { campo: mensagem }.
 */

export function required(value, label = "Este campo") {
  const empty = value === null || value === undefined || String(value).trim() === "";
  return empty ? `${label} é obrigatório.` : null;
}

/** CPF com dígitos verificadores — rejeita também as sequências repetidas. */
export function validateCpf(value, { optional = false } = {}) {
  const d = digits(value);
  if (!d) return optional ? null : "CPF é obrigatório.";
  if (d.length !== 11) return "CPF deve ter 11 dígitos.";
  if (/^(\d)\1{10}$/.test(d)) return "CPF inválido.";

  const digit = (upTo) => {
    let sum = 0;
    for (let i = 0; i < upTo; i++) sum += Number(d[i]) * (upTo + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  if (digit(9) !== Number(d[9]) || digit(10) !== Number(d[10])) return "CPF inválido.";
  return null;
}

export function validateEmail(value, { optional = false } = {}) {
  if (!value) return optional ? null : "E-mail é obrigatório.";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value).trim()) ? null : "E-mail inválido.";
}

export function validatePhone(value, { optional = false } = {}) {
  const d = digits(value);
  if (!d) return optional ? null : "Telefone é obrigatório.";
  return d.length === 10 || d.length === 11 ? null : "Telefone deve ter DDD e 8 ou 9 dígitos.";
}

export function validateNumber(value, { label = "Valor", min = 0, optional = false } = {}) {
  if (value === "" || value === null || value === undefined) {
    return optional ? null : `${label} é obrigatório.`;
  }
  const n = Number(value);
  if (Number.isNaN(n)) return `${label} deve ser um número.`;
  if (n < min) return `${label} não pode ser menor que ${min}.`;
  return null;
}

/** Remove as chaves nulas: o formulário só tem erro se sobrar alguma. */
export function collectErrors(map) {
  return Object.fromEntries(Object.entries(map).filter(([, message]) => message));
}
