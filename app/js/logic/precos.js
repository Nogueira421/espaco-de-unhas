// Tabela de preços mão / pé / mão + pé e validação do atendimento.

// Preço e duração: o da tabela (mão / pé / mão + pé) mais os extras escolhidos.
export function precoPara({ mao, pe, extras = [] }, tabelaPrecos, extrasConfig = []) {
  const item = mao && pe ? tabelaPrecos.maoEPe : mao ? tabelaPrecos.soMao : pe ? tabelaPrecos.soPe : null;
  if (!item) return null;
  let valorCentavos = item.precoCentavos;
  let duracaoMin = item.duracaoMin;
  for (const { id } of extras) {
    const extra = extrasConfig.find((e) => e.id === id);
    if (!extra) continue;
    valorCentavos += extra.precoCentavos;
    duracaoMin += extra.duracaoMin;
  }
  return { valorCentavos, duracaoMin };
}

const juntarComE = (itens) => itens.length < 2 ? itens.join("") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;

export function descreverServico({ mao, pe, extras = [] }) {
  const base = mao && pe ? "mão e pé" : mao ? "mão" : pe ? "pé" : "";
  const nomes = extras.map((e) => (e.nome || "").toLowerCase()).filter(Boolean);
  return nomes.length ? `${base} + ${juntarComE(nomes)}` : base;
}

export function validarAtendimento(a) {
  const erros = [];
  if (!a.clienteId) erros.push("Escolha a cliente.");
  if (!a.mao && !a.pe) erros.push("Escolha mão, pé ou os dois.");
  if (!a.inicio || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(a.inicio)) erros.push("Escolha a data e a hora.");
  if (!Number.isInteger(a.valorCentavos)) erros.push("Digite um valor válido.");
  else if (a.valorCentavos < 0) erros.push("O valor não pode ser negativo.");
  if (!(Number(a.duracaoMin) > 0)) erros.push("A duração precisa ser maior que zero.");
  return erros;
}
