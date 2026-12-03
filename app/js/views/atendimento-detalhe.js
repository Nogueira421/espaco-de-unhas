// Detalhe de um horário (folha inferior): situação, pagamento, WhatsApp, editar, excluir.
import { h, abrirFolha, confirmar, toast } from "../ui.js";
import { obterAtendimento, salvarAtendimento, excluirAtendimento, obterCliente, obterConfig, listarItens } from "../db.js";
import { agoraLocal } from "../logic/format.js";
import { formatBRL, formatData, formatHora, hojeISO, diaDaSemana } from "../logic/format.js";
import { descreverServico } from "../logic/precos.js";
import { preencherModelo, variaveisDoAtendimento, modeloParaAtendimento } from "../logic/whatsapp.js";
import { abrirWhatsApp, cobrarNoWhatsApp } from "../whats-ui.js";
import { porNoCalendario } from "../calendario-ui.js";
import { marcarLembreteEnviado } from "../logic/lembretes.js";
import { irPara } from "../nav.js";

const STATUS = [["marcado", "Marcado"], ["feito", "Feito"], ["faltou", "Faltou"], ["cancelado", "Cancelado"]];
const FORMAS = [["pix", "Pix"], ["dinheiro", "Dinheiro"], ["cartao", "Cartão"]];

export async function abrirDetalheAtendimento(id, aoMudar = () => {}) {
  let a = await obterAtendimento(id);
  if (!a) { toast("Esse horário não existe mais"); aoMudar(); return; }
  const [cliente, config] = await Promise.all([obterCliente(a.clienteId), obterConfig()]);
  let mudou = false;

  abrirFolha((fechar) => {
    const corpo = h("div", {});
    const salvar = async (parcial) => {
      a = await salvarAtendimento({ ...a, ...parcial });
      mudou = true;
      desenhar();
    };

    const desenhar = () => {
      const servico = descreverServico(a);
      corpo.replaceChildren(
        h("h2", { class: "folha-titulo" }, cliente?.nome || "Cliente excluída"),
        h("p", { class: "texto-suave", style: "margin-top:-8px" },
          `${diaDaSemana(a.inicio.slice(0, 10))}, ${formatData(a.inicio)} às ${formatHora(a.inicio)} · ${servico[0].toUpperCase()}${servico.slice(1)} · ${formatBRL(a.valorCentavos)}`),
        a.observacao ? h("p", { class: "observacoes" }, a.observacao) : "",

        h("h3", { class: "campo-rotulo" }, "Situação"),
        h("div", { class: "pilulas", role: "group", "aria-label": "Situação" },
          STATUS.map(([valor, rotulo]) => h("button", {
            type: "button", "aria-pressed": String(a.status === valor),
            onclick: async () => {
              const antes = a.status;
              await salvar({ status: valor });
              if (valor === "cancelado" && antes !== "cancelado" && a.inicio > agoraLocal()) avisarEspera(a.inicio);
            },
          }, rotulo))),

        h("h3", { class: "campo-rotulo" }, "Pagamento"),
        h("div", { class: "pilulas", role: "group", "aria-label": "Pagamento" },
          h("button", { type: "button", "aria-pressed": String(!a.pago), onclick: () => salvar({ pago: false }) }, "A receber"),
          h("button", { type: "button", "aria-pressed": String(!!a.pago), onclick: () => salvar({ pago: true }) }, "Pago"),
        ),
        a.pago ? h("div", { class: "pilulas", role: "group", "aria-label": "Forma de pagamento" },
          FORMAS.map(([valor, rotulo]) => h("button", {
            type: "button", "aria-pressed": String(a.formaPagamento === valor),
            onclick: () => salvar({ formaPagamento: valor }),
          }, rotulo))) : "",

        h("div", { style: "display:grid;gap:10px;margin-top:8px" },
          h("button", {
            type: "button", class: "botao botao-whats botao-cheio",
            onclick: async () => {
              const qual = modeloParaAtendimento(a, hojeISO());
              const abriu = abrirWhatsApp(cliente?.telefone, preencherModelo(config.mensagens[qual], variaveisDoAtendimento(a, cliente)));
              if (abriu && qual === "lembrete" && a.status === "marcado") {
                try {
                  a = await salvarAtendimento(marcarLembreteEnviado(a));
                  mudou = true;
                } catch (e) {
                  console.error(e);
                }
              }
            },
          }, "Mandar WhatsApp"),
          a.status === "marcado" && a.inicio > agoraLocal() ? h("button", {
            type: "button", class: "botao botao-secundario botao-cheio",
            onclick: () => porNoCalendario([a], new Map(cliente ? [[cliente.id, cliente]] : [])),
          }, "Pôr no calendário do celular") : "",
          a.status === "feito" && !a.pago ? h("button", {
            type: "button", class: "botao botao-secundario botao-cheio",
            onclick: () => cobrarNoWhatsApp(a, cliente, config),
          }, "Cobrar no WhatsApp (Pix)") : "",
          h("div", { class: "botoes-linha" },
            h("button", { type: "button", class: "botao botao-secundario", onclick: () => { fechar(); irPara(`#/agenda/editar/${a.id}`); } }, "Editar"),
            h("button", {
              type: "button", class: "botao botao-perigo",
              onclick: async () => {
                fechar();
                if (await confirmar("Excluir este horário? Não dá para desfazer.", { sim: "Excluir horário", perigo: true })) {
                  await excluirAtendimento(a.id);
                  toast("Horário excluído");
                  aoMudar();
                }
              },
            }, "Excluir"),
          ),
          cliente ? h("a", { href: `#/clientes/${cliente.id}`, class: "botao botao-secundario botao-cheio" }, "Ver ficha da cliente") : "",
        ),
      );
    };
    desenhar();
    return corpo;
  }, { aoFechar: () => { if (mudou) aoMudar(); } });
}

async function avisarEspera(inicio) {
  try {
    const n = (await listarItens("espera")).length;
    if (!n) return;
    toast(n === 1 ? "Horário livre. 1 cliente na lista de espera." : `Horário livre. ${n} clientes na lista de espera.`, {
      acao: "Avisar", fixo: true, aoTocar: () => irPara(`#/agenda/espera?vaga=${encodeURIComponent(inicio)}`),
    });
  } catch (e) {
    console.error(e);
  }
}
