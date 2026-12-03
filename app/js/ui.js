// Pequenos utilitários de interface: criar elementos, folha inferior, avisos e confirmação.

export function h(tag, attrs = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = !!v;
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, v);
  }
  for (const f of filhos.flat(Infinity)) {
    if (f === null || f === undefined || f === false) continue;
    el.append(f instanceof Node ? f : document.createTextNode(String(f)));
  }
  return el;
}

// Folha que sobe de baixo. conteudo: Element ou (fechar) => Element.
export function abrirFolha(conteudo, { aoFechar } = {}) {
  const dialog = h("dialog", { class: "folha" });
  let fechada = false;
  const fechar = () => {
    if (fechada) return;
    fechada = true;
    window.removeEventListener("hashchange", fechar);
    dialog.close();
    dialog.remove();
    aoFechar?.();
  };
  window.addEventListener("hashchange", fechar);
  const corpo = typeof conteudo === "function" ? conteudo(fechar) : conteudo;
  dialog.append(h("div", { class: "folha-alca", "aria-hidden": "true" }), corpo);
  dialog.addEventListener("click", (e) => { if (e.target === dialog) fechar(); });
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); fechar(); });
  document.body.append(dialog);
  dialog.showModal();
  return { fechar, dialog };
}

export function toast(texto, { acao, aoTocar, fixo = false } = {}) {
  const area = document.getElementById("toasts");
  const el = h("div", { class: "toast", role: "status" }, texto);
  if (acao) {
    el.append(h("button", { type: "button", class: "toast-acao", onclick: () => { aoTocar?.(); el.remove(); } }, acao));
  }
  area.append(el);
  if (!fixo) setTimeout(() => el.remove(), 2600);
  return el;
}

export function confirmar(texto, { sim = "Confirmar", nao = "Voltar", perigo = false } = {}) {
  return new Promise((resolve) => {
    let resposta = false;
    abrirFolha((fechar) => h("div", { class: "confirmar" },
      h("p", { class: "confirmar-texto" }, texto),
      h("div", { class: "botoes-linha" },
        h("button", { type: "button", class: "botao botao-secundario", onclick: () => { resposta = false; fechar(); } }, nao),
        h("button", { type: "button", class: `botao ${perigo ? "botao-perigo" : "botao-primario"}`, onclick: () => { resposta = true; fechar(); } }, sim),
      ),
    ), { aoFechar: () => resolve(resposta) });
  });
}

export function campo(rotulo, input, { dica, erro } = {}) {
  return h("label", { class: "campo" },
    h("span", { class: "campo-rotulo" }, rotulo),
    input,
    dica ? h("span", { class: "campo-dica" }, dica) : null,
    h("span", { class: "campo-erro", role: "alert" }, erro || ""),
  );
}

export function cabecalho(titulo, { voltar, direita } = {}) {
  return h("header", { class: "cabecalho" },
    voltar ? h("a", { href: voltar, class: "cabecalho-voltar", "aria-label": "Voltar" }, "‹") : h("span"),
    h("h1", { class: "cabecalho-titulo" }, titulo),
    direita || h("span"),
  );
}

export function vazio(texto, botao) {
  return h("div", { class: "vazio" }, h("p", {}, texto), botao || null);
}

// Evita salvar duas vezes com um toque duplo: ignora chamadas enquanto a anterior não terminou.
export function umaVezPorVez(fn) {
  let ocupado = false;
  return async (...args) => {
    if (ocupado) return undefined;
    ocupado = true;
    try {
      return await fn(...args);
    } finally {
      ocupado = false;
    }
  };
}
