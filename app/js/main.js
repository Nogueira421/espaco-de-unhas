// Ponto de entrada: roteador por hash e barra de abas.
import { h, cabecalho } from "./ui.js";

const rotas = [];

export function registrarRota(prefixo, render) {
  rotas.push({ prefixo, render });
}

export function lerHash() {
  const bruto = location.hash.replace(/^#\/?/, "") || "agenda";
  const [caminho, busca = ""] = bruto.split("?");
  const partes = caminho.split("/").filter(Boolean).map(decodeURIComponent);
  return { partes, query: Object.fromEntries(new URLSearchParams(busca)) };
}

export function irPara(hash) {
  if (location.hash === hash) renderizar();
  else location.hash = hash;
}

let renderAtual = 0;
export async function renderizar() {
  const id = ++renderAtual;
  const { partes, query } = lerHash();
  const aba = partes[0];
  document.querySelectorAll(".abas a").forEach((a) => {
    a.toggleAttribute("aria-current", a.dataset.aba === aba);
    if (a.dataset.aba === aba) a.setAttribute("aria-current", "page");
  });
  const rota = rotas.find((r) => r.prefixo === aba) || rotas.find((r) => r.prefixo === "agenda");
  const tela = document.getElementById("tela");
  const nova = h("div", { class: "tela-conteudo" });
  try {
    await rota.render(nova, partes.slice(1), query);
  } catch (e) {
    console.error(e);
    nova.replaceChildren(h("p", { class: "erro-geral" }, "Algo deu errado ao abrir esta tela. Feche e abra o app de novo."));
  }
  if (id !== renderAtual) return;
  tela.replaceChildren(nova);
  window.scrollTo(0, 0);
}

function telaProvisoria(titulo) {
  return (el) => el.append(cabecalho(titulo));
}

registrarRota("agenda", telaProvisoria("Agenda"));
registrarRota("clientes", telaProvisoria("Clientes"));
registrarRota("caixa", telaProvisoria("Caixa"));
registrarRota("ajustes", telaProvisoria("Ajustes"));

window.addEventListener("hashchange", renderizar);
renderizar();
