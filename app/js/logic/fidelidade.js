// Cartão fidelidade: a cada N atendimentos feitos, a cliente ganha um prêmio.

export function progressoFidelidade(atendimentos, cliente, fidelidade) {
  if (!fidelidade?.ativa) return null;
  const feitos = atendimentos.filter((a) => a.status === "feito").length;
  const usados = Number.isInteger(cliente?.fidelidadeResgates) ? cliente.fidelidadeResgates : 0;
  const atual = Math.max(0, feitos - usados * fidelidade.meta);
  return { atual, meta: fidelidade.meta, ganhou: atual >= fidelidade.meta };
}
