// Banco local (IndexedDB). Nada sai do aparelho.
import { completarConfig } from "./logic/defaults.js";

const NOME = "minhas-unhas";
const VERSAO = 2;
// Listas guardadas além de clientes e atendimentos.
export const LISTAS = ["espera", "bloqueios", "fotos", "gastos"];
let conexao = null;

export function abrirBanco() {
  if (conexao) return conexao;
  conexao = new Promise((resolve, reject) => {
    const req = indexedDB.open(NOME, VERSAO);
    req.onupgradeneeded = () => {
      const banco = req.result;
      if (!banco.objectStoreNames.contains("clientes")) banco.createObjectStore("clientes", { keyPath: "id" });
      if (!banco.objectStoreNames.contains("atendimentos")) {
        const st = banco.createObjectStore("atendimentos", { keyPath: "id" });
        st.createIndex("clienteId", "clienteId");
        st.createIndex("inicio", "inicio");
      }
      if (!banco.objectStoreNames.contains("config")) banco.createObjectStore("config");
      // Versão 2: lista de espera, bloqueios de agenda, fotos e gastos.
      if (!banco.objectStoreNames.contains("espera")) banco.createObjectStore("espera", { keyPath: "id" }).createIndex("clienteId", "clienteId");
      if (!banco.objectStoreNames.contains("bloqueios")) banco.createObjectStore("bloqueios", { keyPath: "id" }).createIndex("inicio", "inicio");
      if (!banco.objectStoreNames.contains("fotos")) banco.createObjectStore("fotos", { keyPath: "id" }).createIndex("clienteId", "clienteId");
      if (!banco.objectStoreNames.contains("gastos")) banco.createObjectStore("gastos", { keyPath: "id" }).createIndex("data", "data");
    };
    req.onsuccess = () => {
      const banco = req.result;
      // O iPhone pode derrubar a conexão com o app em segundo plano: esquece e reabre na próxima vez.
      banco.onclose = () => { conexao = null; };
      banco.onversionchange = () => { banco.close(); conexao = null; };
      resolve(banco);
    };
    req.onerror = () => { conexao = null; reject(req.error); };
  });
  return conexao;
}

const pedido = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

function criarTransacao(banco, stores, modo) {
  return banco.transaction(stores, modo);
}

async function transacao(stores, modo, fn) {
  let tx;
  try {
    tx = criarTransacao(await abrirBanco(), stores, modo);
  } catch (e) {
    if (e?.name !== "InvalidStateError") throw e;
    conexao = null; // conexão morta (fechada pelo sistema): reabre uma vez
    tx = criarTransacao(await abrirBanco(), stores, modo);
  }
  const fim = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("Transação cancelada"));
  });
  fim.catch(() => {}); // o erro chega pelo await abaixo; evita aviso de rejeição não tratada
  const resultado = await fn(tx);
  await fim;
  return resultado;
}

