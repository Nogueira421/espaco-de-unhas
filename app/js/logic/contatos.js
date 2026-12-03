// Importar contatos do celular: arquivo .vcf (iPhone e Android) ou o seletor de contatos do Android.
import { normalizarTelefone } from "./whatsapp.js";
import { semAcento } from "./format.js";

// Decodifica "=C3=A7" (quoted-printable, comum em contatos exportados do Android) como UTF-8.
function decodificarQP(texto) {
  const bytes = [];
  const limpo = texto.replace(/=\r?\n/g, "");
  for (let i = 0; i < limpo.length; i++) {
    if (limpo[i] === "=" && /^[0-9A-F]{2}$/i.test(limpo.slice(i + 1, i + 3))) {
      bytes.push(parseInt(limpo.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(...new TextEncoder().encode(limpo[i]));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

const desescapar = (v) => v.replace(/\\([,;\\])/g, "$1").replace(/\\n/gi, " ");

function lerValor(params, valor) {
  return desescapar(/ENCODING=QUOTED-PRINTABLE/i.test(params) ? decodificarQP(valor) : valor).trim();
}

export function lerVCard(texto) {
  // Junta as linhas dobradas (continuação começa com espaço ou tab)...
  const brutas = String(texto || "").replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  // ...e, só nos campos quoted-printable, as linhas que terminam em "=" com a seguinte.
  const linhas = [];
  for (let i = 0; i < brutas.length; i++) {
    let linha = brutas[i];
    if (/ENCODING=QUOTED-PRINTABLE/i.test(linha.slice(0, linha.indexOf(":") + 1))) {
      while (linha.endsWith("=") && i + 1 < brutas.length) linha = linha.slice(0, -1) + brutas[++i];
    }
    linhas.push(linha);
  }
  const contatos = [];
  let atual = null;
  for (const linha of linhas) {
    const pos = linha.indexOf(":");
    if (pos < 0) continue;
    const chave = linha.slice(0, pos);
    const valor = linha.slice(pos + 1);
    const [nomeCampo, ...resto] = chave.replace(/^item\d+\./i, "").split(";");
    const campo = nomeCampo.toUpperCase();
    const params = resto.join(";");
    if (campo === "BEGIN" && /^VCARD$/i.test(valor.trim())) {
      atual = { fn: "", n: "", telefones: [] };
    } else if (!atual) {
      continue;
    } else if (campo === "END") {
      const nome = atual.fn || atual.n;
      if (nome) contatos.push({ nome, telefones: atual.telefones });
      atual = null;
    } else if (campo === "FN") {
      atual.fn = lerValor(params, valor);
    } else if (campo === "N") {
      const [sobrenome = "", nome = "", meio = ""] = lerValor(params, valor).split(";");
      atual.n = [nome, meio, sobrenome].map((p) => p.trim()).filter(Boolean).join(" ");
    } else if (campo === "TEL") {
      const tel = lerValor(params, valor).replace(/^tel:/i, "");
      if (tel) atual.telefones.push(tel);
    }
  }
  return contatos;
}

export function deSeletorDeContatos(lista) {
  return (lista || [])
    .map((c) => ({ nome: (c.name?.[0] || "").trim(), telefones: (c.tel || []).filter(Boolean) }))
    .filter((c) => c.nome);
}

export function prepararImportacao(contatos, existentes) {
  const telefonesExistentes = new Set(existentes.map((c) => normalizarTelefone(c.telefone)).filter(Boolean));
  const nomesSemTelefone = new Set(existentes.filter((c) => !normalizarTelefone(c.telefone)).map((c) => semAcento(c.nome).trim()));
  const nomesExistentes = new Set(existentes.map((c) => semAcento(c.nome).trim()));
  const vistos = new Set();
  const resultado = [];
  for (const contato of contatos) {
    const nome = (contato.nome || "").trim();
    if (!nome) continue;
    const telefone = contato.telefones.find((t) => normalizarTelefone(t)) || "";
    const numero = normalizarTelefone(telefone);
    const chaveNome = semAcento(nome);
    const chave = numero || `nome:${chaveNome}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const jaCadastrada = numero
      ? telefonesExistentes.has(numero) || nomesSemTelefone.has(chaveNome)
      : nomesExistentes.has(chaveNome);
    resultado.push({ nome, telefone, jaCadastrada });
  }
  const porNome = (a, b) => semAcento(a.nome).localeCompare(semAcento(b.nome));
  return [...resultado.filter((c) => !c.jaCadastrada).sort(porNome), ...resultado.filter((c) => c.jaCadastrada).sort(porNome)];
}
