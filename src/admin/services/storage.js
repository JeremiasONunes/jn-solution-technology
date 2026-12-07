/**
 * Acesso bruto ao localStorage, com namespace e tolerância a falhas.
 *
 * Tudo passa por aqui: nenhum outro arquivo deve tocar em `localStorage`
 * diretamente. Quando entrar um backend, só este módulo e `repository.js`
 * mudam — as telas continuam iguais.
 */

const PREFIX = "jnt.admin.";

/** Modo privado e cotas estouradas não podem derrubar a aplicação. */
function safe(fn, fallback) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function readKey(key, fallback = null) {
  return safe(() => {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : JSON.parse(raw);
  }, fallback);
}

export function writeKey(key, value) {
  return safe(() => {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  }, false);
}

export function removeKey(key) {
  return safe(() => {
    window.localStorage.removeItem(PREFIX + key);
    return true;
  }, false);
}

export function hasKey(key) {
  return safe(() => window.localStorage.getItem(PREFIX + key) !== null, false);
}
