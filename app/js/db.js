// Banco local (IndexedDB). Só sai do aparelho se ela entrar na conta da nuvem (ver sync.js).
import { completarConfig } from "./logic/defaults.js";

const NOME = "minhas-unhas";
const VERSAO = 3;
// Listas guardadas além de clientes e atendimentos.
export const LISTAS = ["espera", "bloqueios", "fotos", "gastos"];
// Tudo o que vai para a nuvem. "config" é um registro só, com id "config".
export const COLECOES = ["clientes", "atendimentos", "config", ...LISTAS];
// Hora usada ao semear: qualquer versão que já esteja na nuvem é mais nova e vence.
const MAIS_ANTIGA = "1970-01-01T00:00:00.000Z";
let conexao = null;

// Quem quer saber que algo mudou (a sincronização automática).
const ouvintes = new Set();
export function aoMudar(fn) {
  ouvintes.add(fn);
  return () => ouvintes.delete(fn);
}
const avisarMudanca = () => { for (const fn of ouvintes) { try { fn(); } catch { /* nada */ } } };

// Fila de mudanças a enviar. Uma entrada por registro: a última mudança vale.
function enfileirar(tx, colecao, id, op, em = new Date().toISOString()) {
  tx.objectStore("pendentes").put({ chave: `${colecao}/${id}`, colecao, id, op, em });
}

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
      // Versão 3: fila de mudanças para a nuvem e o estado da conta.
      if (!banco.objectStoreNames.contains("pendentes")) banco.createObjectStore("pendentes", { keyPath: "chave" });
      if (!banco.objectStoreNames.contains("estado")) banco.createObjectStore("estado");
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

// Grava algo e põe na fila da nuvem, tudo junto: ou as duas coisas acontecem, ou nenhuma.
async function gravar(stores, fn) {
  const lista = [...new Set([...[].concat(stores), "pendentes"])];
  const r = await transacao(lista, "readwrite", fn);
  avisarMudanca();
  return r;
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
  await gravar("clientes", (tx) => {
    tx.objectStore("clientes").put(cliente);
    enfileirar(tx, "clientes", cliente.id, "put");
  });
  return cliente;
}

export function contarAtendimentosDaCliente(id) {
  return transacao("atendimentos", "readonly", (tx) =>
    pedido(tx.objectStore("atendimentos").index("clienteId").count(id)));
}

