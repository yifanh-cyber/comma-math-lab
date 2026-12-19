/* 標本艙 — 晶片的出口：收藏品與補簽卡 */
(function () {
  'use strict';
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('collect');
  U.renderFoot();

  /* 標本圖一律用設計稿輸出的實體成圖，不用 SVG 仿畫。
   * 圖是從兩張收藏介面設計稿上原樣裁下來的，所以卡片裡看到的
   * 就是設計稿上那一件，不會有「畫得像但不一樣」的落差。
   *
   * 裁切出來是方形，底色是設計稿的深藍。直接貼會看到一塊比卡片
   * 更亮的方格，所以 CSS 用 radial-gradient 當遮罩把四邊羽化掉。 */
  const icon = (id, name) =>
    `<img class="col-img" src="assets/img/specimen/${id}.webp" width="260" height="160"
       alt="${U.esc(name)}" loading="lazy" decoding="async">`;

  /* 右上角那枚線稿小徽章。和主圖同一個造型但只留輪廓，
   * 剪影狀態下主圖是全黑的，至少這裡看得出是什麼東西。 */
  const GLYPH = {
    'c-comet': '<circle cx="17" cy="7" r="3.4"/><path d="M14 10 L4 19 M16.5 12 L9 19.5 M11.5 8 L3 13"/>',
    'c-rover': '<rect x="4" y="8" width="16" height="6" rx="1.6"/><path d="M12 8 V4"/><rect x="9" y="2" width="6" height="3" rx="1"/><circle cx="7" cy="17" r="2.4"/><circle cx="12" cy="17" r="2.4"/><circle cx="17" cy="17" r="2.4"/>',
    'c-moon': '<path d="M15 3 a9 9 0 1 0 6 6 A7 7 0 0 1 15 3Z"/><circle cx="9" cy="13" r="1.8"/><circle cx="14" cy="17" r="1.2"/>',
    'c-ring': '<circle cx="12" cy="12" r="5.4"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-20 12 12)"/>',
    'c-seed': '<path d="M12 21 V11"/><path d="M12 12 C5 12 4 5 4 4 C5 4 12 4 12 12Z"/><path d="M12 14 C19 14 20 7 20 6 C19 6 12 6 12 14Z"/>',
    'c-suit': '<path d="M3 12 a9 9 0 0 1 18 0 v3 a9 7 0 0 1 -18 0Z"/><path d="M6.5 11.5 a5.5 5.5 0 0 1 11 0 v2 a5.5 4.5 0 0 1 -11 0Z"/>',
    'c-tele': '<rect x="2" y="9" width="15" height="5" rx="2" transform="rotate(-22 9 11)"/><path d="M8 15 L12 21 M15 12 L12 21 M8 21 h8"/>',
    'c-core': '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/><polygon points="12,7 17,9.6 17,14.4 12,17 7,14.4 7,9.6"/>',
    'c-jelly': '<path d="M3 12 a9 8 0 0 1 18 0 q-3 3 -9 3 q-6 0 -9 -3Z"/><path d="M7 15 q-1 5 -3 7 M11 15.6 q-1 5 -2 6.4 M13 15.6 q1 5 2 6.4 M17 15 q1 5 3 7"/>',
    'c-geode': '<path d="M4 21 h16"/><polygon points="12,2 16,9 14,21 9,21 8,9"/><polygon points="5,21 3,11 7,7 9,13"/><polygon points="19,21 21,12 17,8 15,13"/>',
    'c-flower': '<path d="M12 22 V12"/><ellipse cx="12" cy="6" rx="2.6" ry="5"/><ellipse cx="12" cy="6" rx="2.6" ry="5" transform="rotate(60 12 11)"/><ellipse cx="12" cy="6" rx="2.6" ry="5" transform="rotate(-60 12 11)"/><circle cx="12" cy="11" r="2"/>',
    'c-probe': '<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="11" ry="3.4" transform="rotate(-14 12 12)"/><circle cx="12" cy="11" r="2.6"/>',
    'c-gecko': '<path d="M21 17 q-4 1 -6 -1.6 q-3 -3 -6.6 -2 q-4 1 -5.4 -2 q-1.4 -3 1.6 -4.4 q3 -1 5 1 q2 2 4.6 1.4 q4 -1 5.4 -3.4"/><path d="M8 15 l-2 4 M13 16 l0.6 4 M18 15.6 l2 3.6"/><circle cx="20" cy="7.4" r="1"/>',
    'c-gring': '<ellipse cx="12" cy="12" rx="10" ry="4.6"/><ellipse cx="12" cy="12" rx="6" ry="2.6"/>',
    'c-iron': '<polygon points="4,13 7,5 15,3 21,8 20,16 13,21 6,19"/><path d="M8 10 l4 2 l-1.4 5 M12 12 l5.6 -2"/>',
    'c-terra': '<rect x="8" y="2" width="8" height="3" rx="1"/><path d="M5 10 a7 7 0 0 1 14 0 v6 a7 5.4 0 0 1 -14 0Z"/><path d="M10 18 v-3.4 M10 14.6 a2 2 0 0 1 4 0"/>',
  };
  const glyph = (id) => `<svg class="col-glyph" viewBox="0 0 24 24" width="22" height="22" fill="none"
    stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true">${GLYPH[id] || ''}</svg>`;

  /* 膠囊上那顆晶片。畫成有切面的結晶，和「運算晶片」這個名字對得起來。
   * 這個圖一張卡出現一次、八張卡就八份，所以刻意不用 <defs> 漸層 ——
   * id 會整頁重複，變成不合法的 HTML。切面改用兩塊半透明色塊疊出來。 */
  const chipIcon = `<svg class="col-chip" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <polygon points="8,1 14,6 11,15 5,15 2,6" fill="#6fd0ff"/>
      <polygon points="8,1 11,15 14,6" fill="#fff" opacity=".45"/>
      <polygon points="8,1 5,15 2,6" fill="#eafbff" opacity=".22"/>
      <polygon points="8,1 11,15 5,15" fill="#1f5bbf" opacity=".28"/></svg>`;

  /* 卡片右下角的狀態記號：換到了打勾，還沒換到就掛一把鎖。
   * 跟顏色、發光一起看才不會只靠顏色辨認狀態（色弱也看得出來）。 */
  const markGot = `<span class="col-mark is-got" title="已收藏">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
        stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 12.5 l5.5 5.5 L20 6"/></svg></span>`;
  const markLock = `<span class="col-mark" title="尚未解鎖">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="4.5" y="10.5" width="15" height="10" rx="2"/>
        <path d="M8 10.5 V7.5 a4 4 0 0 1 8 0 v3"/></svg></span>`;

  /* 稀有等級照晶片門檻分四級。數字本來就是遞增的，
   * 等級只是把「這件很遠」講得更具體一點，不影響任何機制。 */
  /* 分界點跟著 progress.js 的門檻調降一起重算，這是第四次。
   * 每改一次價錢都一定要回來改這裡：門檻是寫死的數字，不會自己跟著動 ——
   * 上一版把價錢砍到 20～300 卻留著 120/340/520，結果 16 件裡 7 件常見、
   * 9 件稀有，史詩和傳說一件都不會出現。
   * 現在對齊 5～129 這個區間，取四分位當分界，四級剛好各 4 件：
   *   常見 5/10/15/21　稀有 27/34/41/49　史詩 57/66/75/85　傳說 95/106/117/129 */
  /* sfx 是解鎖時要播哪一段。音效只有三階（1.5／3／5 秒），稀有度有四階，
   * 所以史詩和傳說共用那段 5 秒的電影式漸強。
   * 併在這兩階而不是併在稀有／史詩，是因為最常被換到的是便宜的那幾件 ——
   * 要讓差別出現在孩子真的會比較的地方（常見 vs 稀有），不是在最後兩件。 */
  const RARITY = [
    { max: 21, key: 'common', zh: '常見', star: 2, sfx: 'unlock' },
    { max: 49, key: 'rare', zh: '稀有', star: 3, sfx: 'unlockRare' },
    { max: 85, key: 'epic', zh: '史詩', star: 4, sfx: 'unlockLegend' },
    { max: Infinity, key: 'legend', zh: '傳說', star: 5, sfx: 'unlockLegend' },
  ];
  const rarityOf = (cost) => RARITY.find((r) => cost <= r.max);

  /* 科學知識：每件一句真的查得到的事實，讓孩子不是只在湊數字。 */
  const FACT = {
    'c-comet': '彗星的尾巴永遠背對太陽，不是朝著飛行的反方向。',
    'c-rover': '火星車六個輪子各有馬達，壞掉一個還是能走。',
    'c-moon': '月球岩石裡沒有水，所以不會生鏽，也幾乎不會風化。',
    'c-ring': '土星環最厚的地方不到 1 公里，幾乎都是冰塊。',
    'c-seed': '種子上過太空會被宇宙射線打到，基因可能因此變異。',
    'c-suit': '面罩上那層金只有頭髮的千分之一厚，用來擋紫外線。',
    'c-tele': '折射鏡用透鏡把光聚起來，反射鏡用的則是鏡子。',
    'c-core': '光速是宇宙速限，目前任何已知物體都追不上它。',
    'c-jelly': '地球上的水母沒有心臟也沒有腦，身體有九成以上是水。',
    'c-geode': '晶體的形狀是原子排列決定的，長得慢的反而更漂亮。',
    'c-flower': '植物靠重力決定根往哪裡長，在無重力下會長得亂七八糟。',
    'c-probe': '太空探測器靠太陽能板發電，離太陽越遠能用的電越少。',
    'c-gecko': '守宮腳底有幾百萬根細毛，靠分子間的吸引力貼在牆上。',
    'c-gring': '重力其實不是力，而是質量把周圍的空間壓彎的結果。',
    'c-iron': '隕鐵裡的紋路要幾百萬年才長得出來，實驗室做不出來。',
    'c-terra': '密封的生態瓶只要有光就能自己循環，不用再加水。',
  };

  /* 這件東西真的存在，還是編出來的？
   * 十六件裡有五件是科幻設定（曲速核心、星海水母、星語花、星砂守宮、重力環），
   * 其餘十一件都查得到實物或實驗。不標的話孩子會把「曲速引擎」跟
   * 「土星環是冰塊」記成同一種知識 —— 那就不是在學科學了。
   * 上面那句 FACT 本身一律是真的事實：科幻件的事實講的是它背後那條真科學
   * （曲速核心配光速、星海水母配地球水母），所以標示是在講「標本」不是講「那句話」。 */
  const 科幻 = ['c-core', 'c-jelly', 'c-flower', 'c-gecko', 'c-gring'];
  const kindTag = (id) => (科幻.includes(id)
    ? '<span class="col-kind is-fic" title="這件標本是科幻設定">科幻想像</span>'
    : '<span class="col-kind is-real" title="這件標本有真實的實物或實驗">真實科學</span>');

  function render() {
    const ov = P.overall();
    const owned = ov.owned;
    const 全部 = P.COLLECT;

    U.qs('#colStats').innerHTML = [
      ['CHIPS', String(ov.chips), '手上的晶片'],
      ['SPECIMENS', `${owned.length}<small> / ${全部.length}</small>`, '已收藏'],
      ['MAKEUP', `${ov.makeup}<small> / ${P.MAKEUP.max}</small>`, '補簽卡'],
      ['STREAK', `${ov.streak}<small> 天</small>`, '連續練習'],
    ].map(([k, v, zh]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div>
      <div class="k" style="letter-spacing:0;text-transform:none">${zh}</div></div>`).join('');

    /* ---- 補簽卡 ---- */
    const fix = P.repairable();
    U.qs('#streakCard').innerHTML = `
      <p class="eyebrow">STREAK SHIELD / 補簽卡</p>
      ${/* 規則要在按鈕旁邊講完，不要等學生按了才發現補不了。
           三條限制都寫出來：補哪一天、空兩天就來不及、補完還要自己練一場。
           最後兩條以前只寫在紅字裡，而紅字只有「正好有斷點」時才出現 ——
           也就是最需要先知道的人反而看不到。

           現在收進 <details>：規則還是在同一個地方，但預設只佔一行。
           真的有斷點時（fix）才自動展開 —— 那時候他一定要讀完才知道能不能補。 */ ''}
      <details class="col-rules"${fix ? ' open' : ''}>
        <summary>補簽卡怎麼用？（三個限制）</summary>
        <p class="col-say">連續練習斷掉就要從 1 重新算。<b>補簽卡只能補「昨天漏掉的那一天」</b>，空兩天就接不回來了。</p>
        <p class="col-say">補完要<b>今天真的練一場</b>才算接上；還沒練之前不能再補第二張。</p>
      </details>
      <div class="col-shield">
        <div>
          <div class="cs-num num">${ov.makeup}<small> / ${P.MAKEUP.max} 張</small></div>
          <div class="mono cs-k">手上的補簽卡</div>
        </div>
        <button class="btn btn-ghost" id="buyMakeup" type="button">用 ${P.MAKEUP.cost} 片晶片換一張</button>
        ${fix
          ? `<button class="btn btn-primary" id="useMakeup" type="button">把 ${fix.days} 天的紀錄接回來</button>`
          : `<span class="mono cs-k">${ov.justFixed ? '已經補過了，先去練一場' : '目前沒有可以補的斷點'}</span>`}
      </div>
      ${fix ? `<p class="col-say" style="color:var(--red)">
        偵測到昨天沒有練習，${fix.days} 天的紀錄正在斷點上。補完之後<b>今天還是要練一次</b>才會接上去。</p>` : ''}
      ${/* 補過卻還沒練的狀態要講得比「沒有斷點」清楚：這個人剛花了 35 片晶片，
           螢幕上卻什麼都沒變，不講他會以為卡沒生效、再去買第二張。 */ ''}
      ${!fix && ov.justFixed ? `<p class="col-say" style="color:var(--red)">
        補簽卡已經用掉，${ov.streak} 天的紀錄接在昨天。<b>今天去任一個學習艙練完一場</b>就會往上加；今天沒練的話，明天也不能再補一張。</p>` : ''}`;

    const bm = U.qs('#buyMakeup');
    bm.disabled = ov.makeup >= P.MAKEUP.max || ov.chips < P.MAKEUP.cost;
    bm.addEventListener('click', () => {
      const r = P.buyMakeup();
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('star');
      U.toast(`換到補簽卡，現在有 ${r.left} 張`);
      render();
    });
    const um = U.qs('#useMakeup');
    if (um) um.addEventListener('click', () => {
      const r = P.useMakeup();
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('done');
      U.toast(`已接回 ${r.days} 天，今天再練一次就會繼續往上加`);
      render();
    });

    /* ---- 標本清單 ---- */
    U.qs('#colCount').innerHTML = `${owned.length}<i> / ${全部.length}</i>`;
    U.qs('#colGrid').innerHTML = 全部.map((c, i) => {
      const 有 = owned.includes(c.id);
      const 買得起 = ov.chips >= c.cost;
      /* 三段狀態。門檻訂一半是因為再低就等於一開始全部都在發亮，
       * 「快換到了」這件事要留到真的快換到才說。
       *
       * 已經收藏的那張一律算滿格。進度條本來只看「現在手上有幾片」，
       * 可是換過之後晶片就扣掉了 —— 剛花 190 片換到最後一件，回頭看
       * 那張卡會變成 0/190 的空條，像是進度被收走了。 */
      const 比例 = 有 ? 1 : Math.min(1, ov.chips / c.cost);
      const 狀態 = 有 ? 'owned' : (比例 >= 0.5 ? 'near' : 'locked');
      const r = rarityOf(c.cost);
      return `<article class="col-card is-${狀態} r-${r.key}" data-id="${c.id}">
        <div class="col-top">
          <span class="col-no mono">No.${String(i + 1).padStart(3, '0')}</span>
          <span class="col-rare">${'<i></i>'.repeat(r.star)}<b>${r.zh}</b></span>
          ${glyph(c.id)}
        </div>
        <div class="col-stage">
          <div class="col-art">${icon(c.id, c.name)}</div>
        </div>
        <h3 class="col-name">${U.esc(c.name)}</h3>
        <p class="col-desc">${U.esc(c.zh)}</p>
        ${/* 真實／科幻的標示每張卡都有，不等解鎖 —— 它是看圖時就該知道的事。
             收藏日期只有換到的那幾張才有，而且舊存檔沒記到的就不印。 */ ''}
        <div class="col-tagrow">${kindTag(c.id)}${有 && ov.ownedAt[c.id]
          ? `<span class="col-date mono">${ov.ownedAt[c.id]} 收藏</span>` : ''}</div>
        ${有 ? `<p class="col-fact">${U.esc(FACT[c.id] || '')}</p>` : ''}
        <div class="col-foot">
          <span class="col-gauge">${chipIcon}<span class="cg-k">${有 ? '已解鎖' : '解鎖進度'}</span>
            <b class="num">${有 ? c.cost : Math.min(ov.chips, c.cost)}<i> / ${c.cost}</i></b></span>
          ${有 ? markGot : markLock}
        </div>
        <div class="col-track"><i style="width:${(比例 * 100).toFixed(1)}%"></i></div>
        ${有 ? '' : `<button class="col-pill${買得起 ? ' can' : ''}" data-buy="${c.id}" type="button"
              ${買得起 ? '' : 'disabled'}>${買得起 ? `兌換　${c.cost} 片` : `還差 ${c.cost - ov.chips} 片`}</button>`}
      </article>`;
    }).join('');

    U.qsa('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.buy;
      const r = P.buy(id);
      if (!r.ok) { U.toast(r.why); return; }
      /* 全收齊的那一刻只播那段 10 秒的交響樂，不要跟解鎖音疊在一起 ——
       * 最後一件剛好是傳說，兩段 5 秒和 10 秒的管弦同時響會糊成一團。 */
      const 收齊 = P.overall().owned.length === 全部.length;
      MathLab.sfx.play(收齊 ? 'epic' : rarityOf(r.item.cost).sfx);
      U.toast(收齊 ? `${r.item.name} 入艙 —— 十六件標本全部收齊了！` : `${r.item.name} 已放進標本艙`);
      render();
      /* 解鎖動畫只在剛換到的那一張上跑一次。重畫之後 DOM 全換了，
       * 所以要重新抓一次節點，不能沿用上面那個 b。 */
      剛解鎖(id);
    }));

    /* 點卡片本身＝掃描一次，把那句科學知識唸出來。
     * 只給聲音不給畫面是壞的回饋：使用者會不知道剛才那一下有沒有生效，
     * 所以同時跑一道掃描線（.scanning，動畫在 app.css）。
     * 按鈕區域要排除掉，不然兌換會同時觸發掃描音和解鎖音。 */
    U.qsa('.col-card').forEach((card) => card.addEventListener('click', (e) => {
      if (e.target.closest('[data-buy]') || card.classList.contains('scanning')) return;
      MathLab.sfx.play('scan');
      card.classList.add('scanning');
      /* 用計時器收尾，不用 animationend。
       * 分頁切到背景時 CSS 動畫會整個凍住（實測 currentTime 一直是 0），
       * animationend 永遠不會送出來 —— 點完就切走的人回來會看到這張卡
       * 卡在掃描狀態，而且被上面那道 contains('scanning') 擋住，從此點不動。
       * 時間長度跟著 CSS 讀，才不會兩邊各寫一個數字然後改了一邊。 */
      const ms = parseFloat(getComputedStyle(card, '::after').animationDuration) * 1000;
      setTimeout(() => card.classList.remove('scanning'), ms || 800);
    }));
  }

  /** 讓剛換到的那張卡播一次解鎖動畫，播完把 class 拿掉，
   *  不然之後任何一次重畫都會再閃一遍。
   *
   *  收尾用計時器，理由跟上面掃描線那段一樣：分頁切到背景時 CSS 動畫會凍住，
   *  animationend 不會送出來，.just 就永遠留在那張卡上。
   *  而且 prefers-reduced-motion 的人根本沒有動畫可以結束（app.css:980
   *  把它設成 animation:none），用事件收尾等於永遠收不掉。 */
  function 剛解鎖(id) {
    const card = U.qs(`.col-card.is-owned[data-id="${id}"]`);
    if (!card) return;
    card.classList.add('just');
    const ms = parseFloat(getComputedStyle(card).animationDuration) * 1000;
    setTimeout(() => card.classList.remove('just'), ms || 720);
  }

  render();
})();
