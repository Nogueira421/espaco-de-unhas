// Manda horários para o app de Calendário do celular, que avisa sozinho antes de cada um.
import { h, toast } from "./ui.js";
import { gerarICS } from "./logic/calendario.js";
import { descreverServico } from "./logic/precos.js";
import { formatBRL } from "./logic/format.js";

const ehIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function eventoDoAtendimento(a, cliente) {
  const servico = descreverServico(a);
  return {
    uid: a.id,
    inicio: a.inicio,
    duracaoMin: a.duracaoMin,
    titulo: `Unhas: ${cliente?.nome || "cliente"}`,
    descricao: [`${servico[0].toUpperCase()}${servico.slice(1)}, ${formatBRL(a.valorCentavos)}`, cliente?.telefone ? `Tel.: ${cliente.telefone}` : "", a.observacao || ""].filter(Boolean).join("\n"),
  };
}

export function porNoCalendario(atendimentos, porId) {
  if (!atendimentos.length) {
    toast("Nenhum horário marcado para pôr no calendário.");
    return;
  }
  const ics = gerarICS(atendimentos.map((a) => eventoDoAtendimento(a, porId.get(a.clienteId))), new Date().toISOString());
  const arquivo = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(arquivo);
  // iPhone: abrir o arquivo mostra "Adicionar ao Calendário". Android: baixa e o Calendário abre o arquivo.
  const a = h("a", ehIOS() ? { href: url } : { href: url, download: atendimentos.length === 1 ? "horario-unhas.ics" : "horarios-unhas.ics" });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  if (!ehIOS()) toast("Abra o arquivo baixado para pôr no Calendário.");
}
