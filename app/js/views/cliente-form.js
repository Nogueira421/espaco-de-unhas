// Formulário de cliente (nova ou edição), numa folha inferior.
import { h, abrirFolha, campo, umaVezPorVez } from "../ui.js";
import { salvarCliente } from "../db.js";
import { normalizarTelefone } from "../logic/whatsapp.js";

export function abrirFormCliente(cliente = null, { nomeInicial = "", rapido = false } = {}) {
  return new Promise((resolve) => {
    let salva = null;
    abrirFolha((fechar) => {
      const nome = h("input", { type: "text", autocomplete: "off", autocapitalize: "words", value: cliente?.nome ?? nomeInicial });
      const telefone = h("input", { type: "tel", inputmode: "tel", placeholder: "(11) 98765-4321", value: cliente?.telefone ?? "" });
      const obs = h("textarea", { rows: "3", placeholder: "Alergias, cor preferida, formato da unha…" }, cliente?.observacoes ?? "");
      const campoNome = campo("Nome", nome);
      const campoTel = campo("Telefone (WhatsApp)", telefone, { dica: "Com DDD. Usado para abrir o WhatsApp." });

      const form = h("form", { class: "form-cliente", novalidate: true },
        h("h2", { class: "folha-titulo" }, cliente ? "Editar cliente" : "Nova cliente"),
        campoNome, campoTel,
        rapido ? null : campo("Observações", obs),
        h("div", { class: "botoes-linha" },
          h("button", { type: "button", class: "botao botao-secundario", onclick: fechar }, "Cancelar"),
          h("button", { type: "submit", class: "botao botao-primario" }, "Salvar cliente"),
        ),
      );
      const enviar = umaVezPorVez(async () => {
        const erroNome = nome.value.trim() ? "" : "Digite o nome da cliente.";
        const tel = telefone.value.trim();
        const erroTel = tel && !normalizarTelefone(tel) ? "Confira o telefone: precisa ter DDD, por exemplo (11) 98765-4321." : "";
        campoNome.querySelector(".campo-erro").textContent = erroNome;
        campoTel.querySelector(".campo-erro").textContent = erroTel;
        if (erroNome || erroTel) return;
        salva = await salvarCliente({ ...(cliente || {}), nome: nome.value, telefone: tel, observacoes: rapido ? (cliente?.observacoes ?? "") : obs.value.trim() });
        fechar();
      });
      form.addEventListener("submit", (e) => { e.preventDefault(); enviar(); });
      setTimeout(() => nome.focus(), 50);
      return form;
    }, { aoFechar: () => resolve(salva) });
  });
}
