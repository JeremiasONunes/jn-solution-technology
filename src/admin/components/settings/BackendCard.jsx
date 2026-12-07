import { Alert, Card, CardHeader } from "../ui/primitives";
import { firebaseProjectId } from "../../services/firebase";
import { dataBackend } from "../../services/db";

/**
 * Onde os dados estão e como o login funciona.
 *
 * Com dois modos possíveis, isso deixa de ser detalhe técnico e passa a ser
 * informação de operação: quem usa o painel precisa saber, sem adivinhar, se o
 * que está na tela sobrevive a fechar o navegador.
 */
export default function BackendCard() {
  const cloud = dataBackend === "firestore";

  return (
    <Card>
      <CardHeader
        title="Dados e acesso"
        description={cloud ? "Este painel está ligado ao Firebase." : "Este painel roda só neste navegador."}
      />
      <div className="space-y-4 px-5 py-5">
        {cloud ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">Banco de dados</dt>
                <dd className="mt-1 text-sm text-slate-900">Cloud Firestore</dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide text-slate-500 uppercase">Projeto</dt>
                <dd className="mt-1 font-mono text-sm text-slate-900">{firebaseProjectId}</dd>
              </div>
            </dl>
            <Alert tone="info" title="O login é verificado no servidor">
              <p>
                A senha é conferida pelo Firebase Authentication, e o acesso ao painel depende de um
                cadastro que só o administrador cria. Os dados ficam no Firestore e continuam lá ao
                trocar de navegador ou de computador.
              </p>
            </Alert>
            <Alert tone="warning" title="As travas de valor ainda são do aplicativo">
              <p>
                Regras como não deixar o estoque negativo e não receber mais do que o total da ordem
                rodam no painel. Elas protegem contra erro de operação, mas não contra alguém com
                acesso liberado que resolva gravar pelo caminho de fora. Fechar esse vão exige
                funções no servidor, que dependem de plano pago.
              </p>
            </Alert>
          </>
        ) : (
          <>
            <Alert tone="warning" title="Nada aqui sai deste navegador">
              <p>
                Os dados estão guardados na máquina, em modo de demonstração. Limpar os dados do
                site, trocar de navegador ou de computador apaga tudo, e nada sincroniza. Use a cópia
                de segurança abaixo antes de qualquer limpeza.
              </p>
            </Alert>
            <Alert tone="danger" title="A senha é verificada no próprio navegador">
              <p>
                A verificação do login acontece no código que roda na máquina do visitante, então ela
                organiza o acesso mas não protege nada. Antes de cadastrar clientes reais — com CPF,
                data de nascimento e endereço — preencha as variáveis do Firebase conforme o arquivo{" "}
                <span className="font-mono">.env.example</span>.
              </p>
            </Alert>
          </>
        )}
      </div>
    </Card>
  );
}
