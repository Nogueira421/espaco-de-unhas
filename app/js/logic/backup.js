// Formato do arquivo de backup e validação antes de importar.
import { completarConfig, DIAS_LEMBRETE_BACKUP } from "./defaults.js";

export const VERSAO_BACKUP = 2; // 2: lista de espera, bloqueios, fotos e gastos
const ERRO_INVALIDO = "Esse arquivo não é um backup válido.";
const ERRO_VERSAO = "Esse backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.";
const STATUS = ["marcado", "feito", "faltou", "cancelado"];

export function montarBackup({ clientes, atendimentos, config, espera = [], bloqueios = [], fotos = [], gastos = [] }, agoraISO) {
  return { app: "minhas-unhas", versao: VERSAO_BACKUP, exportadoEm: agoraISO, clientes, atendimentos, config, espera, bloqueios, fotos, gastos };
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

const VALIDA_LISTA = {
  espera: (e) => e && texto(e.id) && texto(e.clienteId),
  bloqueios: (b) => b && texto(b.id) && texto(b.inicio) && texto(b.fim),
  fotos: (f) => f && texto(f.id) && texto(f.clienteId) && texto(f.imagem),
  gastos: (g) => g && texto(g.id) && texto(g.data) && Number.isInteger(g.valorCentavos),
};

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
  const listas = {};
  for (const [nome, valida] of Object.entries(VALIDA_LISTA)) {
    const lista = obj[nome] ?? [];
    if (!Array.isArray(lista) || !lista.every(valida)) return { ok: false, erro: ERRO_INVALIDO };
    listas[nome] = lista;
  }
  const config = completarConfig(obj.config);
  if (typeof obj.exportadoEm === "string" && (!config.ultimoBackupEm || obj.exportadoEm > config.ultimoBackupEm)) {
    config.ultimoBackupEm = obj.exportadoEm;
  }
  return {
    ok: true,
    dados: { clientes: obj.clientes, atendimentos: obj.atendimentos, config, ...listas },
    resumo: { clientes: obj.clientes.length, atendimentos: obj.atendimentos.length, exportadoEm: obj.exportadoEm ?? null },
  };
}

export function precisaLembrarBackup(ultimoBackupEm, agoraISO) {
  if (!ultimoBackupEm) return true;
  return Date.parse(agoraISO) - Date.parse(ultimoBackupEm) > DIAS_LEMBRETE_BACKUP * 86400000;
}
