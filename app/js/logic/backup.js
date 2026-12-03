// Formato do arquivo de backup e validação antes de importar.
import { completarConfig, DIAS_LEMBRETE_BACKUP } from "./defaults.js";

export const VERSAO_BACKUP = 1;
const ERRO_INVALIDO = "Esse arquivo não é um backup válido.";
const ERRO_VERSAO = "Esse backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.";
const STATUS = ["marcado", "feito", "faltou", "cancelado"];

export function montarBackup({ clientes, atendimentos, config }, agoraISO) {
  return { app: "minhas-unhas", versao: VERSAO_BACKUP, exportadoEm: agoraISO, clientes, atendimentos, config };
}

export function nomeArquivoBackup(dia) {
  return `backup-unhas-${dia}.json`;
}

const texto = (v) => typeof v === "string";

function clienteValida(c) {
  return c && texto(c.id) && texto(c.nome);
}

function atendimentoValido(a) {
  return a && texto(a.id) && texto(a.clienteId) && texto(a.inicio)
    && Number.isInteger(a.valorCentavos) && Number(a.duracaoMin) > 0
    && STATUS.includes(a.status) && typeof a.mao === "boolean" && typeof a.pe === "boolean";
}

export function lerBackup(conteudo) {
  let obj;
  try {
    obj = JSON.parse(conteudo);
  } catch {
    return { ok: false, erro: ERRO_INVALIDO };
  }
  if (!obj || typeof obj !== "object" || obj.app !== "minhas-unhas" || !Number.isInteger(obj.versao)) {
    return { ok: false, erro: ERRO_INVALIDO };
  }
  if (obj.versao > VERSAO_BACKUP) return { ok: false, erro: ERRO_VERSAO };
  if (!Array.isArray(obj.clientes) || !Array.isArray(obj.atendimentos)
    || !obj.clientes.every(clienteValida) || !obj.atendimentos.every(atendimentoValido)) {
    return { ok: false, erro: ERRO_INVALIDO };
  }
  const config = completarConfig(obj.config);
  if (typeof obj.exportadoEm === "string" && (!config.ultimoBackupEm || obj.exportadoEm > config.ultimoBackupEm)) {
    config.ultimoBackupEm = obj.exportadoEm;
  }
  return {
    ok: true,
    dados: { clientes: obj.clientes, atendimentos: obj.atendimentos, config },
    resumo: { clientes: obj.clientes.length, atendimentos: obj.atendimentos.length, exportadoEm: obj.exportadoEm ?? null },
  };
}

export function precisaLembrarBackup(ultimoBackupEm, agoraISO) {
  if (!ultimoBackupEm) return true;
  return Date.parse(agoraISO) - Date.parse(ultimoBackupEm) > DIAS_LEMBRETE_BACKUP * 86400000;
}
