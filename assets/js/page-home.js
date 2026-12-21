/* 首頁 — 實驗室大廳 */
(function () {
  'use strict';
  const { CURRICULUM, TOPIC_INDEX } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('home');
  U.renderFoot();

  const specs = (rows) => rows.map(([k, v, en]) =>
    `<div><div class="k">${en}</div><div class="v">${v}</div><div class="k" style="letter-spacing:0;text-transform:none">${k}</div></div>`).join('');

  /* ---- 規格條 ---- */
  /* TOPIC_INDEX 裡還包著 3 關資優挑戰，直接數 key 會得到 52，
   * 跟下面那句「49 個任務模組，外加 3 關資優挑戰」自己打自己。
   * 規格條上的「任務模組」就是年級模組，資優另外算。 */
  const topicCount = CURRICULUM.reduce((a, g) => a + g.topics.length, 0);
  U.qs('#heroSpecs').innerHTML = specs([
    ['學習艙', String(CURRICULUM.length), 'PODS'],
    ['任務模組', String(topicCount), 'MODULES'],
    ['題目數量', '∞', 'PROCEDURAL'],
    ['批改回饋', '即時', 'REALTIME'],
  ]);

  /* ---- 學習星系圖 ----
   * 以前整張是一張 webp，星數畫死在圖裡，只能拿徽章去蓋。
   * 現在六艙跟 AI 核心都去背成獨立 sprite，軌道環改用 SVG 幾何畫出來，
   * 所以環會轉、光點會沿著環跑、六艙真的繞著核心公轉。
   *
   * 艙體不再寫死百分比座標，改成只給一個起始角度：
   * 每艙包一層 .pod-arm，那是釘在中心的 0×0 支點，轉它等於轉一根看不見的指針，
   * 艙體掛在指針 34cqw 處（＝原圖半徑 340 / 寬 1000），所以半徑永遠貼著軌道環。
   * 艙體自己反向轉同樣角速度，所以繞著跑的時候機身還是正的，字不會倒過來。
   *
   * 艙體依順時鐘排，DOM 順序跟視覺順序一致，Tab 鍵才會照著環走。
   * EX 菁英艙排在最前面，也就是正上方那個位置 —— 它是六艙之上的那一層，
   * 擺在頂點才讀得出階級，排在 L6 後面會被當成「第七個年級」。
   * 角度不寫死：改成由艙數均分，之後多一艙少一艙都不必重算一張表。
   * -90 是正上方，順時鐘遞增。 */
  const ORDER = [7, 1, 2, 3, 4, 5, 6];
  const STEP = 360 / ORDER.length;
  const ANGLE = {};
  /* 留兩位小數就夠了。七等分除不盡，直接塞 -38.57142857142858deg 進 style
   * 只是讓 DOM 難看，CSS 算出來的位置差不到千分之一個像素。 */
  ORDER.forEach((n, i) => { ANGLE[n] = Math.round((-90 + i * STEP) * 100) / 100; });

  function starSystem() {
    const pods = ORDER.map((n) => {
      const g = CURRICULUM.find((c) => c.grade === n);
      const st = P.gradeStat(n);
      const maxed = st.stars === st.maxStars && st.maxStars > 0;
      /* data-pod 決定這一艙的代表色（色票在 app.css 的 :root 下面）。
       * 掛在 .pod 上而不是 .pod-arm，是因為名牌 .pod-lab 在 .pod 裡面。 */
      return `<div class="pod-arm" style="--a:${ANGLE[n]}deg">
        <button class="pod ${st.attempted ? 'lit' : ''} ${maxed ? 'maxed' : ''}" type="button"
          data-grade="${n}" data-pod="${n}"
          aria-label="${g.code} ${g.name}，${st.stars} 顆星，共 ${st.maxStars} 顆">
          <img src="assets/img/pod-${n}.webp" alt="" width="320" height="212" decoding="async">
          ${/* 年級獨立成一行、放大、上艙色。原本只有「L1 感知艙」一行小字，
               小朋友要先知道 L1 等於一年級才找得到自己那一艙 ——
               停泊圖是首頁最大的一張圖，卻沒有任何一個字寫著「年級」。
               菁英艙沒有年級，印艙名；它的 g.name 就是「菁英艙」，
               所以下面那行只留 code，不然會變成「菁英艙 EX 菁英艙」。 */ ''}
          <span class="pod-lab">
            <span class="pl-g">${g.elite ? '菁英艙' : `${n}年級`}</span>
            <span class="pl-name">${g.code}${g.elite ? '' : ` ${g.name}`}</span>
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

  /* 停泊圖捲出畫面就把動畫停掉。
   *
   * 這張圖同時在跑十幾個 CSS 動畫：兩圈虛線環、三顆沿軌道跑的光點、
   * 核心的呼吸、七組公轉支點各配一個反轉抵銷 —— 合計 15 個無限迴圈的
   * transform。瀏覽器不會因為它捲到畫面外就自己停，每一幀照樣重算、
   * 照樣合成。首頁往下還有太空人、每日任務、課程表，學生停在下面看的時間
   * 其實比看停泊圖還久，那段時間整張圖是在空轉。
   *
   * 代價是看不到的時候風扇照轉、手機電池照掉；在教室那批舊 Chromebook 上
   * 更直接 —— 往下捲會卡。用 IntersectionObserver 在離屏時加一個 class，
   * CSS 那邊只是把 animation-play-state 設成 paused：
   * 暫停不是重設，捲回來時環會從剛才停住的角度接著轉，看不出斷過。
   *
   * 沒有 IntersectionObserver 的瀏覽器就維持原本一直轉的行為，不做降級處理 ——
   * 這是省電最佳化，不是功能。 */
  const map = fac.querySelector('.orbit-map');
  if (map && 'IntersectionObserver' in window) {
    /* rootMargin 用預設的 0：量過首頁最底部時停泊圖的下緣只在視窗上方 21px，
     * 放一圈 120px 的緩衝會讓它在整個下半頁都判定成「還看得到」，
     * 等於這個最佳化在最需要的地方失效。
     * 邊緣來回切 class 不會有視覺跳動（paused 與 running 在剛好露出一條邊時
     * 看起來一樣），所以不需要遲滯。 */
    new IntersectionObserver((rows) => {
      rows.forEach((r) => map.classList.toggle('off-screen', !r.isIntersecting));
    }).observe(map);
  }

  /* ---- 選擇你的太空人 ---- */
  const myGrade = P.getGrade();

  function renderCrew() {
    U.qs('#crewGrid').innerHTML = CURRICULUM.map((g) => {
      const st = P.gradeStat(g.grade);
      const rk = U.crewRank(g.grade);
      return `<button class="crew-card ${g.elite ? 'elite' : ''} ${myGrade === g.grade ? 'on' : ''}" type="button"
          data-pick="${g.grade}" data-pod="${g.grade}"
          aria-label="${g.elite ? '菁英艙，私中挑戰' : `我是 ${g.grade} 年級的太空人`}，階級 ${rk.name}">
        ${/* 太空人改用艙別主視覺切下來的實體圖（已去背，腳下那圈發光平台一起留著）。
            七張尺寸不完全一樣，所以 CSS 只鎖高度、寬度讓它自己撐，
            不然有人會被壓扁。alt 留空是因為旁邊的文字已經把同一件事講完了。
            width 仍然要寫：圖載到之前（以及萬一載不到、換成佔位圖之後）
            瀏覽器就是照這個比例佔位，沒有它會先排成 104×104 的正方形再跳一下。
            87 取七張的中位比例（約 185:220），跟實際算出來的 87～95 相差個位數。 */ ''}
        <img class="crew-art" src="assets/img/crew-${U.crewFile(g.grade)}.webp" alt="" loading="lazy" width="87" height="104">
        <span class="crew-name">${U.crewWho(g.grade)}</span>
        <span class="crew-rank">${U.crewPips(g.grade)}　${rk.name}</span>
        <span class="crew-sub mono"><b>${rk.en}</b>${g.code} ${g.name}</span>
        ${U.segBar(st.stars, st.maxStars)}
        <span class="crew-go">${myGrade === g.grade ? '✓ 這是我　進入 →' : g.elite ? '挑戰私中 →' : '就是我 →'}</span>
      </button>`;
    }).join('');
  }
  renderCrew();

  /* ---- 回訪模式 ----
   * 首頁原本只有一種樣子：介紹課程、請你選一個太空人。第一次來很合理，
   * 第二十次來就不合理了 —— 已經在練的孩子每天打開看到的還是
   * 「我是幾年級的太空人？」，等於每天重新自我介紹一次，
   * 而他真正要做的那件事（今天的任務）藏在兩層之後的學習艙裡。
   *
   * 所以同一塊版位給兩種內容：
   *   第一次來 → 這是什麼、怎麼玩、選一個太空人（HTML 裡原本那份）
   *   練過的人 → 歡迎回來、今天還剩什麼、一顆鈕直接開始
   *
   * 判定不是只看 getGrade()：點進學習艙再跳出來也會寫入年級，
   * 那種人其實連一題都還沒答過，給他看「歡迎回來」等於認錯人。
   * 要同時有年級與作答紀錄才算回訪。 */
  const ov = P.overall();
  const 回訪 = !!myGrade && ov.attempts > 0;

  function renderWelcome() {
    const rk = U.crewRank(myGrade);
    const daily = P.dailyMission();
    /* 不能直接用 crewPod()：它回的是「5年級」和「菁英艙」，後面接「學習艙」
     * 在菁英的情況會變成「進入菁英艙學習艙」。這裡自己組一次完整的艙名。 */
    const 艙名 = myGrade === 7 ? '菁英艙' : `${myGrade} 年級學習艙`;
    /* 今日任務的下一項：第一個還沒做完的。全部做完就沒有「下一項」，
     * 那時候主按鈕改成帶他去學習艙挑別的，不要硬塞一個已完成的模組
     * 讓他做第二次 —— 做完了還一直叫他做同一件事，是最快讓人關掉網頁的方法。 */
    const 待辦 = daily.topics.filter((id) => TOPIC_INDEX[id] && !daily.done.includes(id));
    const 下一項 = 待辦.length ? TOPIC_INDEX[待辦[0]] : null;
    const 完成數 = daily.topics.length - 待辦.length;

    /* 本週練習天數。跟能力分析那張表同一套算法：一週從星期一起算，
     * 算的是不同日期的數量不是場次 —— 同一天連做五場就是一天。 */
    const 週一 = new Date(); 週一.setHours(0, 0, 0, 0);
    週一.setDate(週一.getDate() - ((週一.getDay() + 6) % 7));
    const 本週 = new Set(P.log.filter((l) => l.ts >= +週一).map((l) => new Date(l.ts).toDateString())).size;

    /* 斷了而且補得回來時要講。這是唯一有時效的提醒 —— 過了今天那一天就補不回來，
     * 而補簽卡要去標本艙用，不講的話他根本不會知道有這個東西。 */
    const 可補 = P.repairable();

    U.qs('#heroMain').innerHTML = `
      <p class="eyebrow">WELCOME BACK / 歡迎回來</p>
      <h1 class="page-title">歡迎回來，<em>${U.esc(rk.name)}</em>。</h1>
      <p class="lede hero-tagline">${下一項
        ? `今天的任務已經排好了，還剩 ${待辦.length} 項。接下來練<strong>${U.esc(下一項.name)}</strong>，10 題大約 5 分鐘。`
        : `今天三項任務都完成了，連續練習來到第 ${ov.streak} 天。想再練就往下挑一個模組。`}</p>
      ${可補 && 可補.cards > 0
        ? `<p class="lede home-fix">昨天漏掉一天了，你有 ${可補.cards} 張補簽卡，到<a href="collect.html">標本艙</a>可以把 ${可補.days} 天的紀錄接回來。</p>`
        : 可補 ? `<p class="lede home-fix">昨天漏掉一天，連續紀錄停在 ${可補.days} 天。今天之內到<a href="collect.html">標本艙</a>換補簽卡還接得回來。</p>` : ''}
      <div class="hero-cta">
        ${下一項
          ? `<a class="btn btn-primary btn-lg" href="play.html?t=${下一項.id}">繼續今日任務 · ${U.esc(下一項.name)} →</a>`
          : `<a class="btn btn-primary btn-lg" href="grade.html?g=${myGrade}">進入${艙名} →</a>`}
        ${/* 只放兩顆副按鈕。第三顆（回自己那一艙）會把這一列擠成兩行，
             而「學習艙」上面的導覽列本來就有一個，少這一顆走得到同一個地方。 */ ''}
        <a class="btn btn-ghost btn-lg" href="collect.html">晶片與收藏</a>
        <a class="btn btn-ghost btn-lg" href="dashboard.html">本週學習進度</a>
      </div>
      <div class="hero-specs">${specs([
        ['今日任務', `${完成數}<small> / ${daily.topics.length}</small>`, 'TODAY'],
        ['連續練習', `${ov.streak}<small> 天</small>`, 'STREAK'],
        ['本週練習', `${本週}<small> 天</small>`, 'THIS WEEK'],
        ['運算晶片', String(ov.chips), 'CHIPS'],
      ])}</div>`;

    /* 太空人那一區留著，但它現在的功能是「換一個」不是「選一個」。
     * 整區砍掉的話，一個不小心按錯年級的孩子就再也換不回來了。 */
    U.qs('#crewEyebrow').textContent = 'CREW / 切換太空人';
    U.qs('#crewTitle').textContent = '要換一個太空人嗎？';
    U.qs('#crewLede').textContent = `你現在是${U.crewWho(myGrade)}。點別的太空人會把整站換成那個年級的任務，已經練的紀錄不會不見。`;
  }

  if (回訪) renderWelcome();
  else if (myGrade) {
    /* 選過太空人但還沒作答：不給回訪版（他還沒有進度可以回顧），
     * 但主按鈕可以直接帶他回自己那一艙，不必再選一次。 */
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
