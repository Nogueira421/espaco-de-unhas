// Cálculos da agenda: dia, semana, totais e horários que se sobrepõem.
import { diaDe, somarDias, minutosDoDia } from "./format.js";

export const porInicio = (a, b) => a.inicio.localeCompare(b.inicio);

export function atendimentosDoDia(lista, dia) {
  return lista.filter((a) => diaDe(a.inicio) === dia).sort(porInicio);
}

export function semanaDe(dia) {
  const [a, m, d] = dia.split("-").map(Number);
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0 = domingo
  const segunda = somarDias(dia, -((diaSemana + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => somarDias(segunda, i));
}

export function contaComoRecebido(a) {
  return a.pago === true && a.status !== "cancelado";
}

export function totaisDoDia(lista, dia) {
  let previstoCentavos = 0;
  let recebidoCentavos = 0;
  for (const a of atendimentosDoDia(lista, dia)) {
    if (a.status === "marcado" || a.status === "feito") previstoCentavos += a.valorCentavos;
    if (contaComoRecebido(a)) recebidoCentavos += a.valorCentavos;
  }
  return { previstoCentavos, recebidoCentavos };
}

export function conflitos(novo, lista) {
  const dia = diaDe(novo.inicio);
  const ini = minutosDoDia(novo.inicio);
  const fim = ini + Number(novo.duracaoMin);
  return lista.filter((a) => {
    if (a.id === novo.id || a.status === "cancelado" || diaDe(a.inicio) !== dia) return false;
    const aIni = minutosDoDia(a.inicio);
    return aIni < fim && ini < aIni + Number(a.duracaoMin);
  });
}
