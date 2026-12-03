// Caixa: quanto entrou hoje ou no mês, por forma de pagamento, e o que falta receber.
import { h, cabecalho } from "../ui.js";
import { listarAtendimentos, listarClientes } from "../db.js";
import { formatBRL, formatData, hojeISO, nomeMes } from "../logic/format.js";
import { resumoCaixa, pendentes, intervaloDoMes } from "../logic/caixa.js";
import { descreverServico } from "../logic/precos.js";
import { abrirDetalheAtendimento } from "./atendimento-detalhe.js";
import { irPara, atualizarTela } from "../nav.js";

const MES_VALIDO = /^\d{4}-\d{2}$/;

export async function renderCaixa(el, _partes, query) {
  const hoje = hojeISO();
  const modo = query.ver === "mes" ? "mes" : "hoje";
  const mesAtual = hoje.slice(0, 7);
  const mes = MES_VALIDO.test(query.mes || "") ? query.mes : mesAtual;
  const [ano, m] = mes.split("-").map(Number);
  const [inicio, fim] = modo === "mes" ? intervaloDoMes(ano, m) : [hoje, hoje];

  const [lista, clientes] = await Promise.all([listarAtendimentos(), listarClientes()]);
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const resumo = resumoCaixa(lista, inicio, fim);
  const aReceber = pendentes(lista);

  const outroMes = (delta) => {
    const d = new Date(Date.UTC(ano, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };

  el.append(
    cabecalho("Caixa"),
    h("div", { class: "segmentado", role: "group", "aria-label": "Período" },
      h("button", { type: "button", "aria-pressed": String(modo === "hoje"), onclick: () => irPara("#/caixa") }, "Hoje"),
      h("button", { type: "button", "aria-pressed": String(modo === "mes"), onclick: () => irPara("#/caixa?ver=mes") }, "Mês"),
    ),
    modo === "mes" ? h("div", { class: "nav-data" },
      h("button", { type: "button", class: "nav-data-seta", "aria-label": "Mês anterior", onclick: () => irPara(`#/caixa?ver=mes&mes=${outroMes(-1)}`) }, "‹"),
      h("div", { class: "nav-data-rotulo" }, h("span", { class: "nav-data-grande", style: "font-size:21px" }, nomeMes(ano, m))),
      h("button", { type: "button", class: "nav-data-seta", "aria-label": "Próximo mês", onclick: () => irPara(`#/caixa?ver=mes&mes=${outroMes(1)}`) }, "›"),
    ) : "",
    h("section", { class: "bloco" },
      h("div", { class: "caixa-total" },
        h("span", { class: "total-rotulo" }, modo === "mes" ? "Recebido no mês" : "Recebido hoje"),
        h("span", { class: "caixa-total-valor" }, formatBRL(resumo.totalCentavos)),
        h("span", { class: "texto-suave" }, resumo.quantidade === 1 ? "1 atendimento pago" : `${resumo.quantidade} atendimentos pagos`),
      ),
      h("ul", { class: "caixa-formas" },
        h("li", {}, h("span", {}, "Pix"), h("strong", {}, formatBRL(resumo.porForma.pix))),
        h("li", {}, h("span", {}, "Dinheiro"), h("strong", {}, formatBRL(resumo.porForma.dinheiro))),
        h("li", {}, h("span", {}, "Cartão"), h("strong", {}, formatBRL(resumo.porForma.cartao))),
      ),
    ),
    h("section", {},
      h("h2", { class: "bloco-titulo" }, aReceber.length
        ? `A receber: ${formatBRL(aReceber.reduce((s, a) => s + a.valorCentavos, 0))}`
        : "A receber"),
      aReceber.length
        ? h("ul", { class: "lista" }, aReceber.map((a) => h("li", {}, h("button", {
          type: "button", class: "lista-item", onclick: () => abrirDetalheAtendimento(a.id, atualizarTela),
        },
          h("span", { class: "lista-item-texto" },
            h("span", { class: "lista-item-titulo" }, porId.get(a.clienteId)?.nome || "Cliente excluída"),
            h("span", { class: "lista-item-sub" }, `${formatData(a.inicio)} · ${descreverServico(a)}`)),
          h("span", { class: "lista-item-lado" }, formatBRL(a.valorCentavos)),
        ))))
        : h("p", { class: "texto-suave" }, "Nada pendente. Todos os atendimentos feitos já foram pagos."),
    ),
  );
}
