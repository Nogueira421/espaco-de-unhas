// Bloco "Conta na nuvem" em Ajustes.
import { h, toast, campo, confirmar } from "./ui.js";
import {
  nuvemDisponivel, situacao, entrarComGoogle, enviarCodigo, confirmarCodigo, sair, sincronizarAgora,
} from "./nuvem.js";

const horaCurta = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const emailValido = (t) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);

export function blocoNuvem({ primeiraVez = false } = {}) {
  if (!nuvemDisponivel()) return null;
  const bloco = h("section", { class: "bloco", id: "bloco-nuvem" });
  // Guarda o passo do código por e-mail enquanto o bloco se redesenha.
  const passo = { email: "", codigoEnviado: false };

  const desenhar = () => {
    if (!bloco.isConnected && bloco.dataset.desenhado) {
      window.removeEventListener("nuvem-mudou", desenhar);
      return;
    }
    bloco.dataset.desenhado = "1";
    bloco.replaceChildren(h("h2", { class: "bloco-titulo" }, "Conta na nuvem"), ...conteudo(passo, desenhar, primeiraVez).filter(Boolean));
  };
  window.addEventListener("nuvem-mudou", desenhar);
  desenhar();
  return bloco;
}

function conteudo(passo, desenhar, primeiraVez) {
  if (!situacao.pronta) return [h("p", { class: "texto-suave" }, "Carregando…")];
  return situacao.email ? conectada() : desconectada(passo, desenhar, primeiraVez);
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

function desconectada(passo, desenhar, primeiraVez) {
  const explicacao = primeiraVez
    ? "Já usa o app em outro celular? Entre na mesma conta para trazer suas clientes, horários e preços."
    : "Entre com sua conta para guardar uma cópia dos dados na nuvem e usar em mais de um celular. Sem conta, tudo continua só neste celular.";

  const google = h("button", {
    type: "button", class: "botao botao-primario botao-cheio",
    onclick: async () => {
      try {
        await entrarComGoogle();
      } catch (e) {
        console.error(e);
        toast(navigator.onLine ? "Não deu para abrir o login do Google. Tente o código por e-mail." : "Sem internet. Conecte e tente de novo.");
      }
    },
  }, "Entrar com Google");

  return [h("p", { class: "texto-suave" }, explicacao), google, formularioCodigo(passo, desenhar)];
}

function formularioCodigo(passo, desenhar) {
  const erro = h("p", { class: "campo-erro", role: "alert" });

  if (!passo.codigoEnviado) {
    const email = h("input", { type: "email", inputmode: "email", autocomplete: "email", value: passo.email, placeholder: "voce@gmail.com" });
    const enviar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Receber código no e-mail");
    enviar.addEventListener("click", async () => {
      const texto = email.value.trim();
      if (!emailValido(texto)) { erro.textContent = "Digite seu e-mail, por exemplo voce@gmail.com."; return; }
      enviar.disabled = true;
      try {
        await enviarCodigo(texto);
        passo.email = texto;
        passo.codigoEnviado = true;
        desenhar();
      } catch (e) {
        console.error(e);
        erro.textContent = e?.status === 429
          ? "Muitos pedidos seguidos. Espere um minuto e tente de novo."
          : "Não deu para mandar o código. Confira o e-mail e a internet.";
        enviar.disabled = false;
      }
    });
    return h("details", { class: "nuvem-codigo" },
      h("summary", {}, "Prefiro entrar com um código no e-mail"),
      campo("Seu e-mail", email), enviar, erro);
  }

  const codigo = h("input", { type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "10", placeholder: "123456" });
  const entrar = h("button", { type: "button", class: "botao botao-primario botao-cheio" }, "Entrar");
  entrar.addEventListener("click", async () => {
    const texto = codigo.value.replace(/\D/g, "");
    if (texto.length < 6) { erro.textContent = "Digite os números do código que chegou no e-mail."; return; }
    entrar.disabled = true;
    try {
      await confirmarCodigo(passo.email, texto);
      toast("Pronto, você entrou");
    } catch (e) {
      console.error(e);
      erro.textContent = "Código errado ou vencido. Confira ou peça outro.";
      entrar.disabled = false;
    }
  });
  const outro = h("button", { type: "button", class: "botao botao-texto" }, "Usar outro e-mail ou pedir outro código");
  outro.addEventListener("click", () => { passo.codigoEnviado = false; desenhar(); });
  return h("div", { class: "nuvem-codigo" },
    h("p", {}, `Mandamos um código para ${passo.email}. Olhe também no spam.`),
    campo("Código", codigo), entrar, outro, erro);
}
