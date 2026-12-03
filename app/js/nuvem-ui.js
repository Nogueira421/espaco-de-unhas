// Bloco "Conta na nuvem" em Ajustes.
import { h, toast, confirmar } from "./ui.js";
import { nuvemDisponivel, situacao, entrarComGoogle, sair, sincronizarAgora } from "./nuvem.js";

const horaCurta = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function blocoNuvem({ primeiraVez = false } = {}) {
  if (!nuvemDisponivel()) return null;
  const bloco = h("section", { class: "bloco", id: "bloco-nuvem" });

  const desenhar = () => {
    if (!bloco.isConnected && bloco.dataset.desenhado) {
      window.removeEventListener("nuvem-mudou", desenhar);
      return;
    }
    bloco.dataset.desenhado = "1";
    bloco.replaceChildren(h("h2", { class: "bloco-titulo" }, "Conta na nuvem"), ...conteudo(primeiraVez).filter(Boolean));
  };
  window.addEventListener("nuvem-mudou", desenhar);
  desenhar();
  return bloco;
}

function conteudo(primeiraVez) {
  if (!situacao.pronta) return [h("p", { class: "texto-suave" }, "Carregando…")];
  return situacao.email ? conectada() : desconectada(primeiraVez);
}

function conectada() {
  const status = situacao.sincronizando
    ? "Sincronizando…"
    : situacao.ultimaSync ? `Sincronizado em ${horaCurta(situacao.ultimaSync)}` : "Ainda não sincronizou.";
  return [
    h("p", {}, "Conectada como ", h("strong", {}, situacao.email)),
    h("p", { class: "texto-suave", role: "status" }, status),
    situacao.erro ? h("p", { class: "campo-erro" }, situacao.erro) : null,
    h("p", { class: "texto-suave" }, "Tudo o que você muda aqui vai para a nuvem sozinho e aparece no outro celular quando ele abrir o app."),
    h("div", { style: "display:grid;gap:10px" },
      h("button", {
        type: "button", class: "botao botao-secundario botao-cheio", disabled: situacao.sincronizando,
        onclick: async () => {
          const r = await sincronizarAgora({ redesenhar: true });
          if (r) toast("Sincronizado");
        },
      }, "Sincronizar agora"),
      h("button", {
        type: "button", class: "botao botao-secundario botao-cheio",
        onclick: async () => {
          const ok = await confirmar("Sair da conta? Seus dados continuam neste celular, mas param de ir para a nuvem.", { sim: "Sair" });
          if (!ok) return;
          try {
            await sair();
            toast("Você saiu da conta");
          } catch (e) {
            console.error(e);
            toast("Não deu para sair agora. Tente de novo.");
          }
        },
      }, "Sair da conta"),
    ),
  ];
}

function desconectada(primeiraVez) {
  const explicacao = primeiraVez
    ? "Já usa o app em outro celular? Entre na mesma conta para trazer suas clientes, horários e preços."
    : "Entre com sua conta do Google para guardar uma cópia dos dados na nuvem e usar em mais de um celular. Sem conta, tudo continua só neste celular.";

  const google = h("button", {
    type: "button", class: "botao botao-primario botao-cheio",
    onclick: async () => {
      try {
        await entrarComGoogle();
      } catch (e) {
        console.error(e);
        toast(navigator.onLine ? "Não deu para abrir o login do Google. Tente de novo." : "Sem internet. Conecte e tente de novo.");
      }
    },
  }, "Entrar com Google");

  return [h("p", { class: "texto-suave" }, explicacao), google];
}
