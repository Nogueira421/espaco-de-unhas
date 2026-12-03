// Um horário na lista: a "unha" com a hora, a cliente, o serviço e o valor.
import { h } from "../ui.js";
import { formatBRL, formatHora, formatData } from "../logic/format.js";
import { descreverServico } from "../logic/precos.js";

const ROTULO_STATUS = { marcado: "Marcado", feito: "Feito", faltou: "Faltou", cancelado: "Cancelado" };

export function itemHorario(a, cliente, aoTocar, { mostrarData = false } = {}) {
  const nome = cliente?.nome || "Cliente excluída";
  const servico = descreverServico(a);
  const pagamento = a.pago
    ? h("span", { class: "horario-pago" }, "Pago")
    : a.status === "feito" ? h("span", { class: "horario-pendente" }, "A receber") : null;
  return h("li", {},
    h("button", {
      type: "button", class: `horario status-${a.status}`, onclick: aoTocar,
      "aria-label": `${formatHora(a.inicio)}, ${nome}, ${servico}, ${formatBRL(a.valorCentavos)}, ${ROTULO_STATUS[a.status]}`,
    },
      h("span", { class: "unha", "aria-hidden": "true" }, formatHora(a.inicio)),
      h("span", { class: "horario-info" },
        h("span", { class: "horario-nome" }, mostrarData ? `${formatData(a.inicio)}` : nome),
        h("span", { class: "horario-detalhe" }, `${servico[0].toUpperCase()}${servico.slice(1)} · ${ROTULO_STATUS[a.status]}`),
      ),
      h("span", { class: "horario-valor" }, formatBRL(a.valorCentavos), pagamento),
    ),
  );
}
