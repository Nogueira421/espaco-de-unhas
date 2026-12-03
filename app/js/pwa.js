// Instalação, funcionamento offline, aviso de versão nova e armazenamento persistente.
import { h, toast } from "./ui.js";
import { pedirArmazenamentoPersistente } from "./db.js";

const CHAVE_INSTRUCOES = "minhas-unhas:instrucoes-vistas";

export function estaInstalado() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

function plataforma() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "outro";
}

function avisarAtualizacao(registro) {
  toast("Nova versão disponível", {
    acao: "Atualizar",
    fixo: true,
    aoTocar: () => registro.waiting?.postMessage("atualizar"),
  });
}

// Recarrega quando a versão nova assume — mas não na primeira abertura,
// quando o app passa a funcionar offline pela primeira vez (ela pode estar digitando).
export function criarRecarregador(tinhaControlador, recarregar) {
  let recarregando = false;
  return () => {
    if (!tinhaControlador || recarregando) return;
    recarregando = true;
    recarregar();
  };
}

async function registrarServiceWorker() {
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
  const tinhaControlador = !!navigator.serviceWorker.controller;
  try {
    const registro = await navigator.serviceWorker.register("./sw.js");
    if (registro.waiting && navigator.serviceWorker.controller) avisarAtualizacao(registro);
    registro.addEventListener("updatefound", () => {
      const novo = registro.installing;
      novo?.addEventListener("statechange", () => {
        if (novo.state === "installed" && navigator.serviceWorker.controller) avisarAtualizacao(registro);
      });
    });
    navigator.serviceWorker.addEventListener("controllerchange", criarRecarregador(tinhaControlador, () => location.reload()));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") registro.update().catch(() => {});
    });
  } catch (e) {
    console.warn("Service worker não registrado", e);
  }
}

function mostrarInstrucoes() {
  const qual = plataforma();
  if (estaInstalado() || qual === "outro" || localStorage.getItem(CHAVE_INSTRUCOES)) return;

  const passos = qual === "ios"
    ? [
      h("li", {}, "Toque no botão Compartilhar do Safari (o quadrado com a seta para cima)."),
      h("li", {}, "Escolha “Adicionar à Tela de Início” e toque em Adicionar."),
      h("li", {}, "Abra o app sempre pelo ícone Minhas Unhas."),
    ]
    : [
      h("li", {}, "Toque no menu ⋮ do Chrome, no canto de cima."),
      h("li", {}, "Escolha “Instalar app” ou “Adicionar à tela inicial”."),
      h("li", {}, "Abra o app sempre pelo ícone Minhas Unhas."),
    ];

  const tela = h("div", { class: "instalar-fundo", role: "dialog", "aria-modal": "true", "aria-labelledby": "titulo-instalar" },
    h("div", { class: "instalar" },
      h("div", { class: "instalar-unha", "aria-hidden": "true" }),
      h("h1", { id: "titulo-instalar" }, "Instale o Minhas Unhas no celular"),
      h("ol", {}, passos),
      h("p", { class: "texto-suave" }, qual === "ios"
        ? "Importante: o que você salvar aqui no Safari não aparece no app instalado. Instale primeiro e use só pelo ícone."
        : "Assim o app abre mais rápido e funciona sem internet."),
      h("button", {
        type: "button", class: "botao botao-secundario botao-cheio",
        onclick: () => { localStorage.setItem(CHAVE_INSTRUCOES, "1"); tela.remove(); },
      }, "Continuar no navegador mesmo assim"),
    ),
  );
  document.body.append(tela);
}

export function iniciarPWA() {
  registrarServiceWorker();
  pedirArmazenamentoPersistente();
  mostrarInstrucoes();
}
