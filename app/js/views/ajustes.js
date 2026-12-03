// Ajustes: meus preços, clientes sumidas, mensagens do WhatsApp e backup.
import { h, cabecalho, campo, toast } from "../ui.js";
import { obterConfig, salvarConfig } from "../db.js";
import { formatBRL, parseBRL } from "../logic/format.js";
import { atualizarTela } from "../nav.js";
import { blocoBackup } from "../backup-ui.js";
import { aplicarTema } from "../tema.js";

const ITENS = [
  ["soMao", "Só mão"],
  ["soPe", "Só pé"],
  ["maoEPe", "Mão + pé"],
];

const centavosParaTexto = (c) => formatBRL(c).replace("R$ ", "");

export async function renderAjustes(el, _partes, query) {
  const config = await obterConfig();
  el.append(cabecalho("Ajustes"));

  if (!config.precosConfirmados || query.primeira) {
    el.append(h("div", { class: "faixa" },
      h("p", {}, "Confira seus preços antes de começar. Os valores abaixo são só um exemplo.")));
  }

  el.append(blocoPrecos(config), blocoSumidas(config), blocoMensagens(config), blocoAparencia(config), blocoBackup(config));
}

function blocoPrecos(config) {
  const linhas = ITENS.map(([chave, rotulo]) => {
    const item = config.tabelaPrecos[chave];
    const preco = h("input", { type: "text", inputmode: "decimal", value: centavosParaTexto(item.precoCentavos), "aria-label": `Preço ${rotulo}` });
    const duracao = h("input", { type: "number", inputmode: "numeric", min: "5", step: "5", value: String(item.duracaoMin), "aria-label": `Duração ${rotulo} em minutos` });
    const precoCampo = campo("Preço (R$)", preco);
    const duracaoCampo = campo("Duração (min)", duracao);
    return { chave, rotulo, preco, duracao, precoCampo, duracaoCampo };
  });

  const salvar = h("button", { type: "button", class: "botao botao-primario botao-cheio" }, "Salvar preços");
  salvar.addEventListener("click", async () => {
    let ok = true;
    const tabela = {};
    for (const l of linhas) {
      const centavos = parseBRL(l.preco.value);
      const minutos = Number(l.duracao.value);
      l.precoCampo.querySelector(".campo-erro").textContent = centavos === null ? "Digite um valor, por exemplo 35,00." : "";
      l.duracaoCampo.querySelector(".campo-erro").textContent = Number.isInteger(minutos) && minutos > 0 ? "" : "Digite os minutos, por exemplo 45.";
      if (centavos === null || !(Number.isInteger(minutos) && minutos > 0)) ok = false;
      tabela[l.chave] = { precoCentavos: centavos, duracaoMin: minutos };
    }
    if (!ok) return;
    const primeiraVez = !config.precosConfirmados;
    await salvarConfig({ tabelaPrecos: tabela, precosConfirmados: true });
    config.precosConfirmados = true;
    toast("Preços salvos");
    if (primeiraVez) location.hash = "#/agenda";
    else atualizarTela();
  });

  return h("section", { class: "bloco", "aria-labelledby": "t-precos" },
    h("h2", { class: "bloco-titulo", id: "t-precos" }, "Meus preços"),
    h("p", { class: "texto-suave" }, "O valor do horário é preenchido sozinho quando você toca em Mão, Pé ou nos dois. Mudar aqui não altera horários já marcados."),
    linhas.map((l) => h("div", {},
      h("h3", { class: "campo-rotulo" }, l.rotulo),
      h("div", { class: "campos-dupla" }, l.precoCampo, l.duracaoCampo),
    )),
    salvar,
  );
}

function blocoSumidas(config) {
  const dias = h("input", { type: "number", inputmode: "numeric", min: "1", value: String(config.diasClienteSumida) });
  const c = campo("Considerar sumida depois de quantos dias sem vir", dias);
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar");
  salvar.addEventListener("click", async () => {
    const n = Number(dias.value);
    if (!Number.isInteger(n) || n < 1) {
      c.querySelector(".campo-erro").textContent = "Digite um número de dias, por exemplo 30.";
      return;
    }
    c.querySelector(".campo-erro").textContent = "";
    await salvarConfig({ diasClienteSumida: n });
    toast("Salvo");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Clientes sumidas"), c, salvar);
}

function blocoMensagens(config) {
  const campos = [
    ["confirmacao", "Confirmar horário"],
    ["lembrete", "Lembrar horário de amanhã"],
    ["sumida", "Chamar cliente sumida"],
  ].map(([chave, rotulo]) => ({ chave, input: h("textarea", { rows: "3" }, config.mensagens[chave]), rotulo }));
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar mensagens");
  salvar.addEventListener("click", async () => {
    const mensagens = Object.fromEntries(campos.map((c) => [c.chave, c.input.value.trim() || config.mensagens[c.chave]]));
    await salvarConfig({ mensagens });
    toast("Mensagens salvas");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Mensagens do WhatsApp"),
    h("p", { class: "texto-suave" }, "Use {nome}, {data}, {hora} e {servico}. O app troca pelos dados da cliente e do horário."),
    campos.map((c) => campo(c.rotulo, c.input)),
    salvar,
  );
}

function blocoAparencia(config) {
  const opcoes = [["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]];
  const grupo = h("div", { class: "pilulas", role: "group", "aria-label": "Tema" });
  const desenhar = () => grupo.replaceChildren(...opcoes.map(([valor, rotulo]) => h("button", {
    type: "button", "aria-pressed": String(config.tema === valor),
    onclick: async () => {
      config.tema = valor;
      aplicarTema(valor);
      desenhar();
      await salvarConfig({ tema: valor });
    },
  }, rotulo)));
  desenhar();
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Aparência"),
    h("p", { class: "texto-suave" }, "No automático, o app fica escuro quando o celular está no modo escuro."),
    grupo,
  );
}
