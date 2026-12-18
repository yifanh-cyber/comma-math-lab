/* 逗點 AI 數學未來實驗室 — 真實地球（正射投影 / Canvas 即時自轉）
   大陸以實際經緯度繪製，不是色塊堆疊。 */
(function (global) {
  'use strict';

  const D2R = Math.PI / 180;
  const TILT = 11;                      // 視角緯度：北半球略朝向我們
  const SIN0 = Math.sin(TILT * D2R);
  const COS0 = Math.cos(TILT * D2R);

  /** 極區環形：繞一圈的等緯度線，填滿後即覆蓋極點 */
  function ring(lat) {
    const a = [];
    for (let lon = -180; lon < 180; lon += 3) a.push(lon, lat);
    return a;
  }

  /* 簡化自真實海岸線的輪廓（[經度, 緯度, …]） */
  const LAND = [
    ring(74),                                                   // 北極海冰
    ring(-72),                                                  // 南極大陸
    /* 北美洲 */
    [-168, 65, -166, 69, -156, 71, -140, 70, -128, 70, -115, 69, -100, 69, -92, 70,
     -85, 67, -82, 73, -74, 73, -66, 61, -64, 55, -56, 51, -53, 47, -62, 46, -66, 44,
     -70, 41, -74, 39, -76, 35, -81, 31, -80, 25, -84, 30, -88, 30, -94, 29, -97, 26,
     -97, 20, -91, 19, -88, 16, -84, 11, -78, 9, -82, 14, -87, 21, -95, 16, -104, 19,
     -110, 24, -114, 32, -118, 34, -121, 37, -124, 42, -124, 48, -131, 54, -137, 59,
     -146, 61, -152, 59, -158, 56, -162, 60, -166, 62],
    /* 格陵蘭 */
    [-45, 60, -52, 65, -55, 70, -62, 76, -68, 78, -62, 82, -45, 83, -30, 82, -22, 76,
     -28, 70, -38, 66, -43, 60],
    /* 冰島 */
    [-24, 65, -22, 66.5, -15, 66, -13.5, 65, -18, 63.4, -22, 64],
    /* 南美洲 */
    [-78, 8, -72, 12, -62, 11, -52, 5, -50, 0, -44, -2, -38, -4, -35, -7, -38, -13,
     -39, -18, -44, -23, -48, -25, -53, -32, -57, -35, -57, -39, -62, -40, -65, -45,
     -69, -52, -75, -53, -73, -46, -74, -40, -73, -33, -71, -24, -70, -18, -76, -14,
     -81, -6, -80, -2, -78, 2],
    /* 非洲 */
    [-17, 15, -16, 21, -10, 27, -2, 32, 8, 34, 18, 31, 25, 32, 32, 31, 35, 24, 38, 16,
     43, 12, 51, 12, 48, 5, 42, -1, 40, -10, 35, -20, 32, -26, 27, -33, 20, -34,
     16, -29, 13, -23, 12, -16, 9, -1, 9, 4, 3, 6, -4, 5, -8, 4, -13, 9, -16, 12],
    /* 歐亞大陸 */
    [-9, 43, -9, 38, -6, 36, 0, 39, 3, 42, 8, 44, 13, 45, 16, 41, 18, 40, 23, 38,
     27, 37, 26, 41, 30, 41, 36, 36, 36, 31, 34, 31, 35, 36, 40, 37, 48, 30, 48, 25,
     56, 27, 57, 22, 62, 25, 68, 24, 72, 20, 73, 16, 77, 8, 80, 13, 85, 20, 88, 22,
     92, 21, 94, 16, 98, 9, 103, 1, 104, 9, 107, 11, 109, 18, 110, 21, 117, 24,
     121, 30, 122, 37, 126, 40, 130, 43, 135, 45, 138, 52, 142, 54, 150, 59, 160, 60,
     170, 62, 179, 65, 179, 69, 160, 70, 145, 72, 135, 72, 128, 71, 113, 76, 100, 77,
     85, 73, 78, 73, 70, 73, 60, 70, 52, 70, 45, 66, 40, 68, 33, 70, 29, 65, 25, 66,
     21, 61, 17, 69, 12, 65, 6, 58, 8, 57, 10, 54, 4, 52, -2, 48, -4, 44],
    /* 英國 / 愛爾蘭 */
    [-5, 50, -5, 54, -3, 58, -2, 57, 0, 53, 1, 51, -4, 50],
    [-10, 52, -10, 55, -6, 55.3, -6, 52],
    /* 日本 */
    [130, 31, 132, 34, 136, 35, 140, 38, 142, 41, 145, 43, 143, 44, 140, 40, 137, 37,
     135, 34, 131, 33, 129, 32],
    /* 澳洲 */
    [114, -22, 113, -26, 115, -34, 118, -35, 123, -34, 129, -32, 134, -33, 138, -35,
     141, -38, 147, -38, 150, -37, 153, -32, 153, -27, 148, -20, 143, -15, 142, -11,
     137, -12, 135, -15, 130, -12, 126, -14, 122, -17, 117, -20],
    /* 紐西蘭 */
    [173, -35, 175, -37, 178, -38, 176, -41, 172, -43, 168, -46, 166, -45, 170, -42,
     173, -40, 172, -37],
    /* 馬達加斯加 */
    [43, -12, 50, -15, 50, -20, 47, -25, 45, -22, 43, -17],
    /* 東南亞島弧 */
    [95, 5, 100, 1, 104, -2, 106, -6, 102, -5, 98, 2],
    [109, 2, 113, 4, 117, 4, 119, -1, 116, -4, 110, -3, 109, 0],
    [131, -1, 137, -3, 141, -3, 147, -6, 150, -10, 144, -8, 138, -8, 133, -4],
    [105, -6, 112, -8, 114, -8.4, 114, -7, 106, -5],
    [120, 13, 122, 18, 125, 18, 126, 10, 123, 6, 120, 9],
    /* 加勒比海 */
    [-84, 22, -78, 22, -74, 20, -80, 20],
  ];

  /* 氣候緯度帶 → 螢幕縱向色階（含正射投影的緯度壓縮） */
  const CLIMATE = [
    [90, '#eef6fa'], [80, '#dde9ef'], [71, '#8fa49c'], [62, '#3c6b4b'],
    [52, '#2d6c42'], [42, '#3a8450'], [31, '#9a8a53'], [19, '#79923f'],
    [6, '#1d8046'], [-9, '#1d8046'], [-22, '#a08b50'], [-34, '#43874f'],
    [-52, '#93a099'], [-68, '#e9f3f8'], [-90, '#f4fafd'],
  ];

  /** 緯度 → 0–1 的螢幕縱座標（取中央經線） */
  function latStop(lat) {
    const p = lat * D2R;
    return (-(COS0 * Math.sin(p) - SIN0 * Math.cos(p)) + 1) / 2;
  }

  /* 雲帶：赤道輻合帶 + 兩條中緯度風暴帶，用固定種子保持穩定 */
  const CLOUDS = (() => {
    let s = 20261217;
    const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
    const band = (center, spread, n, size) =>
      Array.from({ length: n }, () => ({
        lon: rnd() * 360 - 180,
        lat: center + (rnd() - rnd()) * spread,
        r: size * (0.6 + rnd() * 0.8),
        a: 0.3 + rnd() * 0.45,
      }));
    return [].concat(band(3, 10, 30, 0.09), band(48, 15, 26, 0.1),
      band(-46, 14, 22, 0.1), band(28, 8, 8, 0.065), band(-26, 8, 8, 0.065));
  })();

  /**
   * 在 canvas 上畫一顆自轉的地球。
   * @returns {function} 停止動畫
   */
  function globe(canvas, opt) {
    const o = Object.assign({ speed: 10, px: 640, scale: 0.995, pods: 0, litPod: 0 }, opt);
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.height = o.px;
    const R = o.px / 2 * o.scale;
    const cx = o.px / 2, cy = o.px / 2;

    /* 太陽方向（螢幕座標的單位向量，z 朝向觀測者）：左上前方 */
    const LX = -0.46, LY = -0.42, LZ = 0.78;

    /* 陸地色階：一次建好 */
    const land = ctx.createLinearGradient(0, cy - R, 0, cy + R);
    CLIMATE.forEach(([lat, col]) => land.addColorStop(Math.min(1, Math.max(0, latStop(lat))), col));

    const ocean = ctx.createRadialGradient(
      cx + LX * R * 0.8, cy + LY * R * 0.8, R * 0.05, cx, cy, R * 1.1);
    ocean.addColorStop(0, '#2e86c4');
    ocean.addColorStop(0.3, '#1d6cab');
    ocean.addColorStop(0.62, '#13558f');
    ocean.addColorStop(1, '#0c3f6e');

    /* 光照：太陽在螢幕座標固定不動，所以兩張圖只需烘焙一次。
       shade = 夜半球的遮光層（正常疊加）；glow = 晨昏線與大氣散射（加色疊加）。 */
    const shade = document.createElement('canvas');
    const glow = document.createElement('canvas');
    /* 烘焙解析度另外算，不跟著 o.px 走。
     * 這兩張都是平滑漸層，逐像素跑滿 1160×1160 要 22ms 主執行緒全停
     * （進站動畫正好用 1160，手機上就是一兩百毫秒的卡頓），
     * 但放大後肉眼看不出差別，所以上限壓在 420，再用 drawImage 拉大。 */
    const BK = Math.min(o.px, 420);
    const k = BK / o.px;
    const bcx = cx * k, bcy = cy * k, bR = R * k;
    shade.width = shade.height = glow.width = glow.height = BK;
    (function bake() {
      const sctx = shade.getContext('2d'), gctx = glow.getContext('2d');
      const si = sctx.createImageData(BK, BK), gi = gctx.createImageData(BK, BK);
      const sp = si.data, gp = gi.data;
      for (let y = 0; y < BK; y++) {
        const ny = (y + 0.5 - bcy) / bR;
        for (let x = 0; x < BK; x++) {
          const nx = (x + 0.5 - bcx) / bR;
          const d2 = nx * nx + ny * ny;
          if (d2 >= 1) continue;                       // 圓外留空，外暈交給 CSS
          const i = (y * BK + x) * 4;
          const d = Math.sqrt(d2);
          const nz = Math.sqrt(1 - d2);
          const lam = nx * LX + ny * LY + nz * LZ;     // 蘭伯特入射量
          const edge = Math.min(1, (1 - d) * bR * 1.5); // 邊緣抗鋸齒

          /* 晨昏過渡 + 球緣減光 */
          let t = (lam + 0.08) / 0.26;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          t = t * t * (3 - 2 * t);
          const bright = t * (0.40 + 0.60 * Math.pow(nz, 0.5));
          sp[i] = 1; sp[i + 1] = 4; sp[i + 2] = 14;
          sp[i + 3] = (1 - bright) * 0.975 * edge * 255;

          /* 晨昏線：細細一條暖光 */
          const dusk = Math.exp(-Math.pow((lam - 0.015) / 0.05, 2)) * 0.8;
          /* 大氣散射：日面球緣的藍白光暈 */
          const scat = Math.pow(d, 34) * (0.2 + 0.8 * t) * 1.25;
          const r = 255 * dusk + 118 * scat;
          const g = 132 * dusk + 186 * scat;
          const b = 52 * dusk + 255 * scat;
          gp[i] = r > 255 ? 255 : r;
          gp[i + 1] = g > 255 ? 255 : g;
          gp[i + 2] = b > 255 ? 255 : b;
          gp[i + 3] = edge * 255;
        }
      }
      sctx.putImageData(si, 0, 0);
      gctx.putImageData(gi, 0, 0);
    })();

    /* 海面鏡面反光：同樣固定在螢幕座標 */
    const spec = ctx.createRadialGradient(
      cx + LX * R * 0.72, cy + LY * R * 0.72, 0,
      cx + LX * R * 0.72, cy + LY * R * 0.72, R * 0.5);
    spec.addColorStop(0, 'rgba(255,252,238,.15)');
    spec.addColorStop(0.45, 'rgba(255,250,235,.04)');
    spec.addColorStop(1, 'rgba(255,255,255,0)');

    /* ---------- 軌道站 ---------- */
    const ORB = R * 1.46;        // 軌道半徑
    const INC = 68 * D2R;        // 軌道傾角（決定橢圓的扁度）
    const COSI = Math.cos(INC), SINI = Math.sin(INC);

    /** 一座太陽能板：格狀電池片 + 斜向反光 */
    function panel(c, w, h, dir) {
      c.save();
      c.translate(dir * w * 0.95, 0);
      const g = c.createLinearGradient(-w, -h, w, h);
      g.addColorStop(0, '#2b3f72'); g.addColorStop(0.42, '#162550');
      g.addColorStop(0.58, '#1d2f5e'); g.addColorStop(1, '#0a1230');
      c.fillStyle = g;
      c.fillRect(-w, -h, w * 2, h * 2);
      c.strokeStyle = 'rgba(190,220,255,.35)';
      c.lineWidth = Math.max(0.5, w * 0.035);
      c.strokeRect(-w, -h, w * 2, h * 2);
      c.beginPath();                                  // 電池片分隔線
      for (let k = 1; k < 6; k++) { const x = -w + (w * 2 * k) / 6; c.moveTo(x, -h); c.lineTo(x, h); }
      c.moveTo(-w, 0); c.lineTo(w, 0);
      c.strokeStyle = 'rgba(8,14,34,.75)';
      c.lineWidth = Math.max(0.4, w * 0.025);
      c.stroke();
      const sh = c.createLinearGradient(-w, -h, w * 0.3, h);  // 斜向鏡面反光
      sh.addColorStop(0, 'rgba(180,215,255,.34)');
      sh.addColorStop(0.35, 'rgba(180,215,255,.05)');
      sh.addColorStop(1, 'rgba(180,215,255,0)');
      c.fillStyle = sh;
      c.fillRect(-w, -h, w * 2, h * 2);
      c.restore();
    }

    /** 一座繞行的學習艙（軌道站）。s = 透視縮放，lit = 紅色標記艙 */
    function station(c, x, y, s, rot, lit, blink) {
      const L = R * 0.135 * s;                        // 艙體半長
      const T = L * 0.46;                             // 艙體半徑
      c.save();
      c.translate(x, y);
      c.rotate(rot);

      /* 桁架 */
      c.strokeStyle = 'rgba(205,220,240,.6)';
      c.lineWidth = Math.max(0.6, L * 0.07);
      c.beginPath(); c.moveTo(-L * 2.5, 0); c.lineTo(L * 2.5, 0); c.stroke();

      panel(c, L * 1.15, L * 0.62, -1);
      panel(c, L * 1.15, L * 0.62, 1);

      /* 艙體：圓柱，光源在左上 */
      const bg = c.createLinearGradient(0, -T, 0, T);
      bg.addColorStop(0, '#f2f4f8');
      bg.addColorStop(0.28, '#c6ccd8');
      bg.addColorStop(0.62, '#7d8698');
      bg.addColorStop(1, '#30374a');
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(-L, -T); c.lineTo(L, -T);
      c.quadraticCurveTo(L + T * 0.7, 0, L, T);
      c.lineTo(-L, T);
      c.quadraticCurveTo(-L - T * 0.7, 0, -L, -T);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.45)';
      c.lineWidth = Math.max(0.4, L * 0.05);
      c.stroke();

      /* 艙段環 */
      c.strokeStyle = 'rgba(60,70,90,.55)';
      c.lineWidth = Math.max(0.4, L * 0.045);
      c.beginPath();
      [-0.42, 0.1, 0.55].forEach((f) => { c.moveTo(L * f, -T); c.lineTo(L * f, T); });
      c.stroke();

      /* 舷窗 */
      c.fillStyle = lit ? 'rgba(255,150,158,.95)' : 'rgba(150,225,255,.9)';
      for (let k = -1; k <= 1; k++) {
        c.beginPath();
        c.ellipse(L * k * 0.5 - L * 0.1, -T * 0.18, T * 0.17, T * 0.17, 0, 0, Math.PI * 2);
        c.fill();
      }

      /* 對接口 + 天線 */
      c.fillStyle = '#aab2c2';
      c.fillRect(L + T * 0.3, -T * 0.42, L * 0.2, T * 0.84);
      c.strokeStyle = 'rgba(210,225,245,.65)';
      c.lineWidth = Math.max(0.4, L * 0.05);
      c.beginPath(); c.moveTo(-L * 0.2, -T); c.lineTo(-L * 0.5, -T * 2.1); c.stroke();
      c.fillStyle = 'rgba(225,235,250,.75)';
      c.beginPath(); c.ellipse(-L * 0.5, -T * 2.1, T * 0.34, T * 0.16, -0.5, 0, Math.PI * 2); c.fill();

      /* 航行燈 */
      const on = blink > 0.5 ? 1 : 0.25;
      c.fillStyle = lit ? `rgba(230,57,70,${on})` : `rgba(111,227,255,${on * 0.9})`;
      c.beginPath(); c.arc(L * 1.1, 0, T * 0.2, 0, Math.PI * 2); c.fill();
      c.shadowBlur = L * 1.6;
      c.shadowColor = lit ? 'rgba(230,57,70,.9)' : 'rgba(111,227,255,.7)';
      c.fill();
      c.restore();
    }

    /** 軌道線：前後半圈分開畫，讓它看起來真的繞過地球 */
    function orbitArc(back) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy, ORB, ORB * COSI, 0, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
      ctx.strokeStyle = back ? 'rgba(130,190,240,.1)' : 'rgba(150,205,250,.2)';
      ctx.lineWidth = Math.max(1, R * 0.005);
      ctx.setLineDash([R * 0.05, R * 0.035]);
      ctx.stroke();
      ctx.restore();
    }

    function drawStations(ang, back) {
      orbitArc(back);
      for (let i = 0; i < o.pods; i++) {
        const th = ang + (Math.PI * 2 * i) / o.pods;
        const st = Math.sin(th), ctg = Math.cos(th);
        const x = cx + ORB * ctg;
        const y = cy + ORB * st * COSI;
        const z = st * SINI;                           // >0 = 在地球前方
        if (back !== (z < 0)) continue;
        /* 被地球遮住就跳過 */
        if (z < 0 && Math.hypot(x - cx, y - cy) < R * 1.005) continue;
        const s = 1 + 0.22 * z;
        /* 軌道切線方向 = 艙體朝向 */
        const rot = Math.atan2(ctg * COSI, -st);
        ctx.globalAlpha = z < 0 ? 0.72 : 1;
        station(ctx, x, y, s, rot, i === o.litPod, (Math.sin(ang * 6 + i * 1.7) + 1) / 2);
        ctx.globalAlpha = 1;
      }
    }

    let lon0 = -32, orbAng = -0.9, raf = 0, prev = 0, stopped = false;

    /** 正射投影：回傳螢幕座標與可見度 */
    const pt = [0, 0, 0];
    function project(lon, lat, rot) {
      const l = (lon - rot) * D2R, p = lat * D2R;
      const cp = Math.cos(p), sp = Math.sin(p), cl = Math.cos(l);
      const cosc = SIN0 * sp + COS0 * cp * cl;      // >0 = 位於可見半球
      let x = cp * Math.sin(l);
      let y = -(COS0 * sp - SIN0 * cp * cl);
      if (cosc <= 0) {                               // 背面：壓到邊緣，避免穿幫
        const d = Math.hypot(x, y) || 1;
        x /= d; y /= d;
      }
      pt[0] = cx + x * R; pt[1] = cy + y * R; pt[2] = cosc;
      return pt;
    }

    function draw(rot, orb) {
      ctx.clearRect(0, 0, o.px, o.px);
      if (o.pods) drawStations(orb, true);      // 先畫地球後方的艙
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, o.px, o.px);

      /* 陸地 */
      ctx.fillStyle = land;
      ctx.strokeStyle = 'rgba(150,215,235,.35)';
      ctx.lineWidth = Math.max(1, R * 0.006);
      for (let i = 0; i < LAND.length; i++) {
        const c = LAND[i];
        let on = false;
        ctx.beginPath();
        for (let j = 0; j < c.length; j += 2) {
          const q = project(c[j], c[j + 1], rot);
          if (q[2] > 0) on = true;
          if (j === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
        }
        if (!on) continue;
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      /* 雲：沿緯線拉長，並依球面曲率自動壓縮 */
      const E = [0, 0, 0];
      for (let i = 0; i < CLOUDS.length; i++) {
        const c = CLOUDS[i];
        const q = project(c.lon, c.lat, rot * 1.06);
        if (q[2] <= 0.06) continue;
        const qx = q[0], qy = q[1], v = q[2];
        const e = project(c.lon + 4, c.lat, rot * 1.06);  // 當地「向東」向量
        E[0] = e[0] - qx; E[1] = e[1] - qy;
        const el = Math.hypot(E[0], E[1]) / (4 * D2R * R) || 0.01;
        ctx.save();
        ctx.translate(qx, qy);
        ctx.rotate(Math.atan2(E[1], E[0]));
        ctx.scale(Math.max(0.1, el) * 1.45, 0.7);
        const rr = R * c.r;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
        const a0 = c.a * 0.8 * Math.min(1, v * 1.8);
        g.addColorStop(0, `rgba(255,255,255,${a0.toFixed(3)})`);
        g.addColorStop(0.45, `rgba(255,255,255,${(a0 * 0.5).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      /* 海面鏡面反光 */
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = spec;
      ctx.fillRect(0, 0, o.px, o.px);
      ctx.globalCompositeOperation = 'source-over';
      ctx.restore();

      /* 日照（預先烘焙，烘焙解析度可能比畫布小，這裡拉回原尺寸） */
      ctx.drawImage(shade, 0, 0, o.px, o.px);
      /* 晨昏線 + 大氣散射：加色 */
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(glow, 0, 0, o.px, o.px);
      ctx.globalCompositeOperation = 'source-over';

      if (o.pods) drawStations(orb, false);     // 再畫地球前方的艙
    }

    function frame(ts) {
      if (stopped) return;
      if (prev) {
        const dt = (ts - prev) / 1000;
        lon0 += dt * o.speed;
        orbAng += dt * 0.42;
      }
      prev = ts;
      draw(lon0, orbAng);
      raf = requestAnimationFrame(frame);
    }
    draw(lon0, orbAng);
    raf = requestAnimationFrame(frame);

    return function stop() { stopped = true; cancelAnimationFrame(raf); };
  }

  global.MathLab = Object.assign(global.MathLab || {}, { globe });
})(window);
