import { test } from "node:test";
import assert from "node:assert/strict";
import { montarBackup, nomeArquivoBackup, lerBackup, precisaLembrarBackup } from "../app/js/logic/backup.js";
import { CONFIG_PADRAO, completarConfig } from "../app/js/logic/defaults.js";

const dados = {
  clientes: [{ id: "c1", nome: "Ana", telefone: "11987654321", observacoes: "", criadoEm: "2026-12-01T10:00:00.000Z" }],
  atendimentos: [
    { id: "a1", clienteId: "c1", mao: true, pe: false, inicio: "2026-12-03T09:00", duracaoMin: 45, valorCentavos: 3500, status: "feito", pago: true, formaPagamento: "pix", observacao: "" },
    { id: "a2", clienteId: "c1", mao: true, pe: true, inicio: "2026-12-10T09:00", duracaoMin: 90, valorCentavos: 6500, status: "marcado", pago: false, formaPagamento: "pix", observacao: "" },
  ],
  config: completarConfig({ ...CONFIG_PADRAO, precosConfirmados: true }),
  espera: [{ id: "e1", clienteId: "c1", observacao: "", criadoEm: "2026-12-01T10:00:00.000Z" }],
  bloqueios: [{ id: "b1", inicio: "2026-12-05T12:00", fim: "2026-12-05T13:00", motivo: "Almoço" }],
  fotos: [{ id: "f1", clienteId: "c1", imagem: "data:image/jpeg;base64,AAAA", criadoEm: "2026-12-01T10:00:00.000Z" }],
  gastos: [{ id: "g1", data: "2026-12-02", descricao: "Esmaltes", valorCentavos: 8990 }],
};
const ERRO = "Esse arquivo não é um backup válido.";

test("ida e volta preserva os dados", () => {
  const b = montarBackup(dados, "2026-12-03T12:00:00.000Z");
  assert.equal(b.app, "minhas-unhas");
  assert.equal(b.versao, 2);
  const r = lerBackup(JSON.stringify(b));
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados, { ...dados, config: { ...dados.config, ultimoBackupEm: "2026-12-03T12:00:00.000Z" } });
  assert.deepEqual(r.resumo, { clientes: 1, atendimentos: 2, exportadoEm: "2026-12-03T12:00:00.000Z" });
});

test("nome do arquivo", () => {
  assert.equal(nomeArquivoBackup("2026-12-03"), "backup-unhas-2026-12-03.json");
});

test("JSON corrompido é recusado", () => {
  assert.deepEqual(lerBackup("{"), { ok: false, erro: ERRO });
  assert.deepEqual(lerBackup(""), { ok: false, erro: ERRO });
});

test("outro JSON qualquer é recusado", () => {
  assert.deepEqual(lerBackup(JSON.stringify({ a: 1 })), { ok: false, erro: ERRO });
  assert.deepEqual(lerBackup("null"), { ok: false, erro: ERRO });
  assert.deepEqual(lerBackup(JSON.stringify({ app: "minhas-unhas", versao: 1, clientes: [] })), { ok: false, erro: ERRO });
});

test("listas com itens quebrados são recusadas", () => {
  const b = structuredClone(montarBackup(dados, "2026-12-03T12:00:00.000Z"));
  b.atendimentos.push({ id: "x" });
  assert.deepEqual(lerBackup(JSON.stringify(b)), { ok: false, erro: ERRO });
});

test("versão mais nova é recusada com mensagem própria", () => {
  const b = { ...montarBackup(dados, "2026-12-03T12:00:00.000Z"), versao: 3 };
  assert.deepEqual(lerBackup(JSON.stringify(b)), {
    ok: false, erro: "Esse backup foi feito por uma versão mais nova do app. Atualize o app e tente de novo.",
  });
});

test("config ausente ou incompleta é completada com o padrão", () => {
  const b = montarBackup(dados, "2026-12-03T12:00:00.000Z");
  delete b.config;
  assert.deepEqual(lerBackup(JSON.stringify(b)).dados.config, { ...completarConfig({}), ultimoBackupEm: "2026-12-03T12:00:00.000Z" });
  b.config = { diasClienteSumida: 45 };
  const c = lerBackup(JSON.stringify(b)).dados.config;
  assert.equal(c.diasClienteSumida, 45);
  assert.equal(c.tabelaPrecos.maoEPe.precoCentavos, 6500);
});

test("lembrete de backup depois de 7 dias", () => {
  const agora = "2026-12-10T12:00:00.000Z";
  assert.equal(precisaLembrarBackup(null, agora), true);
  assert.equal(precisaLembrarBackup("2026-12-04T12:00:00.000Z", agora), false);
  assert.equal(precisaLembrarBackup("2026-12-02T12:00:00.000Z", agora), true);
});

test("restaurar conta o próprio backup como o último backup feito", () => {
  const b = montarBackup({ ...dados, config: { ...dados.config, ultimoBackupEm: null } }, "2026-12-03T12:00:00.000Z");
  assert.equal(lerBackup(JSON.stringify(b)).dados.config.ultimoBackupEm, "2026-12-03T12:00:00.000Z");
});

test("backup da versão 1 (sem as listas novas) ainda abre, com as listas vazias", () => {
  const b = { app: "minhas-unhas", versao: 1, exportadoEm: "2026-12-03T12:00:00.000Z", clientes: dados.clientes, atendimentos: dados.atendimentos, config: dados.config };
  const r = lerBackup(JSON.stringify(b));
  assert.equal(r.ok, true);
  assert.deepEqual([r.dados.espera, r.dados.bloqueios, r.dados.fotos, r.dados.gastos], [[], [], [], []]);
});

test("gasto quebrado no backup é recusado", () => {
  const b = structuredClone(montarBackup(dados, "2026-12-03T12:00:00.000Z"));
  b.gastos.push({ id: "g2", descricao: "sem valor" });
  assert.deepEqual(lerBackup(JSON.stringify(b)), { ok: false, erro: ERRO });
});
