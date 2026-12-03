// Garante que o service worker guarda todos os arquivos do app (senão ele quebra sem internet).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../app/", import.meta.url));

function listar(dir) {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    return statSync(caminho).isDirectory() ? listar(caminho) : [caminho];
  });
}

test("todos os arquivos do app estão na lista do service worker", () => {
  const sw = readFileSync(join(raiz, "sw.js"), "utf8");
  const lista = [...sw.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]).filter(Boolean);
  const reais = listar(raiz).map((c) => relative(raiz, c).split(sep).join("/")).filter((c) => c !== "sw.js");
  assert.deepEqual([...lista].sort(), [...reais].sort());
});

test("index.html liga o manifesto e o ícone do iPhone", () => {
  const html = readFileSync(join(raiz, "index.html"), "utf8");
  assert.match(html, /<link rel="manifest" href="manifest.webmanifest">/);
  assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon.png">/);
});
