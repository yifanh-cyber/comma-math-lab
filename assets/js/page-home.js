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
   * 以前整張是一張 webp，星數畫死在圖裡，只能拿徽章去蓋。
   * 現在六艙跟 AI 核心都去背成獨立 sprite，軌道環改用 SVG 幾何畫出來，
   * 所以環會轉、光點會沿著環跑、艙體會浮，背景也整個透掉融進星空。
   *
   * 座標系跟原圖一致：1000×880，中心 (500,440)，軌道半徑 340。
   * 六艙平均分在 60° 上：上、右上、右下、下、左下、左上。
   * 百分比是 500±340·cos / 440±340·sin 換算來的，圖縮放時自己跟著走。
   * up / dn 決定名牌掛在艙體下面還上面 —— 一律朝核心那側，
   * 跟原圖一樣，也保證名牌不會頂出容器。 */
  const MAP = {
    4: [50, 11.36, 'up'],
    5: [79.44, 30.68, 'up'],
    6: [79.44, 69.32, 'dn'],
    1: [50, 88.64, 'dn'],
    2: [20.56, 69.32, 'dn'],
    3: [20.56, 30.68, 'up'],
  };
  /* 艙體依順時鐘排，DOM 順序跟視覺順序一致，Tab 鍵才會照著環走 */
  const ORDER = [4, 5, 6, 1, 2, 3];

  function starSystem() {
    const pods = ORDER.map((n) => {
      const g = CURRICULUM.find((c) => c.grade === n);
      const st = P.gradeStat(n);
      const [x, y, side] = MAP[n];
      const maxed = st.stars === st.maxStars && st.maxStars > 0;
      return `<button class="pod ${side} ${st.attempted ? 'lit' : ''} ${maxed ? 'maxed' : ''}" type="button"
        data-grade="${n}" style="left:${x}%;top:${y}%"
        aria-label="${g.code} ${g.name}，${st.stars} 顆星，共 ${st.maxStars} 顆">
        <img src="assets/img/pod-${n}.webp" alt="" width="278" height="161" decoding="async">
        <span class="pod-lab">
          <span class="pl-name">${g.code} ${g.name}</span>
          <span class="pl-star">${st.stars}/${st.maxStars}★</span>
        </span>
      </button>`;
    }).join('');

    return `<div class="orbit-map">
      <svg class="orbit-rings" viewBox="0 0 1000 880" aria-hidden="true" focusable="false">
        <circle class="ring-faint" cx="500" cy="440" r="250"></circle>
        <circle class="ring-main" cx="500" cy="440" r="340"></circle>
        <circle class="ring-dash" cx="500" cy="440" r="340"></circle>
        <circle class="ring-out" cx="500" cy="440" r="412"></circle>
      </svg>
      <div class="orbit-core" aria-hidden="true"><img src="assets/img/ai-core.webp" alt="" width="472" height="472" decoding="async"></div>
      <div class="orbit-spark s1" aria-hidden="true"><i></i></div>
      <div class="orbit-spark s2" aria-hidden="true"><i></i></div>
      <div class="orbit-spark s3" aria-hidden="true"><i></i></div>
      ${pods}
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
        <span class="crew-sub mono"><b>${rk.en}</b>${g.code} ${g.name}</span>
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
