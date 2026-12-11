import PublicLayout from "../layouts/PublicLayout";
import CasesSection from "../sections/Cases";
import Contact from "../sections/Contact";

/** /cases — os sistemas que já estão em operação, com o problema de cada um. */
export default function CasesPage({ route }) {
  return (
    <PublicLayout route={route}>
      <CasesSection
        as="h1"
        title="Sistemas desenvolvidos pela JNunes Tech"
        description="Soluções que saíram do planejamento e hoje estão em uso, feitas para clientes de Pouso Alegre e região, com o problema que cada uma resolve e as tecnologias por trás."
      />
      <Contact />
    </PublicLayout>
  );
}
