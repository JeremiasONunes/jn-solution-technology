/**
 * Download de arquivo gerado no navegador.
 *
 * Único lugar que cria elementos na mão: o resto da aplicação é React. Fica
 * isolado aqui para a camada de serviço continuar sem dependência de DOM.
 */
export function downloadJson(data, fileName) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Revogar na hora cancela o download em alguns navegadores: a URL precisa
  // sobreviver ao início da gravação do arquivo.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
