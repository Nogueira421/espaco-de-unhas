// Ajustes: preços e extras, Pix, meta, horário de trabalho, retorno e sumidas,
// fidelidade, mensagens do WhatsApp, aparência e backup.
import { h, cabecalho, campo, toast } from "../ui.js";
import { obterConfig, salvarConfig } from "../db.js";
import { formatBRL, parseBRL } from "../logic/format.js";
import { atualizarTela } from "../nav.js";
import { blocoBackup } from "../backup-ui.js";
import { blocoNuvem } from "../nuvem-ui.js";
import { aplicarTema } from "../tema.js";

const ITENS = [
  ["soMao", "Só mão"],
  ["soPe", "Só pé"],
  ["maoEPe", "Mão + pé"],
];

const centavosParaTexto = (c) => formatBRL(c).replace("R$ ", "");

export async function renderAjustes(el, _partes, query) {
  const config = await obterConfig();
  // Celular novo: os preços chegaram da nuvem depois de entrar na conta.
  if (query.primeira && config.precosConfirmados) {
    location.replace("#/agenda");
    return;
  }
  el.append(cabecalho("Ajustes"));

  const primeiraVez = !config.precosConfirmados || Boolean(query.primeira);
  if (primeiraVez) {
    el.append(h("div", { class: "faixa" },
      h("p", {}, "Confira seus preços antes de começar. Os valores abaixo são só um exemplo.")));
    const nuvem = blocoNuvem({ primeiraVez: true });
    if (nuvem) el.append(nuvem);
  }

  el.append(...[
    blocoPrecos(config), blocoExtras(config), blocoPixEMeta(config), blocoHorario(config),
    blocoSumidas(config), blocoFidelidade(config), blocoMensagens(config), blocoAparencia(config),
    primeiraVez ? null : blocoNuvem(), blocoBackup(config),
  ].filter(Boolean));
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

const numeroDias = (input, c, exemplo) => {
  const n = Number(input.value);
  const ok = Number.isInteger(n) && n >= 1;
  c.querySelector(".campo-erro").textContent = ok ? "" : `Digite um número de dias, por exemplo ${exemplo}.`;
  return ok ? n : null;
};

function blocoSumidas(config) {
  const retorno = h("input", { type: "number", inputmode: "numeric", min: "1", value: String(config.diasRetorno) });
  const dias = h("input", { type: "number", inputmode: "numeric", min: "1", value: String(config.diasClienteSumida) });
  const cRetorno = campo("Lembrar de voltar depois de quantos dias", retorno, { dica: "Serviços com manutenção (como alongamento) usam os dias de cada extra." });
  const c = campo("Considerar sumida depois de quantos dias sem vir", dias);
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar");
  salvar.addEventListener("click", async () => {
    const r = numeroDias(retorno, cRetorno, 21);
    const n = numeroDias(dias, c, 30);
    if (r === null || n === null) return;
    await salvarConfig({ diasRetorno: r, diasClienteSumida: n });
    toast("Salvo");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Retorno e clientes sumidas"), cRetorno, c, salvar);
}

function blocoExtras(config) {
  const linhas = [];
  const lista = h("div", {});
  const novaLinha = (e) => {
    const l = {
      id: e?.id || crypto.randomUUID(),
      nome: h("input", { type: "text", value: e?.nome || "", placeholder: "Ex.: Spa dos pés", "aria-label": "Nome do extra" }),
      preco: h("input", { type: "text", inputmode: "decimal", value: e ? centavosParaTexto(e.precoCentavos) : "", "aria-label": "Preço do extra" }),
      duracao: h("input", { type: "number", inputmode: "numeric", min: "0", step: "5", value: String(e?.duracaoMin ?? 15), "aria-label": "Minutos a mais" }),
      manutencao: h("input", { type: "number", inputmode: "numeric", min: "0", value: String(e?.diasManutencao ?? 0), "aria-label": "Dias para manutenção" }),
      erro: h("span", { class: "campo-erro", role: "alert" }),
    };
    l.el = h("div", { class: "extra-linha" },
      h("div", { class: "extra-topo" }, l.nome,
        h("button", { type: "button", class: "extra-remover", "aria-label": "Remover extra", onclick: () => { linhas.splice(linhas.indexOf(l), 1); l.el.remove(); } }, "×")),
      h("div", { class: "campos-tripla" },
        campo("Preço (R$)", l.preco), campo("+ minutos", l.duracao), campo("Manutenção (dias)", l.manutencao)),
      l.erro);
    linhas.push(l);
    lista.append(l.el);
  };
  config.extras.forEach(novaLinha);

  const salvar = h("button", { type: "button", class: "botao botao-primario botao-cheio" }, "Salvar extras");
  salvar.addEventListener("click", async () => {
    let ok = true;
    const extras = [];
    for (const l of linhas) {
      const nome = l.nome.value.trim();
      const preco = parseBRL(l.preco.value);
      const dur = Number(l.duracao.value);
      const man = Number(l.manutencao.value || 0);
      const valido = nome && preco !== null && Number.isInteger(dur) && dur >= 0 && Number.isInteger(man) && man >= 0;
      l.erro.textContent = valido ? "" : "Confira o nome, o preço (ex.: 20,00) e os números.";
      if (!valido) { ok = false; continue; }
      extras.push({ id: l.id, nome, precoCentavos: preco, duracaoMin: dur, diasManutencao: man });
    }
    if (!ok) return;
    await salvarConfig({ extras });
    toast("Extras salvos");
  });

  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Serviços extras"),
    h("p", { class: "texto-suave" }, "Aparecem como botões ao marcar um horário e somam no valor. Manutenção em dias faz a cliente aparecer em Retorno (0 = sem manutenção)."),
    lista,
    h("button", { type: "button", class: "botao botao-secundario botao-cheio", style: "margin-bottom:10px", onclick: () => novaLinha(null) }, "+ Adicionar extra"),
    salvar,
  );
}

function blocoPixEMeta(config) {
  const pix = h("input", { type: "text", autocomplete: "off", value: config.chavePix, placeholder: "CPF, celular, e-mail ou chave aleatória" });
  const meta = h("input", { type: "text", inputmode: "decimal", value: config.metaMensalCentavos ? centavosParaTexto(config.metaMensalCentavos) : "", placeholder: "Ex.: 3.000,00" });
  const cMeta = campo("Meta do mês (R$)", meta, { dica: "Deixe vazio para não mostrar a meta no Caixa." });
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar");
  salvar.addEventListener("click", async () => {
    const valorMeta = meta.value.trim() ? parseBRL(meta.value) : 0;
    cMeta.querySelector(".campo-erro").textContent = valorMeta === null ? "Digite um valor, por exemplo 3000,00." : "";
    if (valorMeta === null) return;
    await salvarConfig({ chavePix: pix.value.trim(), metaMensalCentavos: valorMeta });
    toast("Salvo");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Pix e meta do mês"),
    campo("Minha chave Pix", pix, { dica: "Vai na mensagem de cobrança de quem ainda não pagou." }),
    cMeta, salvar);
}

const NOMES_DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function blocoHorario(config) {
  const dias = new Set(config.horarioTrabalho.dias);
  const grupo = h("div", { class: "pilulas", role: "group", "aria-label": "Dias de trabalho" });
  const desenhar = () => grupo.replaceChildren(...NOMES_DIAS.map((n, i) => h("button", {
    type: "button", "aria-pressed": String(dias.has(i)),
    onclick: () => { if (dias.has(i)) dias.delete(i); else dias.add(i); desenhar(); },
  }, n)));
  desenhar();
  const inicio = h("input", { type: "time", value: config.horarioTrabalho.inicio });
  const fim = h("input", { type: "time", value: config.horarioTrabalho.fim });
  const intervalo = h("input", { type: "number", inputmode: "numeric", min: "15", step: "15", value: String(config.horarioTrabalho.intervaloMin) });
  const erro = h("span", { class: "campo-erro", role: "alert" });
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar horário");
  salvar.addEventListener("click", async () => {
    const i = inicio.value.slice(0, 5);
    const f = fim.value.slice(0, 5);
    const passo = Number(intervalo.value);
    const ok = dias.size && i && f && f > i && Number.isInteger(passo) && passo >= 15;
    erro.textContent = ok ? "" : "Escolha pelo menos um dia, um fim depois do início e vagas de 15 minutos ou mais.";
    if (!ok) return;
    await salvarConfig({ horarioTrabalho: { dias: [...dias], inicio: i, fim: f, intervaloMin: passo } });
    toast("Horário salvo");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Meu horário de trabalho"),
    h("p", { class: "texto-suave" }, "Usado para montar a lista de vagas da semana."),
    grupo,
    h("div", { class: "campos-dupla" }, campo("Começo", inicio), campo("Fim", fim)),
    campo("Uma vaga a cada (minutos)", intervalo),
    erro, salvar);
}

function blocoFidelidade(config) {
  const f = { ...config.fidelidade };
  const liga = h("div", { class: "pilulas", role: "group", "aria-label": "Cartão fidelidade" });
  const desenhar = () => liga.replaceChildren(
    h("button", { type: "button", "aria-pressed": String(!f.ativa), onclick: () => { f.ativa = false; desenhar(); } }, "Desligado"),
    h("button", { type: "button", "aria-pressed": String(f.ativa), onclick: () => { f.ativa = true; desenhar(); } }, "Ligado"));
  desenhar();
  const meta = h("input", { type: "number", inputmode: "numeric", min: "1", value: String(f.meta) });
  const premio = h("input", { type: "text", value: f.premio });
  const cMeta = campo("A cada quantos atendimentos", meta);
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar");
  salvar.addEventListener("click", async () => {
    const n = numeroDias(meta, cMeta, 10);
    if (n === null) return;
    await salvarConfig({ fidelidade: { ativa: f.ativa, meta: n, premio: premio.value.trim() || config.fidelidade.premio } });
    toast("Salvo");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Cartão fidelidade"),
    h("p", { class: "texto-suave" }, "Conta os atendimentos feitos de cada cliente e mostra na ficha quando ela ganhou o prêmio."),
    liga, cMeta, campo("Prêmio", premio), salvar);
}

function blocoMensagens(config) {
  const campos = [
    ["confirmacao", "Confirmar horário"],
    ["lembrete", "Lembrar horário de amanhã"],
    ["cobranca", "Cobrar quem não pagou"],
    ["retorno", "Hora de voltar"],
    ["sumida", "Chamar cliente sumida"],
    ["aniversario", "Aniversário"],
    ["fidelidade", "Ganhou o prêmio da fidelidade"],
    ["vaga", "Avisar vaga (lista de espera)"],
  ].map(([chave, rotulo]) => ({ chave, input: h("textarea", { rows: "3" }, config.mensagens[chave]), rotulo }));
  const salvar = h("button", { type: "button", class: "botao botao-secundario botao-cheio" }, "Salvar mensagens");
  salvar.addEventListener("click", async () => {
    const mensagens = Object.fromEntries(campos.map((c) => [c.chave, c.input.value.trim() || config.mensagens[c.chave]]));
    await salvarConfig({ mensagens });
    toast("Mensagens salvas");
  });
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Mensagens do WhatsApp"),
    h("p", { class: "texto-suave" }, "Use {nome}, {data}, {hora} e {servico}. Na cobrança também {valor} e {pix}; na fidelidade, {meta} e {premio}."),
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
