/* 逗點 AI 數學實驗室 — 離線快取
 * 策略一律是「先連網、連不到才用快取」。
 * 反過來做（cache-first）在 GitHub Pages 上會讓學生卡在舊版本，
 * 而這個站沒有後端，更新全靠重新抓檔。 */
const CACHE = 'comma-math-lab-v1';
const SHELL = [
  './',
  './index.html',
  './grade.html',
  './play.html',
  './dashboard.html',
  './about.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/engine.js',
  './assets/js/progress.js',
  './assets/js/earth.js',
  './assets/js/sfx.js',
  './assets/js/ui.js',
  './assets/js/zhuyin.js',
  './assets/js/page-home.js',
  './assets/js/page-grade.js',
  './assets/js/page-play.js',
  './assets/js/page-dashboard.js',
  './assets/img/favicon-32.png',
  './assets/img/icon-180.png',
  './assets/img/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    /* 少一個檔就整批失敗太脆弱，逐檔收，抓不到的下次再補 */
    .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => { /* 容量滿了就算了 */ });
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))),
  );
});
