/* 逗點 AI 數學未來實驗室 — 視覺教具
 * 低年級把「12 − 5」當成符號在背，數線和積木圖是讓他看見量。
 * 題目物件裡的 art 欄位是純資料（engine.js 產生），畫圖全在這裡，
 * 這樣出題端不必管 SVG，教具要改樣式也不用動到題庫。 */
(function (global) {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
  const RED = '#e63946';
  const ION = '#6fe3ff';

  /** 數線：0 到 max 的尺，起點標實心點，往前（或往後）一格一格跳。
   *  落點只畫一個空心的「？」框，不寫數字 —— 要幾就得自己數過去，
   *  這才是教具而不是答案；但刻度本來就印著數字，所以整個教具可以關掉
   *  （play 頁的「教具」鈕），老師想讓學生純心算時就關起來。 */
  function numline(a) {
    const max = clamp(a.max || 20, 2, 30);
    const from = clamp(a.from, 0, max);
    const step = clamp(a.step, -max, max);
    const to = clamp(from + step, 0, max);
    /* viewBox 的寬度就是放大倍率：SVG 會被撐滿卡片寬度，
     * 這個數字訂得越小，刻度上的字在螢幕上就越大。
     * 原本訂 660，小一看到的數字只有 10px 左右，等於沒標。 */
    const W = 500, H = 112;
    const L = 26, R = W - 26;
    const Y = 78;
    const x = (n) => L + ((R - L) * n) / max;

    let ticks = '';
    for (let n = 0; n <= max; n++) {
      const big = n % 5 === 0;
      ticks += `<line x1="${x(n).toFixed(1)}" y1="${Y}" x2="${x(n).toFixed(1)}" y2="${Y + (big ? 11 : 6)}"
        stroke="${big ? 'rgba(255,255,255,.62)' : 'rgba(255,255,255,.3)'}" stroke-width="${big ? 1.6 : 1}"/>`;
      /* 刻度數字：20 格全寫會擠在一起，所以只寫 5 的倍數，
       * 起點和落點另外單獨標，學生才找得到自己在哪裡。 */
      if (big) {
        ticks += `<text x="${x(n).toFixed(1)}" y="${Y + 27}" text-anchor="middle"
          font-size="15" fill="rgba(255,255,255,.62)">${n}</text>`;
      }
    }

    /* 一格一個小拱，不畫一條大箭頭：小一是「一步一步數」，
     * 拱的數量本身就是要加（或減）的那個數。 */
    const n步 = Math.abs(step);
    let hops = '';
    const dir = step >= 0 ? 1 : -1;
    for (let i = 0; i < n步; i++) {
      const x1 = x(from + dir * i), x2 = x(from + dir * (i + 1));
      const mid = (x1 + x2) / 2;
      hops += `<path d="M${x1.toFixed(1)} ${Y} Q${mid.toFixed(1)} ${Y - 30} ${x2.toFixed(1)} ${Y}"
        fill="none" stroke="${ION}" stroke-width="1.8" opacity=".85"/>`;
    }

    return `<svg class="art-svg" viewBox="0 0 ${W} ${H}" role="img"
        aria-label="數線教具：從 ${from} ${step >= 0 ? '往右跳' : '往左跳'} ${n步} 格">
      <line x1="${L}" y1="${Y}" x2="${R}" y2="${Y}" stroke="rgba(255,255,255,.62)" stroke-width="1.6"/>
      <polygon points="${R},${Y} ${R - 9},${Y - 4.5} ${R - 9},${Y + 4.5}" fill="rgba(255,255,255,.62)"/>
      ${ticks}${hops}
      <text x="${((x(from) + x(to)) / 2).toFixed(1)}" y="${Y - 40}" text-anchor="middle"
        font-size="17" font-weight="700" fill="${ION}">${step >= 0 ? '+' : '−'}${n步}</text>
      <circle cx="${x(from).toFixed(1)}" cy="${Y}" r="5.5" fill="${RED}"/>
      <text x="${x(from).toFixed(1)}" y="${Y - 12}" text-anchor="middle"
        font-size="16" font-weight="800" fill="#fff">${from}</text>
      <circle cx="${x(to).toFixed(1)}" cy="${Y}" r="6" fill="none" stroke="#fff" stroke-width="1.8" stroke-dasharray="3 2.5"/>
      <text x="${x(to).toFixed(1)}" y="${Y - 13}" text-anchor="middle"
        font-size="16" font-weight="800" fill="#fff">？</text>
    </svg>`;
  }

  /* 一個小方塊 9px，中間留 1px 當縫，看得出是「一個一個」而不是一整條 */
  const U = 9;
  const cell = (x, y, fill) => `<rect x="${x}" y="${y}" width="${U - 1}" height="${U - 1}" rx="1"
    fill="${fill}" stroke="rgba(0,0,0,.3)" stroke-width=".6"/>`;

  /** 積木圖（位值積木）：百是 10×10 的板、十是 1×10 的條、個是單顆。
   *  三種形狀的大小關係就是位值本身，比「百位、十位」四個字好懂。 */
  function blocks(a) {
    const h = clamp(a.hundreds, 0, 9);
    const t = clamp(a.tens, 0, 9);
    const o = clamp(a.ones, 0, 9);
    const FLAT = U * 10, ROD = U;
    const GAP = 12, SET = 22;

    let out = '';
    let cx = 0;
    for (let i = 0; i < h; i++) {
      let g = '';
      for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) g += cell(cx + c * U, r * U, RED);
      out += g;
      cx += FLAT + GAP;
    }
    if (h) cx += SET - GAP;
    for (let i = 0; i < t; i++) {
      for (let r = 0; r < 10; r++) out += cell(cx, r * U, ION);
      cx += ROD + GAP;
    }
    if (t) cx += SET - GAP;
    /* 個位排成每欄 5 顆：一眼看得出是「5 加幾」，不必從頭數 */
    for (let i = 0; i < o; i++) {
      out += cell(cx + Math.floor(i / 5) * (U + 3), (i % 5) * U, '#e6e6e6');
      if (i === o - 1) cx += (Math.floor(i / 5) + 1) * (U + 3);
    }
    const W = Math.max(U, cx);
    const H = FLAT;
    const 說 = [h ? `${h} 個百` : '', t ? `${t} 個十` : '', o ? `${o} 個一` : ''].filter(Boolean).join('、');

    return `<svg class="art-svg art-blocks" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"
        role="img" aria-label="積木教具：${說 || '沒有積木'}">${out}</svg>`;
  }

  const KIND = { numline, blocks };

  /** 把 art 畫成一段 HTML；不認得的 kind 就回空字串，題目照樣出得來。 */
  function render(art) {
    if (!art || !KIND[art.kind]) return '';
    return `<div class="art-box">${KIND[art.kind](art)}</div>`;
  }

  const has = (art) => !!(art && KIND[art.kind]);

  global.MathLab = Object.assign(global.MathLab || {}, { visual: { render, has } });
})(window);
