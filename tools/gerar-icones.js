// Gera os ícones PNG do app sem dependências: fundo cereja com uma unha nude.
// Uso: node tools/gerar-icones.js
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const destino = fileURLToPath(new URL("../app/icons/", import.meta.url));
mkdirSync(destino, { recursive: true });

const CEREJA = [179, 18, 63];
const NUDE = [234, 211, 202];
const BRILHO = [255, 255, 255];

// A unha: topo em meio-círculo, base com cantos arredondados. Coordenadas de 0 a 1.
function dentroDaUnha(x, y) {
  const cx = 0.5, larg = 0.40, topo = 0.20, base = 0.80, raioBase = 0.07;
  const r = larg / 2;
  if (x < cx - r || x > cx + r || y < topo || y > base) return false;
  if (y < topo + r) return (x - cx) ** 2 + (y - (topo + r)) ** 2 <= r * r;
  if (y > base - raioBase) {
    const ex = x < cx - r + raioBase ? cx - r + raioBase : x > cx + r - raioBase ? cx + r - raioBase : x;
    return (x - ex) ** 2 + (y - (base - raioBase)) ** 2 <= raioBase * raioBase;
  }
  return true;
}

function dentroDoBrilho(x, y) {
  // Faixa curta inclinada no lado esquerdo da unha.
  const ax = 0.40, ay = 0.33, bx = 0.38, by = 0.50, esp = 0.022;
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
  const px = ax + t * (bx - ax), py = ay + t * (by - ay);
  return (x - px) ** 2 + (y - py) ** 2 <= esp * esp;
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const tam = Buffer.alloc(4); tam.writeUInt32BE(dados.length);
  const td = Buffer.concat([Buffer.from(tipo), dados]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([tam, td, crc]);
}

function png(tamanho) {
  const AMOSTRAS = 4;
  const linhas = Buffer.alloc((tamanho * 3 + 1) * tamanho);
  for (let y = 0; y < tamanho; y++) {
    linhas[y * (tamanho * 3 + 1)] = 0;
    for (let x = 0; x < tamanho; x++) {
      const soma = [0, 0, 0];
      for (let sy = 0; sy < AMOSTRAS; sy++) {
        for (let sx = 0; sx < AMOSTRAS; sx++) {
          const u = (x + (sx + 0.5) / AMOSTRAS) / tamanho;
          const v = (y + (sy + 0.5) / AMOSTRAS) / tamanho;
          const cor = dentroDoBrilho(u, v) ? BRILHO : dentroDaUnha(u, v) ? NUDE : CEREJA;
          soma[0] += cor[0]; soma[1] += cor[1]; soma[2] += cor[2];
        }
      }
      const i = y * (tamanho * 3 + 1) + 1 + x * 3;
      const n = AMOSTRAS * AMOSTRAS;
      linhas[i] = Math.round(soma[0] / n);
      linhas[i + 1] = Math.round(soma[1] / n);
      linhas[i + 2] = Math.round(soma[2] / n);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(tamanho, 0); ihdr.writeUInt32BE(tamanho, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco("IHDR", ihdr), bloco("IDAT", deflateSync(linhas, { level: 9 })), bloco("IEND", Buffer.alloc(0)),
  ]);
}

for (const [nome, tamanho] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180], ["favicon-32.png", 32]]) {
  writeFileSync(destino + nome, png(tamanho));
  console.log("gerado", nome);
}
