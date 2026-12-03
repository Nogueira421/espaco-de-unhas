// Caixa: quanto entrou hoje, no mês ou no ano, por forma de pagamento,
// as clientes que mais vieram e o que falta receber.
import { h, cabecalho } from "../ui.js";
import { listarAtendimentos, listarClientes, obterConfig } from "../db.js";
import { cobrarNoWhatsApp } from "../whats-ui.js";
import { formatBRL, formatData, hojeISO, nomeMes } from "../logic/format.js";
import { resumoCaixa, pendentes, intervaloDoMes, rankingClientes } from "../logic/caixa.js";
import { abrirDetalheAtendimento } from "./atendimento-detalhe.js";
import { irPara, atualizarTela } from "../nav.js";

const MES_VALIDO = /^\d{4}-\d{2}$/;
const ANO_VALIDO = /^\d{4}$/;
const TAMANHO_RANKING = 10;

export async function renderCaixa(el, _partes, query) {
  const hoje = hojeISO();
  const modo = query.ver === "mes" || query.ver === "ano" ? query.ver : "hoje";
  const mes = MES_VALIDO.test(query.mes || "") ? query.mes : hoje.slice(0, 7);
  const [ano, m] = mes.split("-").map(Number);
  const anoSel = ANO_VALIDO.test(query.ano || "") ? Number(query.ano) : Number(hoje.slice(0, 4));
  const [inicio, fim] = modo === "mes" ? intervaloDoMes(ano, m)
    : modo === "ano" ? [`${anoSel}-01-01`, `${anoSel}-12-31`]
    : [hoje, hoje];

  const [lista, clientes, config] = await Promise.all([listarAtendimentos(), listarClientes(), obterConfig()]);
  const porId = new Map(clientes.map((c) => [c.id, c]));
  const resumo = resumoCaixa(lista, inicio, fim);
  const aReceber = pendentes(lista);

  const outroMes = (delta) => {
    const d = new Date(Date.UTC(ano, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  };

  const navPeriodo = (rotulo, anterior, proximo, nomeAnterior, nomeProximo) => h("div", { class: "nav-data" },
    h("button", { type: "button", class: "nav-data-seta", "aria-label": nomeAnterior, onclick: () => irPara(anterior) }, "‹"),
    h("div", { class: "nav-data-rotulo" }, h("span", { class: "nav-data-grande", style: "font-size:21px" }, rotulo)),
    h("button", { type: "button", class: "nav-data-seta", "aria-label": nomeProximo, onclick: () => irPara(proximo) }, "›"),
  );

  const rotuloTotal = { hoje: "Recebido hoje", mes: "Recebido no mês", ano: "Recebido no ano" }[modo];

  el.append(
    cabecalho("Caixa"),
    h("div", { class: "segmentado", role: "group", "aria-label": "Período" },
      h("button", { type: "button", "aria-pressed": String(modo === "hoje"), onclick: () => irPara("#/caixa") }, "Hoje"),
      h("button", { type: "button", "aria-pressed": String(modo === "mes"), onclick: () => irPara("#/caixa?ver=mes") }, "Mês"),
      h("button", { type: "button", "aria-pressed": String(modo === "ano"), onclick: () => irPara("#/caixa?ver=ano") }, "Ano"),
    ),
    modo === "mes" ? navPeriodo(nomeMes(ano, m), `#/caixa?ver=mes&mes=${outroMes(-1)}`, `#/caixa?ver=mes&mes=${outroMes(1)}`, "Mês anterior", "Próximo mês") : "",
    modo === "ano" ? navPeriodo(String(anoSel), `#/caixa?ver=ano&ano=${anoSel - 1}`, `#/caixa?ver=ano&ano=${anoSel + 1}`, "Ano anterior", "Próximo ano") : "",
    h("section", { class: "bloco" },
      h("div", { class: "caixa-total" },
        h("span", { class: "total-rotulo" }, rotuloTotal),
        h("span", { class: "caixa-total-valor" }, formatBRL(resumo.totalCentavos)),
        h("span", { class: "texto-suave" }, resumo.quantidade === 1 ? "1 atendimento pago" : `${resumo.quantidade} atendimentos pagos`),
      ),
      h("ul", { class: "caixa-formas" },
        h("li", {}, h("span", {}, "Pix"), h("strong", {}, formatBRL(resumo.porForma.pix))),
        h("li", {}, h("span", {}, "Dinheiro"), h("strong", {}, formatBRL(resumo.porForma.dinheiro))),
        h("li", {}, h("span", {}, "Cartão"), h("strong", {}, formatBRL(resumo.porForma.cartao))),
      ),
    ),
    modo === "hoje" ? "" : secaoRanking(rankingClientes(lista, inicio, fim), porId, modo),
    h("section", {},
      h("h2", { class: "bloco-titulo" }, aReceber.length
        ? `A receber: ${formatBRL(aReceber.reduce((s, a) => s + a.valorCentavos, 0))}`
        : "A receber"),
      aReceber.length
        ? h("ul", { class: "lista" }, aReceber.map((a) => h("li", {}, h("div", { class: "lista-item" },
          h("button", { type: "button", class: "lista-item-texto botao-texto", onclick: () => abrirDetalheAtendimento(a.id, atualizarTela) },
            h("span", { class: "lista-item-titulo" }, porId.get(a.clienteId)?.nome || "Cliente excluída"),
            h("span", { class: "lista-item-sub" }, `${formatData(a.inicio)} · ${formatBRL(a.valorCentavos)}`)),
          h("button", { type: "button", class: "botao botao-whats botao-pequeno", onclick: () => cobrarNoWhatsApp(a, porId.get(a.clienteId), config) }, "Cobrar"),
        ))))
        : h("p", { class: "texto-suave" }, "Nada pendente. Todos os atendimentos feitos já foram pagos."),
    ),
  );
}

function secaoRanking(ranking, porId, modo) {
  const titulo = modo === "ano" ? "Clientes que mais vieram no ano" : "Clientes que mais vieram no mês";
  if (!ranking.length) {
    return h("section", { class: "secao-ranking" },
      h("h2", { class: "bloco-titulo" }, titulo),
      h("p", { class: "texto-suave" }, "Nenhum atendimento feito neste período."));
  }
  return h("section", { class: "secao-ranking" },
    h("h2", { class: "bloco-titulo" }, titulo),
    h("ol", { class: "lista ranking" }, ranking.slice(0, TAMANHO_RANKING).map((r, i) => {
      const cliente = porId.get(r.clienteId);
      const conteudo = [
        h("span", { class: "ranking-posicao", "aria-hidden": "true" }, String(i + 1)),
        h("span", { class: "lista-item-texto" },
          h("span", { class: "lista-item-titulo" }, cliente?.nome || "Cliente excluída"),
          h("span", { class: "lista-item-sub" }, r.vezes === 1 ? "1 vez" : `${r.vezes} vezes`)),
        h("span", { class: "lista-item-lado" }, formatBRL(r.totalCentavos)),
      ];
      return h("li", {}, cliente
        ? h("a", { href: `#/clientes/${cliente.id}`, class: "lista-item" }, conteudo)
        : h("div", { class: "lista-item" }, conteudo));
    })));
}
