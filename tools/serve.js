// Servidor local simples para desenvolvimento: serve a pasta app/ em http://localhost:8080
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(fileURLToPath(new URL("../app/", import.meta.url)));
const porta = Number(process.env.PORT || 8080);
const tipos = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

createServer(async (req, res) => {
  try {
    let caminho = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (caminho.endsWith("/")) caminho += "index.html";
    const arquivo = normalize(join(raiz, caminho));
    if (!arquivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
    await stat(arquivo);
    const corpo = await readFile(arquivo);
    res.writeHead(200, {
      "Content-Type": tipos[extname(arquivo)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(corpo);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Não encontrado");
  }
}).listen(porta, () => console.log(`Minhas Unhas em http://localhost:${porta}`));
