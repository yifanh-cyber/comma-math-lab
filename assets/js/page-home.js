/* 首頁 — 實驗室大廳 */
(function () {
  'use strict';
  const { CURRICULUM, TOPIC_INDEX } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('home');
  U.renderFoot();

  /* ---- 規格條 ---- */
  const topicCount = Object.keys(TOPIC_INDEX).length;
  U.qs('#heroSpecs').innerHTML = [
    ['學習艙', '6', 'PODS'],
    ['任務模組', String(topicCount), 'MODULES'],
    ['題目數量', '∞', 'PROCEDURAL'],
    ['批改回饋', '即時', 'REALTIME'],
  ].map(([k, v, en]) => `<div><div class="k">${en}</div><div class="v">${v}</div><div class="k" style="letter-spacing:0;text-transform:none">${k}</div></div>`).join('');

  /* ---- 學習星系圖 ---- */
  function starSystem() {
    const W = 540, H = 442, cx = 268, cy = 214, R = 142;
    const ORG = `transform-origin:${cx}px ${cy}px`;
    const pos = (deg) => [cx + R * Math.cos((deg * Math.PI) / 180), cy + R * Math.sin((deg * Math.PI) / 180)];
    const nodes = CURRICULUM.map((g, i) => ({ g, st: P.gradeStat(g.grade), deg: -90 + i * 60 }));

    // 星座連線
    const links = nodes.map((n, i) => {
      const a = pos(n.deg), b = pos(nodes[(i + 1) % nodes.length].deg);
      return `<line class="link" x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}"/>`;
    }).join('');

    /* 每個節點畫成一座停泊中的學習艙：艙體 + 太陽能板 + 對接環 + 舷窗 */
    const pods = nodes.map((n, i) => {
      const { g, st } = n;
      const [x, y] = pos(n.deg);
      const BW = 38, BH = 26;                       // 艙體尺寸
      const L = x - BW / 2, T = y - BH / 2;
      const prog = Math.max(st.progress, (st.mastery / 100) * 0.3);
      const fillH = prog * BH;
      const lit = st.attempted > 0;
      const maxed = st.stars === st.maxStars && st.maxStars > 0;

      // 太陽能板（左右各一片，含格線）
      const panel = (sign) => {
        const px = x + sign * (BW / 2 + 5), pw = 15, ph = 11;
        const rx = sign < 0 ? px - pw : px;
        return `<line class="pod-strut" x1="${x + sign * BW / 2}" y1="${y}" x2="${px}" y2="${y}"/>
          <rect class="pod-panel" x="${rx}" y="${y - ph / 2}" width="${pw}" height="${ph}"/>
          <line class="pod-grid" x1="${rx + pw / 3}" y1="${y - ph / 2}" x2="${rx + pw / 3}" y2="${y + ph / 2}"/>
          <line class="pod-grid" x1="${rx + (pw * 2) / 3}" y1="${y - ph / 2}" x2="${rx + (pw * 2) / 3}" y2="${y + ph / 2}"/>`;
      };

      // 舷窗：依進度逐盞點亮
      const wins = [-11, 0, 11].map((dx, k) =>
        `<circle class="pod-win ${prog > k * 0.3 ? 'on' : ''}" cx="${x + dx}" cy="${y - 6}" r="2.1"/>`).join('');

      const ly = y < cy ? y - 32 : y + 34;
      const org = `transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px`;
      const d = (i * 0.37).toFixed(2);               // 每艙的擺動相位差
      return `<g class="pod-g" data-grade="${g.grade}" role="link" tabindex="0"
        style="${org};animation-delay:0s,${(0.9 + i * 0.1).toFixed(2)}s" aria-label="${g.code} ${g.name}，${st.stars} 顆星">
        <clipPath id="clip${g.grade}"><rect x="${L}" y="${T}" width="${BW}" height="${BH}" rx="12"/></clipPath>
        <g class="pod-bob" style="animation-delay:${d}s">
          <ellipse class="halo" cx="${x}" cy="${y}" rx="${BW}" ry="${BH * 0.85}" fill="rgba(230,57,70,${lit ? 0.12 : 0.04})"
            style="${org};animation-delay:${(i * 0.5).toFixed(1)}s"/>
          <ellipse class="pod-shadow" cx="${x}" cy="${y + BH / 2 + 5}" rx="${BW / 2}" ry="3"/>
          <g class="pod-yaw" style="${org};animation-delay:${d}s">
            <g class="pod-wing l">${panel(-1)}</g>
            <g class="pod-wing r">${panel(1)}</g>
            <line class="pod-mast" x1="${x}" y1="${T - 4}" x2="${x}" y2="${T - 12}"/>
            <circle class="pod-beacon ${lit ? 'on' : ''}" cx="${x}" cy="${T - 14}" r="2"/>
            <rect class="pod-collar" x="${x - 6}" y="${T - 5}" width="12" height="5" rx="1.5"/>
            <rect class="pod-body ${lit ? 'lit' : ''}" x="${L}" y="${T}" width="${BW}" height="${BH}" rx="12"/>
            ${fillH > 0 ? `<rect class="pod-fill" x="${L}" y="${T + BH - fillH}" width="${BW}" height="${fillH}" clip-path="url(#clip${g.grade})"/>` : ''}
            <ellipse class="pod-cap" cx="${L + 5}" cy="${y}" rx="5" ry="${BH / 2}"/>
            <line class="pod-seam" x1="${L + 10}" y1="${T}" x2="${L + 10}" y2="${T + BH}" clip-path="url(#clip${g.grade})"/>
            <line class="pod-seam" x1="${L + BW - 10}" y1="${T}" x2="${L + BW - 10}" y2="${T + BH}" clip-path="url(#clip${g.grade})"/>
            ${wins}
            <rect class="pod-gloss" x="${L + 6}" y="${T + 2.5}" width="${BW - 12}" height="4" rx="2"/>
            <text x="${x}" y="${y + 9}" text-anchor="middle" font-size="11" font-weight="700" fill="#fff" opacity=".92">0${g.grade}</text>
            ${maxed ? `<rect class="pod-seal" x="${L - 5}" y="${T - 5}" width="${BW + 10}" height="${BH + 10}" rx="16"/>` : ''}
          </g>
          <text class="pname" x="${x}" y="${ly}" text-anchor="middle" font-size="12.5">${g.name}</text>
          <text x="${x}" y="${ly + 13}" text-anchor="middle" font-size="9" letter-spacing="1.4">${g.code} · ${st.stars}/${st.maxStars}★</text>
        </g>
      </g>`;
    }).join('');

    return `<svg class="orbit" viewBox="0 0 ${W} ${H}" role="img" aria-label="學習星系圖">
      <defs>
        <radialGradient id="coreGlow">
          <stop offset="0%" stop-color="rgba(230,57,70,.75)"/>
          <stop offset="55%" stop-color="rgba(230,57,70,.16)"/>
          <stop offset="100%" stop-color="rgba(230,57,70,0)"/>
        </radialGradient>
        <filter id="planetGlow" x="-70%" y="-70%" width="240%" height="240%">
          <feGaussianBlur stdDeviation="4" result="b"/>
          <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
        <!-- 艙體圓柱打光：兩側暗、中上亮 -->
        <linearGradient id="podShade" x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0%" stop-color="#05070f"/>
          <stop offset="26%" stop-color="#1b2342"/>
          <stop offset="48%" stop-color="#2a3460"/>
          <stop offset="74%" stop-color="#141b33"/>
          <stop offset="100%" stop-color="#04060d"/>
        </linearGradient>
        <linearGradient id="podLiquid" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#7d1420"/>
          <stop offset="42%" stop-color="#ff5a67"/>
          <stop offset="100%" stop-color="#8e1724"/>
        </linearGradient>
        <linearGradient id="panelShade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="rgba(111,227,255,.05)"/>
          <stop offset="45%" stop-color="rgba(111,227,255,.3)"/>
          <stop offset="100%" stop-color="rgba(111,227,255,.06)"/>
        </linearGradient>
      </defs>
      <circle class="ring" cx="${cx}" cy="${cy}" r="${R}"/>
      <circle class="ring live" cx="${cx}" cy="${cy}" r="${R - 26}" style="${ORG}"/>
      <circle class="ring live rev" cx="${cx}" cy="${cy}" r="62" style="${ORG}"/>
      <circle class="core-glow" cx="${cx}" cy="${cy}" r="86"/>
      <circle class="core" cx="${cx}" cy="${cy}" r="27"/>
      <text class="core-txt" x="${cx}" y="${cy + 9}" text-anchor="middle" font-size="26">,</text>
      <text class="core-txt" x="${cx}" y="${cy + 46}" text-anchor="middle" font-size="8.5" letter-spacing="2.2" opacity=".7">AI CORE</text>
      <g class="sat-orbit" style="${ORG}"><circle class="sat" cx="${cx}" cy="${cy - 88}" r="2.2"/></g>
      <g class="sat-orbit rev" style="${ORG};animation-duration:46s"><circle class="sat" cx="${cx + 108}" cy="${cy}" r="1.8"/></g>
      <g class="rotator" style="${ORG}">
        ${links}
        ${pods}
      </g>
    </svg>
    <div class="orbit-cap"><span>Docking Map / 學習艙停泊圖</span><span>點擊艙體進入</span></div>`;
  }
  const fac = U.qs('#facility');
  fac.innerHTML = starSystem();
  fac.addEventListener('click', (e) => {
    const g = e.target.closest('[data-grade]');
    if (g) location.href = `grade.html?g=${g.dataset.grade}`;
  });
  fac.addEventListener('keydown', (e) => {
    const g = e.target.closest('[data-grade]');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.href = `grade.html?g=${g.dataset.grade}`; }
  });

  /* ---- 選擇你的太空人 ---- */
  const myGrade = P.getGrade();

  function renderCrew() {
    U.qs('#crewGrid').innerHTML = CURRICULUM.map((g) => {
      const st = P.gradeStat(g.grade);
      const rk = U.crewRank(g.grade);
      return `<button class="crew-card ${myGrade === g.grade ? 'on' : ''}" type="button" data-pick="${g.grade}"
          aria-label="我是 ${g.grade} 年級的太空人，階級 ${rk.name}">
        <span class="crew-art">${U.mascot({ size: 92, badge: g.grade, rank: g.grade, suit: U.crewSuit(g.grade), title: `${g.grade} 年級太空人` })}</span>
        <span class="crew-name">${g.grade} 年級太空人</span>
        <span class="crew-rank">${'●'.repeat(g.grade)}　${rk.name}</span>
        <span class="crew-sub mono">${rk.en} · ${g.code} ${g.name}</span>
        ${U.segBar(st.stars, st.maxStars)}
        <span class="crew-go">${myGrade === g.grade ? '✓ 這是我　進入 →' : '就是我 →'}</span>
      </button>`;
    }).join('');
  }
  renderCrew();

  // 已選太空人：主要按鈕直接回到自己的學習艙
  if (myGrade) {
    const cta = U.qs('.hero-cta .btn-primary');
    cta.href = `grade.html?g=${myGrade}`;
    cta.textContent = `啟航 · 進入 ${myGrade} 年級學習艙 →`;
  }

  U.qs('#crewGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const g = Number(b.dataset.pick);
    P.setGrade(g);
    location.href = `grade.html?g=${g}`;
  });

})();
