import { useAuth } from "./useAuth";

/**
 * Mostra o conteúdo só para quem é administrador.
 *
 * Não é segurança: a trava está no `firestore.rules`, que nega a operação mesmo
 * para quem chamar o banco direto. Isto é não oferecer um botão que vai falhar.
 *
 * `fallback` serve para o caso em que o dado tem de continuar na tela sem o
 * atalho — a data de um recebimento é informação da ordem; abrir o lançamento
 * para editar é que não.
 */
export default function SoAdmin({ children, fallback = null }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : fallback;
}
