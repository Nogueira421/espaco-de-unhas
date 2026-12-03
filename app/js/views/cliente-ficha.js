// Ficha da cliente: dados, observações, números e histórico.
import { h, cabecalho, confirmar, toast, vazio } from "../ui.js";
import { obterCliente, atendimentosDaCliente, contarAtendimentosDaCliente, excluirCliente, obterConfig, salvarCliente, fotosDaCliente } from "../db.js";
import { secaoFotos } from "./fotos.js";
import { formatBRL, formatData } from "../logic/format.js";
import { resumoCliente, contarFaltas } from "../logic/clientes.js";
import { progressoFidelidade } from "../logic/fidelidade.js";
import { preencherModelo } from "../logic/whatsapp.js";
import { botaoWhatsApp, abrirWhatsApp } from "../whats-ui.js";
import { abrirFormCliente } from "./cliente-form.js";
import { itemHorario } from "./item-horario.js";
import { abrirDetalheAtendimento } from "./atendimento-detalhe.js";
import { irPara, atualizarTela } from "../nav.js";

export async function renderFicha(el, id) {
  const [cliente, atendimentos, config, fotos] = await Promise.all([obterCliente(id), atendimentosDaCliente(id), obterConfig(), fotosDaCliente(id)]);
  if (!cliente) {
    el.append(cabecalho("Cliente", { voltar: "#/clientes" }), vazio("Essa cliente não existe mais.",
      h("a", { href: "#/clientes", class: "botao botao-secundario" }, "Ver clientes")));
    return;
  }
  const { totalCentavos, ultimaVisita } = resumoCliente(atendimentos);

  const editar = async () => { if (await abrirFormCliente(cliente)) atualizarTela(); };
  const excluir = async () => {
    const n = await contarAtendimentosDaCliente(id);
    const texto = n
      ? `Isso apaga ${cliente.nome} e ${n} atendimento${n > 1 ? "s" : ""}. Não dá para desfazer.`
      : `Isso apaga ${cliente.nome}. Não dá para desfazer.`;
    if (!(await confirmar(texto, { sim: "Excluir cliente", perigo: true }))) return;
    await excluirCliente(id);
    toast("Cliente excluída");
    irPara("#/clientes");
  };

  const historico = [...atendimentos].reverse();
  const faltas = contarFaltas(atendimentos);
  const fidelidade = progressoFidelidade(atendimentos, cliente, config.fidelidade);

  el.append(...[
    cabecalho("", { voltar: "#/clientes", direita: h("button", { type: "button", class: "cabecalho-acao", "aria-label": "Editar cliente", onclick: editar }, "✎") }),
    h("div", { class: "ficha-topo" },
      h("div", { class: "inicial", "aria-hidden": "true" }, (cliente.nome[0] || "?").toUpperCase()),
      h("h1", { class: "ficha-nome" }, cliente.nome),
      h("p", { class: "texto-suave" }, cliente.telefone || "Sem telefone"),
    ),
    h("div", { class: "botoes-linha", style: "margin-bottom:14px" },
      botaoWhatsApp("WhatsApp", cliente.telefone, () => preencherModelo("Oi {nome}!", { nome: cliente.nome })),
      h("a", { href: `#/agenda/novo?cliente=${encodeURIComponent(id)}`, class: "botao botao-primario" }, "+ Horário"),
    ),
    h("div", { class: "ficha-numeros" },
      h("div", { class: "total" }, h("span", { class: "total-rotulo" }, "Já pagou"), h("span", { class: "total-valor" }, formatBRL(totalCentavos))),
      h("div", { class: "total" }, h("span", { class: "total-rotulo" }, "Última visita"), h("span", { class: "total-valor" }, ultimaVisita ? formatData(ultimaVisita).slice(0, 5) : "—")),
    ),
    faltas >= 2 ? h("div", { class: "faixa faixa-alerta", role: "status" },
      h("p", {}, `Já faltou ${faltas} vezes. Se quiser, peça um sinal antes de marcar.`)) : null,
    fidelidade ? blocoFidelidade(cliente, fidelidade, config) : null,
    cliente.observacoes ? h("section", { class: "bloco" },
      h("h2", { class: "bloco-titulo" }, "Observações"),
      h("p", { class: "observacoes" }, cliente.observacoes)) : null,
    secaoFotos(id, fotos),
    h("section", {},
      h("h2", { class: "bloco-titulo" }, "Histórico"),
      historico.length
        ? h("ul", { class: "horarios" }, historico.map((a) => itemHorario(a, cliente,
          () => abrirDetalheAtendimento(a.id, atualizarTela),
          { mostrarData: true })))
        : h("p", { class: "texto-suave" }, "Nenhum atendimento ainda."),
    ),
    h("button", { type: "button", class: "botao botao-perigo botao-cheio", style: "margin-top:28px", onclick: excluir }, "Excluir cliente"),
  ].filter(Boolean));
}

function blocoFidelidade(cliente, f, config) {
  const pontos = Array.from({ length: f.meta }, (_, i) => h("span", { class: `fidelidade-ponto${i < Math.min(f.atual, f.meta) ? " cheio" : ""}` }));
  const usarPremio = async () => {
    if (!(await confirmar(`Marcar que ${cliente.nome.split(" ")[0]} já usou o prêmio (${config.fidelidade.premio})? A contagem recomeça.`, { sim: "Prêmio usado" }))) return;
    await salvarCliente({ ...cliente, fidelidadeResgates: (cliente.fidelidadeResgates || 0) + 1 });
    toast("Contagem recomeçada");
    atualizarTela();
  };
  return h("section", { class: "bloco" },
    h("h2", { class: "bloco-titulo" }, "Cartão fidelidade"),
    h("div", { class: "fidelidade-pontos", role: "img", "aria-label": `${Math.min(f.atual, f.meta)} de ${f.meta}` }, pontos),
    h("p", { class: "texto-suave", style: "margin:8px 0 0" }, f.ganhou
      ? `Completou ${f.meta}! Ganhou: ${config.fidelidade.premio}.`
      : `${f.atual} de ${f.meta}. Faltam ${f.meta - f.atual} para ganhar ${config.fidelidade.premio}.`),
    f.ganhou ? h("div", { class: "botoes-linha", style: "margin-top:12px" },
      h("button", { type: "button", class: "botao botao-whats", onclick: () => abrirWhatsApp(cliente.telefone,
        preencherModelo(config.mensagens.fidelidade, { nome: cliente.nome, meta: f.meta, premio: config.fidelidade.premio })) }, "Avisar"),
      h("button", { type: "button", class: "botao botao-secundario", onclick: usarPremio }, "Prêmio usado")) : null,
  );
}
