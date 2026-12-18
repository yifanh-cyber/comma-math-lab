/* 首頁 — 實驗室大廳 */
(function () {
  'use strict';
  const { CURRICULUM, TOPIC_INDEX } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('home');
  U.renderFoot();

  /* ---- 規格條 ---- */
  /* TOPIC_INDEX 裡還包著 3 關資優挑戰，直接數 key 會得到 52，
   * 跟下面那句「49 個任務模組，外加 3 關資優挑戰」自己打自己。
   * 規格條上的「任務模組」就是年級模組，資優另外算。 */
  const topicCount = CURRICULUM.reduce((a, g) => a + g.topics.length, 0);
  U.qs('#heroSpecs').innerHTML = [
    ['學習艙', String(CURRICULUM.length), 'PODS'],
    ['任務模組', String(topicCount), 'MODULES'],
    ['題目數量', '∞', 'PROCEDURAL'],
    ['批改回饋', '即時', 'REALTIME'],
  ].map(([k, v, en]) => `<div><div class="k">${en}</div><div class="v">${v}</div><div class="k" style="letter-spacing:0;text-transform:none">${k}</div></div>`).join('');

  /* ---- 學習星系圖 ----
   * 以前整張是一張 webp，星數畫死在圖裡，只能拿徽章去蓋。
   * 現在六艙跟 AI 核心都去背成獨立 sprite，軌道環改用 SVG 幾何畫出來，
   * 所以環會轉、光點會沿著環跑、六艙真的繞著核心公轉。
   *
   * 艙體不再寫死百分比座標，改成只給一個起始角度：
   * 每艙包一層 .pod-arm，那是釘在中心的 0×0 支點，轉它等於轉一根看不見的指針，
   * 艙體掛在指針 34cqw 處（＝原圖半徑 340 / 寬 1000），所以半徑永遠貼著軌道環。
   * 艙體自己反向轉同樣角速度，所以繞著跑的時候機身還是正的，字不會倒過來。
   * 角度 -90 是正上方，順時鐘每 60° 一艙。 */
  const ANGLE = { 4: -90, 5: -30, 6: 30, 1: 90, 2: 150, 3: 210 };
  /* 艙體依順時鐘排，DOM 順序跟視覺順序一致，Tab 鍵才會照著環走 */
  const ORDER = [4, 5, 6, 1, 2, 3];

  function starSystem() {
    const pods = ORDER.map((n) => {
      const g = CURRICULUM.find((c) => c.grade === n);
      const st = P.gradeStat(n);
      const maxed = st.stars === st.maxStars && st.maxStars > 0;
      return `<div class="pod-arm" style="--a:${ANGLE[n]}deg">
        <button class="pod ${st.attempted ? 'lit' : ''} ${maxed ? 'maxed' : ''}" type="button"
          data-grade="${n}"
          aria-label="${g.code} ${g.name}，${st.stars} 顆星，共 ${st.maxStars} 顆">
          <img src="assets/img/pod-${n}.webp" alt="" width="278" height="161" decoding="async">
          <span class="pod-lab">
            <span class="pl-name">${g.code} ${g.name}</span>
            <span class="pl-star">${st.stars}/${st.maxStars}★</span>
          </span>
        </button>
      </div>`;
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
      return `<button class="crew-card ${g.elite ? 'elite' : ''} ${myGrade === g.grade ? 'on' : ''}" type="button" data-pick="${g.grade}"
          aria-label="${g.elite ? '菁英艙，私中挑戰' : `我是 ${g.grade} 年級的太空人`}，階級 ${rk.name}">
        ${/* 太空人改用艙別主視覺切下來的實體圖（已去背，腳下那圈發光平台一起留著）。
            七張尺寸不完全一樣，所以只鎖高度、寬度讓它自己撐，
            不然有人會被壓扁。alt 留空是因為旁邊的文字已經把同一件事講完了。 */ ''}
        <img class="crew-art" src="assets/img/crew-${U.crewFile(g.grade)}.webp" alt="" loading="lazy" height="104">
        <span class="crew-name">${U.crewWho(g.grade)}</span>
        <span class="crew-rank">${U.crewPips(g.grade)}　${rk.name}</span>
        <span class="crew-sub mono"><b>${rk.en}</b>${g.code} ${g.name}</span>
        ${U.segBar(st.stars, st.maxStars)}
        <span class="crew-go">${myGrade === g.grade ? '✓ 這是我　進入 →' : g.elite ? '挑戰私中 →' : '就是我 →'}</span>
      </button>`;
    }).join('');
  }
  renderCrew();

  // 已選太空人：主要按鈕直接回到自己的學習艙
  if (myGrade) {
    const cta = U.qs('.hero-cta .btn-primary');
    cta.href = `grade.html?g=${myGrade}`;
    cta.textContent = myGrade === 7 ? '啟航 · 進入菁英艙 →' : `啟航 · 進入 ${myGrade} 年級學習艙 →`;
  }

  U.qs('#crewGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    const g = Number(b.dataset.pick);
    P.setGrade(g);
    location.href = `grade.html?g=${g}`;
  });

})();
