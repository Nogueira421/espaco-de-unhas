// Cálculos do caixa: quanto entrou no período e o que está pendente.
import { diaDe } from "./format.js";
import { contaComoRecebido, porInicio } from "./agenda.js";

export function intervaloDoMes(ano, mes) {
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const m = String(mes).padStart(2, "0");
  return [`${ano}-${m}-01`, `${ano}-${m}-${String(ultimo).padStart(2, "0")}`];
}

export function resumoCaixa(lista, diaInicio, diaFim) {
  const porForma = { pix: 0, dinheiro: 0, cartao: 0 };
  let totalCentavos = 0;
  let quantidade = 0;
  for (const a of lista) {
    const dia = diaDe(a.inicio);
    if (dia < diaInicio || dia > diaFim || !contaComoRecebido(a)) continue;
    totalCentavos += a.valorCentavos;
    quantidade += 1;
    const forma = a.formaPagamento in porForma ? a.formaPagamento : "pix";
    porForma[forma] += a.valorCentavos;
  }
  return { totalCentavos, quantidade, porForma };
}

export function pendentes(lista) {
  return lista.filter((a) => a.status === "feito" && !a.pago).sort(porInicio);
}
