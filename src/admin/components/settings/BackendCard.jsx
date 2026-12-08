import { Alert, Card, CardHeader } from "../ui/primitives";
import { firebaseProjectId } from "../../services/firebase";

/**
 * Onde os dados estão e o que ainda não está protegido.
 *
 * Só existe o modo nuvem: sem o Firebase configurado não se entra no painel,
 * então um ramo para o modo local seria tela que ninguém alcança.
 */
export default function BackendCard() {
  return (
    <Card>
      <CardHeader title="Dados e acesso" description="Onde o cadastro fica guardado e como se entra." />
      <div className="space-y-4 px-5 py-5">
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
            A senha é conferida pelo Firebase Authentication, e o acesso depende de um cadastro que
            só o administrador cria pelo console. Os dados ficam no Firestore e continuam lá ao
            trocar de navegador ou de computador.
          </p>
        </Alert>

        <Alert tone="warning" title="As travas de valor ainda são do aplicativo">
          <p>
            Regras como não deixar o estoque negativo e não receber mais do que o total da ordem
            rodam no painel. Elas protegem contra erro de operação, mas não contra alguém com acesso
            liberado que grave por fora. Dois dispositivos vendendo a última unidade ao mesmo tempo
            ainda passam os dois — fechar isso exige transação, que é o próximo passo.
          </p>
        </Alert>
      </div>
    </Card>
  );
}
