import "fake-indexeddb/auto";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as db from "../app/js/db.js";
import { completarConfig } from "../app/js/logic/defaults.js";

const novoAt = (clienteId, inicio, extra = {}) => ({
  clienteId, mao: true, pe: false, inicio, duracaoMin: 45, valorCentavos: 3500,
  status: "marcado", pago: false, formaPagamento: "pix", observacao: "", ...extra,
});

beforeEach(async () => {
  await db.substituirTudo({ clientes: [], atendimentos: [], config: completarConfig({}) });
});

test("salva e lista clientes, gerando id e data", async () => {
  const c = await db.salvarCliente({ nome: "Ana", telefone: "11987654321", observacoes: "" });
  assert.ok(c.id);
  assert.ok(c.criadoEm);
  assert.deepEqual((await db.listarClientes()).map((x) => x.nome), ["Ana"]);
  assert.equal((await db.obterCliente(c.id)).nome, "Ana");
  await db.salvarCliente({ ...c, nome: "Ana Souza" });
  assert.deepEqual((await db.listarClientes()).map((x) => x.nome), ["Ana Souza"]);
});

test("atendimentosEntre encontra o de 23:30 no dia certo", async () => {
  const c = await db.salvarCliente({ nome: "Ana" });
  await db.salvarAtendimento(novoAt(c.id, "2026-11-30T23:30"));
  await db.salvarAtendimento(novoAt(c.id, "2026-12-01T09:00"));
  assert.equal((await db.atendimentosEntre("2026-11-30", "2026-11-30")).length, 1);
  assert.equal((await db.atendimentosEntre("2026-11-01", "2026-12-31")).length, 2);
});

test("excluir cliente apaga os atendimentos dela e não deixa órfãos", async () => {
  const ana = await db.salvarCliente({ nome: "Ana" });
  const bia = await db.salvarCliente({ nome: "Bia" });
  await db.salvarAtendimento(novoAt(ana.id, "2026-12-01T09:00"));
  await db.salvarAtendimento(novoAt(ana.id, "2026-12-02T09:00"));
  await db.salvarAtendimento(novoAt(bia.id, "2026-12-02T10:00"));
  assert.equal(await db.contarAtendimentosDaCliente(ana.id), 2);
  await db.excluirCliente(ana.id);
  assert.equal(await db.obterCliente(ana.id), undefined);
  assert.deepEqual(await db.atendimentosDaCliente(ana.id), []);
  const todos = await db.listarAtendimentos();
  assert.deepEqual(todos.map((a) => a.clienteId), [bia.id]);
});

test("mudar a tabela de preços não muda horários já marcados", async () => {
  const c = await db.salvarCliente({ nome: "Ana" });
  const a = await db.salvarAtendimento(novoAt(c.id, "2026-12-01T09:00"));
  const cfg = await db.obterConfig();
  await db.salvarConfig({ tabelaPrecos: { ...cfg.tabelaPrecos, soMao: { precoCentavos: 4000, duracaoMin: 45 } } });
  assert.equal((await db.obterConfig()).tabelaPrecos.soMao.precoCentavos, 4000);
  assert.equal((await db.listarAtendimentos()).find((x) => x.id === a.id).valorCentavos, 3500);
});

test("config em banco vazio é o padrão e salvar é parcial", async () => {
  assert.deepEqual(await db.obterConfig(), completarConfig({}));
  await db.salvarConfig({ diasClienteSumida: 45 });
  const c = await db.obterConfig();
  assert.equal(c.diasClienteSumida, 45);
  assert.equal(c.mensagens.sumida, completarConfig({}).mensagens.sumida);
});

