// Valores padrão do app (ver design §6 e plano, Global Constraints).

export const CONFIG_PADRAO = Object.freeze({
  diasClienteSumida: 30,
  mensagens: Object.freeze({
    confirmacao: "Oi {nome}! Confirmando seu horário de {servico} em {data} às {hora}. 💅",
    lembrete: "Oi {nome}! Passando para lembrar do seu horário de {servico} amanhã, {data}, às {hora}. 💅",
    sumida: "Oi {nome}! Faz um tempinho que não te vejo. Bora marcar suas unhas? 💅",
    cobranca: "Oi {nome}! Segue a chave Pix do atendimento de {data} ({valor}): {pix} 💅",
    retorno: "Oi {nome}! Já está na hora de fazer {servico} de novo. Bora marcar? 💅",
    aniversario: "Feliz aniversário, {nome}! 🎉 Que seu dia seja lindo. Um beijo! 💅",
    fidelidade: "Oi {nome}! Você completou {meta} atendimentos comigo e ganhou {premio}! 🎁 Bora marcar?",
    vaga: "Oi {nome}! Abriu uma vaga: {data} às {hora}. Quer esse horário? 💅",
  }),
  tabelaPrecos: Object.freeze({
    soMao: Object.freeze({ precoCentavos: 3500, duracaoMin: 45 }),
    soPe: Object.freeze({ precoCentavos: 4000, duracaoMin: 50 }),
    maoEPe: Object.freeze({ precoCentavos: 6500, duracaoMin: 90 }),
  }),
  extras: Object.freeze([
    Object.freeze({ id: "gel", nome: "Esmaltação em gel", precoCentavos: 2000, duracaoMin: 15, diasManutencao: 21 }),
    Object.freeze({ id: "alongamento", nome: "Alongamento", precoCentavos: 8000, duracaoMin: 60, diasManutencao: 21 }),
    Object.freeze({ id: "blindagem", nome: "Blindagem", precoCentavos: 2000, duracaoMin: 15, diasManutencao: 0 }),
    Object.freeze({ id: "decoracao", nome: "Decoração", precoCentavos: 1000, duracaoMin: 10, diasManutencao: 0 }),
  ]),
  chavePix: "",
  metaMensalCentavos: 0,
  diasRetorno: 21,
  fidelidade: Object.freeze({ ativa: false, meta: 10, premio: "1 mão grátis" }),
  // Dias da semana: 0 = domingo ... 6 = sábado.
  horarioTrabalho: Object.freeze({ dias: Object.freeze([2, 3, 4, 5, 6]), inicio: "09:00", fim: "18:00", intervaloMin: 60 }),
  precosConfirmados: false,
  ultimoBackupEm: null,
  tema: "auto",
});

export const TEMAS = ["auto", "claro", "escuro"];

export const DIAS_LEMBRETE_BACKUP = 7;

const inteiroPositivo = (v) => Number.isInteger(v) && v > 0;
const inteiroNaoNegativo = (v) => Number.isInteger(v) && v >= 0;
const HORA = /^([01]d|2[0-3]):[0-5]d$/;

function extraValido(e) {
  return e && typeof e.id === "string" && typeof e.nome === "string" && e.nome.trim()
    && inteiroNaoNegativo(e.precoCentavos) && inteiroNaoNegativo(e.duracaoMin) && inteiroNaoNegativo(e.diasManutencao ?? 0);
}

function completarFidelidade(f) {
  const p = CONFIG_PADRAO.fidelidade;
  const s = f && typeof f === "object" ? f : {};
  return {
    ativa: typeof s.ativa === "boolean" ? s.ativa : p.ativa,
    meta: inteiroPositivo(s.meta) ? s.meta : p.meta,
    premio: typeof s.premio === "string" && s.premio.trim() ? s.premio : p.premio,
  };
}

function completarHorario(h) {
  const p = CONFIG_PADRAO.horarioTrabalho;
  const s = h && typeof h === "object" ? h : {};
  const dias = Array.isArray(s.dias) && s.dias.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) ? [...new Set(s.dias)].sort() : [...p.dias];
  const inicio = HORA.test(s.inicio) ? s.inicio : p.inicio;
  const fim = HORA.test(s.fim) && s.fim > inicio ? s.fim : p.fim;
  return { dias, inicio, fim: fim > inicio ? fim : p.fim, intervaloMin: inteiroPositivo(s.intervaloMin) ? s.intervaloMin : p.intervaloMin };
}

// Junta uma config salva (possivelmente antiga ou incompleta) com o padrão.
export function completarConfig(salva) {
  const s = salva && typeof salva === "object" ? salva : {};
  const p = CONFIG_PADRAO;
  const tabela = (chave) => ({ ...p.tabelaPrecos[chave], ...(s.tabelaPrecos?.[chave] || {}) });
  return {
    diasClienteSumida: Number.isFinite(s.diasClienteSumida) ? s.diasClienteSumida : p.diasClienteSumida,
    mensagens: { ...p.mensagens, ...(s.mensagens || {}) },
    tabelaPrecos: { soMao: tabela("soMao"), soPe: tabela("soPe"), maoEPe: tabela("maoEPe") },
    extras: Array.isArray(s.extras) && s.extras.every(extraValido)
      ? s.extras.map((e) => ({ ...e, diasManutencao: e.diasManutencao ?? 0 }))
      : p.extras.map((e) => ({ ...e })),
    chavePix: typeof s.chavePix === "string" ? s.chavePix : p.chavePix,
    metaMensalCentavos: inteiroNaoNegativo(s.metaMensalCentavos) ? s.metaMensalCentavos : p.metaMensalCentavos,
    diasRetorno: inteiroPositivo(s.diasRetorno) ? s.diasRetorno : p.diasRetorno,
    fidelidade: completarFidelidade(s.fidelidade),
    horarioTrabalho: completarHorario(s.horarioTrabalho),
    precosConfirmados: typeof s.precosConfirmados === "boolean" ? s.precosConfirmados : p.precosConfirmados,
    ultimoBackupEm: s.ultimoBackupEm ?? null,
    tema: TEMAS.includes(s.tema) ? s.tema : p.tema,
  };
}