export function excluirCliente(id) {
  const ligadas = ["atendimentos", "fotos", "espera"];
  return gravar(["clientes", ...ligadas], async (tx) => {
    for (const nome of ligadas) {
      const ids = await pedido(tx.objectStore(nome).index("clienteId").getAllKeys(id));
      for (const k of ids) {
        tx.objectStore(nome).delete(k);
        enfileirar(tx, nome, k, "del");
      }
    }
    tx.objectStore("clientes").delete(id);
    enfileirar(tx, "clientes", id, "del");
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
  await gravar("atendimentos", (tx) => {
    tx.objectStore("atendimentos").put(at);
    enfileirar(tx, "atendimentos", at.id, "put");
  });
  return at;
}

export function excluirAtendimento(id) {
  return gravar("atendimentos", (tx) => {
    tx.objectStore("atendimentos").delete(id);
    enfileirar(tx, "atendimentos", id, "del");
  });
}

// Listas simples: espera, bloqueios, fotos e gastos
export function listarItens(lista) {
  return transacao(lista, "readonly", (tx) => pedido(tx.objectStore(lista).getAll()));
}

export async function salvarItem(lista, item) {
  const salvo = { ...item, id: item.id || crypto.randomUUID(), criadoEm: item.criadoEm || new Date().toISOString() };
  await gravar(lista, (tx) => {
    tx.objectStore(lista).put(salvo);
    enfileirar(tx, lista, salvo.id, "put");
  });
  return salvo;
}

export function excluirItem(lista, id) {
  return gravar(lista, (tx) => {
    tx.objectStore(lista).delete(id);
    enfileirar(tx, lista, id, "del");
  });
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
  return gravar("config", async (tx) => {
    const st = tx.objectStore("config");
    const atual = completarConfig(await pedido(st.get("config")));
    const nova = completarConfig({ ...atual, ...parcial });
    st.put(nova, "config");
    enfileirar(tx, "config", "config", "put");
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
  await gravar(COLECOES, async (tx) => {
    // Na nuvem também: apaga o que sumiu e grava o que veio no backup.
    for (const nome of COLECOES.filter((c) => c !== "config")) {
      const st = tx.objectStore(nome);
      const novos = dados[nome] || [];
      const ficam = new Set(novos.map((x) => x.id));
      for (const k of await pedido(st.getAllKeys())) if (!ficam.has(k)) enfileirar(tx, nome, k, "del");
      st.clear();
      for (const item of novos) {
        st.put(item);
        enfileirar(tx, nome, item.id, "put");
      }
    }
    const cf = tx.objectStore("config");
    cf.clear();
    cf.put(config, "config");
    enfileirar(tx, "config", "config", "put");
  });
}

// Nuvem: fila de mudanças
export function listarPendentes() {
  return transacao("pendentes", "readonly", (tx) => pedido(tx.objectStore("pendentes").getAll()));
}

export function limparPendentes() {
  return transacao("pendentes", "readwrite", (tx) => pedido(tx.objectStore("pendentes").clear()));
}

// Tira da fila o que foi enviado, mas guarda o que mudou de novo durante o envio.
export function removerPendentes(enviados) {
  return transacao("pendentes", "readwrite", async (tx) => {
    const st = tx.objectStore("pendentes");
    for (const p of enviados) {
      const atual = await pedido(st.get(p.chave));
      if (atual && atual.em === p.em && atual.op === p.op) st.delete(p.chave);
    }
  });
}

// Primeira conexão: manda tudo o que existe aqui, mas sem passar por cima do que já está na nuvem.
export function semearPendentes() {
  return transacao([...COLECOES, "pendentes"], "readwrite", async (tx) => {
    for (const nome of COLECOES.filter((c) => c !== "config")) {
      for (const k of await pedido(tx.objectStore(nome).getAllKeys())) enfileirar(tx, nome, k, "put", MAIS_ANTIGA);
    }
    if (await pedido(tx.objectStore("config").get("config"))) enfileirar(tx, "config", "config", "put", MAIS_ANTIGA);
  });
}

// Linhas no formato da tabela da nuvem.
export function montarLinhas(pendentes) {
  return transacao([...COLECOES], "readonly", async (tx) => {
    const linhas = [];
    for (const p of pendentes) {
      let dados = null;
      if (p.op === "put") {
        dados = await pedido(p.colecao === "config"
          ? tx.objectStore("config").get("config")
          : tx.objectStore(p.colecao).get(p.id));
        if (dados === undefined) continue; // apagado no meio do caminho; a exclusão vem na fila
      }
      linhas.push({ colecao: p.colecao, id: p.id, dados, excluido: p.op === "del", alterado_em: p.em });
    }
    return linhas;
  });
}

// Aplica o que veio da nuvem, sem voltar para a fila. Mudança local mais nova ainda não enviada vence.
export async function aplicarDaNuvem(linhas) {
  if (!linhas.length) return 0;
  let aplicadas = 0;
  await transacao([...COLECOES, "pendentes"], "readwrite", async (tx) => {
    const fila = tx.objectStore("pendentes");
    for (const l of linhas) {
      if (!COLECOES.includes(l.colecao)) continue;
      const chave = `${l.colecao}/${l.id}`;
      const local = await pedido(fila.get(chave));
      if (local && local.em > l.alterado_em) continue;
      if (local) fila.delete(chave);
      const st = tx.objectStore(l.colecao);
      if (l.colecao === "config") {
        if (!l.excluido) st.put(completarConfig(l.dados), "config");
      } else if (l.excluido) {
        st.delete(l.id);
      } else {
        st.put({ ...l.dados, id: l.id });
      }
      aplicadas++;
    }
  });
  if (aplicadas) avisarNovidades();
  return aplicadas;
}

// A tela quer redesenhar quando chega coisa da nuvem.
const ouvintesNovidades = new Set();
export function aoChegarDaNuvem(fn) {
  ouvintesNovidades.add(fn);
  return () => ouvintesNovidades.delete(fn);
}
function avisarNovidades() { for (const fn of ouvintesNovidades) { try { fn(); } catch { /* nada */ } } }

// Estado da conta: de quem é, até onde já baixou, quando sincronizou.
export async function obterEstadoNuvem() {
  const e = await transacao("estado", "readonly", (tx) => pedido(tx.objectStore("estado").get("nuvem")));
  return { usuario: null, cursor: null, ultimaSync: null, ...e };
}

export async function salvarEstadoNuvem(parcial) {
  return transacao("estado", "readwrite", async (tx) => {
    const st = tx.objectStore("estado");
    const novo = { usuario: null, cursor: null, ultimaSync: null, ...(await pedido(st.get("nuvem"))), ...parcial };
    st.put(novo, "nuvem");
    return novo;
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
