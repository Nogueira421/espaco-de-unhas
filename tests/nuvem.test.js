import { test } from "node:test";
import assert from "node:assert/strict";
import { remotoDe } from "../app/js/nuvem.js";

// Imita o pedaço do cliente do Supabase que o app usa.
function supabaseFalso(paginas = []) {
  const chamadas = { upserts: [], filtros: [] };
  return {
    chamadas,
    from(tabela) {
      assert.equal(tabela, "registros");
      const q = {
        upsert: async (linhas, opcoes) => { chamadas.upserts.push({ linhas, opcoes }); return { error: null }; },
        select: () => q, order: () => q,
        range: (de) => { q.de = de; return q; },
        gt: (col, valor) => { chamadas.filtros.push([col, valor]); return q; },
        then: (ok) => ok({ data: paginas[q.de / 500] || [], error: null }),
      };
      return q;
    },
  };
}

test("envia com a conta da dona e divide fotos pesadas em mais de um envio", async () => {
  const sb = supabaseFalso();
  const foto = "x".repeat(900_000);
  await remotoDe(sb, "u1").enviar([
    { colecao: "fotos", id: "f1", dados: { imagem: foto }, excluido: false, alterado_em: "2026-12-03T10:00:00.000Z" },
    { colecao: "fotos", id: "f2", dados: { imagem: foto }, excluido: false, alterado_em: "2026-12-03T10:00:00.000Z" },
    { colecao: "clientes", id: "c1", dados: { nome: "Ana" }, excluido: false, alterado_em: "2026-12-03T10:00:00.000Z" },
  ]);
  assert.equal(sb.chamadas.upserts.length, 2);
  assert.ok(sb.chamadas.upserts.flatMap((u) => u.linhas).every((l) => l.user_id === "u1"));
  assert.equal(sb.chamadas.upserts[0].opcoes.onConflict, "user_id,colecao,id");
});

test("traz as horas no mesmo formato do celular e pede com folga de 2 minutos", async () => {
  const linha = { colecao: "clientes", id: "c1", dados: {}, excluido: false, alterado_em: "2026-12-03T10:00:00.5+00:00", atualizado_em: "2026-12-03T13:00:00.123456+00:00" };
  const sb = supabaseFalso([[linha]]);
  const r = await remotoDe(sb, "u1").buscarDesde("2026-12-03T12:00:00.000Z");
  assert.equal(r[0].alterado_em, "2026-12-03T10:00:00.500Z");
  assert.equal(r[0].atualizado_em, "2026-12-03T13:00:00.123Z");
  assert.deepEqual(sb.chamadas.filtros, [["atualizado_em", "2026-12-03T11:58:00.000Z"]]);
});

test("busca todas as páginas quando há muitos registros", async () => {
  const pagina = (n) => Array.from({ length: n }, (_, i) => ({ colecao: "clientes", id: `c${i}`, dados: {}, excluido: false, alterado_em: "2026-12-03T10:00:00Z", atualizado_em: "2026-12-03T10:00:00Z" }));
  const sb = supabaseFalso([pagina(500), pagina(3)]);
  assert.equal((await remotoDe(sb, "u1").buscarDesde(null)).length, 503);
  assert.deepEqual(sb.chamadas.filtros, []);
});
