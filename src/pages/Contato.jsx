import PublicLayout from "../layouts/PublicLayout";
import Contact from "../sections/Contact";
import Coverage from "../sections/Coverage";
import Offers from "../sections/Offers";

/** /contato — o canal, as formas de atendimento e os grupos de ofertas. */
export default function Contato({ route }) {
  return (
    <PublicLayout route={route}>
      <Contact as="h1" title="Fale com a JNunes Tech" />
      <Coverage />
      <Offers />
    </PublicLayout>
  );
}
