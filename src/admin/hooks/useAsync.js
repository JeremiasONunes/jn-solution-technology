import { useCallback, useEffect, useState } from "react";

/**
 * Carrega dados assíncronos com os três estados que toda tela precisa:
 * carregando, erro e conteúdo. `reload` reexecuta após uma gravação.
 *
 * `loader` precisa ser estável — função de módulo ou envolvida em useCallback.
 * Como o repositório já é assíncrono, trocar o localStorage por uma API não
 * muda nada aqui.
 */
export function useAsync(loader) {
  const [state, setState] = useState({ data: null, loading: true, error: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loader().then(
      (data) => !cancelled && setState({ data, loading: false, error: null }),
      (error) => !cancelled && setState({ data: null, loading: false, error: error?.message ?? String(error) }),
    );
    return () => { cancelled = true; };
  }, [loader, nonce]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setNonce((n) => n + 1);
  }, []);

  return { ...state, reload };
}
