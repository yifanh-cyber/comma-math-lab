/* 逗點 AI 數學未來實驗室 — 共用介面元件 */
(function (global) {
  'use strict';

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const qs = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => [...root.querySelectorAll(sel)];
  const param = (k) => new URLSearchParams(location.search).get(k);

  /* 圖片載入失敗的收尾。
   *
   * 全站的內容圖都是 WebP，而且沒有 PNG／JPEG 的備胎 —— 所以這裡不是在
   * 處理「瀏覽器不支援 WebP」（Safari 14 之後都支援了），而是處理真正會
   * 發生的那幾種：檔案沒推上去、路徑打錯、Service Worker 存到半截、
   * 教室網路在載圖載到一半斷掉。
   *
   * 那幾種情況下瀏覽器會自己畫一個破掉的圖示，旁邊還露出 alt 文字。
   * 學生讀到的是「這個網站壞了」，而不是「這張圖沒載到」—— 差別在於
   * 前者會讓他直接關掉。
   *
   * 作法是把 src 換成一張內嵌的 SVG 佔位圖，元素本身還是 <img>：
   * 這樣 .keyvis img、.col-img 這些既有的尺寸規則全部照舊生效，
   * 版面不會塌也不會跳，alt 也還留在元素上給朗讀軟體用。 */
  const DEAD_SVG = 'data:image/svg+xml,' + encodeURIComponent(
    /* width／height 要寫死。佔位圖是用 object-fit:none 畫的（見 app.css 的
     * .img-dead），那是「照原尺寸置中」—— SVG 沒有內稟尺寸的話，
     * 瀏覽器會退回預設的 300×150，在 104px 高的橫幅裡就爆框了。 */
    '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="none" '
    + 'stroke="#6f8cab" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="3" y="5" width="18" height="14" rx="2"/>'
    + '<circle cx="8.6" cy="10" r="1.5"/>'
    + '<path d="M3.6 16.6 9 11.6l3.4 3L15.8 11l4.6 4.6"/></svg>');

  function imgFailed(img) {
    /* 同一張只換一次。佔位圖是 data: URI 不會再失敗，但萬一哪天換成外部檔，
     * 沒有這道鎖就會變成 error → 換 src → error 的無限迴圈。 */
    if (img.dataset.imgDead) return;
    img.dataset.imgDead = '1';
    img.classList.add('img-dead');
    img.removeAttribute('srcset');
    /* 換圖之前先把原本的長寬比釘住。
     * width／height 屬性給的比例只是「圖還沒載到時的暫定值」——
     * 一旦有了真實的圖，瀏覽器就改用圖自己的比例。佔位圖是 44×44 的正方形，
     * 於是只鎖寬度的格子（停泊圖那七艘艙門是 width:100%、height:auto）
     * 會從 208×120 變成 208×208，整圈軌道被撐開。
     * 明寫 aspect-ratio 就壓得住；寬高兩邊都由 CSS 決定的（主視覺、標本圖）
     * 本來就用不到這個值，寫了也不影響。 */
    const w = Number(img.getAttribute('width')), h = Number(img.getAttribute('height'));
    if (w > 0 && h > 0) img.style.aspectRatio = `${w} / ${h}`;
    img.src = DEAD_SVG;
  }

  /* error 事件不冒泡，但會在捕獲階段經過 document，所以掛一個就夠 ——
   * 包含之後才用 innerHTML 塞進來的圖（標本卡、太空人立繪、停泊圖）。 */
  document.addEventListener('error', (e) => {
    if (e.target && e.target.tagName === 'IMG') imgFailed(e.target);
  }, true);

  /* HTML 裡寫死的那幾張（首頁太空人、學習艙探索艇、標本艙前哨站）可能在
   * ui.js 執行之前就已經失敗，那一次的 error 事件沒有人接得到。
   * complete 為真、naturalWidth 卻是 0，就是載失敗。 */
  const sweepImages = () => qsa('img').forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) imgFailed(img);
  });
  sweepImages();
  global.addEventListener('load', sweepImages);

  const NAV = [
    { href: 'index.html', label: '星港大廳', key: 'home' },
    { href: 'grade.html', label: '學習艙', key: 'grade' },
    { href: 'dashboard.html', label: '能力分析', key: 'dash' },
    { href: 'collect.html', label: '標本艙', key: 'collect' },
    { href: 'about.html', label: '關於課程', key: 'about' },
  ];

  /** 太空人階級：一年級見習生，六年級艦長，第七階是六艙之外的菁英艙 */
  const CREW_RANK = [
    { name: '見習生', en: 'CADET' },
    { name: '實習太空人', en: 'ROOKIE' },
    { name: '任務專員', en: 'SPECIALIST' },
    { name: '飛行工程師', en: 'ENGINEER' },
    { name: '副駕駛', en: 'CO-PILOT' },
    { name: '艦長', en: 'CAPTAIN' },
    { name: '星際指揮官', en: 'COMMANDER' },
  ];
  const crewRank = (g) => CREW_RANK[Math.min(6, Math.max(0, g - 1))];
  /* 第 7 階是菁英艙，不是七年級。底下三個小工具是全站唯一的判斷點，
   * 其他頁面一律呼叫它們，不要各自寫 `grade === 7 ? …`，
   * 不然哪天菁英艙改編號，又要全站翻一次。 */
  const 菁英 = (g) => Number(g) === 7;
  /** 太空人立繪檔名：菁英艙的檔名是 crew-ex.webp */
  const crewFile = (g) => (菁英(g) ? 'ex' : Number(g));
  /** 「X 年級太空人」的稱呼；菁英艙沒有年級 */
  const crewWho = (g) => (菁英(g) ? '菁英太空人' : `${g} 年級太空人`);
  /** 標題用的艙別前綴 */
  const crewPod = (g) => (菁英(g) ? '菁英艙' : `${g}年級`);
  /** 階級點點；菁英艙改用三顆菱形，跟六個年級的圓點區隔開 */
  const crewPips = (g) => (菁英(g) ? '✦✦✦' : '●'.repeat(g));
  const SUITS = ['#f1d7da', '#e8e4ef', '#dcebe4', '#e9e6d5', '#dbe6f0', '#efe0d6'];
  const crewSuit = (g) => SUITS[Math.min(5, Math.max(0, g - 1))];

  /* 逗點人本體：一顆立方體 + 四隻逗點（手腳）。
     以下四條路徑是直接從品牌檔 逗點人LOGO-黑-去背.png 描出來的輪廓，
     各自已正規化成寬度 100 的區塊（高度見註解）。 */
  const ARM_L = 'M75.0,0.0L77.8,4.6L93.5,61.1L50.9,81.5L59.3,96.3L70.4,108.3L80.6,115.7L92.6,121.3L100.0,122.2L100.0,124.1L80.6,129.6L63.9,128.7L46.3,123.1L29.6,113.0L18.5,102.8L12.0,93.5L3.7,73.1L0.0,54.6L0.0,37.0L75.0,0.9Z'; // 100 x 129.6
  const ARM_R = 'M0.0,0.0L96.3,10.2L100.0,35.2L100.0,61.1L98.1,75.0L94.4,89.8L85.2,109.3L73.1,123.1L63.0,130.6L49.1,137.0L32.4,140.7L46.3,125.0L58.3,106.5L65.7,88.0L66.7,75.0L5.6,68.5L0.0,0.9Z'; // 100 x 140.7
  const LEG_L = 'M84.8,0.0L91.3,1.1L79.3,8.7L67.4,21.7L58.7,35.9L53.3,53.3L94.6,57.6L100.0,122.8L4.3,106.5L2.2,105.4L0.0,97.8L0.0,78.3L3.3,64.1L10.9,46.7L25.0,27.2L41.3,14.1L56.5,6.5L70.7,2.2L84.8,1.1Z'; // 100 x 122.8
  const LEG_R = 'M0.0,0.0L17.4,0.0L33.7,3.3L45.7,7.6L66.3,19.6L81.5,34.8L89.1,45.7L96.7,62.0L100.0,76.1L100.0,98.9L96.7,104.3L5.4,122.8L3.3,57.6L43.5,50.0L43.5,45.7L28.3,21.7L14.1,8.7L0.0,1.1Z'; // 100 x 122.8
  const CUBE_TOP = '40,51 50,38 76,34 66,47';
  const CUBE_SIDE = '66,47 76,34 77,57 67,71';
  const CUBE_FRONT = '40,51 66,47 67,71 41,67';

  /** 一隻逗點手腳：把寬 100 的輪廓縮成寬 w，左上角落在 (x,y) */
  function limb(d, x, y, w, fill, stroke) {
    const s = w / 100;
    const sw = stroke ? ` stroke="${stroke}" stroke-width="${(1.5 / s).toFixed(1)}" stroke-linejoin="round"` : '';
    return `<path d="${d}" fill="${fill}"${sw}
      transform="translate(${x} ${y}) scale(${s.toFixed(4)})"/>`;
  }

  /** 四肢的擺位（120×120 畫布） */
  const LIMBS = [[ARM_L, 2, 18, 27], [ARM_R, 91, 14, 27], [LEG_L, 24, 79, 24], [LEG_R, 72, 79, 24]];
  const limbs = (fill, stroke) => LIMBS.map((p) => limb(p[0], p[1], p[2], p[3], fill, stroke)).join('');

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
      const at = o.x == null ? '' : ` x="${o.x}" y="${o.y}"`;
      return `<svg class="mascot flat" viewBox="0 0 120 120" width="${size}" height="${size}"${at} aria-hidden="true">
        <g transform="translate(60 60) scale(.86) translate(-60 -60)">
          ${limbs('currentColor')}
          <circle cx="60" cy="52" r="29" fill="none" stroke="currentColor" stroke-width="3.6"/>
          <g fill="currentColor" stroke="${seam}" stroke-width="2.4" stroke-linejoin="round">
            <polygon points="${CUBE_TOP}"/><polygon points="${CUBE_SIDE}"/><polygon points="${CUBE_FRONT}"/>
          </g>
        </g>
      </svg>`;
    }

    const pips = Array.from({ length: rank }, (_, i) =>
      `<circle cx="${(60 - ((rank - 1) * 4.6) / 2 + i * 4.6).toFixed(1)}" cy="90" r="1.9"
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

      <!-- 天線 -->
      <path fill="none" stroke="${gold ? '#f0c04a' : suit}" stroke-width="2.4" stroke-linecap="round" d="M66 27l6-12"/>
      <circle fill="#E63946" cx="73" cy="12" r="3.2"/>

      <!-- 四隻逗點：手與腳 -->
      ${limbs(suit, 'rgba(0,0,0,.22)')}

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

  /** 階級階梯：六階一路點亮，看得到下一盞燈要多少 XP */
  function rankLadder(xp, mini) {
    const R = global.MathLab.progress.RANKS;
    let ci = 0;
    R.forEach((r, i) => { if (xp >= r.min) ci = i; });
    const nx = R[ci + 1];
    const local = nx ? (xp - R[ci].min) / (nx.min - R[ci].min) : 1;
    const fill = ((ci + local) / (R.length - 1)) * 100;
    const nodes = R.map((r, i) => `<div class="rl-node${i < ci ? ' on' : i === ci ? ' on cur' : ''}">
        <i></i><b>${esc(r.name)}</b><span class="mono">${r.min === 0 ? '起點' : r.min + ' XP'}</span>
      </div>`).join('');
    return `<div class="rank-ladder${mini ? ' mini' : ''}">
      <div class="rl-track"><span style="width:${Math.max(0, Math.min(100, fill)).toFixed(1)}%"></span></div>
      <div class="rl-row">${nodes}</div>
      <div class="rl-cap mono">${nx
        ? `目前 ${xp} XP ／ 再 <b>${nx.min - xp} XP</b> 點亮「${esc(nx.name)}」`
        : `${xp} XP · 已點亮全部 ${R.length} 階`}</div>
    </div>`;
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
    /* Safari 無痕模式、以及把第三方 cookie 全擋掉的設定下，
     * 光是讀 sessionStorage 就會丟 SecurityError，整個 intro() 連同後面的
     * 頁面初始化會一起停掉（首頁就白一片）。這裡失敗就當作「沒播過」照常播。 */
    const 記過 = (k, v) => {
      try { return v === undefined ? sessionStorage.getItem(k) : sessionStorage.setItem(k, v); } catch (e) { return null; }
    };
    if (!force && 記過('commaMathLab.intro')) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (qs('.warp')) return;
    記過('commaMathLab.intro', '1');
    const el = document.createElement('div');
    el.className = 'warp';
    /* 整塊不能掛 aria-hidden：裡面的 SKIP 是可聚焦的按鈕，
     * 放在 aria-hidden 裡等於讓鍵盤使用者 Tab 得到、但螢幕報讀器唸不出來，
     * 只聽得到「按鈕」兩個字卻不知道按下去會怎樣。
     * 改成只把純裝飾的部分藏起來，動畫本身用 status 告知、SKIP 保持可用。 */
    el.setAttribute('role', 'status');
    el.setAttribute('aria-label', '正在接入地球軌道學習站');
    /* 地球改用設計稿那張「地球與軌道衛星環」，整張鋪滿、由遠推近。
     * 之前是 canvas 即時算圖，畫得出來但終究像示意圖；
     * 既然有畫好的主視覺，就讓它自己進站。 */
    el.innerHTML = `
      <img class="warp-art" src="assets/img/warp-earth.webp" alt="" aria-hidden="true"
        width="1600" height="900" fetchpriority="high" decoding="async">
      <div class="warp-veil" aria-hidden="true"></div>
      <div class="warp-burst" aria-hidden="true"></div>
      <div class="warp-txt" aria-hidden="true">
        <span class="wt1">COMMA MATH LAB</span>
        <span class="wt2">正在接入地球軌道學習站⋯</span>
        <div class="warp-bar"><i></i></div>
      </div>
      <button class="warp-skip" type="button" aria-label="跳過進站動畫，也可以按 Esc" title="跳過（Esc）">SKIP ▸</button>`;
    document.body.appendChild(el);
    if (global.MathLab.sfx) global.MathLab.sfx.play('warp');
    /* Esc 要能跳。滿版遮罩蓋在畫面上時，Esc 是多數人的第一反應，
     * 按了沒反應就只能瞪著它跑完 —— 而這頁的 SKIP 鈕在手機上還得先找。
     *
     * 監聽掛在 document 而不是 el：遮罩沒有自動聚焦（刻意不搶，
     * 搶了反而會把原本的焦點弄丟），鍵盤事件根本不會經過它。
     * close 時一定要解掉，否則每重播一次就多留一個監聽器，
     * 而且 el 已經移除，之後按 Esc 等於在對一個不存在的東西做事。 */
    const esc = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { document.removeEventListener('keydown', esc); el.remove(); };
    document.addEventListener('keydown', esc);
    el.querySelector('.warp-skip').addEventListener('click', close);
    el.addEventListener('animationend', (e) => { if (e.animationName === 'warpOut') close(); });
    /* 2.3 秒就讓路：進站動畫再漂亮，擋在選太空人前面久了就只是等待 */
    setTimeout(close, 2300);
  }

  function renderConsole(active) {
    starfield();
    if (/(^|\/)(index\.html)?$/.test(location.pathname)) intro();
    const el = qs('#console');
    if (!el) return;
    el.innerHTML = `
      <div class="console-inner">
        ${/* 品牌區整塊改用主視覺切下來的兩片圖：左邊太空人、右邊字樣。
            字樣是圖，沒有可選取的文字，所以站名要靠 aria-label 補回去，
            不然讀螢幕的人聽到的會是一個沒有名字的連結。 */ ''}
        <a class="brand" href="index.html" aria-label="AI 數學未來實驗室 Comma Math Lab｜回首頁">
          <img class="brand-mark" src="assets/img/brand-mark.webp" alt="" width="176" height="169">
          <img class="brand-word" src="assets/img/brand-word.webp" alt="" width="600" height="160">
        </a>
        <span class="console-live"><span class="dot-live"></span>ORBIT LINK ONLINE · 星圖即時生成題目</span>
        <nav class="console-nav" aria-label="主選單">
          ${NAV.map((n) => `<a href="${n.href}" class="${n.key === active ? 'on' : ''}"${n.key === active ? ' aria-current="page"' : ''}>${n.label}</a>`).join('')}
        </nav>
        <button class="sfx-btn" id="sfxBtn" type="button" aria-pressed="${S.on}"
          aria-label="開啟或關閉宇宙音效與背景音樂"
          title="開啟／關閉宇宙音效">${sfxIcon(S.on)}</button>
      </div>`;
    const b = qs('#sfxBtn');
    b.addEventListener('click', () => {
      S.setOn(!S.on);
      b.setAttribute('aria-pressed', String(S.on));
      b.innerHTML = sfxIcon(S.on);
    });
  }

  const S = global.MathLab.sfx || { on: false, setOn() {}, play() {}, ambient() {} };

  /** 喇叭圖示；關閉時少兩道音波並打一條斜線 */
  function sfxIcon(isOn) {
    return `<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none"
      stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" fill="currentColor" stroke="none"/>
      ${isOn
        ? '<path d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path d="M18.2 6.6a7.8 7.8 0 0 1 0 10.8"/>'
        : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>'}
    </svg><span class="sfx-lab">${isOn ? 'SFX' : 'MUTE'}</span>`;
  }

  function renderFoot() {
    const el = qs('#foot');
    if (!el) return;
    /* 派作業是給老師的，放主選單會占掉學生的位子，但又不能藏到沒人找得到，
     * 所以固定放在頁尾。 */
    el.innerHTML = `
      <div class="shell foot-inner">
        <span>COMMA CLASSROOM · AI MATH LAB</span>
        <span><a href="index.html">← 回星港大廳</a>　·　<a href="teacher.html">老師：派作業</a>　·　<button class="foot-replay" type="button">▸ 重播進站動畫</button></span>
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
      /* 讀螢幕軟體要唸出這行字，不然視障使用者完全不知道剛剛發生什麼事 */
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    if (global.MathLab.sfx) global.MathLab.sfx.play('toast');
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
    /* 模組名稱最長 8 個字（多邊形面積與性質），呼叫端以前一律砍成 4 個字再傳進來，
     * 於是「一元一次方程式」在圖上寫著「一元一次」、「平方根與畢氏」變成「平方根與」。
     * 雷達圖只有這一個地方告訴學生每個角是什麼，砍掉字等於把圖變成猜謎。
     * 改成超過 5 個字就折成兩行，一個字都不丟。
     * 折點取一半（向上取整），「多邊形面積與性質」會是「多邊形面」＋「積與性質」，
     * 比固定砍前 4 個字好讀，而且兩行寬度差最小。 */
    const 折 = (s) => (s.length <= 5 ? [s] : [s.slice(0, Math.ceil(s.length / 2)), s.slice(Math.ceil(s.length / 2))]);
    const labels = data.map((d, i) => {
      const [x, y] = pt(i, 1.34);
      const anchor = Math.abs(x - cx) < 6 ? 'middle' : x > cx ? 'start' : 'end';
      const ls = 折(String(d.label));
      /* 兩行的時候整組往上提半行，讓文字塊的中心仍對齊那個角，
       * 不然下半圈的標籤會往外掉、看起來不是掛在軸上 */
      const y0 = y + 3 - (ls.length - 1) * 4.6;
      return `<text x="${x.toFixed(1)}" y="${y0.toFixed(1)}" text-anchor="${anchor}">${ls
        .map((t, j) => `<tspan x="${x.toFixed(1)}" dy="${j ? 9.2 : 0}">${esc(t)}</tspan>`).join('')}</text>`;
    }).join('');
    /* 上下也要留白：標籤畫在半徑 1.34 倍處，折成兩行之後最底下那行會壓到
     * size 的邊界外，被 SVG 裁掉半截字。 */
    return `<div class="radar"><svg viewBox="-30 -8 ${size + 60} ${size + 22}" role="img" aria-label="能力雷達圖">
      ${rings}${axes}${shape}${dots}${labels}</svg></div>`;
  }

  /* 離線快取：教室網路不穩時還能繼續練。
   * file:// 直接開檔沒有 serviceWorker，所以要先確認存在。 */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    global.addEventListener('load', () => {
      /* updateViaCache:'none' 是必要的。瀏覽器預設會讓 sw.js 自己走 HTTP 快取，
       * 而 GitHub Pages 回 max-age=600 —— 也就是改完推上去之後，
       * 已經裝過的裝置最久要十分鐘才會發現有新版 SW，期間拿到的全是舊檔。
       * 設成 none 代表每次檢查更新都真的去問伺服器。 */
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .catch(() => { /* 註冊失敗就走純線上 */ });
    });
  }

  global.MathLab = Object.assign(global.MathLab || {}, {
    ui: {
      renderConsole, renderFoot, toast, starStr, segBar, radar, intro, mascot, rankLadder,
      crewRank, crewSuit, crewFile, crewWho, crewPod, crewPips, esc, qs, qsa, param,
    },
  });
})(window);
