// Conta na nuvem (Supabase): entrar com Google ou código no e-mail, e sincronizar sozinho.
// O app continua funcionando sem internet; a nuvem só recebe uma cópia e leva para outros celulares.
import * as db from "./db.js";
import { sincronizar } from "./sync.js";
import { lerHash } from "./nav.js";
import { SUPABASE_URL, SUPABASE_CHAVE_PUBLICA } from "./nuvem-config.js";

export const nuvemDisponivel = () => Boolean(SUPABASE_URL && SUPABASE_CHAVE_PUBLICA);

// Estado mostrado em Ajustes.
export const situacao = { pronta: false, email: null, sincronizando: false, erro: null, ultimaSync: null };
const avisar = () => window.dispatchEvent(new Event("nuvem-mudou"));

let clientePromessa = null;
let usuario = null;

function carregarBiblioteca() {
  if (window.supabase?.createClient) return Promise.resolve(window.supabase);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "vendor/supabase.js";
    s.onload = () => resolve(window.supabase);
    s.onerror = () => { s.remove(); reject(new Error("Não deu para carregar a nuvem.")); };
    document.head.append(s);
  });
}

function cliente() {
  clientePromessa ||= carregarBiblioteca()
    .then((lib) => lib.createClient(SUPABASE_URL, SUPABASE_CHAVE_PUBLICA, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
    }))
    .catch((e) => { clientePromessa = null; throw e; });
  return clientePromessa;
}

// Para onde o Google devolve depois do login: a própria página do app.
const enderecoDeVolta = () => location.origin + location.pathname;

// Hora no mesmo formato dos registros do celular, para comparar quem é mais novo.
const iso = (t) => new Date(t).toISOString();
const LIMITE_LOTE = 1_500_000; // ~1,5 MB por envio (fotos pesam)

export function remotoDe(sb, userId) {
  return {
    async enviar(linhas) {
      let lote = [];
      let tamanho = 0;
      const mandar = async () => {
        if (!lote.length) return;
        const { error } = await sb.from("registros").upsert(lote, { onConflict: "user_id,colecao,id" });
        if (error) throw error;
        lote = [];
        tamanho = 0;
      };
      for (const l of linhas) {
        const linha = { ...l, user_id: userId };
        const peso = JSON.stringify(linha).length;
        if (tamanho + peso > LIMITE_LOTE) await mandar();
        lote.push(linha);
        tamanho += peso;
      }
      await mandar();
    },
    async buscarDesde(cursor) {
      // Volta 2 minutos para não perder nada gravado ao mesmo tempo por outro celular.
      const desde = cursor ? iso(Date.parse(cursor) - 120_000) : null;
      const todas = [];
      for (let de = 0; ; de += 500) {
        let q = sb.from("registros")
          .select("colecao,id,dados,excluido,alterado_em,atualizado_em")
          .order("atualizado_em").order("colecao").order("id")
          .range(de, de + 499);
        if (desde) q = q.gt("atualizado_em", desde);
        const { data, error } = await q;
        if (error) throw error;
        for (const l of data) todas.push({ ...l, alterado_em: iso(l.alterado_em), atualizado_em: iso(l.atualizado_em) });
        if (data.length < 500) break;
      }
      return todas;
    },
  };
}

// Primeira vez desta conta neste celular: manda o que já existe aqui e baixa tudo da nuvem.
async function prepararConta(user) {
  const estado = await db.obterEstadoNuvem();
  if (estado.usuario !== user.id) {
    await db.semearPendentes();
    await db.salvarEstadoNuvem({ usuario: user.id, cursor: null });
  }
}

let rodando = null;
let deNovo = false;

// Sincroniza agora. "redesenhar" força a tela a mostrar o que chegou.
export function sincronizarAgora({ redesenhar = false } = {}) {
  if (!usuario || !navigator.onLine) return Promise.resolve(null);
  if (rodando) { deNovo = true; return rodando; }
  rodando = (async () => {
    situacao.sincronizando = true;
    avisar();
    try {
      const sb = await cliente();
      let r;
      do {
        deNovo = false;
        r = await sincronizar(remotoDe(sb, usuario.id));
        if (r.recebidos && (redesenhar || telaSemFormulario())) window.dispatchEvent(new Event("atualizar-tela"));
      } while (deNovo);
      situacao.erro = null;
      situacao.ultimaSync = (await db.obterEstadoNuvem()).ultimaSync;
      return r;
    } catch (e) {
      console.error(e);
      situacao.erro = navigator.onLine ? "Não deu para sincronizar. Vou tentar de novo sozinho." : "Sem internet. Sincroniza quando voltar.";
      return null;
    } finally {
      situacao.sincronizando = false;
      rodando = null;
      avisar();
    }
  })();
  return rodando;
}

// Redesenhar no meio de um formulário apagaria o que ela está digitando.
function telaSemFormulario() {
  const { partes } = lerHash();
  return partes.length <= 1 && partes[0] !== "ajustes";
}

let espera = null;
function sincronizarEmInstantes() {
  clearTimeout(espera);
  espera = setTimeout(() => sincronizarAgora(), 3000);
}

async function aoEntrar(user) {
  const novo = usuario?.id !== user.id;
  usuario = user;
  situacao.email = user.email || null;
  avisar();
  if (novo) {
    await prepararConta(user);
    await sincronizarAgora({ redesenhar: true });
  }
}

export async function iniciarNuvem() {
  if (!nuvemDisponivel()) return;
  situacao.ultimaSync = (await db.obterEstadoNuvem()).ultimaSync;
  let sb;
  try {
    sb = await cliente();
  } catch (e) {
    console.error(e);
    return;
  }
  sb.auth.onAuthStateChange((evento, sessao) => {
    // Fora do callback: o Supabase pede para não chamar a própria API aqui dentro.
    setTimeout(() => {
      if (sessao?.user) aoEntrar(sessao.user);
      else if (evento === "SIGNED_OUT") {
        usuario = null;
        situacao.email = null;
        avisar();
      }
      situacao.pronta = true;
      avisar();
    }, 0);
  });

  db.aoMudar(sincronizarEmInstantes);
  window.addEventListener("online", () => sincronizarAgora());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") sincronizarAgora();
  });
  setInterval(() => {
    if (document.visibilityState === "visible") sincronizarAgora();
  }, 120_000);
}

export async function entrarComGoogle() {
  const sb = await cliente();
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: enderecoDeVolta() } });
  if (error) throw error;
}

export async function enviarCodigo(email) {
  const sb = await cliente();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: enderecoDeVolta() } });
  if (error) throw error;
}

export async function confirmarCodigo(email, codigo) {
  const sb = await cliente();
  const { error } = await sb.auth.verifyOtp({ email, token: codigo, type: "email" });
  if (error) throw error;
}

// Sai da conta. Os dados continuam neste celular.
export async function sair() {
  const sb = await cliente();
  await sincronizarAgora();
  const { error } = await sb.auth.signOut();
  if (error) throw error;
}
