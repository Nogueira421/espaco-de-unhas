// Busca e resumo de clientes.
import { semAcento, diaDe } from "./format.js";
import { contaComoRecebido } from "./agenda.js";

export function filtrarClientes(lista, termo) {
  const t = semAcento(termo).trim();
  if (!t) return lista;
  const digitos = t.replace(/\D/g, "");
  return lista.filter((c) =>
    semAcento(c.nome).includes(t)
    || (digitos.length >= 3 && (c.telefone || "").replace(/\D/g, "").includes(digitos)));
}

export function contarFaltas(atendimentos) {
  return atendimentos.filter((a) => a.status === "faltou").length;
}

export function resumoCliente(atendimentos) {
  let totalCentavos = 0;
  let ultimaVisita = null;
  for (const a of atendimentos) {
    if (contaComoRecebido(a)) totalCentavos += a.valorCentavos;
    if (a.status === "feito" && (!ultimaVisita || diaDe(a.inicio) > ultimaVisita)) ultimaVisita = diaDe(a.inicio);
  }
  return { totalCentavos, ultimaVisita };
}
