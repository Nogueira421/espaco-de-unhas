// Formatação de dinheiro e datas (pt-BR). Dinheiro sempre em centavos inteiros.
// Datas são textos locais "AAAA-MM-DD" / "AAAA-MM-DDTHH:mm", sem fuso.

export function formatBRL(centavos) {
  const negativo = centavos < 0;
  const abs = Math.abs(Math.round(centavos));
  const reais = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const cent = String(abs % 100).padStart(2, "0");
  return `${negativo ? "-" : ""}R$ ${reais},${cent}`;
}

export function parseBRL(texto) {
  if (typeof texto !== "string") return null;
  const limpo = texto.replace(/R\$/i, "").replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(limpo)) return null;
  const [inteiro, frac = ""] = limpo.replace(/\./g, "").split(",");
  return Number(inteiro) * 100 + Number(frac.padEnd(2, "0"));
}

export function formatData(dia) {
  const [a, m, d] = dia.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

export function formatHora(inicio) {
  return inicio.slice(11, 16);
}

export function diaDe(inicio) {
  return inicio.slice(0, 10);
}

const dois = (n) => String(n).padStart(2, "0");

export function hojeISO(agora = new Date()) {
  return `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
}

export function agoraLocal(agora = new Date()) {
  return `${hojeISO(agora)}T${dois(agora.getHours())}:${dois(agora.getMinutes())}`;
}

function paraUTC(dia) {
  const [a, m, d] = dia.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}

export function somarDias(dia, n) {
  const t = new Date(paraUTC(dia) + n * 86400000);
  return `${t.getUTCFullYear()}-${dois(t.getUTCMonth() + 1)}-${dois(t.getUTCDate())}`;
}

export function diasEntre(diaA, diaB) {
  return Math.round((paraUTC(diaB) - paraUTC(diaA)) / 86400000);
}

export function minutosDoDia(inicio) {
  return Number(inicio.slice(11, 13)) * 60 + Number(inicio.slice(14, 16));
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho",
  "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS_SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function nomeMes(ano, mes) {
  return `${MESES[mes - 1]} de ${ano}`;
}

export function diaDaSemana(dia) {
  return DIAS_SEMANA[new Date(paraUTC(dia)).getUTCDay()];
}

export function semAcento(texto) {
  return (texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
