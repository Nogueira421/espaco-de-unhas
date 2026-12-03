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

// Clientes que mais vieram no período: conta os atendimentos feitos; empate decide pelo valor.
export function rankingClientes(lista, diaInicio, diaFim) {
  const porCliente = new Map();
  for (const a of lista) {
    const dia = diaDe(a.inicio);
    if (a.status !== "feito" || dia < diaInicio || dia > diaFim) continue;
    const r = porCliente.get(a.clienteId) || { clienteId: a.clienteId, vezes: 0, totalCentavos: 0 };
    r.vezes += 1;
    r.totalCentavos += a.valorCentavos;
    porCliente.set(a.clienteId, r);
  }
  return [...porCliente.values()].sort((x, y) => y.vezes - x.vezes || y.totalCentavos - x.totalCentavos);
}

export function pendentes(lista) {
  return lista.filter((a) => a.status === "feito" && !a.pago).sort(porInicio);
}

export function totalGastos(gastos) {
  return gastos.reduce((soma, g) => soma + g.valorCentavos, 0);
}

// Meta do mês: quanto já foi recebido em relação à meta (sem meta, nada a mostrar).
export function progressoMeta(recebidoCentavos, metaCentavos) {
  if (!metaCentavos) return null;
  return {
    porcento: Math.min(100, Math.floor((recebidoCentavos / metaCentavos) * 100)),
    faltaCentavos: Math.max(0, metaCentavos - recebidoCentavos),
    bateu: recebidoCentavos >= metaCentavos,
  };
}
