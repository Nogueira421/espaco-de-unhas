// Arquivo de calendário (.ics): o app de Calendário do celular guarda o horário
// e avisa sozinho (1 hora antes e na véspera), mesmo com este app fechado.

const ESCAPAR = (t) => String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const dois = (n) => String(n).padStart(2, "0");

// "AAAA-MM-DDTHH:mm" + minutos → "AAAAMMDDTHHmmss" no horário local (sem fuso: o celular usa o dele).
function horarioLocal(inicio, somarMin = 0) {
  const [d, h] = inicio.split("T");
  const [a, m, dia] = d.split("-").map(Number);
  const [hh, mm] = h.split(":").map(Number);
  const t = new Date(Date.UTC(a, m - 1, dia, hh, mm + somarMin));
  return `${t.getUTCFullYear()}${dois(t.getUTCMonth() + 1)}${dois(t.getUTCDate())}T${dois(t.getUTCHours())}${dois(t.getUTCMinutes())}00`;
}

const carimbo = (iso) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function gerarICS(eventos, agoraISO) {
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Minhas Unhas//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const e of eventos) {
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}@minhas-unhas`,
      `DTSTAMP:${carimbo(agoraISO)}`,
      `DTSTART:${horarioLocal(e.inicio)}`,
      `DTEND:${horarioLocal(e.inicio, Number(e.duracaoMin))}`,
      `SUMMARY:${ESCAPAR(e.titulo)}`,
      `DESCRIPTION:${ESCAPAR(e.descricao)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${ESCAPAR(e.titulo)}`, "TRIGGER:-PT1H", "END:VALARM",
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${ESCAPAR(e.titulo)}`, "TRIGGER:-P1D", "END:VALARM",
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n") + "\r\n";
}
