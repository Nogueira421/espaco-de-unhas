// Ponto de entrada: roteador por hash e barra de abas.
import { h } from "./ui.js";
import { lerHash } from "./nav.js";
import { obterConfig } from "./db.js";
import { renderAjustes } from "./views/ajustes.js";
import { renderClientes } from "./views/clientes.js";
import { renderAgenda } from "./views/agenda.js";
import { renderCaixa } from "./views/caixa.js";
import { iniciarPWA } from "./pwa.js";
import { aplicarTema } from "./tema.js";
import { iniciarNuvem } from "./nuvem.js";

const rotas = new Map();

export function registrarRota(prefixo, render) {
  rotas.set(prefixo, render);
}

let renderAtual = 0;
async function renderizar() {
  const id = ++renderAtual;
  const { partes, query } = lerHash();

  try {
    const config = await obterConfig();
    aplicarTema(config.tema);
    if (!config.precosConfirmados && partes[0] !== "ajustes") {
      location.replace("#/ajustes?primeira=1");
      return;
    }
  } catch (e) {
    console.error(e); // a tela abaixo tenta de novo e mostra o erro, se houver
  }

  const aba = rotas.has(partes[0]) ? partes[0] : "agenda";
  document.querySelectorAll(".abas a").forEach((a) => {
    if (a.dataset.aba === aba) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });

  const nova = h("div", { class: "tela-conteudo" });
  try {
    await rotas.get(aba)(nova, partes.slice(1), query);
  } catch (e) {
    console.error(e);
    nova.replaceChildren(h("p", { class: "erro-geral" }, "Não foi possível abrir esta tela. Toque em outra aba e volte; se continuar, feche e abra o app de novo."));
  }
  if (id !== renderAtual) return;
  const rolagem = window.scrollY;
  const mesmaTela = document.getElementById("tela").dataset.hash === location.hash;
  document.getElementById("tela").replaceChildren(nova);
  document.getElementById("tela").dataset.hash = location.hash;
  window.scrollTo(0, mesmaTela ? rolagem : 0);
}


registrarRota("agenda", renderAgenda);
registrarRota("clientes", renderClientes);
registrarRota("caixa", renderCaixa);
registrarRota("ajustes", renderAjustes);

window.addEventListener("hashchange", renderizar);
window.addEventListener("atualizar-tela", renderizar);
renderizar();
iniciarPWA();
iniciarNuvem().catch((e) => console.error(e));
