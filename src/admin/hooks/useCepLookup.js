import { useCallback, useEffect, useRef, useState } from "react";
import { digits } from "../lib/format";
import { CepError, lookupCep } from "../services/cep";

/**
 * Busca de endereço por CEP para um formulário.
 *
 * Guarda o estado da consulta e chama `onFound` com o endereço. Quem usa
 * decide o que fazer com ele — o hook não sabe quais são os campos.
 *
 * Não repete a consulta do CEP que acabou de responder: digitar, apagar um
 * dígito e redigitar o mesmo número não deve render outra chamada à rede.
 *
 * Cancela a busca anterior quando o CEP muda. Sem isso, a resposta de um CEP
 * abandonado chegaria depois da atual e preencheria o endereço errado — e é
 * exatamente o que acontece quando alguém corrige um dígito no meio da busca.
 */
export function useCepLookup(onFound) {
  const [state, setState] = useState({ status: "parado", message: null });
  const found = useRef(onFound);
  const running = useRef(null);
  const last = useRef("");

  // Mantém a callback atual sem recriar `find` a cada render do formulário.
  // Vai em efeito, e não no corpo: escrever em ref durante o render é leitura
  // suja para o React, que pode render o componente duas vezes.
  useEffect(() => {
    found.current = onFound;
  });

  useEffect(() => () => running.current?.abort(), []);

  const reset = useCallback(() => {
    running.current?.abort();
    running.current = null;
    last.current = "";
    setState({ status: "parado", message: null });
  }, []);

  const find = useCallback(async (value) => {
    const cep = digits(value);
    if (cep.length !== 8 || cep === last.current) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    last.current = cep;
    setState({ status: "buscando", message: "Buscando endereço…" });

    try {
      const address = await lookupCep(cep, { signal: controller.signal });
      if (controller.signal.aborted) return;
      found.current?.(address);
      setState({
        status: "achado",
        message: address.street
          ? "Endereço preenchido pelo CEP."
          : "CEP de cidade inteira: preencha o logradouro e o bairro.",
      });
    } catch (failure) {
      if (controller.signal.aborted) return;
      // Um CEP que falhou pode ser tentado de novo; só o que respondeu fica marcado.
      last.current = "";
      setState({
        status: "erro",
        message: failure instanceof CepError ? failure.message : "Não foi possível consultar o CEP.",
      });
    } finally {
      if (running.current === controller) running.current = null;
    }
  }, []);

  return { ...state, find, reset };
}
