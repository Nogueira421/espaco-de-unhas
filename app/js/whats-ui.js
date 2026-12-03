// Abre o WhatsApp com a mensagem pronta, ou avisa se o telefone não serve.
import { h, toast } from "./ui.js";
import { linkWhatsApp } from "./logic/whatsapp.js";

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
