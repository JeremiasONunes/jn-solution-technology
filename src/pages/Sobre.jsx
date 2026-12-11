import PublicLayout from "../layouts/PublicLayout";
import About from "../sections/About";
import Benefits from "../sections/Benefits";
import Contact from "../sections/Contact";

/** /sobre — como a empresa trabalha e por que escolhê-la. */
export default function Sobre({ route }) {
  return (
    <PublicLayout route={route}>
      <About
        as="h1"
        title="Sobre a JNunes Tech"
        description="Mais do que tecnologia: parceria para evoluir."
      />
      <Benefits />
      <Contact />
    </PublicLayout>
  );
}
