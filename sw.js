/* =========================================================
   RISE OF KAEL — sw.js (service worker)
   Guarda os arquivos do jogo para funcionar offline.
   IMPORTANTE: ao publicar uma versão nova, aumente CACHE
   (ex.: 'kael-v3') para os jogadores receberem a atualização.
   ========================================================= */
const CACHE = 'kael-v13';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest',
  'js/config.js', 'js/icons.js', 'js/progress.js', 'js/audio.js', 'js/world.js', 'js/entities.js',
  'js/events.js', 'js/story.js', 'js/render.js', 'js/scenery.js', 'js/smith.js', 'js/quests.js', 'js/atmos.js', 'js/moves.js', 'js/open.js', 'js/home.js', 'js/lands.js', 'js/skills.js', 'js/endgame.js', 'js/hunts.js', 'js/life.js', 'js/titlescene.js', 'js/ui.js', 'js/input.js', 'js/main.js',
  'fonts/Cinzel.ttf', 'fonts/Alegreya.ttf',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rede primeiro (pega a versão nova quando há internet); sem internet, usa o que está guardado
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    // no-cache: sempre confere com o servidor (evita o navegador entregar arquivo velho)
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
