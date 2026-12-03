// Service worker: guarda os arquivos do app para funcionar sem internet.
// Ao publicar uma versão nova, aumente VERSAO e confira a lista ARQUIVOS.
const VERSAO = 5;
const CACHE = `minhas-unhas-v${VERSAO}`;
const ARQUIVOS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png",
  "./js/main.js",
  "./js/ui.js",
  "./js/nav.js",
  "./js/db.js",
  "./js/pwa.js",
  "./js/tema.js",
  "./js/whats-ui.js",
  "./js/backup-ui.js",
  "./js/compartilhar.js",
  "./js/calendario-ui.js",
  "./js/sync.js",
  "./js/nuvem.js",
  "./js/nuvem-ui.js",
  "./js/nuvem-config.js",
  "./vendor/supabase.js",
  "./vendor/supabase-LICENSE.txt",
  "./js/logic/format.js",
  "./js/logic/defaults.js",
  "./js/logic/precos.js",
  "./js/logic/whatsapp.js",
  "./js/logic/agenda.js",
  "./js/logic/caixa.js",
  "./js/logic/sumidas.js",
  "./js/logic/backup.js",
  "./js/logic/clientes.js",
  "./js/logic/lembretes.js",
  "./js/logic/contatos.js",
  "./js/logic/fidelidade.js",
  "./js/logic/retorno.js",
  "./js/logic/aniversario.js",
  "./js/logic/vagas.js",
  "./js/logic/calendario.js",
  "./js/views/agenda.js",
  "./js/views/atendimento-form.js",
  "./js/views/atendimento-detalhe.js",
  "./js/views/item-horario.js",
  "./js/views/clientes.js",
  "./js/views/cliente-ficha.js",
  "./js/views/cliente-form.js",
  "./js/views/caixa.js",
  "./js/views/ajustes.js",
  "./js/views/lembretes.js",
  "./js/views/importar-contatos.js",
  "./js/views/espera.js",
  "./js/views/bloqueios-vagas.js",
  "./js/views/fotos.js",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARQUIVOS.map((a) => new Request(a, { cache: "reload" })))));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil((async () => {
    for (const nome of await caches.keys()) {
      if (nome.startsWith("minhas-unhas-") && nome !== CACHE) await caches.delete(nome);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", (evento) => {
  if (evento.data === "atualizar") self.skipWaiting();
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  evento.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const achado = await cache.match(req, { ignoreSearch: true });
    if (achado) return achado;
    if (req.mode === "navigate") {
      const pagina = await cache.match("./index.html");
      if (pagina) return pagina;
    }
    return fetch(req);
  })());
});
