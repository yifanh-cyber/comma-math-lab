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
    { href: 'guide.html', label: '使用手冊', key: 'guide' },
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
        ${/* 尾巴原本還有「· 星圖即時生成題目」。主選單加到六項、右邊又多了
             造訪計數之後，這一列的總寬變成 1200px，而 .console-inner 的
             max-width 是寫死的 1180 —— 螢幕再寬也不會變，所以不是某個
             解析度放不下，是永遠放不下，主選單會固定折成兩行。
             這七個字首頁大標本來就講過一次（「每一題都由演算法即時生成」），
             是這一列裡最便宜的 107px。 */ ''}
        <span class="console-live"><span class="dot-live"></span>ORBIT LINK ONLINE</span>
        <nav class="console-nav" aria-label="主選單">
          ${NAV.map((n) => `<a href="${n.href}" class="${n.key === active ? 'on' : ''}"${n.key === active ? ' aria-current="page"' : ''}>${n.label}</a>`).join('')}
        </nav>
        <div class="audio-ctl">
          <button class="sfx-btn" id="sfxBtn" type="button" aria-pressed="${S.on}"
            aria-label="開啟或關閉宇宙音效與背景音樂"
            title="開啟／關閉宇宙音效">${sfxIcon(S.on)}</button>
          ${bgmMarkup()}
          ${visitMarkup()}
        </div>
      </div>`;
    const b = qs('#sfxBtn');
    b.addEventListener('click', () => {
      S.setOn(!S.on);
      b.setAttribute('aria-pressed', String(S.on));
      b.innerHTML = sfxIcon(S.on);
    });
    bindBgm();
    countVisit();
  }

  /* 造訪計數。
   *
   * 這站沒有後端，數字只能跟外部服務要。用的是 Abacus（免註冊、免金鑰、
   * CORS 開放）—— 先前常見的 countapi.xyz 已經停止服務，別再接那個。
   *
   * 送出去的只有「有人打開了這一頁」，沒有任何學習紀錄、沒有 cookie、
   * 沒有識別碼。但它終究是一個對外請求，所以 about／guide 兩頁的
   * 「不會把資料送到任何地方」那句得跟著改口徑，不能繼續寫成全稱。
   *
   * 這個 key 是用 /create/?initializer=1219 開的，所以上線第一次造訪就是
   * 1220 —— 老闆指定的起算基數。基數放在服務端而不是寫成 JS 裡的
   * 「value + 1220」，是因為後者任何人按 F12 都看得到自己被墊了多少。
   * 要改數字得用建立當下發的 admin_key，存在 ~/.comma/math-lab-abacus-key.txt，
   * 刻意放在 repo 外、不進版控（這是公開 repo）。改值是 POST /set/，key 放
   * Authorization: Bearer 標頭 —— 塞進查詢字串的話會被 308 丟到說明頁。 */
  const VISIT_URL = 'https://abacus.jasoncameron.dev/hit/comma-math-lab/site';
  const VISIT_CACHE = 'commaMathLab.visits';

  function visitMarkup() {
    /* 先不給數字也不佔位：拿不到就讓它一直藏著。
     * 預設畫一個「VISITS —」在那邊，服務掛掉時反而更像壞了。 */
    return `
      <span class="sfx-btn visit-ct" id="visitCt" hidden title="這個網站被打開過的總次數">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none"
          stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
        </svg><span class="sfx-lab">VISITS <span id="visitNum"></span></span>
      </span>`;
  }

  function countVisit() {
    const el = qs('#visitCt');
    const num = qs('#visitNum');
    if (!el || !num) return;
    const show = (v) => {
      /* 千分位讓五位數以上還讀得出來；數字用 tabular-nums 排，
       * 不然每翻一位整條主控列都會跟著抖一下。 */
      num.textContent = Number(v).toLocaleString('en-US');
      el.hidden = false;
    };

    /* 一次 session 只加一次。不擋的話，學生在站內點七頁就被算成七次造訪，
     * 數字會變成「頁面瀏覽數」—— 那不是右上角那個詞的意思。 */
    let cached = null;
    try { cached = sessionStorage.getItem(VISIT_CACHE); } catch (e) { /* 封鎖 storage 就每頁都算 */ }
    if (cached) { show(cached); return; }

    fetch(VISIT_URL, { mode: 'cors', cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || typeof d.value !== 'number') return;
        try { sessionStorage.setItem(VISIT_CACHE, String(d.value)); } catch (e) { /* 同上 */ }
        show(d.value);
      })
      /* 離線、被擋廣告、服務停掉 —— 一律就是不顯示。
       * 這個數字跟「能不能做題」毫無關係，不該讓它把主控列弄出錯誤訊息。 */
      .catch(() => {});
  }

  /* 背景音樂選單。音效開關只管「要不要有聲音」，這顆管「要哪一首」——
   * 兩件事分開兩顆鈕，不要做成一顆按鈕按六下循環：
   * 想從第一首換到第五首要按四下，而且每按一下音樂都重啟一次。 */
  function bgmMarkup() {
    const list = S.MUSIC || [];
    if (list.length < 2) return '';
    const cur = list.find((m) => m.key === S.music) || list[0];
    return `
      <div class="bgm-wrap">
        <button class="sfx-btn bgm-btn" id="bgmBtn" type="button" aria-expanded="false"
          aria-haspopup="true" aria-label="選擇背景音樂風格，目前是${cur.name}"
          title="選擇背景音樂風格">
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none"
            stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>
          </svg><span class="sfx-lab" id="bgmLab">${esc(cur.en)}</span>
        </button>
        <div class="bgm-pop" id="bgmPop" hidden>
          <p class="bgm-head">背景音樂風格</p>
          ${list.map((m) => `
            <button class="bgm-opt${m.key === cur.key ? ' on' : ''}" type="button" data-bgm="${m.key}">
              <span class="bgm-nm">${esc(m.name)}<i>${esc(m.en)}</i></span>
              <span class="bgm-zh">${esc(m.zh)}</span>
            </button>`).join('')}
          <p class="bgm-note">換了會從頭播放。選擇會記在這台裝置上。</p>
        </div>
      </div>`;
  }

  function bindBgm() {
    const btn = qs('#bgmBtn');
    const pop = qs('#bgmPop');
    if (!btn || !pop) return;
    const open = (v) => {
      pop.hidden = !v;
      btn.setAttribute('aria-expanded', String(v));
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      open(pop.hidden);
    });
    pop.addEventListener('click', (e) => {
      e.stopPropagation();
      const o = e.target.closest('[data-bgm]');
      if (!o) return;
      S.setMusic(o.dataset.bgm);
      /* 沒開音效時也讓選，但要讓人知道現在還是靜音的 —— 不然選了半天沒聲音，
       * 第一個念頭會是「這個功能壞了」而不是「我忘了開喇叭」。 */
      if (!S.on) S.setOn(true);
      qsa('.bgm-opt', pop).forEach((x) => x.classList.toggle('on', x === o));
      const cur = (S.MUSIC || []).find((m) => m.key === o.dataset.bgm);
      if (cur) {
        const lab = qs('#bgmLab');
        if (lab) lab.textContent = cur.en;
        btn.setAttribute('aria-label', `選擇背景音樂風格，目前是${cur.name}`);
      }
      open(false);
    });
    /* 點空白處與按 Esc 都要能關。彈出層蓋在畫面上卻只能再按一次原來那顆鈕才關得掉，
     * 在手機上等於要去戳一顆已經被選單蓋住一半的按鈕。 */
    document.addEventListener('click', () => open(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') open(false); });
  }

  /* MUSIC 給空陣列，bgmMarkup() 就會整塊不輸出 —— 沒有音訊的頁面不要留一顆打不開的鈕 */
  const S = global.MathLab.sfx
    || { on: false, music: '', MUSIC: [], setOn() {}, setMusic() {}, play() {}, ambient() {} };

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
    /* value 為 null 代表那個模組一題都沒作答。整艙都是 null 時不畫形狀 ——
     * 畫出來會是一個縮在中心的小紅點，跟「練過但全錯」長得一模一樣。
     * 改成在正中央寫「未開啟」，一眼就分得出是還沒開始還是練壞了。 */
    const 未開啟 = data.every((d) => d.value === null);
    const pts = data.map((d, i) => pt(i, Math.max(0.03, (d.value || 0) / 100)));
    const shape = 未開啟 ? '' : `<polygon class="shape" points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}"/>`;
    const dots = 未開啟 ? `<text class="radar-empty" x="${cx}" y="${cy + 4}" text-anchor="middle">未開啟</text>`
      : pts.map((p) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.2"/>`).join('');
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
      renderConsole, renderFoot, toast, starStr, segBar, radar, intro, rankLadder,
      crewRank, crewFile, crewWho, crewPod, crewPips, esc, qs, qsa, param,
    },
  });
})(window);
