// Abre o WhatsApp com a mensagem pronta, ou avisa se o telefone não serve.
import { h, toast } from "./ui.js";
import { linkWhatsApp, preencherModelo, variaveisDoAtendimento } from "./logic/whatsapp.js";

export function abrirWhatsApp(telefone, texto) {
  const link = linkWhatsApp(telefone, texto);
  if (!link) {
    toast("Telefone inválido ou sem DDD");
    return false;
  }
  const a = h("a", { href: link, target: "_blank", rel: "noopener" });
  document.body.append(a);
  a.click();
  a.remove();
  return true;
}

export function botaoWhatsApp(rotulo, telefone, obterTexto) {
  return h("button", {
    type: "button", class: "botao botao-whats",
    onclick: async () => abrirWhatsApp(telefone, await obterTexto()),
  }, rotulo);
}

// Cobrança de um atendimento feito e não pago, com a chave Pix dos Ajustes.
export function cobrarNoWhatsApp(atendimento, cliente, config) {
  if (!config.chavePix) {
    toast("Cadastre sua chave Pix nos Ajustes", { acao: "Abrir", aoTocar: () => { location.hash = "#/ajustes"; } });
    return false;
  }
  const vars = { ...variaveisDoAtendimento(atendimento, cliente), pix: config.chavePix };
  return abrirWhatsApp(cliente?.telefone, preencherModelo(config.mensagens.cobranca, vars));
}
