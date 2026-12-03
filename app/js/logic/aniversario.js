// Aniversários das clientes, guardados como "MM-DD" (sem o ano).
const DIAS_NO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function aniversarioValido(texto) {
  const m = /^(\d{2})-(\d{2})$/.exec(texto || "");
  if (!m) return false;
  const mes = Number(m[1]);
  const dia = Number(m[2]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= DIAS_NO_MES[mes - 1];
}

export function ehAniversarioHoje(cliente, hoje) {
  return aniversarioValido(cliente.aniversario) && cliente.aniversario === hoje.slice(5, 10);
}

export function aniversariantesDoMes(clientes, hoje) {
  const mes = hoje.slice(5, 7);
  return clientes
    .filter((c) => aniversarioValido(c.aniversario) && c.aniversario.slice(0, 2) === mes)
    .sort((a, b) => a.aniversario.localeCompare(b.aniversario));
}
