// Tabela de preços mão / pé / mão + pé e validação do atendimento.

export function precoPara({ mao, pe }, tabelaPrecos) {
  const item = mao && pe ? tabelaPrecos.maoEPe : mao ? tabelaPrecos.soMao : pe ? tabelaPrecos.soPe : null;
  if (!item) return null;
  return { valorCentavos: item.precoCentavos, duracaoMin: item.duracaoMin };
}

export function descreverServico({ mao, pe }) {
  if (mao && pe) return "mão e pé";
  if (mao) return "mão";
  if (pe) return "pé";
  return "";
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
