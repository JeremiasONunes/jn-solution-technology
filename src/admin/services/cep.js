import { digits } from "../lib/format";

/**
 * Consulta de endereço por CEP no ViaCEP.
 *
 * Serviço público dos Correios republicado, sem chave e sem cadastro. Só o
 * CEP sai daqui — nenhum dado do cliente acompanha a consulta.
 *
 * É conveniência, nunca condição para salvar: o endereço continua editável à
 * mão e a falha na consulta não impede o cadastro. CEP de cidade inteira
 * ("CEP único") responde sem logradouro e sem bairro, e isso é resposta
 * válida, não erro.
 */

const ENDPOINT = "https://viacep.com.br/ws";

/** Depois disto a consulta é dada como perdida, para o campo não travar. */
const TIMEOUT_MS = 8000;

export class CepError extends Error {
  constructor(message, { notFound = false } = {}) {
    super(message);
    this.name = "CepError";
    this.notFound = notFound;
  }
}

/**
 * Devolve `{ cep, street, district, city, state }` ou lança `CepError`.
 *
 * `signal` cancela a busca quando o CEP muda no meio dela: sem isso, a
 * resposta de um CEP já abandonado chegaria depois e preencheria o
 * formulário com o endereço errado.
 */
export async function lookupCep(value, { signal } = {}) {
  const cep = digits(value);
  if (cep.length !== 8) throw new CepError("CEP deve ter 8 dígitos.");

  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  // Sinal que já chega abortado não dispara o evento — o evento já passou.
  // Sem este caso, uma busca cancelada antes de começar seguia até o fim.
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${ENDPOINT}/${cep}/json/`, { signal: controller.signal });
  } catch (failure) {
    // Cancelamento de fora não é falha: quem cancelou já sabe o que fazer.
    if (signal?.aborted) throw failure;
    throw new CepError("Não foi possível consultar o CEP. Verifique a conexão.");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }

  // Formato inválido volta como 400; o ViaCEP não usa 404 para CEP inexistente.
  if (!response.ok) throw new CepError("Não foi possível consultar o CEP agora.");

  let data;
  try {
    data = await response.json();
  } catch {
    throw new CepError("A resposta do serviço de CEP veio ilegível.");
  }

  // CEP inexistente volta 200 com `erro`, que já veio como texto e como booleano.
  if (data?.erro === true || String(data?.erro).toLowerCase() === "true") {
    throw new CepError("CEP não encontrado.", { notFound: true });
  }

  return {
    cep: digits(data?.cep),
    street: text(data?.logradouro),
    district: text(data?.bairro),
    city: text(data?.localidade),
    state: text(data?.uf).toUpperCase(),
  };
}

const text = (value) => String(value ?? "").trim();
