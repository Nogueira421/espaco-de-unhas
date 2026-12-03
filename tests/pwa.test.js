import { test } from "node:test";
import assert from "node:assert/strict";
import { criarRecarregador } from "../app/js/pwa.js";

test("na primeira abertura não recarrega a tela (não perde o que ela digitou)", () => {
  let recargas = 0;
  const aoTrocar = criarRecarregador(false, () => { recargas++; });
  aoTrocar();
  assert.equal(recargas, 0);
});

test("com versão nova instalada, recarrega uma vez só", () => {
  let recargas = 0;
  const aoTrocar = criarRecarregador(true, () => { recargas++; });
  aoTrocar();
  aoTrocar();
  assert.equal(recargas, 1);
});
