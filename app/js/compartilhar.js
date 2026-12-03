// Entrega um arquivo pelo menu de compartilhar do celular; se não der, baixa o arquivo.
// Retorna "compartilhado", "baixado" ou "cancelado" (ela fechou o menu).

export async function compartilharOuBaixar(arquivo, { nav = globalThis.navigator, baixar }) {
  if (nav?.canShare?.({ files: [arquivo] })) {
    try {
      await nav.share({ files: [arquivo], title: "Backup Minhas Unhas" });
      return "compartilhado";
    } catch (e) {
      if (e?.name === "AbortError") return "cancelado";
      // Recusado pelo celular (por exemplo NotAllowedError): segue para o download.
    }
  }
  baixar(arquivo);
  return "baixado";
}
