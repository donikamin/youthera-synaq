// Сервис-воркер Мүмкіндік. Стратегия простая и объяснимая:
//  - страницы (лендинг и приложение): сначала сеть, при ошибке сохранённая копия → открываются офлайн;
//  - статика (/static/*, /assets/*, иконки, шрифты): из кэша, иначе сеть и в кэш;
//  - запросы к Supabase не кэшируем: свежесть заявок важнее, офлайн-копию дат держит само приложение;
//  - карты Яндекса и посты Instagram не кэшируем: это чужие виджеты.
const CACHE = 'mumkindik-v3';
const SHELL = ['/app.html', '/manifest.webmanifest', '/icon.svg'];
const FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET') return;
  const same = url.origin === self.location.origin;
  if (!same && !FONTS.includes(url.hostname)) return;

  if (req.mode === 'navigate') {
    const key = url.pathname.startsWith('/app') ? '/app.html' : '/';
    e.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); return res; })
        .catch(() => caches.match(key).then((hit) => hit || caches.match('/app.html'))),
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