const porNome = (a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" });
const porInicio = (a, b) => a.inicio.localeCompare(b.inicio);

// Clientes
export async function listarClientes() {
  const lista = await transacao("clientes", "readonly", (tx) => pedido(tx.objectStore("clientes").getAll()));
  return lista.sort(porNome);
}

export function obterCliente(id) {
  return transacao("clientes", "readonly", (tx) => pedido(tx.objectStore("clientes").get(id)));
}

export async function salvarCliente(c) {
  const cliente = {
    telefone: "", observacoes: "", ...c,
    id: c.id || crypto.randomUUID(),
    criadoEm: c.criadoEm || new Date().toISOString(),
    nome: (c.nome || "").trim(),
  };
  await transacao("clientes", "readwrite", (tx) => pedido(tx.objectStore("clientes").put(cliente)));
  return cliente;
}

export function contarAtendimentosDaCliente(id) {
  return transacao("atendimentos", "readonly", (tx) =>
    pedido(tx.objectStore("atendimentos").index("clienteId").count(id)));
}

export function excluirCliente(id) {
  const ligadas = ["atendimentos", "fotos", "espera"];
  return transacao(["clientes", ...ligadas], "readwrite", async (tx) => {
    for (const nome of ligadas) {
      const ids = await pedido(tx.objectStore(nome).index("clienteId").getAllKeys(id));
      for (const k of ids) tx.objectStore(nome).delete(k);
    }
    tx.objectStore("clientes").delete(id);
  });
}

// Atendimentos
export async function listarAtendimentos() {
  const lista = await transacao("atendimentos", "readonly", (tx) => pedido(tx.objectStore("atendimentos").getAll()));
  return lista.sort(porInicio);
}

export async function atendimentosDaCliente(id) {
  const lista = await transacao("atendimentos", "readonly", (tx) =>
    pedido(tx.objectStore("atendimentos").index("clienteId").getAll(id)));
  return lista.sort(porInicio);
}

export function atendimentosEntre(diaInicio, diaFim) {
  const faixa = IDBKeyRange.bound(`${diaInicio}T00:00`, `${diaFim}T23:59`);
  return transacao("atendimentos", "readonly", (tx) =>
    pedido(tx.objectStore("atendimentos").index("inicio").getAll(faixa)));
}

export function obterAtendimento(id) {
  return transacao("atendimentos", "readonly", (tx) => pedido(tx.objectStore("atendimentos").get(id)));
}

export async function salvarAtendimento(a) {
  const at = {
    status: "marcado", pago: false, formaPagamento: "pix", observacao: "",
    ...a, id: a.id || crypto.randomUUID(),
  };
  await transacao("atendimentos", "readwrite", (tx) => pedido(tx.objectStore("atendimentos").put(at)));
  return at;
}

export function excluirAtendimento(id) {
  return transacao("atendimentos", "readwrite", (tx) => pedido(tx.objectStore("atendimentos").delete(id)));
}

// Listas simples: espera, bloqueios, fotos e gastos
export function listarItens(lista) {
  return transacao(lista, "readonly", (tx) => pedido(tx.objectStore(lista).getAll()));
}

export async function salvarItem(lista, item) {
  const salvo = { ...item, id: item.id || crypto.randomUUID(), criadoEm: item.criadoEm || new Date().toISOString() };
  await transacao(lista, "readwrite", (tx) => pedido(tx.objectStore(lista).put(salvo)));
  return salvo;
}

export function excluirItem(lista, id) {
  return transacao(lista, "readwrite", (tx) => pedido(tx.objectStore(lista).delete(id)));
}

export async function bloqueiosEntre(diaInicio, diaFim) {
  // Um bloqueio que começa antes e termina dentro do período também conta.
  const todos = await listarItens("bloqueios");
  return todos.filter((b) => b.inicio <= `${diaFim}T23:59` && b.fim >= `${diaInicio}T00:00`).sort(porInicio);
}

export async function fotosDaCliente(id) {
  const lista = await transacao("fotos", "readonly", (tx) => pedido(tx.objectStore("fotos").index("clienteId").getAll(id)));
  return lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export function gastosEntre(diaInicio, diaFim) {
  return transacao("gastos", "readonly", (tx) =>
    pedido(tx.objectStore("gastos").index("data").getAll(IDBKeyRange.bound(diaInicio, diaFim))));
}

// Configuração
export async function obterConfig() {
  const salva = await transacao("config", "readonly", (tx) => pedido(tx.objectStore("config").get("config")));
  return completarConfig(salva);
}

export async function salvarConfig(parcial) {
  return transacao("config", "readwrite", async (tx) => {
    const st = tx.objectStore("config");
    const atual = completarConfig(await pedido(st.get("config")));
    const nova = completarConfig({ ...atual, ...parcial });
    st.put(nova, "config");
    return nova;
  });
}

// Backup
export async function exportarTudo() {
  return transacao(["clientes", "atendimentos", "config", ...LISTAS], "readonly", async (tx) => {
    const dados = {
      clientes: await pedido(tx.objectStore("clientes").getAll()),
      atendimentos: await pedido(tx.objectStore("atendimentos").getAll()),
      config: completarConfig(await pedido(tx.objectStore("config").get("config"))),
    };
    for (const lista of LISTAS) dados[lista] = await pedido(tx.objectStore(lista).getAll());
    return dados;
  });
}

export async function substituirTudo(dados) {
  if (!dados || !Array.isArray(dados.clientes) || !Array.isArray(dados.atendimentos)) {
    throw new Error("Dados inválidos para substituir.");
  }
  const config = completarConfig(dados.config);
  await transacao(["clientes", "atendimentos", "config", ...LISTAS], "readwrite", (tx) => {
    const cl = tx.objectStore("clientes");
    const at = tx.objectStore("atendimentos");
    const cf = tx.objectStore("config");
    cl.clear(); at.clear(); cf.clear();
    for (const c of dados.clientes) cl.put(c);
    for (const a of dados.atendimentos) at.put(a);
    cf.put(config, "config");
    for (const lista of LISTAS) {
      const st = tx.objectStore(lista);
      st.clear();
      for (const item of dados[lista] || []) st.put(item);
    }
  });
}

export async function pedirArmazenamentoPersistente() {
  try {
    if (navigator.storage?.persisted && await navigator.storage.persisted()) return true;
    return (await navigator.storage?.persist?.()) === true;
  } catch {
    return false;
  }
}
