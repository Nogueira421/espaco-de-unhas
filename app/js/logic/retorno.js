// Hora de voltar: clientes que passaram do prazo de retorno (ou da manutenção de um extra,
// como o alongamento), ainda não são "sumidas" e não têm horário marcado.
import { diaDe, diasEntre } from "./format.js";

function prazoDoAtendimento(a, config) {
  const prazos = (a.extras || [])
    .map((x) => config.extras.find((e) => e.id === x.id)?.diasManutencao || 0)
    .filter((d) => d > 0);
  return prazos.length ? Math.min(...prazos) : config.diasRetorno;
}

export function clientesParaRetorno(clientes, atendimentos, agora, config) {
  const ultimo = new Map();
  const temFuturo = new Set();
  for (const a of atendimentos) {
    if (a.status === "feito") {
      const atual = ultimo.get(a.clienteId);
      if (!atual || a.inicio > atual.inicio) ultimo.set(a.clienteId, a);
    } else if (a.status === "marcado" && a.inicio >= agora) {
      temFuturo.add(a.clienteId);
    }
  }
  const hoje = diaDe(agora);
  const resultado = [];
  for (const cliente of clientes) {
    const u = ultimo.get(cliente.id);
    if (!u || temFuturo.has(cliente.id)) continue;
    const diasSemVir = diasEntre(diaDe(u.inicio), hoje);
    const prazo = prazoDoAtendimento(u, config);
    if (diasSemVir >= prazo && diasSemVir <= config.diasClienteSumida) resultado.push({ cliente, ultimo: u, diasSemVir, prazo });
  }
  return resultado.sort((a, b) => b.diasSemVir - a.diasSemVir);
}