test("substituirTudo troca tudo", async () => {
  await db.salvarCliente({ nome: "Velha" });
  await db.substituirTudo({
    clientes: [{ id: "n1", nome: "Nova" }],
    atendimentos: [{ ...novoAt("n1", "2026-12-01T09:00"), id: "x1" }],
    config: completarConfig({ diasClienteSumida: 60 }),
  });
  assert.deepEqual((await db.listarClientes()).map((c) => c.nome), ["Nova"]);
  assert.equal((await db.listarAtendimentos()).length, 1);
  assert.equal((await db.obterConfig()).diasClienteSumida, 60);
  const tudo = await db.exportarTudo();
  assert.equal(tudo.clientes.length, 1);
  assert.equal(tudo.atendimentos.length, 1);
});

test("substituirTudo com dados inválidos não muda nada", async () => {
  await db.salvarCliente({ nome: "Fica" });
  await assert.rejects(db.substituirTudo({ clientes: null, atendimentos: [] }));
  assert.deepEqual((await db.listarClientes()).map((c) => c.nome), ["Fica"]);
});

test("se o sistema fechar a conexão do banco, o app reconecta sozinho", async () => {
  await db.salvarCliente({ nome: "Antes" });
  const banco = await db.abrirBanco();
  banco.close(); // simula o iPhone derrubando a conexão com o app em segundo plano
  await db.salvarCliente({ nome: "Depois" });
  assert.deepEqual((await db.listarClientes()).map((c) => c.nome), ["Antes", "Depois"]);
});

test("lista de espera, bloqueios, fotos e gastos ficam salvos e vão no backup", async () => {
  const ana = await db.salvarCliente({ nome: "Ana" });
  const e = await db.salvarItem("espera", { clienteId: ana.id, observacao: "qualquer tarde" });
  assert.ok(e.id && e.criadoEm);
  await db.salvarItem("bloqueios", { inicio: "2026-12-05T12:00", fim: "2026-12-05T13:00", motivo: "Almoço" });
  await db.salvarItem("bloqueios", { inicio: "2026-12-09T00:00", fim: "2026-12-09T23:59", motivo: "Folga" });
  await db.salvarItem("fotos", { clienteId: ana.id, imagem: "data:image/jpeg;base64,AAAA" });
  await db.salvarItem("gastos", { data: "2026-12-02", descricao: "Esmaltes", valorCentavos: 8990 });
  await db.salvarItem("gastos", { data: "2026-11-20", descricao: "Algodão", valorCentavos: 1200 });

  assert.equal((await db.listarItens("espera")).length, 1);
  assert.deepEqual((await db.bloqueiosEntre("2026-12-05", "2026-12-05")).map((b) => b.motivo), ["Almoço"]);
  assert.equal((await db.fotosDaCliente(ana.id)).length, 1);
  assert.deepEqual((await db.gastosEntre("2026-12-01", "2026-12-31")).map((g) => g.descricao), ["Esmaltes"]);

  const tudo = await db.exportarTudo();
  assert.equal(tudo.espera.length, 1);
  assert.equal(tudo.bloqueios.length, 2);
  assert.equal(tudo.fotos.length, 1);
  assert.equal(tudo.gastos.length, 2);

  await db.excluirItem("gastos", tudo.gastos[0].id);
  assert.equal((await db.listarItens("gastos")).length, 1);
});

test("excluir cliente apaga as fotos dela e tira da lista de espera", async () => {
  const ana = await db.salvarCliente({ nome: "Ana" });
  const bia = await db.salvarCliente({ nome: "Bia" });
  await db.salvarItem("fotos", { clienteId: ana.id, imagem: "data:," });
  await db.salvarItem("espera", { clienteId: ana.id });
  await db.salvarItem("espera", { clienteId: bia.id });
  await db.excluirCliente(ana.id);
  assert.deepEqual(await db.fotosDaCliente(ana.id), []);
  assert.deepEqual((await db.listarItens("espera")).map((e) => e.clienteId), [bia.id]);
});

test("restaurar backup antigo (sem as listas novas) limpa as listas novas", async () => {
  await db.salvarItem("gastos", { data: "2026-12-02", descricao: "Esmaltes", valorCentavos: 8990 });
  await db.substituirTudo({ clientes: [], atendimentos: [], config: completarConfig({}) });
  assert.deepEqual(await db.listarItens("gastos"), []);
});
