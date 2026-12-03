// Navegação por hash, compartilhada pelas telas.

export function lerHash() {
  const bruto = location.hash.replace(/^#\/?/, "") || "agenda";
  const [caminho, busca = ""] = bruto.split("?");
  const partes = caminho.split("/").filter(Boolean).map(decodeURIComponent);
  return { partes, query: Object.fromEntries(new URLSearchParams(busca)) };
}

export function irPara(hash) {
  if (location.hash === hash) window.dispatchEvent(new Event("atualizar-tela"));
  else location.hash = hash;
}

export function atualizarTela() {
  window.dispatchEvent(new Event("atualizar-tela"));
}
