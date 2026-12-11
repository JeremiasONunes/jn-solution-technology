/**
 * Configuração central do site.
 * `whatsapp`: somente dígitos, no formato 55 + DDD + número.
 * `email` e `location` são opcionais: quando preenchidos, aparecem no rodapé.
 */
export const siteConfig = {
  name: "JNunes Tech Solution",
  description:
    "Infraestrutura de TI e desenvolvimento de soluções digitais para pessoas e empresas em Pouso Alegre e região.",
  whatsapp: "5535998500813",
  email: "",
  location: "Pouso Alegre – MG",
};

/**
 * Grupos de ofertas (lançamento futuro). Enquanto `launched` for false, a seção
 * mostra "Em breve" e os botões ficam desativados. Ao lançar, preencha os convites
 * reais e troque `launched` para true:
 *   WhatsApp: link de convite do grupo (https://chat.whatsapp.com/...)
 *   Telegram: link do grupo ou canal (https://t.me/...)
 */
export const communityLinks = {
  launched: false,
  whatsappGroup: "https://chat.whatsapp.com/SEU-CODIGO-DE-CONVITE",
  telegram: "https://t.me/SEU-GRUPO",
};

export const whatsappMessages = {
  general:
    "Olá! Acessei o site da JNunes Tech Solution e gostaria de conhecer melhor os serviços.",
  maintenance: "Olá! Gostaria de solicitar um atendimento para manutenção de computador.",
  infrastructure:
    "Olá! Gostaria de conversar sobre uma necessidade de infraestrutura de TI para minha empresa.",
  development: "Olá! Tenho interesse no desenvolvimento de um site ou sistema para minha empresa.",
  quote: "Olá! Gostaria de solicitar um orçamento com a JNunes Tech Solution.",
};

/**
 * Menu principal. Caminhos, não âncoras: cada item é uma página servida com
 * HTML próprio, e âncora não chega ao servidor — `/#servicos` seria sempre a
 * home para o Google, por mais que o navegador role até a seção.
 */
export const navLinks = [
  { href: "/", label: "Início" },
  { href: "/servicos", label: "Serviços" },
  { href: "/cases", label: "Cases" },
  { href: "/sobre", label: "Sobre" },
  { href: "/contato", label: "Contato" },
];

export function getWhatsAppLink(message = whatsappMessages.general) {
  const phone = siteConfig.whatsapp;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}
