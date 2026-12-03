// Modo claro / escuro. "auto" segue a configuração do celular.
const CHAVE = "minhas-unhas:tema";
const COR_BARRA = { claro: "#2A1730", escuro: "#17111A" };

function escuroAgora(tema) {
  if (tema === "escuro") return true;
  if (tema === "claro") return false;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;
}

export function aplicarTema(tema) {
  const raiz = document.documentElement;
  if (tema === "claro" || tema === "escuro") raiz.dataset.tema = tema;
  else delete raiz.dataset.tema;
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", escuroAgora(tema) ? COR_BARRA.escuro : COR_BARRA.claro);
  try { localStorage.setItem(CHAVE, tema); } catch { /* sem armazenamento: só não lembra antes de abrir */ }
}

window.matchMedia?.("(prefers-color-scheme: dark)").addEventListener?.("change", () => {
  aplicarTema(localStorage.getItem(CHAVE) || "auto");
});
