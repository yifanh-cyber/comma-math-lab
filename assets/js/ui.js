/* 逗點 AI 數學實驗室 — 共用介面元件 */
(function (global) {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
  const param = (k) => new URLSearchParams(location.search).get(k);

  const NAV = [
    { href: 'index.html', label: '星港大廳', key: 'home' },
    { href: 'grade.html', label: '學習艙', key: 'grade' },
    { href: 'dashboard.html', label: '能力分析', key: 'dash' },
    { href: 'about.html', label: '關於課程', key: 'about' },
  ];

  /** 太空人階級：一年級見習生，六年級艦長，愈高年級愈厲害 */
  const CREW_RANK = [
    { name: '見習生', en: 'CADET' },
    { name: '實習太空人', en: 'ROOKIE' },
    { name: '任務專員', en: 'SPECIALIST' },
    { name: '飛行工程師', en: 'ENGINEER' },
    { name: '副駕駛', en: 'CO-PILOT' },
    { name: '艦長', en: 'CAPTAIN' },
  ];
  const crewRank = (g) => CREW_RANK[Math.min(5, Math.max(0, g - 1))];
  const SUITS = ['#f1d7da', '#e8e4ef', '#dcebe4', '#e9e6d5', '#dbe6f0', '#efe0d6'];
  const crewSuit = (g) => SUITS[Math.min(5, Math.max(0, g - 1))];

  /* 逗點人本體：一顆立方體 + 四隻逗點（手腳），與品牌 LOGO 同構 */
  const COMMA_D = 'M13 0A13 13 0 1 0 13 26C9 34 5 39 0 44C16 40 26 28 26 13A13 13 0 0 0 13 0Z';
  const CUBE_TOP = '40,51 50,38 76,34 66,47';
  const CUBE_SIDE = '66,47 76,34 77,57 67,71';
  const CUBE_FRONT = '40,51 66,47 67,71 41,67';

  /** 一隻逗點手腳：逗點的頭落在 (x,y)，尾巴朝身體中心 */
  function limb(x, y, s, flip, fill, stroke) {
    const sw = stroke ? ` stroke="${stroke}" stroke-width="${(1.6 / s).toFixed(2)}" stroke-linejoin="round"` : '';
    return `<path d="${COMMA_D}" fill="${fill}"${sw}
      transform="translate(${x} ${y}) rotate(180) scale(${flip ? -s : s} ${s}) translate(-13 -13)"/>`;
  }

  /** 逗點人太空人：立方體裝進玻璃頭盔，四隻逗點變成手腳。
   *  o = { size, badge, rank, suit, flat, title } — flat 為單色剪影（給紅底的品牌圓用） */
  function mascot(o = {}) {
    const size = o.size || 72;
    const suit = o.suit || '#E6E6E6';
    const badge = o.badge == null ? '' : String(o.badge);
    const rank = Math.max(0, Math.min(6, Number(o.rank) || 0));
    const id = 'm' + Math.random().toString(36).slice(2, 8);
    const gold = rank >= 5;

    if (o.flat) {
      const seam = 'rgba(0,0,0,.36)';
      // 縮一點，四隻逗點才不會被品牌圓切掉
      return `<svg class="mascot flat" viewBox="0 0 120 120" width="${size}" height="${size}" aria-hidden="true">
        <g transform="translate(60 60) scale(.86) translate(-60 -60)">
          ${limb(20, 64, 0.56, false, 'currentColor')}
          ${limb(100, 64, 0.56, true, 'currentColor')}
          ${limb(43, 101, 0.58, false, 'currentColor')}
          ${limb(77, 101, 0.58, true, 'currentColor')}
          <circle cx="60" cy="52" r="29" fill="none" stroke="currentColor" stroke-width="3.6"/>
          <g fill="currentColor" stroke="${seam}" stroke-width="2.4" stroke-linejoin="round">
            <polygon points="${CUBE_TOP}"/><polygon points="${CUBE_SIDE}"/><polygon points="${CUBE_FRONT}"/>
          </g>
        </g>
      </svg>`;
    }

    const pips = Array.from({ length: rank }, (_, i) =>
      `<circle cx="${(57 - ((rank - 1) * 4.8) / 2 + i * 4.8).toFixed(1)}" cy="76" r="1.8"
        fill="${gold ? '#f0c04a' : '#ffffff'}" opacity=".9"/>`).join('');

    return `<svg class="mascot" viewBox="0 0 120 120" width="${size}" height="${size}"
        role="img" aria-label="${esc(o.title || '逗點人太空人')}">
      <defs>
        <radialGradient id="g${id}" cx="32%" cy="24%">
          <stop offset="0%" stop-color="rgba(255,255,255,.42)"/>
          <stop offset="58%" stop-color="rgba(150,180,215,.16)"/>
          <stop offset="100%" stop-color="rgba(20,30,50,.34)"/>
        </radialGradient>
        <linearGradient id="f${id}" x1="0" y1="0" x2="0.8" y2="1">
          <stop offset="0%" stop-color="#ff6b76"/>
          <stop offset="55%" stop-color="#E63946"/>
          <stop offset="100%" stop-color="#b21f2b"/>
        </linearGradient>
        <linearGradient id="t${id}" x1="0" y1="1" x2="0.4" y2="0">
          <stop offset="0%" stop-color="${suit}"/>
          <stop offset="100%" stop-color="#ffffff"/>
        </linearGradient>
      </defs>

      <!-- 生命維持背包與天線 -->
      <rect fill="#5a6070" x="80" y="25" width="14" height="28" rx="5"/>
      <rect fill="${gold ? '#f0c04a' : '#8d939f'}" x="83" y="31" width="8" height="3" rx="1.5"/>
      <path fill="none" stroke="${suit}" stroke-width="2.6" stroke-linecap="round" d="M86 25l8-11"/>
      <circle fill="#E63946" cx="95" cy="12" r="3.4"/>

      <!-- 四隻逗點：手與腳 -->
      ${limb(20, 64, 0.56, false, suit, 'rgba(0,0,0,.22)')}
      ${limb(100, 64, 0.56, true, suit, 'rgba(0,0,0,.22)')}
      ${limb(43, 101, 0.58, false, suit, 'rgba(0,0,0,.22)')}
      ${limb(77, 101, 0.58, true, suit, 'rgba(0,0,0,.22)')}

      <!-- 頸環與玻璃頭盔 -->
      <ellipse fill="${suit}" cx="60" cy="80" rx="17" ry="4.6"/>
      <circle fill="url(#g${id})" cx="60" cy="52" r="29"/>

      <!-- 立方體：逗點人的本體 -->
      <g stroke="#ffffff" stroke-width="2" stroke-linejoin="round">
        <polygon fill="url(#t${id})" points="${CUBE_TOP}"/>
        <polygon fill="#8d1620" points="${CUBE_SIDE}"/>
        <polygon fill="url(#f${id})" points="${CUBE_FRONT}"/>
      </g>
      ${badge ? `<text x="53.5" y="65" text-anchor="middle" font-size="17" font-weight="800"
        font-family="ui-monospace,monospace" fill="#fff">${esc(badge)}</text>` : ''}
      ${pips}

      <!-- 頭盔玻璃反光與盔圈 -->
      <ellipse fill="rgba(255,255,255,.3)" cx="45" cy="34" rx="10" ry="5.5" transform="rotate(-30 45 34)"/>
      <ellipse fill="rgba(111,227,255,.3)" cx="74" cy="68" rx="5.5" ry="2.8" transform="rotate(-30 74 68)"/>
      <circle fill="none" stroke="${gold ? '#f0c04a' : 'rgba(255,255,255,.55)'}"
        stroke-width="${gold ? 2.6 : 2}" cx="60" cy="52" r="29"/>
      <circle fill="none" stroke="rgba(230,57,70,.35)" stroke-width="1.1" cx="60" cy="52" r="25.5"/>
    </svg>`;
  }

  /** 深空星點背景：一次性產生 box-shadow 星圖，不做每幀運算 */
  function starfield() {
    if (qs('.starfield')) return;
    const wrap = document.createElement('div');
    wrap.className = 'starfield';
    wrap.setAttribute('aria-hidden', 'true');
    const W = 2400, H = 1800;
    const layer = (count, size, color, twinkle) => {
      const el = document.createElement('i');
      const sh = [];
      for (let i = 0; i < count; i++) {
        sh.push(`${(Math.random() * W).toFixed(0)}px ${(Math.random() * H).toFixed(0)}px 0 ${color}`);
      }
      el.style.width = el.style.height = `${size}px`;
      el.style.boxShadow = sh.join(',');
      if (twinkle) { el.className = 'tw'; el.style.animationDelay = `${-Math.random() * 6}s`; }
      return el;
    };
    wrap.appendChild(layer(190, 1, 'rgba(255,255,255,.55)'));
    wrap.appendChild(layer(70, 1.6, 'rgba(255,255,255,.8)', true));
    wrap.appendChild(layer(26, 2.2, 'rgba(255,150,158,.85)', true));
    wrap.appendChild(layer(18, 2, 'rgba(111,227,255,.8)', true));
    document.body.appendChild(wrap);
  }

  /** 進站動畫：一顆逼近的大星球，播完縮入星系。每個分頁只播一次。 */
  function intro(force) {
    if (!force && sessionStorage.getItem('commaMathLab.intro')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (qs('.warp')) return;
    sessionStorage.setItem('commaMathLab.intro', '1');
    const el = document.createElement('div');
    el.className = 'warp';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `
      <div class="warp-burst"></div>
      <div class="warp-stage">
        <div class="warp-planet"></div>
        <canvas class="warp-earth"></canvas>
      </div>
      <div class="warp-txt">
        <span class="wt1">COMMA MATH LAB</span>
        <span class="wt2">正在接入地球軌道學習站⋯</span>
        <div class="warp-bar"><i></i></div>
      </div>
      <button class="warp-skip" type="button">SKIP ▸</button>`;
    document.body.appendChild(el);
    const stopGlobe = global.MathLab.globe(el.querySelector('.warp-earth'), {
      px: 1160, scale: 0.45, pods: 6, litPod: 0,
    });
    const close = () => { stopGlobe(); el.remove(); };
    el.querySelector('.warp-skip').addEventListener('click', close);
    el.addEventListener('animationend', (e) => { if (e.animationName === 'warpOut') close(); });
    setTimeout(close, 3400);
  }

  function renderConsole(active) {
    starfield();
    if (/(^|\/)(index\.html)?$/.test(location.pathname)) intro();
    const el = qs('#console');
    if (!el) return;
    el.innerHTML = `
      <div class="console-inner">
        <a class="brand" href="index.html">
          <span class="brand-mark">${mascot({ size: 26, flat: true })}</span>
          <span>
            <span class="brand-name">AI 數學實驗室</span><br>
            <span class="brand-sub">Comma Math Lab</span>
          </span>
        </a>
        <span class="console-live"><span class="dot-live"></span>ORBIT LINK ONLINE · 星圖即時生成題目</span>
        <nav class="console-nav">
          ${NAV.map((n) => `<a href="${n.href}" class="${n.key === active ? 'on' : ''}">${n.label}</a>`).join('')}
        </nav>
      </div>`;
  }

  function renderFoot() {
    const el = qs('#foot');
    if (!el) return;
    el.innerHTML = `
      <div class="shell foot-inner">
        <span>COMMA CLASSROOM · AI MATH LAB</span>
        <span><a href="index.html">← 回星港大廳</a>　·　<button class="foot-replay" type="button">▸ 重播進站動畫</button></span>
        <span>進度儲存於此裝置瀏覽器</span>
      </div>`;
    el.querySelector('.foot-replay').addEventListener('click', () => intro(true));
  }

  let toastTimer = null;
  function toast(msg) {
    let el = qs('.toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    requestAnimationFrame(() => el.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  const starStr = (n, max = 3) =>
    `<span class="stars">${'<b>★</b>'.repeat(n)}${'★'.repeat(max - n)}</span>`;

  function segBar(filled, total) {
    return `<span class="seg-bar">${Array.from({ length: total }, (_, i) =>
      `<i class="${i < filled ? 'fill' : ''}"></i>`).join('')}</span>`;
  }

  /** 雷達圖（SVG），data: [{label, value 0-100}] */
  function radar(data, size = 190) {
    const cx = size / 2, cy = size / 2, r = size * 0.33;
    const n = data.length;
    const pt = (i, frac) => {
      const a = (Math.PI * 2 * i) / n - Math.PI / 2;
      return [cx + Math.cos(a) * r * frac, cy + Math.sin(a) * r * frac];
    };
    const rings = [0.25, 0.5, 0.75, 1].map((f) =>
      `<polygon class="grid-line" points="${data.map((_, i) => pt(i, f).map((v) => v.toFixed(1)).join(',')).join(' ')}"/>`).join('');
    const axes = data.map((_, i) =>
      `<line class="axis" x1="${cx}" y1="${cy}" x2="${pt(i, 1)[0].toFixed(1)}" y2="${pt(i, 1)[1].toFixed(1)}"/>`).join('');
    const pts = data.map((d, i) => pt(i, Math.max(0.03, d.value / 100)));
    const shape = `<polygon class="shape" points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}"/>`;
    const dots = pts.map((p) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2"/>`).join('');
    const labels = data.map((d, i) => {
      const [x, y] = pt(i, 1.34);
      const anchor = Math.abs(x - cx) < 6 ? 'middle' : x > cx ? 'start' : 'end';
      return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="${anchor}">${esc(d.label)}</text>`;
    }).join('');
    return `<div class="radar"><svg viewBox="-30 0 ${size + 60} ${size}" role="img" aria-label="能力雷達圖">
      ${rings}${axes}${shape}${dots}${labels}</svg></div>`;
  }

  global.MathLab = Object.assign(global.MathLab || {}, {
    ui: { renderConsole, renderFoot, toast, starStr, segBar, radar, intro, mascot, crewRank, crewSuit, esc, qs, qsa, param },
  });
})(window);
