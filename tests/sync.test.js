import "fake-indexeddb/auto";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import * as db from "../app/js/db.js";
import { sincronizar } from "../app/js/sync.js";
import { completarConfig } from "../app/js/logic/defaults.js";

// Nuvem de mentira com as mesmas regras do Supabase: guarda a versão mais recente
// de cada registro (pela hora da mudança) e carimba a hora do servidor em cada gravação.
function nuvemFalsa() {
  const linhas = new Map();
  let relogio = 0;
  const servidor = () => new Date(Date.UTC(2026, 0, 1) + ++relogio * 1000).toISOString();
  return {
    linhas,
    async enviar(novas) {
      for (const l of novas) {
        const chave = `${l.colecao}/${l.id}`;
        const atual = linhas.get(chave);
        if (atual && atual.alterado_em > l.alterado_em) continue; // a da nuvem é mais nova
        linhas.set(chave, { ...l, atualizado_em: servidor() });
      }
    },
    async buscarDesde(cursor) {
      return [...linhas.values()].filter((l) => !cursor || l.atualizado_em > cursor)
        .sort((a, b) => a.atualizado_em.localeCompare(b.atualizado_em));
    },
    // Outro aparelho gravando direto na nuvem.
    gravarDeOutroAparelho(l) {
      linhas.set(`${l.colecao}/${l.id}`, { excluido: false, ...l, atualizado_em: servidor() });
    },
  };
}

beforeEach(async () => {
  await db.substituirTudo({ clientes: [], atendimentos: [], config: completarConfig({}) });
  await db.limparPendentes();
  await db.salvarEstadoNuvem({ cursor: null });
});

test("cada mudança local entra na fila, inclusive exclusões", async () => {
  const ana = await db.salvarCliente({ nome: "Ana" });
  const g = await db.salvarItem("gastos", { data: "2026-12-02", descricao: "Esmaltes", valorCentavos: 8990 });
  await db.excluirItem("gastos", g.id);
  await db.salvarConfig({ chavePix: "pix@x.com" });
  const fila = await db.listarPendentes();
  const resumo = fila.map((p) => `${p.colecao}/${p.op}`).sort();
  assert.deepEqual(resumo, ["clientes/put", "config/put", "gastos/del"]);
  assert.ok(fila.every((p) => typeof p.em === "string"));
  assert.ok(fila.some((p) => p.id === ana.id));
});

test("excluir cliente coloca na fila a exclusão dela e dos horários e fotos", async () => {
  const ana = await db.salvarCliente({ nome: "Ana" });
  const a = await db.salvarAtendimento({ clienteId: ana.id, inicio: "2026-12-04T10:00", mao: true, pe: false, valorCentavos: 3500, duracaoMin: 45 });
  const f = await db.salvarItem("fotos", { clienteId: ana.id, imagem: "data:," });
  await db.limparPendentes();
  await db.excluirCliente(ana.id);
  const fila = (await db.listarPendentes()).map((p) => `${p.colecao}/${p.id}/${p.op}`).sort();
  assert.deepEqual(fila, [`atendimentos/${a.id}/del`, `clientes/${ana.id}/del`, `fotos/${f.id}/del`].sort());
});

test("sincronizar envia a fila, esvazia e guarda o cursor", async () => {
  const nuvem = nuvemFalsa();
  const ana = await db.salvarCliente({ nome: "Ana" });
  const r = await sincronizar(nuvem);
  assert.equal(r.enviados, 1);
  assert.deepEqual(await db.listarPendentes(), []);
  const linha = nuvem.linhas.get(`clientes/${ana.id}`);
  assert.equal(linha.dados.nome, "Ana");
  assert.equal(linha.excluido, false);
  assert.ok((await db.obterEstadoNuvem()).cursor);
});

test("traz o que outro aparelho mudou, sem voltar para a fila", async () => {
  const nuvem = nuvemFalsa();
  nuvem.gravarDeOutroAparelho({ colecao: "clientes", id: "c9", dados: { id: "c9", nome: "Bia", telefone: "" }, alterado_em: "2026-12-03T10:00:00.000Z" });
  nuvem.gravarDeOutroAparelho({ colecao: "config", id: "config", dados: { chavePix: "bia@pix" }, alterado_em: "2026-12-03T10:00:00.000Z" });
  const r = await sincronizar(nuvem);
  assert.equal(r.recebidos, 2);
  assert.equal((await db.obterCliente("c9")).nome, "Bia");
  assert.equal((await db.obterConfig()).chavePix, "bia@pix");
  assert.deepEqual(await db.listarPendentes(), []);
});

test("exclusão feita em outro aparelho apaga aqui", async () => {
  const nuvem = nuvemFalsa();
  const ana = await db.salvarCliente({ nome: "Ana" });
  await sincronizar(nuvem);
  nuvem.gravarDeOutroAparelho({ colecao: "clientes", id: ana.id, dados: null, excluido: true, alterado_em: new Date(Date.now() + 60000).toISOString() });
  await sincronizar(nuvem);
  assert.equal(await db.obterCliente(ana.id), undefined);
});

test("mudança local mais nova vence a da nuvem", async () => {
  const nuvem = nuvemFalsa();
  nuvem.gravarDeOutroAparelho({ colecao: "clientes", id: "c1", dados: { id: "c1", nome: "Nome velho" }, alterado_em: "2026-01-01T00:00:00.000Z" });
  await db.salvarCliente({ id: "c1", nome: "Nome novo" });
  await sincronizar(nuvem);
  assert.equal((await db.obterCliente("c1")).nome, "Nome novo");
  assert.equal(nuvem.linhas.get("clientes/c1").dados.nome, "Nome novo");
});

test("mudança da nuvem mais nova vence a local mais velha", async () => {
  const nuvem = nuvemFalsa();
  await db.salvarCliente({ id: "c1", nome: "Editado aqui offline" });
  nuvem.gravarDeOutroAparelho({ colecao: "clientes", id: "c1", dados: { id: "c1", nome: "Editado no outro depois" }, alterado_em: new Date(Date.now() + 60000).toISOString() });
  await sincronizar(nuvem);
  assert.equal((await db.obterCliente("c1")).nome, "Editado no outro depois");
});

test("na primeira conexão, semear coloca tudo o que já existe na fila", async () => {
  await db.salvarCliente({ nome: "Ana" });
  await db.salvarItem("gastos", { data: "2026-12-02", descricao: "Esmaltes", valorCentavos: 8990 });
  await db.limparPendentes();
  await db.semearPendentes();
  const colecoes = (await db.listarPendentes()).map((p) => p.colecao).sort();
  assert.deepEqual(colecoes, ["clientes", "config", "gastos"]);
});

test("restaurar backup coloca na fila a troca completa", async () => {
  const velha = await db.salvarCliente({ nome: "Velha" });
  await db.limparPendentes();
  await db.substituirTudo({ clientes: [{ id: "n1", nome: "Nova" }], atendimentos: [], config: completarConfig({}) });
  const fila = (await db.listarPendentes()).map((p) => `${p.colecao}/${p.id}/${p.op}`).sort();
  assert.deepEqual(fila, ["clientes/n1/put", `clientes/${velha.id}/del`, "config/config/put"].sort());
});

test("se a nuvem falhar, a fila fica guardada para a próxima vez", async () => {
  const nuvem = nuvemFalsa();
  nuvem.enviar = async () => { throw new Error("sem internet"); };
  await db.salvarCliente({ nome: "Ana" });
  await assert.rejects(sincronizar(nuvem));
  assert.equal((await db.listarPendentes()).length, 1);
});
