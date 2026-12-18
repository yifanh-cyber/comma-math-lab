/* 逗點 AI 數學未來實驗室 — QR Code 產生器（byte 模式，容錯等級 M，版本 1–10）
 *
 * 為什麼自己寫而不接 api.qrserver.com 之類的服務：
 *   1. 教室網路常常斷，老師把作業連結投影出來卻顯示一個破圖最糟。
 *   2. 那等於把每一張作業單的網址（含學生要去哪個模組）送到第三方伺服器。
 * 版本只做到 10（level M 可放 213 bytes），作業連結最長也才一百出頭。 */
(function (global) {
  'use strict';

  /* ---- GF(256) 對數表，Reed-Solomon 要用 ---- */
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;       // x^8 + x^4 + x^3 + x^2 + 1
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  const mul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

  /** 產生 n 次的 RS 生成多項式 */
  function genPoly(n) {
    let p = [1];
    for (let i = 0; i < n; i++) {
      const q = new Array(p.length + 1).fill(0);
      for (let j = 0; j < p.length; j++) {
        q[j] ^= p[j];
        q[j + 1] ^= mul(p[j], EXP[i]);
      }
      p = q;
    }
    return p;
  }

  /** 對一段資料碼字算出 n 個校驗碼字 */
  function ecc(data, n) {
    const g = genPoly(n);
    const r = new Array(data.length + n).fill(0);
    data.forEach((v, i) => { r[i] = v; });
    for (let i = 0; i < data.length; i++) {
      const f = r[i];
      if (!f) continue;
      for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], f);
    }
    return r.slice(data.length);
  }

  /* ---- 版本結構表（容錯 M）----
   * [每塊校驗碼字, 第一群組塊數, 每塊資料碼字, 第二群組塊數, 每塊資料碼字] */
  const RS = {
    1: [10, 1, 16, 0, 0],
    2: [16, 1, 28, 0, 0],
    3: [26, 1, 44, 0, 0],
    4: [18, 2, 32, 0, 0],
    5: [24, 2, 43, 0, 0],
    6: [16, 4, 27, 0, 0],
    7: [18, 4, 31, 0, 0],
    8: [22, 2, 38, 2, 39],
    9: [22, 3, 36, 2, 37],
    10: [26, 4, 43, 1, 44],
  };
  /** 各版本 byte 模式可放幾個位元組（已扣掉模式與長度欄位） */
  const CAP = { 1: 14, 2: 26, 3: 42, 4: 62, 5: 84, 6: 106, 7: 122, 8: 152, 9: 180, 10: 213 };
  /** 校正圖形的中心座標（版本 1 沒有） */
  const ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50],
  };

  const bitLen = (v) => { let n = 0; while (v >>> n) n++; return n; };

  /** 格式資訊 15 bits：5 bits 資料 + 10 bits BCH，再固定 XOR 一組遮罩 */
  function formatBits(mask) {
    const data = (0b00 << 3) | mask;          // 容錯 M = 00
    let d = data << 10;
    while (bitLen(d) >= 11) d ^= 0b10100110111 << (bitLen(d) - 11);
    return ((data << 10) | d) ^ 0b101010000010010;
  }

  /** 版本資訊 18 bits，只有版本 7 以上才要放 */
  function versionBits(v) {
    let d = v << 12;
    while (bitLen(d) >= 13) d ^= 0b1111100100101 << (bitLen(d) - 13);
    return (v << 12) | d;
  }

  /** 把字串編成 UTF-8 位元組。中文字也進得去，只是會吃掉 3 倍空間。 */
  function utf8(s) {
    const out = [];
    for (const ch of unescape(encodeURIComponent(s))) out.push(ch.charCodeAt(0));
    return out;
  }

  const MASKS = [
    (i, j) => (i + j) % 2 === 0,
    (i) => i % 2 === 0,
    (i, j) => j % 3 === 0,
    (i, j) => (i + j) % 3 === 0,
    (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
    (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
    (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
    (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
  ];

  /** 把資料位元組編排成最終碼字串流（分塊、算校驗、交錯） */
  function codewords(bytes, v) {
    const [ecN, b1, d1, b2, d2] = RS[v];
    const total = b1 * d1 + b2 * d2;
    const 長度位元 = v >= 10 ? 16 : 8;

    /* 位元緩衝：模式 0100 + 長度 + 資料 + 結束符 */
    const bits = [];
    const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1); };
    push(0b0100, 4);
    push(bytes.length, 長度位元);
    bytes.forEach((b) => push(b, 8));
    for (let i = 0; i < 4 && bits.length < total * 8; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    }
    /* 補滿：規格指定交替用 0xEC 與 0x11，不能補 0 */
    const PAD = [0xec, 0x11];
    for (let i = 0; data.length < total; i++) data.push(PAD[i % 2]);

    const blocks = [];
    let p = 0;
    for (let i = 0; i < b1; i++) { blocks.push(data.slice(p, p + d1)); p += d1; }
    for (let i = 0; i < b2; i++) { blocks.push(data.slice(p, p + d2)); p += d2; }
    const ecs = blocks.map((b) => ecc(b, ecN));

    /* 交錯：先每塊取第 1 個資料碼字，再取第 2 個……校驗碼字同理。
     * 不交錯的話污損一小塊就會毀掉整塊資料，容錯等於白做。 */
    const out = [];
    const maxD = Math.max(d1, d2);
    for (let i = 0; i < maxD; i++) blocks.forEach((b) => { if (i < b.length) out.push(b[i]); });
    for (let i = 0; i < ecN; i++) ecs.forEach((e) => out.push(e[i]));
    return out;
  }

  /** 蓋上定位圖形、分隔線、時序線、校正圖形、保留區 */
  function skeleton(v) {
    const n = v * 4 + 17;
    const m = Array.from({ length: n }, () => new Array(n).fill(null));
    const set = (r, c, val) => { if (r >= 0 && c >= 0 && r < n && c < n) m[r][c] = val; };

    const finder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const on = r >= 0 && r <= 6 && c >= 0 && c <= 6
          && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(r0 + r, c0 + c, on ? 1 : 0);
      }
    };
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0);

    for (let i = 8; i < n - 8; i++) {
      m[6][i] = i % 2 === 0 ? 1 : 0;
      m[i][6] = i % 2 === 0 ? 1 : 0;
    }

    const ac = ALIGN[v];
    ac.forEach((r0) => ac.forEach((c0) => {
      /* 和三個定位圖形重疊的位置不放 */
      if ((r0 <= 8 && c0 <= 8) || (r0 <= 8 && c0 >= n - 9) || (r0 >= n - 9 && c0 <= 8)) return;
      for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
        set(r0 + r, c0 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1 ? 1 : 0);
      }
    }));

    /* 格式資訊保留區先填 0，之後再寫真值；左下角那顆永遠是黑的 */
    for (let i = 0; i < 9; i++) { if (m[8][i] === null) m[8][i] = 0; if (m[i][8] === null) m[i][8] = 0; }
    for (let i = 0; i < 8; i++) { if (m[8][n - 1 - i] === null) m[8][n - 1 - i] = 0; if (m[n - 1 - i][8] === null) m[n - 1 - i][8] = 0; }
    m[n - 8][8] = 1;

    if (v >= 7) {
      for (let i = 0; i < 18; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        m[n - 11 + c][r] = 0;
        m[r][n - 11 + c] = 0;
      }
    }
    return m;
  }

  /** 由右下角往上，每兩欄一組之字形鋪資料（第 6 欄是時序線，要跳過） */
  function placeData(m, cw) {
    const n = m.length;
    const bits = [];
    cw.forEach((b) => { for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1); });
    let bi = 0, up = true;
    for (let right = n - 1; right > 0; right -= 2) {
      if (right === 6) right = 5;
      for (let k = 0; k < n; k++) {
        const r = up ? n - 1 - k : k;
        for (let c = right; c >= right - 1; c--) {
          if (m[r][c] !== null) continue;
          m[r][c] = bi < bits.length ? bits[bi] : 0;
          bi++;
        }
      }
      up = !up;
    }
  }

  /** 規格的四條扣分規則；分數愈低的遮罩掃起來愈穩 */
  function penalty(m) {
    const n = m.length;
    let s = 0;
    const run = (get) => {
      for (let a = 0; a < n; a++) {
        let last = -1, len = 0;
        for (let b = 0; b < n; b++) {
          const v = get(a, b);
          if (v === last) { len++; if (len === 5) s += 3; else if (len > 5) s += 1; }
          else { last = v; len = 1; }
        }
      }
    };
    run((a, b) => m[a][b]);
    run((a, b) => m[b][a]);

    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) s += 3;
    }

    const PAT = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const 比 = (get, a, b) => PAT.every((p, i) => get(a, b + i) === p);
    for (let a = 0; a < n; a++) for (let b = 0; b + 11 <= n; b++) {
      if (比((x, y) => m[x][y], a, b)) s += 40;
      if (比((x, y) => m[y][x], a, b)) s += 40;
    }

    let dark = 0;
    m.forEach((row) => row.forEach((v) => { if (v) dark++; }));
    s += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
    return s;
  }

  /** 寫入兩份格式資訊。
   *  位元編號由低到高（bit 0 是最低位），兩份的擺法不對稱，
   *  左上那份是「左邊直排 bit 0–7 ＋ 上面橫排 bit 8–14」，
   *  另一份則是「右上橫排 bit 0–7 ＋ 左下直排 bit 8–14」。
   *  擺錯的話掃描器讀到的遮罩編號就錯，整張圖解出來會是亂碼。 */
  function writeFormat(m, mask) {
    const n = m.length;
    const f = formatBits(mask);
    for (let i = 0; i < 15; i++) {
      const b = (f >> i) & 1;
      if (i < 6) m[i][8] = b;
      else if (i < 8) m[i + 1][8] = b;       // 跳過第 6 列的時序線
      else m[n - 15 + i][8] = b;
      if (i < 8) m[8][n - 1 - i] = b;
      else if (i === 8) m[8][7] = b;         // 同樣跳過第 6 行
      else m[8][14 - i] = b;
    }
    m[n - 8][8] = 1;
  }

  /** 產生模組矩陣（二維 0/1 陣列）。超過容量就丟錯，不要悄悄截斷網址。 */
  function matrix(text) {
    const bytes = utf8(text);
    let v = 0;
    for (let i = 1; i <= 10; i++) if (bytes.length <= CAP[i]) { v = i; break; }
    if (!v) throw new Error(`網址太長（${bytes.length} 位元組，上限 ${CAP[10]}）`);

    const cw = codewords(bytes, v);
    const n = v * 4 + 17;
    const base = skeleton(v);
    if (v >= 7) {
      const vb = versionBits(v);
      for (let i = 0; i < 18; i++) {
        const b = (vb >> i) & 1;
        const r = Math.floor(i / 3), c = i % 3;
        base[n - 11 + c][r] = b;
        base[r][n - 11 + c] = b;
      }
    }
    /* 哪些格子是資料區，要先記下來：套遮罩只能動資料區，
     * 連定位圖形一起翻的話，掃描器連方向都認不出來。 */
    const free = base.map((row) => row.map((x) => x === null));
    placeData(base, cw);

    let best = null;
    for (let k = 0; k < 8; k++) {
      const m = base.map((row) => row.slice());
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (free[r][c] && MASKS[k](r, c)) m[r][c] ^= 1;
      }
      writeFormat(m, k);
      const p = penalty(m);
      if (!best || p < best.p) best = { p, m };
    }
    return best.m;
  }

  /** 畫成 SVG。用一條 path 畫完所有黑格，不要一格一個 rect ——
   *  版本 5 就有 37×37＝1369 個節點，手機上捲動會卡。 */
  function svg(text, opt) {
    const o = opt || {};
    const m = matrix(text);
    const n = m.length;
    const quiet = o.quiet == null ? 4 : o.quiet;   // 規格要求四格靜區，少了掃不到
    const size = n + quiet * 2;
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (m[r][c]) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
    const px = o.px || 240;
    return `<svg class="qr" viewBox="0 0 ${size} ${size}" width="${px}" height="${px}"
        shape-rendering="crispEdges" role="img" aria-label="${o.label || 'QR Code'}">
      <rect width="${size}" height="${size}" fill="#ffffff"/>
      <path d="${d}" fill="#111111"/>
    </svg>`;
  }

  global.MathLab = Object.assign(global.MathLab || {}, { qr: { svg, matrix, CAP } });
})(window);
