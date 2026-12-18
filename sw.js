/* 逗點 AI 數學未來實驗室 — 離線快取
 * 策略一律是「先連網、連不到才用快取」。
 * 反過來做（cache-first）在 GitHub Pages 上會讓學生卡在舊版本，
 * 而這個站沒有後端，更新全靠重新抓檔。 */
const CACHE = 'comma-math-lab-v4';
const SHELL = [
  './',
  './index.html',
  './grade.html',
  './play.html',
  './dashboard.html',
  './collect.html',
  './teacher.html',
  './about.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/engine.js',
  './assets/js/progress.js',
  './assets/js/earth.js',
  './assets/js/sfx.js',
  './assets/js/share.js',
  './assets/js/ui.js',
  './assets/js/zhuyin.js',
  './assets/js/visual.js',
  './assets/js/speak.js',
  './assets/js/qr.js',
  './assets/js/page-home.js',
  './assets/js/page-grade.js',
  './assets/js/page-play.js',
  './assets/js/page-dashboard.js',
  './assets/js/page-collect.js',
  './assets/js/page-teacher.js',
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
      .catch(async () => {
        const c = await caches.open(CACHE);
        /* 先比完整網址，比不到就忽略查詢字串再比一次。
         * 快取裡存的是 ./play.html，學生點開的卻是 ./play.html?t=g3-div，
         * 預設的 match 會連 ?t=... 一起比對，離線時一律 miss，
         * 於是所有帶參數的深連結都掉到最後那行的 index.html，變成「離線就回首頁」。 */
        const hit = (await c.match(req)) || (await c.match(req, { ignoreSearch: true }));
        if (hit) return hit;
        /* 真的連這頁都沒快取過才退回首頁，而且只有「開啟頁面」時才退。
         * 缺的是圖片或 JS 卻硬塞一份 HTML 回去的話，錯誤會變得完全看不懂。 */
        if (req.mode === 'navigate') {
          return (await c.match('./index.html')) || new Response('離線中，而且這一頁還沒有快取過。', {
            status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
        return new Response('', { status: 504 });
      }),
  );
});
