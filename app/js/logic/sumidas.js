// Clientes que não voltam há mais de N dias e não têm horário futuro marcado.
import { diaDe, diasEntre } from "./format.js";

export function clientesSumidas(clientes, atendimentos, agora, dias) {
  const ultimaFeita = new Map();
  const temFuturo = new Set();
  for (const a of atendimentos) {
    if (a.status === "feito") {
      const dia = diaDe(a.inicio);
      if (!ultimaFeita.has(a.clienteId) || dia > ultimaFeita.get(a.clienteId)) ultimaFeita.set(a.clienteId, dia);
    } else if (a.status === "marcado" && a.inicio >= agora) {
      temFuturo.add(a.clienteId);
    }
  }
  const hoje = diaDe(agora);
  const resultado = [];
  for (const cliente of clientes) {
    const ultimaVisita = ultimaFeita.get(cliente.id);
    if (!ultimaVisita || temFuturo.has(cliente.id)) continue;
    const diasSemVir = diasEntre(ultimaVisita, hoje);
    if (diasSemVir > dias) resultado.push({ cliente, ultimaVisita, diasSemVir });
  }
  return resultado.sort((a, b) => b.diasSemVir - a.diasSemVir);
}
