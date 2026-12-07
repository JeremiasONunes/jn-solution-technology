import CompanyForm from "../../components/settings/CompanyForm";
import DataManager from "../../components/settings/DataManager";
import PreferencesForm from "../../components/settings/PreferencesForm";
import { Alert, Card, CardHeader, ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
import { useAsync } from "../../hooks/useAsync";
import { countRecords } from "../../services/backup";
import { loadSettings } from "../../services/settings";

/**
 * Configurações do painel.
 *
 * Cada bloco é dono do que edita: carregam o valor salvo uma vez e gravam
 * sozinhos. A página só busca os dados iniciais e distribui.
 */
async function loadPage() {
  const [settings, counts] = await Promise.all([loadSettings(), countRecords()]);
  return { settings, counts };
}

export default function Settings() {
  // `loadPage` é função de módulo: identidade estável, sem precisar de useCallback.
  const { data, loading, error, reload } = useAsync(loadPage);

  if (loading) return <Loading label="Carregando configurações…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Configurações"
        description="Dados que saem nos documentos do cliente, preferências do painel e cópia de segurança do cadastro."
      />

      <CompanyForm company={data.settings.company} />
      <PreferencesForm preferences={data.settings.preferences} />
      <DataManager counts={data.counts} />

      <Card>
        <CardHeader title="Acesso ao painel" description="Como funciona a entrada hoje." />
        <div className="px-5 py-5">
          <Alert tone="info" title="A senha é verificada no próprio navegador">
            <p>
              Não existe servidor nesta etapa: a verificação do login acontece no código que roda na
              máquina do visitante, então ela organiza o acesso mas não protege os dados. Antes de
              cadastrar clientes reais — com CPF, data de nascimento e endereço — é preciso uma
              autenticação no servidor, com os dados guardados fora do navegador.
            </p>
          </Alert>
        </div>
      </Card>
    </div>
  );
}
