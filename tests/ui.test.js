import { test } from "node:test";
import assert from "node:assert/strict";
import { umaVezPorVez } from "../app/js/ui.js";

test("toque duplo no salvar executa uma vez só", async () => {
  let vezes = 0;
  let liberar;
  const salvar = umaVezPorVez(() => { vezes++; return new Promise((r) => { liberar = r; }); });
  const primeiro = salvar();
  salvar(); // segundo toque enquanto o primeiro ainda está salvando
  liberar();
  await primeiro;
  assert.equal(vezes, 1);
  const terceiro = salvar(); // depois de terminar, pode salvar de novo
  liberar();
  await terceiro;
  assert.equal(vezes, 2);
});
