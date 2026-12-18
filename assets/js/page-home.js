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

  /* ---- 學習星系圖 ----
   * 底圖是主視覺（AI 核心＋六座環艙），星數不是畫在圖裡的 ——
   * 圖上那六顆膠囊徽章被同樣大小的 HTML 徽章整個蓋掉，
   * 蓋上去的這一層才是真的進度。不這樣做的話，圖裡寫死的 10/24
   * 會永遠停在那個數字，練習再多都不會動。
   * 座標用百分比，所以圖等比縮放時徽章跟著走，不必為每個斷點重排。 */
  const MAP = {
    1: [51.3, 76.6], 2: [19.1, 62.1], 3: [19.0, 43.9],
    4: [49.9, 22.4], 5: [82.3, 39.6], 6: [82.9, 59.9],
  };

  function starSystem() {
    const pins = CURRICULUM.map((g) => {
      const st = P.gradeStat(g.grade);
      const [x, y] = MAP[g.grade];
      const maxed = st.stars === st.maxStars && st.maxStars > 0;
      return `<button class="orbit-pin ${st.attempted ? 'lit' : ''} ${maxed ? 'maxed' : ''}" type="button"
        data-grade="${g.grade}" style="left:${x}%;top:${y}%"
        aria-label="${g.code} ${g.name}，${st.stars} 顆星，共 ${st.maxStars} 顆">
        <span class="op-code">${g.code}</span>
        <span class="op-star">${st.stars}/${st.maxStars}★</span>
      </button>`;
    }).join('');

    return `<div class="orbit-map">
      <img src="assets/img/orbit-map.webp" alt="六座學習艙環繞 AI 核心的停泊圖" width="1000" height="877">
      ${pins}
    </div>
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
        ${/* 太空人改用六艙主視覺切下來的實體圖（已去背，腳下那圈發光平台一起留著）。
            六張尺寸不完全一樣，所以只鎖高度、寬度讓它自己撐，
            不然有人會被壓扁。alt 留空是因為旁邊的文字已經把同一件事講完了。 */ ''}
        <img class="crew-art" src="assets/img/crew-${g.grade}.webp" alt="" loading="lazy" height="104">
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
