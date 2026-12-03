// Ficha da cliente: dados, observações, números e histórico.
import { h, cabecalho, confirmar, toast, vazio } from "../ui.js";
import { obterCliente, atendimentosDaCliente, contarAtendimentosDaCliente, excluirCliente } from "../db.js";
import { formatBRL, formatData } from "../logic/format.js";
import { resumoCliente } from "../logic/clientes.js";
import { preencherModelo } from "../logic/whatsapp.js";
import { botaoWhatsApp } from "../whats-ui.js";
import { abrirFormCliente } from "./cliente-form.js";
import { itemHorario } from "./item-horario.js";
import { irPara, atualizarTela } from "../nav.js";

export async function renderFicha(el, id) {
  const [cliente, atendimentos] = await Promise.all([obterCliente(id), atendimentosDaCliente(id)]);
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

  let detalhe = null;
  try { detalhe = await import("./atendimento-detalhe.js"); } catch { /* ainda não disponível */ }
  const historico = [...atendimentos].reverse();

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
    cliente.observacoes ? h("section", { class: "bloco" },
      h("h2", { class: "bloco-titulo" }, "Observações"),
      h("p", { class: "observacoes" }, cliente.observacoes)) : null,
    h("section", {},
      h("h2", { class: "bloco-titulo" }, "Histórico"),
      historico.length
        ? h("ul", { class: "horarios" }, historico.map((a) => itemHorario(a, cliente,
          () => detalhe ? detalhe.abrirDetalheAtendimento(a.id, atualizarTela) : irPara(`#/agenda/${a.inicio.slice(0, 10)}`),
          { mostrarData: true })))
        : h("p", { class: "texto-suave" }, "Nenhum atendimento ainda."),
    ),
    h("button", { type: "button", class: "botao botao-perigo botao-cheio", style: "margin-top:28px", onclick: excluir }, "Excluir cliente"),
  ].filter(Boolean));
}
