
/**
 * Largura do conteúdo.
 *
 * Os 200px de recuo só valem a partir de xl. Em 1024 eles comiam 39% da tela e
 * sobravam 624px de conteúdo — largura em que o título e a descrição de seção
 * não cabiam lado a lado, e era essa a coluna estreita que a conferência em
 * navegador apontava em todas as rotas.
 */
export default function Container({ className = "", children }) {
  return (
    <div className={`mx-auto w-full px-5 md:px-10 lg:px-16 xl:px-[200px] ${className}`}>
      {children}
    </div>
  );
}
