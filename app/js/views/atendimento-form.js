// Formulário de horário: cliente, [Mão] [Pé], data, hora, valor e duração.
import { h, cabecalho, campo, confirmar, toast, umaVezPorVez } from "../ui.js";
import { listarClientes, obterCliente, obterAtendimento, salvarAtendimento, atendimentosEntre, obterConfig, atendimentosDaCliente, bloqueiosEntre } from "../db.js";
import { contarFaltas } from "../logic/clientes.js";
import { formatBRL, parseBRL, hojeISO, formatHora, diaDe } from "../logic/format.js";
import { precoPara, validarAtendimento } from "../logic/precos.js";
import { filtrarClientes } from "../logic/clientes.js";
import { conflitos } from "../logic/agenda.js";
import { bloqueiosQueChocam } from "../logic/vagas.js";
import { abrirFormCliente } from "./cliente-form.js";
import { irPara } from "../nav.js";

const centavosParaTexto = (c) => formatBRL(c).replace("R$ ", "");

function horaSugerida(dia) {
  if (dia !== hojeISO()) return "09:00";
  const agora = new Date();
  const hora = Math.min(agora.getHours() + 1, 23);
  return `${String(hora).padStart(2, "0")}:00`;
}

export async function renderFormAtendimento(el, { id, clienteId, dia }) {
  const [config, clientes] = await Promise.all([obterConfig(), listarClientes()]);
  const existente = id ? await obterAtendimento(id) : null;
  if (id && !existente) {
    el.append(cabecalho("Horário", { voltar: "#/agenda" }), h("p", { class: "vazio" }, "Esse horário não existe mais."));
    return;
  }

  const estado = existente
    ? { ...existente }
    : { clienteId: clienteId || "", mao: true, pe: false, extras: [], ...precoPara({ mao: true, pe: false }, config.tabelaPrecos), status: "marcado", pago: false, formaPagamento: "pix", observacao: "" };
  estado.extras = Array.isArray(estado.extras) ? estado.extras : [];
  let cliente = estado.clienteId ? await obterCliente(estado.clienteId) : null;
  if (!cliente) estado.clienteId = "";

  const diaInicial = existente ? diaDe(existente.inicio) : (dia || hojeISO());
  const data = h("input", { type: "date", value: diaInicial, required: true });
  const hora = h("input", { type: "time", step: "300", value: existente ? formatHora(existente.inicio) : horaSugerida(diaInicial), required: true });
  const valor = h("input", { type: "text", inputmode: "decimal", value: centavosParaTexto(estado.valorCentavos) });
  const duracao = h("input", { type: "number", inputmode: "numeric", min: "5", step: "5", value: String(estado.duracaoMin) });
  const obs = h("textarea", { rows: "2", placeholder: "Cor do esmalte, pedido especial…" }, estado.observacao || "");
  const erros = h("div", { class: "campo-erro", role: "alert", style: "margin-bottom:10px" });

  // Cliente
  const areaCliente = h("div", { class: "campo" });
  const desenharCliente = () => {
    if (cliente) {
      const aviso = h("p", { class: "aviso-faltas", role: "status" });
      const doMomento = cliente;
      atendimentosDaCliente(cliente.id).then((lista) => {
        const n = contarFaltas(lista);
        if (n >= 2 && cliente === doMomento) aviso.textContent = `Atenção: já faltou ${n} vezes.`;
      }).catch(() => {});
      areaCliente.replaceChildren(
        h("span", { class: "campo-rotulo" }, "Cliente"),
        h("div", { class: "lista" }, h("div", { class: "lista-item" },
          h("span", { class: "inicial", "aria-hidden": "true" }, (cliente.nome[0] || "?").toUpperCase()),
          h("span", { class: "lista-item-texto" }, h("span", { class: "lista-item-titulo" }, cliente.nome)),
          h("button", { type: "button", class: "nav-data-hoje", onclick: () => { cliente = null; estado.clienteId = ""; desenharCliente(); } }, "Trocar"),
        )),
        aviso,
      );
      return;
    }
    const busca = h("input", { type: "search", placeholder: "Digite o nome da cliente", "aria-label": "Buscar cliente", autocomplete: "off" });
    const resultados = h("ul", { class: "lista", style: "margin-top:8px" });
    const mostrar = () => {
      const achadas = filtrarClientes(clientes, busca.value).slice(0, 6);
      const itens = achadas.map((c) => h("li", {}, h("button", {
        type: "button", class: "lista-item",
        onclick: () => { cliente = c; estado.clienteId = c.id; desenharCliente(); },
      }, h("span", { class: "inicial", "aria-hidden": "true" }, (c.nome[0] || "?").toUpperCase()),
      h("span", { class: "lista-item-texto" }, h("span", { class: "lista-item-titulo" }, c.nome), h("span", { class: "lista-item-sub" }, c.telefone || "")))));
      itens.push(h("li", {}, h("button", {
        type: "button", class: "lista-item", style: "color:var(--cereja);font-weight:650",
        onclick: async () => {
          const nova = await abrirFormCliente(null, { nomeInicial: busca.value.trim(), rapido: true });
          if (nova) { clientes.push(nova); cliente = nova; estado.clienteId = nova.id; desenharCliente(); }
        },
      }, busca.value.trim() ? `+ Cadastrar “${busca.value.trim()}”` : "+ Cadastrar nova cliente")));
      resultados.replaceChildren(...itens);
    };
    busca.addEventListener("input", mostrar);
    mostrar();
    areaCliente.replaceChildren(h("span", { class: "campo-rotulo" }, "Cliente"), busca, resultados);
  };
  desenharCliente();

  // Mão / Pé
  const botaoMao = h("button", { type: "button" }, "Mão");
  const botaoPe = h("button", { type: "button" }, "Pé");
  // Extras: os da tabela nos Ajustes, mais algum que o horário já tinha e saiu da tabela.
  const opcoesExtras = [...config.extras, ...estado.extras.filter((x) => !config.extras.some((e) => e.id === x.id))];
  const botoesExtras = opcoesExtras.map((e) => {
    const b = h("button", { type: "button" }, e.nome);
    b.addEventListener("click", () => {
      const tem = estado.extras.some((x) => x.id === e.id);
      estado.extras = tem ? estado.extras.filter((x) => x.id !== e.id) : [...estado.extras, { id: e.id, nome: e.nome }];
      recalcular();
    });
    return [e.id, b];
  });
  const marcarBotoes = () => {
    botaoMao.setAttribute("aria-pressed", String(estado.mao));
    botaoPe.setAttribute("aria-pressed", String(estado.pe));
    for (const [id, b] of botoesExtras) b.setAttribute("aria-pressed", String(estado.extras.some((x) => x.id === id)));
  };
  const recalcular = () => {
    marcarBotoes();
    const p = precoPara(estado, config.tabelaPrecos, config.extras);
    if (p) {
      valor.value = centavosParaTexto(p.valorCentavos);
      duracao.value = String(p.duracaoMin);
    }
  };
  const alternar = (chave) => {
    estado[chave] = !estado[chave];
    recalcular();
  };
  botaoMao.addEventListener("click", () => alternar("mao"));
  botaoPe.addEventListener("click", () => alternar("pe"));
  marcarBotoes();

  const form = h("form", { novalidate: true },
    areaCliente,
    h("span", { class: "campo-rotulo" }, "Serviço"),
    h("div", { class: "escolha-servico", role: "group", "aria-label": "Serviço" }, botaoMao, botaoPe),
    botoesExtras.length ? h("div", { class: "pilulas extras", role: "group", "aria-label": "Extras" }, botoesExtras.map(([, b]) => b)) : "",
    h("div", { class: "campos-dupla" }, campo("Data", data), campo("Hora", hora)),
    h("div", { class: "campos-dupla" }, campo("Valor (R$)", valor), campo("Duração (min)", duracao)),
    campo("Observação", obs),
    erros,
    h("button", { type: "submit", class: "botao botao-primario botao-cheio" }, existente ? "Salvar alterações" : "Marcar horário"),
  );

  const enviar = umaVezPorVez(async () => {
    const candidato = {
      ...estado,
      inicio: data.value && hora.value ? `${data.value}T${hora.value.slice(0, 5)}` : "",
      valorCentavos: parseBRL(valor.value),
      duracaoMin: Number(duracao.value),
      observacao: obs.value.trim(),
    };
    const problemas = validarAtendimento(candidato);
    erros.replaceChildren(...problemas.map((p) => h("div", {}, p)));
    if (problemas.length) return;

    const doDia = await atendimentosEntre(data.value, data.value);
    const choques = conflitos(candidato, doDia);
    if (choques.length) {
      const outros = await Promise.all(choques.map(async (c) => `${(await obterCliente(c.clienteId))?.nome || "outra cliente"} às ${formatHora(c.inicio)}`));
      const seguir = await confirmar(`Já tem ${outros.join(" e ")} nesse horário.`, { sim: "Salvar mesmo assim", nao: "Mudar horário" });
      if (!seguir) return;
    }
    const bloqueado = bloqueiosQueChocam(candidato, await bloqueiosEntre(data.value, data.value));
    if (bloqueado.length) {
      const b = bloqueado[0];
      const quando = b.inicio.endsWith("T00:00") && b.fim.endsWith("T23:59") ? "o dia todo" : `das ${formatHora(b.inicio)} às ${formatHora(b.fim)}`;
      const seguir = await confirmar(`Esse horário está bloqueado: ${b.motivo.toLowerCase()} ${quando}.`, { sim: "Marcar mesmo assim", nao: "Mudar horário" });
      if (!seguir) return;
    }
    const salvo = await salvarAtendimento(candidato);
    toast(existente ? "Horário atualizado" : "Horário marcado");
    irPara(`#/agenda/${diaDe(salvo.inicio)}`);
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); enviar(); });

  el.append(cabecalho(existente ? "Editar horário" : "Novo horário", { voltar: `#/agenda/${diaInicial}` }), form);
}
