// Formulário de cliente (nova ou edição), numa folha inferior.
import { h, abrirFolha, campo, umaVezPorVez } from "../ui.js";
import { salvarCliente } from "../db.js";
import { normalizarTelefone } from "../logic/whatsapp.js";
import { aniversarioValido } from "../logic/aniversario.js";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function abrirFormCliente(cliente = null, { nomeInicial = "", rapido = false } = {}) {
  return new Promise((resolve) => {
    let salva = null;
    abrirFolha((fechar) => {
      const nome = h("input", { type: "text", autocomplete: "off", autocapitalize: "words", value: cliente?.nome ?? nomeInicial });
      const telefone = h("input", { type: "tel", inputmode: "tel", placeholder: "(11) 98765-4321", value: cliente?.telefone ?? "" });
      const obs = h("textarea", { rows: "3", placeholder: "Alergias, cor preferida, formato da unha…" }, cliente?.observacoes ?? "");
      const campoNome = campo("Nome", nome);
      const campoTel = campo("Telefone (WhatsApp)", telefone, { dica: "Com DDD. Usado para abrir o WhatsApp." });
      const [mesAtual, diaAtual] = (cliente?.aniversario || "").split("-");
      const dia = h("select", { "aria-label": "Dia do aniversário" }, h("option", { value: "" }, "Dia"),
        Array.from({ length: 31 }, (_, i) => { const v = String(i + 1).padStart(2, "0"); return h("option", { value: v, selected: v === diaAtual }, String(i + 1)); }));
      const mes = h("select", { "aria-label": "Mês do aniversário" }, h("option", { value: "" }, "Mês"),
        MESES.map((n, i) => { const v = String(i + 1).padStart(2, "0"); return h("option", { value: v, selected: v === mesAtual }, n); }));
      const campoAniv = h("div", { class: "campo" }, h("span", { class: "campo-rotulo" }, "Aniversário (opcional)"),
        h("div", { class: "campos-dupla" }, dia, mes), h("span", { class: "campo-erro", role: "alert" }));

      const form = h("form", { class: "form-cliente", novalidate: true },
        h("h2", { class: "folha-titulo" }, cliente ? "Editar cliente" : "Nova cliente"),
        campoNome, campoTel,
        rapido ? null : campoAniv,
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
        const aniv = dia.value && mes.value ? `${mes.value}-${dia.value}` : "";
        const erroAniv = (dia.value || mes.value) && !aniversarioValido(aniv) ? "Escolha um dia e um mês que existam." : "";
        campoAniv.querySelector(".campo-erro").textContent = erroAniv;
        campoNome.querySelector(".campo-erro").textContent = erroNome;
        campoTel.querySelector(".campo-erro").textContent = erroTel;
        if (erroNome || erroTel || erroAniv) return;
        salva = await salvarCliente({
          ...(cliente || {}), nome: nome.value, telefone: tel,
          observacoes: rapido ? (cliente?.observacoes ?? "") : obs.value.trim(),
          aniversario: rapido ? (cliente?.aniversario ?? "") : aniv,
        });
        fechar();
      });
      form.addEventListener("submit", (e) => { e.preventDefault(); enviar(); });
      setTimeout(() => nome.focus(), 50);
      return form;
    }, { aoFechar: () => resolve(salva) });
  });
}
