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

  /* ---------- 平面圖形 ----------
   * 「三角形有幾條邊？」「下面哪一個圖形沒有角？」—— 這些題的提示寫著
   * 「數數看圖形的邊線」，可是畫面上從頭到尾沒有任何圖形，只有圖形的名字。
   * 對已經會讀「三角形」三個字的人來說無所謂，但這是一、二年級的模組：
   * 這個階段的孩子是先認得形狀、後認得名稱的，要他從「三角形」三個字
   * 推回「三條邊」，考的其實是識字而不是幾何。
   *
   * 所以這裡把圖形真的畫出來，邊畫粗、頂點點紅點 —— 要數幾條邊，
   * 就讓他有東西可以數。 */

  /** 正 n 邊形的頂點，從正上方開始、順時針。cx/cy/r 都在 100×100 的格子裡 */
  function ngon(n, cx, cy, r) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (-90 + (360 / n) * i) * (Math.PI / 180);
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  }

  /* 每個圖形畫在自己的 100×100 格子裡。
   * 「四邊形」刻意畫成不規則的四邊形而不是正方形 —— 它在 g2-shape2 裡是
   * 跟五邊形、六邊形並列的「幾邊形」，畫成正方形會讓學生以為四邊形＝正方形。
   * 「長方形」則是明顯的長長扁扁，才跟正方形分得開。 */
  const GEO = {
    三角形: () => ngon(3, 50, 56, 42),
    /* 四邊長度刻意差很多（約 44～80）。畫成略為傾斜的正方形也是四邊形，
     * 但看起來就是「斜斜的正方形」，學生會以為四邊形專指那一種。 */
    四邊形: () => [[12, 22], [86, 10], [70, 88], [30, 70]],
    五邊形: () => ngon(5, 50, 53, 42),
    六邊形: () => ngon(6, 50, 50, 42),
    正方形: () => [[16, 16], [84, 16], [84, 84], [16, 84]],
    長方形: () => [[5, 28], [95, 28], [95, 72], [5, 72]],
    圓形: null,
  };

  const PAD = 10;

  function shape(a) {
    /* list 收的是圖形名稱，可以重複 ——「3 個三角形一共有幾條邊」就是
     * ['三角形','三角形','三角形']，讓他一個一個數過去。 */
    const list = (Array.isArray(a.list) ? a.list : [a.list]).filter((n) => n in GEO).slice(0, 4);
    if (!list.length) return '';
    const 標名 = !!a.label;
    /* 問頂點時才點紅點。問邊數時點了反而會把注意力拉到角上。 */
    const 標點 = !!a.dots;
    /* 一個圖一個 svg，排版交給外面的 flex，不是把四個圖塞進同一個 viewBox。
     * 塞在一起的話整張圖會跟著卡片寬度等比縮：手機上四個並排時，
     * 圖下面的名字只剩 8.5px，對要靠注音讀字的一年級等於沒寫。
     * 拆開之後 svg 的尺寸固定、名字是一般的 HTML 文字（字級不會被縮），
     * 而且排不下時會自己折成兩行兩個，不必橫捲。 */
    const 邊長 = list.length <= 2 ? 132 : 104;

    const cells = list.map((name) => {
      const g = GEO[name];
      let fig;
      if (!g) {
        fig = `<circle cx="50" cy="50" r="${50 - PAD}"
          fill="rgba(111,227,255,.09)" stroke="${ION}" stroke-width="2.6"/>`;
      } else {
        const pts = g();
        fig = `<polygon points="${pts.map(([x, y]) => `${x},${y}`).join(' ')}"
          fill="rgba(111,227,255,.09)" stroke="${ION}" stroke-width="2.6"
          stroke-linejoin="round"/>`;
        if (標點) {
          fig += pts.map(([x, y]) => `<circle cx="${x.toFixed ? x.toFixed(1) : x}" cy="${y.toFixed ? y.toFixed(1) : y}" r="4"
            fill="${RED}" stroke="#0b1324" stroke-width="1"/>`).join('');
        }
      }
      /* 名字寫在圖下面。選擇題的四個選項就是這四個名字，
       * 圖與名字對在一起，他才有辦法把「看到的形狀」換成「要點的那個詞」。 */
      return `<span class="sh-cell"><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"
        style="width:${邊長}px;height:${邊長}px">${fig}</svg>${標名 ? `<i>${name}</i>` : ''}</span>`;
    }).join('');

    const 說 = 標名 ? `圖形教具：${list.join('、')}` : `圖形教具：${list.length > 1 ? `${list.length} 個` : ''}${list[0]}`;
    return `<div class="art-shape" role="img" aria-label="${說}">${cells}</div>`;
  }

  const KIND = { numline, blocks, shape };

  /** 把 art 畫成一段 HTML；不認得的 kind 就回空字串，題目照樣出得來。 */
  function render(art) {
    if (!art || !KIND[art.kind]) return '';
    return `<div class="art-box">${KIND[art.kind](art)}</div>`;
  }

  const has = (art) => !!(art && KIND[art.kind]);

  global.MathLab = Object.assign(global.MathLab || {}, { visual: { render, has } });
})(window);
