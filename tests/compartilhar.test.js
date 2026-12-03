import { test } from "node:test";
import assert from "node:assert/strict";
import { compartilharOuBaixar } from "../app/js/compartilhar.js";

const arquivo = { name: "backup.json" };
const erro = (name) => Object.assign(new Error(name), { name });

test("usa o menu de compartilhar quando existe", async () => {
  let baixou = false;
  const nav = { canShare: () => true, share: async () => {} };
  assert.equal(await compartilharOuBaixar(arquivo, { nav, baixar: () => { baixou = true; } }), "compartilhado");
  assert.equal(baixou, false);
});

test("se ela fechar o menu, não baixa nem conta como backup", async () => {
  let baixou = false;
  const nav = { canShare: () => true, share: async () => { throw erro("AbortError"); } };
  assert.equal(await compartilharOuBaixar(arquivo, { nav, baixar: () => { baixou = true; } }), "cancelado");
  assert.equal(baixou, false);
});

test("se o celular recusar o compartilhamento, baixa o arquivo", async () => {
  let baixou = null;
  const nav = { canShare: () => true, share: async () => { throw erro("NotAllowedError"); } };
  assert.equal(await compartilharOuBaixar(arquivo, { nav, baixar: (a) => { baixou = a; } }), "baixado");
  assert.equal(baixou, arquivo);
});

test("sem menu de compartilhar, baixa o arquivo", async () => {
  let baixou = null;
  assert.equal(await compartilharOuBaixar(arquivo, { nav: {}, baixar: (a) => { baixou = a; } }), "baixado");
  assert.equal(baixou, arquivo);
});
