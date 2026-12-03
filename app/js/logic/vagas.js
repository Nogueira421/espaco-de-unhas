// Vagas livres da semana (para divulgar) e bloqueios de agenda (folga, almoço, médico).
import { somarDias, formatData } from "./format.js";

const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// "AAAA-MM-DDTHH:mm" em minutos absolutos, para comparar horários de dias diferentes.
function minutos(local) {
  const [d, h] = local.split("T");
  const [a, m, dia] = d.split("-").map(Number);
  const [hh, mm] = h.split(":").map(Number);
  return Date.UTC(a, m - 1, dia) / 60000 + hh * 60 + mm;
}

const diaDaSemanaDe = (dia) => {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d)).getUTCDay();
};

const doisDigitos = (n) => String(n).padStart(2, "0");

function ocupados(atendimentos, bloqueios) {
  return [
    ...atendimentos.filter((a) => a.status === "marcado" || a.status === "feito")
      .map((a) => [minutos(a.inicio), minutos(a.inicio) + Number(a.duracaoMin)]),
    ...bloqueios.map((b) => [minutos(b.inicio), minutos(b.fim) + (b.fim.endsWith("23:59") ? 1 : 0)]),
  ];
}

export function vagasDaSemana({ hoje, agora, horario, atendimentos, bloqueios, dias = 7 }) {
  const intervalos = ocupados(atendimentos, bloqueios);
  const agoraMin = minutos(agora);
  const resultado = [];
  for (let i = 0; i < dias; i++) {
    const dia = somarDias(hoje, i);
    if (!horario.dias.includes(diaDaSemanaDe(dia))) continue;
    const fim = minutos(`${dia}T${horario.fim}`);
    const horas = [];
    for (let t = minutos(`${dia}T${horario.inicio}`); t + horario.intervaloMin <= fim; t += horario.intervaloMin) {
      if (t < agoraMin) continue;
      const fimVaga = t + horario.intervaloMin;
      if (intervalos.some(([ini, f]) => ini < fimVaga && t < f)) continue;
      const doDia = t - minutos(`${dia}T00:00`);
      horas.push(`${doisDigitos(Math.floor(doDia / 60))}:${doisDigitos(doDia % 60)}`);
    }
    if (horas.length) resultado.push({ dia, horas });
  }
  return resultado;
}

const horaCurta = (h) => (h.endsWith(":00") ? `${Number(h.slice(0, 2))}h` : `${Number(h.slice(0, 2))}h${h.slice(3)}`);

export function textoVagas(vagas) {
  if (!vagas.length) return "";
  const linhas = vagas.map((v) => `${DIAS_CURTOS[diaDaSemanaDe(v.dia)]} ${formatData(v.dia).slice(0, 5)}: ${v.horas.map(horaCurta).join(", ")}`);
  return ["Vagas da semana 💅", ...linhas, "Chama no WhatsApp para marcar!"].join("\n");
}

export function bloqueiosQueChocam(atendimento, bloqueios) {
  const ini = minutos(atendimento.inicio);
  const fim = ini + Number(atendimento.duracaoMin);
  return ocupados([], bloqueios).map((faixa, i) => [faixa, bloqueios[i]])
    .filter(([[bi, bf]]) => bi < fim && ini < bf).map(([, b]) => b);
}
