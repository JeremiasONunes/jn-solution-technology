import BackendCard from "../../components/settings/BackendCard";
import CompanyForm from "../../components/settings/CompanyForm";
import DataManager from "../../components/settings/DataManager";
import PreferencesForm from "../../components/settings/PreferencesForm";
import TermsForm from "../../components/settings/TermsForm";
import { ErrorState, Loading, PageHeader } from "../../components/ui/primitives";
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
        description="Dados e termos que saem nos documentos do cliente, preferências do painel e cópia de segurança do cadastro."
      />

      <CompanyForm company={data.settings.company} />
      <TermsForm terms={data.settings.terms} company={data.settings.company} />
      <PreferencesForm preferences={data.settings.preferences} />
      <DataManager counts={data.counts} />
      <BackendCard />
    </div>
  );
}
