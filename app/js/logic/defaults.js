// Valores padrão do app (ver design §6 e plano, Global Constraints).

export const CONFIG_PADRAO = Object.freeze({
  diasClienteSumida: 30,
  mensagens: Object.freeze({
    confirmacao: "Oi {nome}! Confirmando seu horário de {servico} em {data} às {hora}. 💅",
    lembrete: "Oi {nome}! Passando para lembrar do seu horário de {servico} amanhã, {data}, às {hora}. 💅",
    sumida: "Oi {nome}! Faz um tempinho que não te vejo. Bora marcar suas unhas? 💅",
  }),
  tabelaPrecos: Object.freeze({
    soMao: Object.freeze({ precoCentavos: 3500, duracaoMin: 45 }),
    soPe: Object.freeze({ precoCentavos: 4000, duracaoMin: 50 }),
    maoEPe: Object.freeze({ precoCentavos: 6500, duracaoMin: 90 }),
  }),
  precosConfirmados: false,
  ultimoBackupEm: null,
  tema: "auto",
});

export const TEMAS = ["auto", "claro", "escuro"];

export const DIAS_LEMBRETE_BACKUP = 7;

// Junta uma config salva (possivelmente antiga ou incompleta) com o padrão.
export function completarConfig(salva) {
  const s = salva && typeof salva === "object" ? salva : {};
  const p = CONFIG_PADRAO;
  const tabela = (chave) => ({ ...p.tabelaPrecos[chave], ...(s.tabelaPrecos?.[chave] || {}) });
  return {
    diasClienteSumida: Number.isFinite(s.diasClienteSumida) ? s.diasClienteSumida : p.diasClienteSumida,
    mensagens: { ...p.mensagens, ...(s.mensagens || {}) },
    tabelaPrecos: { soMao: tabela("soMao"), soPe: tabela("soPe"), maoEPe: tabela("maoEPe") },
    precosConfirmados: typeof s.precosConfirmados === "boolean" ? s.precosConfirmados : p.precosConfirmados,
    ultimoBackupEm: s.ultimoBackupEm ?? null,
    tema: TEMAS.includes(s.tema) ? s.tema : p.tema,
  };
}
