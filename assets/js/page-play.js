/* 答題頁 — 任務執行 */
(function () {
  'use strict';
  const { TOPIC_INDEX, buildMission } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;
  const root = U.qs('#playRoot');

  U.renderConsole('grade');
  U.renderFoot();

  /* ---------- 入艙檢測 ----------
   * ?probe=<年級>：這一艙每個模組抽一題（見 engine.js 的 buildProbe），
   * 答完就知道哪幾塊是空的，今日任務與 AI 推薦從第一天起就有依據可排。
   *
   * 走同一個答題頁而不是另開一頁：輸入框、分數題兩格、鍵盤操作、朗讀、注音、
   * 教具這些東西全都長在這裡，複製一份到新頁面只會變成每次都要修兩邊。
   * 差別用三個開關蓋掉 —— 不給提示、不給補救、不寫精熟度。 */
  const probeG = Number(U.param('probe')) || 0;
  const probePod = probeG ? MathLab.CURRICULUM.find((g) => g.grade === probeG) : null;
  const probe = !!probePod;
  const probeResult = {};

  const topicId = U.param('t');
  /* 檢測沒有單一模組，但整頁到處都在讀 topic.code／topic.grade／topic.name。
   * 給它一個代表整艙的替身，每一題實際是哪個模組改由 q.topicId 標。 */
  const topic = probe
    /* name 只寫「入艙檢測」不寫「分解艙入艙檢測」：play-meta 那一行前面已經印了
     * L3 和「3年級」，再放一次艙名是重複資訊，而且會把那一行在手機上撐到換行。 */
    ? { code: probePod.code, name: '入艙檢測', grade: probePod.grade, gradeName: probePod.name }
    : TOPIC_INDEX[topicId];
  if (!topic) {
    root.innerHTML = `<div class="card bracket" style="padding:40px;text-align:center">
      <p class="eyebrow" style="justify-content:center">ERROR 404</p>
      <h1 class="page-title">找不到這個任務模組</h1>
      <a class="btn btn-primary" href="index.html">回到實驗室大廳</a></div>`;
    return;
  }
  document.title = `${topic.name} — 逗點 AI 數學未來實驗室`;
  /* 答題頁也套所屬艙的代表色，從學習艙點進來顏色才不會換掉。
   * 資優挑戰沒有 grade（三關跨年級），不掛，維持預設的品牌紅。 */
  if (topic.grade) document.body.dataset.pod = topic.grade;

  /* 低年級的兩個輔助：注音標示、視覺教具。兩個都預設開在一二年級與初階資優。
   *
   * 注音只給低年級，三年級以上連按鈕都不出現。原因有兩個：
   * 一是三年級開始本來就該自己讀題，注音反而讓他盯著注音不看國字；
   * 二是注音表只收到低年級題庫會用到的字 —— 高年級題幹有兩百多個字不在表裡，
   * 開起來是「讀 44 頁書」這種一句話一半有注音一半沒有的樣子，比沒有還糟。
   * 設定是整站共用的，所以這裡不是只把按鈕藏起來，是直接讓 ZY 永遠是關的：
   * 小二打開過注音，到了小五也不會跟著一起亮。
   * 教具鈕維持每個年級都在 —— 數線跟積木到高年級還是看得懂，沒有覆蓋率問題。 */
  const 低年級 = topic.grade ? topic.grade <= 2 : topic.band === 1;
  const pref = (key, def) => {
    let on = def;
    try { const v = localStorage.getItem(key); if (v !== null) on = v === '1'; } catch (e) { /* 無痕 */ }
    return {
      get on() { return on; },
      set(v) { on = v; try { localStorage.setItem(key, v ? '1' : '0'); } catch (e) { /* 無痕 */ } },
    };
  };
  const ZY = 低年級 ? pref('commaMathLab.zhuyin', true) : { on: false, set() {} };
  const ART = pref('commaMathLab.art', 低年級);
  const zy = (el) => { if (ZY.on && MathLab.zhuyin && el) MathLab.zhuyin.annotate(el); };

  /* ?n 讓老師指定題數（派作業用）。只收 5–20，其他一律回預設 10：
   * ?n=500 會讓學生永遠做不完，?n=1 則連星星的門檻都算不出來。 */
  /* 錯題修復：?fix=<錯題的 ts>。從錯題本點進來，出同一個模組的新題目，
   * 三題全對就把那一題從錯題本拿掉。題數寫死 3 不讓 ?n 改 ——
   * 這一趟的用途是「確認他現在會了」，不是練習量，拉長只會讓人不想點。 */
  const fixTs = Number(U.param('fix')) || 0;
  const nAsk = Number(U.param('n'));
  /* 檢測的題數由模組數決定，?n 改不了：少一題就有一個模組沒被問到，
   * 多一題就得有一個模組被問兩次，兩種都會讓報告對不上模組清單。 */
  const probeQs = probe ? MathLab.buildProbe(probeG) : null;
  const TOTAL = probe ? probeQs.length
    : fixTs ? 3 : (Number.isInteger(nAsk) && nAsk >= 5 && nAsk <= 20 ? nAsk : 10);
  /* 限時挑戰：題數不變，但有總時限，歸零就當場結算。
   * 每題 20 秒是從三年級以上實測抓的，低年級讀題慢，另外放寬。 */
  const timed = U.param('m') === 'timed';
  const 每題秒 = 低年級 ? 30 : 20;
  const LIMIT = TOTAL * 每題秒 * 1000;
  const hw = (U.param('hw') || '').slice(0, 20);

  /* 一題都抽不出來就別讓它跑進 renderQuestion（questions[0] 是 undefined 會整頁掛掉）。
   * 實務上只有「這一艙的生成器全壞了」才會走到這裡，但那一刻更不該是白畫面。 */
  if (probe && !TOTAL) {
    root.innerHTML = `<div class="card bracket" style="padding:40px;text-align:center">
      <p class="eyebrow" style="justify-content:center">ERROR</p>
      <h1 class="page-title">這一艙的檢測題目產不出來</h1>
      <a class="btn btn-primary" href="grade.html?g=${probeG}">回到 ${U.esc(probePod.name)}</a></div>`;
    return;
  }

  let questions = probe ? probeQs : buildMission(topicId, TOTAL);
  let idx = 0;
  let correctCount = 0;
  let answered = false;
  let selected = null;
  let startedAt = 0;
  /* 單題作答秒數的起點。記這個是為了讓成績圖的建議能分辨兩種都「錯很多」的孩子：
   * 一種是三秒就亂按、根本沒讀題，另一種是慢慢算但觀念卡住，
   * 家長該做的事完全不一樣。qTimedIdx 用來擋重畫 —— 見 renderQuestion。 */
  let qShownAt = 0;
  let qTimedIdx = -1;
  /* 切到別的分頁時把已經過的時間先存起來，回來再重新起算。
   * 不扣掉的話，學生去看一下 YouTube 再回來答，那一題會被記成想了十分鐘，
   * 成績圖就會跟家長說「他卡在這個觀念上」—— 他只是離開座位而已。 */
  let q離開累計 = 0;
  let tick = null;
  let 時間到 = false;
  /* 切注音會重畫整題，提示開過就要跟著回來，不然學生會以為提示被吃掉了 */
  let hintShown = false;
  const wrongLog = [];

  /* ---------- 答錯補救 ----------
   * 以前答錯就當場公布答案、只剩「下一題」—— 畫面寫著「再想一次」卻不讓人再想。
   * 孩子看過正確答案就走，沒有人知道他是學會了還是只是看過。
   *
   * 改成三階段：
   *   第一次答錯 → 給觀念提示，答案不公布，可以重答
   *   第二次答錯 → 公布答案、出解題步驟，並把教具強制打開（圖比字好懂）
   *   任一種補救之後 → 再出一道同模組同難度的變化題，答對才算真的學會
   *
   * 計分（已與使用者確認）：
   *   第一次就對 ＝ 精熟度算對 ＋ 1 片晶片
   *   第二次才對 ＝ 精熟度算對 ＋ 0 片（不算錯，但也不能跟一次就對同價）
   *   兩次都錯   ＝ 精熟度算錯 ＋ 進錯題本
   *   變化題答對 ＝ 補 1 片晶片（把第二次才對那片賺回來）
   * 晶片會因此比答對題數少，所以 finishMission 多收一個 chipBase 參數。
   *
   * 變化題不計入 attempts／精熟度：同一個觀念在同一場記兩筆，精熟度會被
   * 補救題洗高，家長看到的數字就不是他真正的程度了。它只負責決定晶片。
   *
   * 限時挑戰不走這條（下面 補救開 的判斷）：限時模式連提示都沒有，
   * 本來就是測一次就對的速度，給兩次機會的話個人最佳沒有意義。
   *
   * 檢測也不走（下面的 !probe）：檢測要的是「他現在自己會不會」，
   * 給了提示再讓他答對，報告就會把一個還沒學會的模組標成綠燈，
   * 接下來一整個月的推薦都會繞過那一塊。 */
  const 補救開 = !timed && !probe;
  let tries = 0;        // 這一題正式送出過幾次（變化題不算）
  let rescue = null;    // 目前正在作答的變化題；null 代表在答原題
  let 晶片數 = 0;        // 實際賺到的片數，上限是答對題數

  /* ---------- 太空人陪伴 ----------
   * 首頁選了太空人，然後整個答題過程他就消失了 —— 選角色變成只是選年級。
   * 這裡讓同一個太空人固定待在題目上方，每答完一題換一句話。
   *
   * 刻意只有一行字加一張小立繪，沒有大動畫：答題頁上會動的東西越多，
   * 孩子的眼睛就越不在題目上。只有三個里程碑會閃一下（連擊、完成、破紀錄），
   * 其餘都只是換字，連位置都不動 —— 版面跳一下比不閃更干擾。
   *
   * 這一行不上注音。注音表只收低年級題庫用得到的字，「晶片」「連擊」「紀錄」
   * 多半不在裡面，標起來會變成一句話一半有注音一半沒有，比完全不標還糟。
   * 所以台詞一律挑低年級讀得出來的字，不靠注音撐。
   *
   * 每一句都壓在 15 個字以內：360px 的手機扣掉立繪和留白只剩約 15 個字的寬度，
   * 超過就折成兩行，而這一條的高度是固定的 —— 折行會把題目卡往下推一下。 */
  const 太空人 = topic.grade || P.getGrade() || 7;
  /* 連續「第一次就答對」的題數。看了提示第二次才對的不算 ——
   * 連擊要代表的是「這一段他是真的會」，不然每題都靠提示也能一路連擊。 */
  let 連對 = 0;
  const 開場白 = '任務開始，我在旁邊陪你一起算。';
  let 台詞 = 開場白;

  function buddyHTML() {
    return `<div class="buddy" id="buddy">
      <img class="buddy-art" src="assets/img/crew-${U.crewFile(太空人)}.webp"
        width="48" height="57" alt="" aria-hidden="true" decoding="async">
      ${/* aria-live 用 polite：答對答錯的正式判定在 #verdictSlot（assertive），
            太空人只是陪襯，兩個都搶著唸的話螢幕閱讀器會先報陪襯那句。 */ ''}
      <p class="buddy-say" id="buddySay" aria-live="polite">${U.esc(台詞)}</p>
    </div>`;
  }

  /** 換一句台詞。hit 為真時閃一下，只留給里程碑。 */
  function 說(text, hit) {
    台詞 = text;
    const el = U.qs('#buddy');
    if (!el) return;
    U.qs('#buddySay').textContent = text;
    /* 先移除再加：同一個 class 連加兩次不會重播動畫，
     * 連擊 3 題之後再連擊 6 題就不會閃了。讀一次 offsetWidth 強制重排，
     * 瀏覽器才會把「移除」和「加回」當成兩次狀態變化。 */
    el.classList.remove('hit');
    if (hit) { void el.offsetWidth; el.classList.add('hit'); }
  }

  /* 分頁被切走／切回來時搬動單題碼錶的起點。
   * 這裡只動「單題秒數」，不動限時挑戰的總碼錶（startedAt）——
   * 總碼錶暫停的話，切一下分頁就能無限延長挑戰時間，個人最佳就不用比了。 */
  document.addEventListener('visibilitychange', () => {
    if (!qShownAt) return;
    if (document.hidden) q離開累計 += Date.now() - qShownAt;
    else qShownAt = Date.now();
  });

  /** 這一題實際看著畫面的秒數。上限 120 秒要跟 progress.js 的 SEC_CAP 一致。 */
  function 單題秒數() {
    const ms = q離開累計 + (document.hidden ? 0 : Date.now() - qShownAt);
    return Math.min(120, Math.max(1, Math.round(ms / 1000)));
  }

  /* ---------- 答案比對 ---------- */
  /** 把全形數字、全形負號、千分位逗號正規化成一般數字字串。
   *  小朋友用注音鍵盤常打出「５」，以前會被判錯還寫進錯題本。 */
  function norm(v) {
    return String(v)
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/[．。]/g, '.')
      .replace(/[−–—ー]/g, '-')
      .replace(/[，,\s]/g, '')
      .trim();
  }
  /** 只接受十進位寫法，擋掉 0x10、1e3 這種會被 Number() 吃下去的格式 */
  function toNum(v) {
    const t = norm(v);
    if (!/^-?\d*\.?\d+$/.test(t)) return NaN;
    return Number(t);
  }

  /** 格式錯誤的標記。「沒填」和「填了但不是數字」要分開：
   *  前者提醒填答，後者提醒改寫法，兩種都不該當成答錯計分、也不該進錯題本。 */
  const BAD = { 格式錯誤: true };

  function readAnswer(q) {
    if (q.type === 'mc') return selected;
    if (q.type === 'frac' && q.answer.d !== 1) {
      const n = norm(U.qs('#ansN').value);
      const d = norm(U.qs('#ansD').value);
      if (n === '' || d === '') return null;
      const vn = toNum(n), vd = toNum(d);
      /* 分子分母只收整數，分母不能是 0 */
      if (!Number.isInteger(vn) || !Number.isInteger(vd) || vd === 0) return BAD;
      return { n: vn, d: vd };
    }
    const v = norm(U.qs('#ansNum').value);
    if (v === '') return null;
    const num = toNum(v);
    return Number.isFinite(num) ? num : BAD;
  }

  function isCorrect(q, got) {
    if (got === null || got === undefined) return false;
    if (q.type === 'mc') return got === q.answer;
    if (q.type === 'frac' && q.answer.d !== 1) {
      /* 分子分母只收正整數：以前 2.5/5 或 -1/-2 都會被判對 */
      if (!got || !Number.isInteger(got.n) || !Number.isInteger(got.d) || got.d <= 0) return false;
      return got.n * q.answer.d === q.answer.n * got.d;
    }
    const target = q.type === 'frac' ? q.answer.n : q.answer;
    if (!Number.isFinite(got)) return false;
    /* 容差只給小數題；整數題放水 0.011，5.01 也會算對 */
    if (Number.isInteger(target)) return got === target;
    return Math.abs(got - target) < 0.011;
  }

  function answerText(q) {
    if (q.type === 'mc') return q.choices[q.answer];
    if (q.type === 'frac') return q.answer.d === 1 ? String(q.answer.n) : `${q.answer.n}/${q.answer.d}`;
    return String(q.answer) + (q.unit ? ` ${q.unit}` : '');
  }

  /** 同模組、同難度的另一道題，給補救用。
   *  抽不到不一樣的就回 null —— 有些模組的題型本來就少（g2-shape2 只有 18 種骨架），
   *  硬要湊會卡在迴圈裡；補救題是加分項，沒有就跳過，不能讓整場停住。 */
  function 變化題(q) {
    try {
      for (let i = 0; i < 4; i++) {
        const pool = buildMission(topicId, 10)
          .filter((x) => x.level === q.level && x.prompt !== q.prompt);
        if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
      }
    } catch (e) { /* 出題失敗就當作沒有補救題 */ }
    return null;
  }

  /** 這一題屬於哪個模組。檢測模式每一題都不同艙位，所以要看 q.topicId；
   *  一般模式整場都是同一個，回 topic 就好。 */
  const 模組 = (q) => (q && TOPIC_INDEX[q.topicId]) || topic;

  /* ---------- 繪製 ---------- */
  function renderQuestion() {
    const q = rescue || questions[idx];
    answered = false;
    selected = null;

    /* 只有換題才重設碼錶。切注音、開教具、按提示都會整題重畫，
     * 每次重畫就歸零的話，讀了半分鐘題目再切注音，會被記成「兩秒答出來」，
     * 建議那一欄就會反過來叫家長提醒孩子讀題。
     * 變化題不記秒數也不記精熟度，所以碼錶直接不動它。 */
    if (!rescue && qTimedIdx !== idx) { qTimedIdx = idx; qShownAt = Date.now(); q離開累計 = 0; }

    const lvTag = ['', '基礎', '進階', '挑戰'][q.level] || '';
    let ansZone = '';
    if (q.type === 'mc') {
      ansZone = `<div class="choices" role="group" aria-label="選項">${q.choices.map((c, i) =>
        `<button class="choice" type="button" data-i="${i}" aria-pressed="false"><span class="ck" aria-hidden="true">${i + 1}</span><span>${c}</span></button>`).join('')}</div>`;
    } else if (q.type === 'frac' && q.answer.d !== 1) {
      ansZone = `<div class="ans-zone frac-input">
          <div class="stack">
            <input class="ans-input" id="ansN" inputmode="numeric" autocomplete="off" aria-label="分子" placeholder="分子">
            <div class="bar"></div>
            <input class="ans-input" id="ansD" inputmode="numeric" autocomplete="off" aria-label="分母" placeholder="分母">
          </div>
        </div><div class="ans-unit">上方填分子，下方填分母</div>`;
    } else {
      /* iOS 的 decimal 鍵盤沒有負號鍵，學生想填負數就卡死、連送出都做不到。
       * 直接改成 text 鍵盤又會讓所有人失去數字鍵盤。
       * 折衷做法是旁邊固定放一顆正負號鈕 —— 固定放才不會洩漏「這題答案是負的」。 */
      ansZone = `<div class="ans-zone">
          <button class="btn btn-ghost btn-sm sign-btn" id="signBtn" type="button" aria-label="切換正負號">±</button>
          <input class="ans-input" id="ansNum" inputmode="decimal" autocomplete="off" aria-label="答案" placeholder="輸入答案">
        </div>${q.unit ? `<div class="ans-unit">單位：${q.unit}</div>` : ''}`;
    }

    /* 視覺教具：只有題目自己帶 art 的才有（純算式、位值題）。
     * 情境題不附 —— 數線上標出落點等於把答案畫在圖上。 */
    const 教具 = ART.on && MathLab.visual ? MathLab.visual.render(q.art) : '';
    const 有教具 = MathLab.visual && MathLab.visual.has(q.art);
    const 可朗讀 = MathLab.speak && MathLab.speak.ready();

    root.innerHTML = `
      ${hw ? `<div class="hw-banner" role="note">
        <span class="hw-tag mono">HOMEWORK</span>
        <span>老師派的作業：<b>${U.esc(hw)}</b>　共 ${TOTAL} 題${timed ? '，限時' : ''}</span>
      </div>` : ''}
      ${fixTs ? `<div class="hw-banner is-fix" role="note">
        <span class="hw-tag mono">REPAIR</span>
        <span>錯題修復任務：同一個觀念的 <b>3 題</b>，全對就把那一題從錯題本移除。</span>
      </div>` : ''}
      ${/* 檢測要先把「不會也沒關係」講在前面。不講的話孩子會把它當考試，
           開始猜、開始翻課本 —— 而猜出來的綠燈會讓接下來一整個月的推薦都指錯地方。 */ ''}
      ${probe ? `<div class="hw-banner is-probe" role="note">
        <span class="hw-tag mono">PROBE</span>
        <span>入艙檢測：<b>${TOTAL} 題</b>，一個模組一題。不會的可以跳過，不計成績，完成 +${P.PROBE_XP} XP。</span>
      </div>` : ''}
      <div class="play-bar">
        ${/* 這顆鈕回的是該模組所屬的學習艙，可是上面只寫「離開」。
             答題中途最常問的就是「按了會不會把這幾題丟掉」，
             寫清楚要去哪裡，猶豫就少一半。艙名放不進手機那一行，
             只放艙代號（L1、EX），旁邊 play-meta 本來就有全名。 */ ''}
        <a class="btn btn-sm btn-ghost" href="${topic.grade ? `grade.html?g=${topic.grade}` : 'index.html'}"
          title="${topic.grade ? `回到 ${topic.code} ${U.esc(topic.gradeName || '')}` : '回星港大廳'}">${topic.grade ? `← 回 ${topic.code}` : '← 回大廳'}</a>
        ${U.segBar(idx, TOTAL)}
        <span class="mono num" style="font-size:13px;color:var(--txt-hi);font-weight:700"
          role="progressbar" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${idx + 1}"
          aria-label="第 ${idx + 1} 題，共 ${TOTAL} 題">${idx + 1}/${TOTAL}</span>
        ${timed ? '<span class="clock mono" id="clock" role="timer" aria-live="off">--:--</span>' : ''}
      </div>
      <div class="play-meta">
        <span>${topic.code} · ${topic.grade ? U.crewPod(topic.grade) : U.esc(topic.gradeName || '資優挑戰')} · ${U.esc(topic.name)}</span>
        ${/* 注音鈕只在低年級出現（見檔案開頭 ZY 的說明）。教具鈕每個年級都在 ——
              設定是全站共用的，只在開著時才顯示按鈕的話，關掉之後就再也開不回來。 */ ''}
        <span>答對 ${correctCount} 題
          ${低年級 ? `<button class="zy-toggle" id="zyBtn" type="button" aria-pressed="${ZY.on}" aria-label="開啟或關閉注音標示">注音 ${ZY.on ? 'ON' : 'OFF'}</button>` : ''}
          <button class="zy-toggle" id="artBtn" type="button" aria-pressed="${ART.on}" aria-label="開啟或關閉數線、積木與圖形教具">教具 ${ART.on ? 'ON' : 'OFF'}</button>
        </span>
      </div>

      ${buddyHTML()}

      <div class="q-card">
        <div class="q-head">
          ${/* 變化題要明講它是補救題、而且不列入成績 —— 不講的話學生會以為
                自己多做了一題卻沒算進分數，當成系統壞掉。 */ ''}
          ${/* 檢測時右邊印的是「這一題在測哪個模組」。算是半個提示沒錯，
                但不印的代價更大：題目會像在亂跳年級，孩子不知道自己答的是什麼，
                等一下報告列出模組名稱時也對不回剛才那一題。 */ ''}
          <span class="tag ${rescue ? '' : 'red'}">${rescue ? '補救 · 變化題' : probe ? `檢測 LV.${q.level}` : `${lvTag} LV.${q.level}`}</span>
          <span class="mono" style="font-size:11px;color:var(--txt-dim);letter-spacing:.14em">
            ${rescue ? '同觀念再一題 · 不計入成績' : probe ? U.esc(模組(q).name) : `GENERATED #${String(idx + 1).padStart(2, '0')}`}
          </span>
        </div>
        <div class="q-body">
          <div class="q-prompt-row">
            <p class="q-prompt">${q.prompt}</p>
            ${可朗讀 ? `<button class="say-btn" id="sayBtn" type="button" aria-label="朗讀題目">
              <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor"
                stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4z" fill="currentColor" stroke="none"/>
                <path d="M15.5 9.2a4 4 0 0 1 0 5.6"/><path d="M18.2 6.6a7.8 7.8 0 0 1 0 10.8"/>
              </svg><span>唸題目</span></button>` : ''}
          </div>
          ${教具}
          ${ansZone}
          <div id="hintSlot" aria-live="polite"></div>
          <div id="verdictSlot" role="status" aria-live="assertive"></div>
        </div>
        <div class="q-foot" id="qFoot">
          ${/* 限時挑戰不給提示：看提示的時間遠比算的時間長，個人最佳就沒有意義了 */ ''}
          ${timed || probe ? '' : '<button class="btn btn-ghost btn-sm" id="hintBtn">提示</button>'}
          ${/* 檢測一定要留一顆「不會」。沒有這顆鈕，不會的孩子只能亂填一個數字 ——
                那個數字會被當成「他以為答案是這個」，而真相是他根本沒讀懂題目。
                按了就記成不會，跟答錯一樣進待補清單，不扣任何東西。 */ ''}
          ${probe ? '<button class="btn btn-ghost btn-sm" id="skipBtn">還沒學過，跳過</button>' : ''}
          <button class="btn btn-primary" id="submitBtn">送出答案</button>
        </div>
      </div>`;

    /* 注音只標題目與文字區，不要標進 SVG 教具：ruby 標籤塞進 <text> 會整塊消失。
     * 圖形教具的名字是例外 —— 它是圖外面的一般 HTML 文字，所以標得上去。
     * 而且非標不可：整件事的前提就是「這個孩子還讀不出三角形三個字」，
     * 圖下面擺一個他讀不出來的詞，等於把問題原封不動搬了個位置。 */
    zy(U.qs('.q-prompt'));
    U.qsa('.art-shape .sh-cell i').forEach(zy);

    const 重畫 = () => {
      /* 切注音／教具一定要重畫整題（ruby 無法原地還原），
       * 所以先把學生已經填的內容留下來，重畫完再放回去，不要清空他的作答。 */
      const draft = {
        num: U.qs('#ansNum') ? U.qs('#ansNum').value : null,
        n: U.qs('#ansN') ? U.qs('#ansN').value : null,
        d: U.qs('#ansD') ? U.qs('#ansD').value : null,
        sel: selected,
      };
      renderQuestion();
      if (draft.num !== null && U.qs('#ansNum')) U.qs('#ansNum').value = draft.num;
      if (draft.n !== null && U.qs('#ansN')) U.qs('#ansN').value = draft.n;
      if (draft.d !== null && U.qs('#ansD')) U.qs('#ansD').value = draft.d;
      if (draft.sel !== null) {
        selected = draft.sel;
        const b = U.qs(`.choice[data-i="${draft.sel}"]`);
        if (b) { b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); }
      }
    };

    const zyBtn = U.qs('#zyBtn'); // 三年級以上沒有這顆鈕
    if (zyBtn) zyBtn.addEventListener('click', () => {
      ZY.set(!ZY.on);
      重畫();
      const back = U.qs('#zyBtn');
      if (back) back.focus();
    });
    U.qs('#artBtn').addEventListener('click', () => {
      ART.set(!ART.on);
      /* 這一題本來就沒有教具時，提醒一下再開一次也不會冒出東西，
       * 不然學生會一直按同一顆鈕以為壞了。 */
      if (!有教具 && ART.on === false) U.toast('教具已關閉');
      else if (!有教具) U.toast('這一題沒有附教具，下一題有的話就會出現');
      重畫();
      const back = U.qs('#artBtn');
      if (back) back.focus();
    });

    const sayBtn = U.qs('#sayBtn');
    if (sayBtn) sayBtn.addEventListener('click', () => {
      /* 唸的是原始題目字串，不是畫面上的 DOM：
       * 注音開著時 DOM 裡每個字都包在 ruby 裡，取 textContent 會把
       * 注音符號一起唸出來，變成「七ㄑㄧ加ㄐㄧㄚ」。 */
      sayBtn.classList.add('on');
      /* 選擇題只唸題幹是沒有用的：選項本身常常就是答案的內容
       * （「下面哪一個圖形沒有角？」聽完還是不知道有哪些可以選）。
       * 畫面上的選項標的是 1234，唸的時候也報同一組號碼，學生才對得起來。 */
      const text = q.type === 'mc' && q.choices
        ? `${q.prompt}，選項：${q.choices.map((c, i) => `${i + 1}、${c}`).join('，')}`
        : q.prompt;
      MathLab.speak.say(text, { onend: () => sayBtn.classList.remove('on') });
    });

    const signBtn = U.qs('#signBtn');
    if (signBtn) signBtn.addEventListener('click', () => {
      const el = U.qs('#ansNum');
      if (!el || el.disabled) return;
      el.value = el.value.trim().startsWith('-') ? el.value.trim().slice(1) : '-' + el.value.trim();
      el.focus();
    });

    /* 觸控裝置上每換一題就自動聚焦，虛擬鍵盤會跳出來把題目蓋掉一半，
     * 學生得先收鍵盤才讀得到題目。有實體鍵盤（滑鼠／鍵盤操作）時才自動聚焦，
     * 觸控就等學生自己點輸入框。 */
    const 實體鍵盤 = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const first = U.qs('#ansNum') || U.qs('#ansN');
    if (first && 實體鍵盤) first.focus();

    U.qsa('.choice').forEach((b) => b.addEventListener('click', () => {
      if (answered) return;
      U.qsa('.choice').forEach((x) => {
        x.classList.remove('sel');
        x.setAttribute('aria-pressed', 'false');
      });
      b.classList.add('sel');
      b.setAttribute('aria-pressed', 'true');
      selected = Number(b.dataset.i);
      MathLab.sfx.play('pick');
    }));

    U.qs('#submitBtn').addEventListener('click', submit);
    const skipBtn = U.qs('#skipBtn');
    if (skipBtn) skipBtn.addEventListener('click', () => 檢測結算(q, false, '還沒學過'));
    const hintBtn = U.qs('#hintBtn');
    if (hintBtn) hintBtn.addEventListener('click', () => {
      hintShown = true;
      showHint(q);
      MathLab.sfx.play('hint');
    });
    if (hintShown) showHint(q);
    if (timed) startClock();
  }

  function showHint(q) {
    U.qs('#hintSlot').innerHTML = `<div class="hint-box"><b>HINT / 提示</b>${U.esc(q.hint || '仔細讀題目，先找出已知條件。')}</div>`;
    zy(U.qs('#hintSlot'));
    const b = U.qs('#hintBtn');
    if (b) b.disabled = true;
  }

  /* ---------- 限時挑戰的碼表 ---------- */
  const 分秒 = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  /** 每題重畫都會呼叫一次。計時基準存在 startedAt，不跟著畫面重設，
   *  不然學生只要切一次注音就能把時間歸零。 */
  function startClock() {
    if (!startedAt) startedAt = Date.now();
    clearInterval(tick);
    const el = U.qs('#clock');
    const paint = () => {
      const left = LIMIT - (Date.now() - startedAt);
      if (el) {
        el.textContent = 分秒(left);
        el.classList.toggle('warn', left <= 30000);
      }
      if (left <= 0) {
        clearInterval(tick);
        時間到 = true;
        renderReport();
      }
    };
    paint();
    tick = setInterval(paint, 250);
  }

  /** 鎖掉作答區與兩顆輔助鈕。答完一題（或補救題）之後都走這裡。 */
  function 鎖住作答(q, ok) {
    if (q.type === 'mc') {
      U.qsa('.choice').forEach((b, i) => {
        b.classList.remove('sel');
        b.classList.add(i === q.answer ? 'right' : 'wrong');
        b.disabled = true;
      });
    } else {
      U.qsa('.ans-input').forEach((i) => { i.disabled = true; i.style.borderColor = ok ? 'var(--red)' : 'var(--line)'; });
    }
    /* 注音鈕和教具鈕作答後一律鎖掉。兩顆都會呼叫 重畫() → renderQuestion()，
     * 而 renderQuestion 開頭就是 answered = false ——
     * 也就是按一下教具，同一題就能再送出一次，attempts 加兩次、答對也算兩次。
     * 以前只鎖了注音鈕，教具鈕是漏的。 */
    ['#zyBtn', '#artBtn'].forEach((sel) => {
      const b = U.qs(sel);
      if (b) b.disabled = true;
    });
  }

  /** 底下那排鈕換成單一顆往前走的鈕。 */
  function 下一步鈕(label, fn) {
    U.qs('#qFoot').innerHTML = `<button class="btn btn-primary btn-lg" id="nextBtn">${label}</button>`;
    U.qs('#nextBtn').focus();
    U.qs('#nextBtn').addEventListener('click', fn);
  }

  /** 檢測模式收下這一題的結果。yours 是學生填的（跳過時傳「還沒學過」）。
   *
   *  刻意不呼叫 P.recordAnswer：一個模組只問了一題，寫進精熟度的話答對會
   *  變成「22%」—— 比「未開啟」還難看，答錯則是 0%，兩種都是在用一題的
   *  資訊冒充十題的結論。也不進錯題本：檢測答錯多半是「還沒教到」，
   *  把六年級的題目塞進一年級孩子的錯題本，他永遠修不掉那一題。
   *  結果只存進 probe，由 recordProbe 在最後一次寫入。 */
  function 檢測結算(q, ok, yours) {
    if (answered) return;
    answered = true;
    probeResult[q.topicId] = ok;
    if (ok) correctCount++;
    MathLab.sfx.play('send');
    setTimeout(() => MathLab.sfx.play(ok ? 'right' : 'wrong'), 180);
    說(ok ? '這一塊你已經會了，記下來。' : '這一塊先記起來，之後一起練。', ok);
    鎖住作答(q, ok);
    U.qs('#verdictSlot').innerHTML = `
      <div class="verdict ${ok ? 'ok' : 'ng'}">
        <div class="vhead"><span class="badge">${ok ? 'OK' : 'TODO'}</span>${ok ? '會了' : '列入待補'}</div>
        <p>${ok ? `<b>${U.esc(模組(q).name)}</b> 標記為已掌握，之後的推薦會先跳過這一塊。`
          : `你填的是 <b>${U.esc(String(yours))}</b>，正確答案是 <b style="color:var(--red)">${answerText(q)}</b>。<b>${U.esc(模組(q).name)}</b> 會列進待補清單 —— 這一題不扣分，也不會進錯題本。`}</p>
        ${!ok && q.solution ? `<div class="sol">${q.solution}</div>` : ''}
      </div>`;
    zy(U.qs('#verdictSlot'));
    下一步鈕(idx + 1 >= TOTAL ? '查看檢測報告 →' : '下一題 →', next);
  }

  /** 開一道同觀念變化題。沒抽到題就直接往下一題走。 */
  function 開補救題(src) {
    const nq = 變化題(src);
    if (!nq) { next(); return; }
    rescue = nq;
    hintShown = false;
    MathLab.speak.stop();
    renderQuestion();
  }

  function submit() {
    if (answered) return;
    const q = rescue || questions[idx];
    const got = readAnswer(q);
    if (got === null) { U.toast('請先填入答案'); return; }
    if (got === BAD) {
      /* 打成「3公分」「一半」這種是寫法問題不是觀念錯誤：請他重寫，不計分 */
      U.toast(q.type === 'frac' && q.answer.d !== 1
        ? '分子、分母請各填一個整數，分母不能是 0'
        : '請只輸入數字，例如 12 或 3.5');
      MathLab.sfx.play('tap');
      U.qsa('.ans-input').forEach((i) => { i.classList.add('shake'); });
      setTimeout(() => U.qsa('.ans-input').forEach((i) => i.classList.remove('shake')), 420);
      return;
    }

    const ok = isCorrect(q, got);
    const yours = q.type === 'mc' ? q.choices[got] : fmtGot(q, got);
    /* 檢測在這裡分流：底下那一整套（補救、晶片、精熟度、錯題本）都不適用 */
    if (probe) { 檢測結算(q, ok, yours); return; }
    const notReduced = ok && q.type === 'frac' && q.answer.d !== 1 && got && got.d !== q.answer.d;
    const 正解 = ok && notReduced ? `答案正確，不過最簡分數是 <b>${answerText(q)}</b>。` : '';
    MathLab.sfx.play('send');
    setTimeout(() => MathLab.sfx.play(ok ? 'right' : 'wrong'), 180);

    /* ---------- 變化題：只決定晶片，不碰 attempts／精熟度／錯題本 ---------- */
    if (rescue) {
      answered = true;
      鎖住作答(q, ok);
      if (ok) 晶片數 += 1;
      說(ok ? '補回一片晶片，你抓到了！' : '這題先放著，之後再一起練。', ok);
      U.qs('#verdictSlot').innerHTML = `
        <div class="verdict ${ok ? 'ok' : 'ng'}">
          <div class="vhead"><span class="badge">${ok ? 'PASS' : 'KEEP'}</span>${ok ? '這次自己答對了' : '這個觀念再練一下'}</div>
          <p>${ok ? `${正解 || '剛剛那一題的方法你抓到了，補回 1 片晶片。'}`
            : `正確答案是 <b style="color:var(--red)">${answerText(q)}</b>。這一題不會扣分，等一下的錯題本裡會留著同類型的題目。`}</p>
          ${!ok && q.solution ? `<div class="sol">${q.solution}</div>` : ''}
        </div>`;
      zy(U.qs('#verdictSlot'));
      下一步鈕(idx + 1 >= TOTAL ? '查看任務報告 →' : '下一題 →', next);
      return;
    }

    tries += 1;

    /* ---------- 第一次答錯：不公布答案，給提示再想一次 ---------- */
    if (!ok && 補救開 && tries === 1) {
      /* 刻意不設 answered，輸入框與選項保持可用 —— 這就是「再想一次」的字面意思。
       * 選過的選項要清掉：留著的話他只會再按一次同一顆。 */
      selected = null;
      U.qsa('.choice').forEach((b) => { b.classList.remove('sel'); b.setAttribute('aria-pressed', 'false'); });
      連對 = 0;
      說('別急，我們換個方法試試看！');
      hintShown = true;
      showHint(q);
      U.qs('#verdictSlot').innerHTML = `
        <div class="verdict ng">
          <div class="vhead"><span class="badge">RETRY</span>再想一次</div>
          <p>你填的是 <b>${U.esc(String(yours))}</b>，還不對。先看上面的提示，答案還沒公布 —— 這一題你還有一次機會。</p>
        </div>`;
      zy(U.qs('#verdictSlot'));
      const el = U.qs('#ansNum') || U.qs('#ansN');
      if (el) { el.value = ''; el.focus(); }
      U.qsa('.ans-input').forEach((i) => { i.value = ''; });
      return;
    }

    answered = true;
    if (ok) correctCount++;
    else wrongLog.push({ prompt: q.prompt, your: yours, right: answerText(q), solution: q.solution });
    /* 第一次就答對才給晶片。看了提示第二次才對的算「對」但不給片，
     * 等一下的變化題答對再補回來 —— 不這樣分的話，先亂按一次看提示
     * 會比認真算一次還划算。 */
    if (ok && tries === 1) 晶片數 += 1;

    /* 太空人的那一句。連擊只在 3 的倍數報一次 —— 每題都喊「連擊」就不是里程碑了。 */
    if (ok && tries === 1) 連對 += 1; else 連對 = 0;
    if (!ok) 說('沒關係，看懂算式就是學會。');
    else if (tries > 1) 說('這次對了！晶片留給變化題。');
    else if (連對 % 3 === 0) 說(`能量連擊！連續答對 ${連對} 題！`, true);
    else 說('太棒了！獲得一片運算晶片！');

    /* 限時挑戰的秒數不進帳本（傳 0，recordAnswer 就跳過）。
     * 限時模式下學生本來就在趕，每題十秒是模式逼出來的，不是他的真實速度；
     * 混進平均之後，成績圖會把「限時刷很多次」的孩子判成「沒讀題就亂按」，
     * 建議那一欄反而叫家長去盯一個不存在的毛病。
     * 限時的表現另外記在 recordTimed 的個人最佳裡，兩套帳不相混。 */
    P.recordAnswer(topicId, ok, ok ? null : q, ok ? null : yours, timed ? 0 : 單題秒數());

    鎖住作答(q, ok);

    /* 兩次都錯時把教具一起放進解說裡。這時候缺的通常不是算式而是「這在講什麼」，
     * 數線、積木、圖形比再寫一行文字有用；放在解說框內而不是重畫整題，
     * 是為了讓圖和步驟在同一個視線範圍。 */
    const 圖解 = !ok && tries === 2 && MathLab.visual && MathLab.visual.has(q.art)
      ? MathLab.visual.render(q.art) : '';
    const 補救後 = 補救開 && tries === 2;
    /* 錯在哪裡。只印 hard（從數字型態直接看出來的那幾種）——
     * rush／stuck／gap 是推測，在剛答錯的這一刻印出來只會變成在怪他，
     * 那三種留給成績圖做統計。順序是「答案 → 原因 → 解法」：
     * 先知道自己錯在哪一步，再看解法才讀得進去。 */
    const 原因 = !ok ? MathLab.diagnose.of({
      type: q.type, answer: P.formatAnswer(q), yours, sec: timed ? 0 : 單題秒數(),
    }) : null;
    U.qs('#verdictSlot').innerHTML = `
      <div class="verdict ${ok ? 'ok' : 'ng'}">
        <div class="vhead"><span class="badge">${ok ? 'PASS' : 'LEARN'}</span>${ok ? (補救後 ? '這次對了' : '答對了') : '我們一起看一次'}</div>
        ${ok
          ? `<p>${正解 || (補救後 ? '第二次想出來了。晶片留給等一下的變化題。' : '運算正確，繼續保持。')}</p>`
          : `<p>正確答案是 <b style="color:var(--red)">${answerText(q)}</b>。下面是一步一步的算法，看懂了再往下走。</p>`}
        ${原因 && 原因.hard ? `<div class="cause">
          <span class="cause-tag mono">WHY · 可能錯在這裡</span>
          <b>${U.esc(原因.name)}</b>
          <p>${U.esc(原因.desc)}</p>
          <p class="cause-fix">${U.esc(原因.fix)}</p>
        </div>` : ''}
        ${q.solution ? `<div class="sol">${q.solution}</div>` : ''}
        ${圖解}
      </div>`;
    zy(U.qs('#verdictSlot'));

    /* 有補救過（第二次才對、或兩次都錯）就再出一道同觀念變化題。
     * 一次就答對的不出 —— 他已經證明會了，再多一題只是拖長。 */
    if (補救後) 下一步鈕('再來一題同觀念的 →', () => 開補救題(q));
    else 下一步鈕(idx + 1 >= TOTAL ? '查看任務報告 →' : '下一題 →', next);
  }

  function fmtGot(q, got) {
    if (q.type === 'frac' && q.answer.d !== 1) return `${got.n}/${got.d}`;
    return String(got);
  }

  function next() {
    idx++;
    hintShown = false;
    tries = 0;
    rescue = null;
    /* 上一題還在唸就切下一題的話，兩句會疊在一起 */
    MathLab.speak.stop();
    if (idx >= TOTAL) (probe ? renderProbeReport : renderReport)();
    else renderQuestion();
  }

  /* ---------- 檢測報告 ----------
   * 這一頁唯一要講清楚的事是「接下來先練哪一個」。
   * 所以不給星星、不給正確率百分比 —— 它們會把檢測變成一張成績單，
   * 而成績單上的 40% 只會讓人想重測一次把數字弄好看，不會讓人去練那三塊。
   * 畫面主體是模組清單：會了的收在後面，待補的排在前面並直接掛上練習連結。 */
  function renderProbeReport() {
    clearInterval(tick);
    MathLab.speak.stop();
    const 升級前 = P.overall().rank.name;
    const res = P.recordProbe(probeG, probeResult);
    const ov = P.overall();
    const 升級了 = ov.rank.name !== 升級前;
    MathLab.sfx.play('done');
    if (res && res.xp) setTimeout(() => MathLab.sfx.play('scan'), 620);
    if (升級了) setTimeout(() => MathLab.sfx.play('planet'), 1900);

    /* 待補的排前面，而且照課綱順序（模組在艙內的原本順序）排，不照答題順序。
     * 一年級的孩子要先會「10 以內的加法」才輪得到「兩位數進位」，
     * 照答錯的先後排會讓他從中間那一塊開始練。 */
    const 艙序 = probePod.topics.map((t) => t.id);
    const 列 = Object.keys(probeResult)
      .sort((a, b) => 艙序.indexOf(a) - 艙序.indexOf(b));
    const 待補 = 列.filter((id) => !probeResult[id]);
    const 會了 = 列.filter((id) => probeResult[id]);
    const 第一個 = 待補[0] || null;

    台詞 = 待補.length === 0 ? '這一艙你全部都會了，去挑戰下一艙吧！'
      : 待補.length === 列.length ? '沒關係，這一艙我們從第一個模組一起開始。'
      : `掃描完成，我找到 ${待補.length} 塊要補的地方。`;

    const row = (id, ok) => {
      const t = TOPIC_INDEX[id];
      return `<div class="probe-row ${ok ? 'is-ok' : ''}">
        <span class="tag ${ok ? '' : 'red'}">${ok ? '會了' : '待補'}</span>
        <span class="probe-main"><b>${U.esc(t.name)}</b><span>${U.esc(t.tag)} · ${U.esc(t.desc)}</span></span>
        <a class="btn btn-sm ${ok ? 'btn-ghost' : 'btn-primary'}" href="play.html?t=${id}">${ok ? '還是想練' : '開始練'}</a>
      </div>`;
    };

    root.innerHTML = `
      <div class="report">
        <p class="eyebrow" style="justify-content:center">PROBE REPORT / ${topic.code}</p>
        <h1 class="page-title" style="margin-bottom:4px">${U.esc(probePod.name)}掃描完成</h1>
        ${/* 分子分母寫的是「會了幾個模組」不是「答對幾題」。
              一個模組就是一題沒錯，但報告從頭到尾都在講模組，數字也要講同一件事。 */ ''}
        <div class="report-score num">${會了.length}<small> / ${列.length} 個模組已掌握</small></div>
        ${res && res.xp ? `<p class="pb-flag">✦ 完成入艙檢測 +${res.xp} XP（答對幾題不影響這筆獎勵）</p>`
          : '<p class="pb-flag is-miss">這是重新檢測，結果已更新 —— XP 只在第一次檢測時發放。</p>'}
        ${升級了 ? `<p class="pb-flag">▲ 晉階 ${U.esc(ov.rank.name)}　${U.esc(ov.rank.en)}</p>` : ''}
        ${/* 「不計精熟度」原本只是最底下 11px 的灰字註腳，整頁最後才看到。
              但這件事要在學生往下滑之前就知道：他剛答對九題，回到學習艙看到
              精熟度全是 0%，第一個念頭是紀錄壞了，而不是「檢測本來就不記」。 */ ''}
        <p class="lede" style="margin:0 auto">${待補.length === 0
          ? '這一艙抽測的每個模組你都答對了，接下來照自己的節奏練就好。'
          : `接下來的今日任務與 AI 推薦會先從這 ${待補.length} 個待補模組排起。`}
          <b>檢測結果不計入星星與精熟度</b> —— 一個模組只問一題，不足以當成程度，練過才會開始累積。</p>
        ${buddyHTML()}

        <div class="probe-list">
          ${待補.map((id) => row(id, false)).join('')}
          ${會了.length && 待補.length ? '<div class="probe-sep mono">以下已掌握</div>' : ''}
          ${會了.map((id) => row(id, true)).join('')}
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          ${第一個 ? `<a class="btn btn-primary btn-lg" href="play.html?t=${第一個}">開始練 ${U.esc(TOPIC_INDEX[第一個].name)}</a>` : ''}
          <a class="btn btn-ghost btn-lg" href="grade.html?g=${probeG}">回到 ${U.esc(probePod.name)}</a>
          <a class="btn btn-ghost btn-lg" href="dashboard.html">能力分析</a>
        </div>

      </div>`;
    說(台詞, true);
  }

  /* ---------- 任務報告 ---------- */
  function renderReport() {
    clearInterval(tick);
    MathLab.speak.stop();
    /* 用時要在 finishMission 之前先結算：時間到時這一題還沒送出，
     * 但碼表已經歸零，再往下算會變成負數。 */
    const 用時 = startedAt ? Math.min(LIMIT, Date.now() - startedAt) : 0;
    /* 階級要在結算前先記一份。finishMission 會加 XP，加完才讀就永遠比不出升級。 */
    const 升級前 = P.overall().rank.name;
    const res = P.finishMission(topicId, correctCount, TOTAL, 晶片數);
    const rec = timed ? P.recordTimed(topicId, correctCount, 用時) : null;
    /* 修復只在全對時成立。錯一題就不算修好 —— 這一趟唯一的意義是確認他現在真的會了，
     * 放寬到「對兩題也算」的話，錯題本會被清掉但那個觀念還是沒補起來。
     * 沒全對不扣任何東西，那一題留在錯題本，隨時可以再點一次。 */
    const 修復 = fixTs && correctCount === TOTAL ? P.fixWrong(fixTs) : null;
    const ov = P.overall();
    const 升級了 = ov.rank.name !== 升級前;
    MathLab.sfx.play('done');
    /* 星數有進步才加那顆亮晶晶的音，不然每次結算都一樣就不特別了 */
    if (res.stars > res.prevStars) setTimeout(() => MathLab.sfx.play('star'), 620);
    else if (rec && rec.破紀錄) setTimeout(() => MathLab.sfx.play('star'), 620);
    /* 晶片音：等上面兩顆響完再進來，疊在一起會糊掉。
     * 一次結算只響一聲，不是一片晶片一聲 —— 全對會有十片，十聲連響就只是噪音了。 */
    if (res.chips > 0) setTimeout(() => MathLab.sfx.play('chip'), 1250);
    /* 升階是全站最罕見的里程碑，給那段 5 秒的躍遷音。
     * 等前面全部收乾淨（1.25 + 0.5）再進，而且它自己會把配樂壓下去。 */
    if (升級了) setTimeout(() => MathLab.sfx.play('planet'), 1900);
    const pct = Math.round((correctCount / TOTAL) * 100);
    const verdict = 時間到 ? `時間到，已作答 ${idx} 題。下次先挑有把握的題型練熟再來。`
      : res.stars === 3 ? '完美通過，模組已精熟。'
      : res.stars === 2 ? '表現穩定，再一次就能全對。'
      : res.stars === 1 ? '基本通過，建議看過錯題後再練一次。'
      : '這個模組還需要再練習，先看懂錯題的算式。';

    /* 報告頁的太空人只講一句，而且挑最值得講的那一件事：
     * 破紀錄 > 全對 > 完成。三句都印等於沒有重點。
     * 這裡先寫進 台詞 再讓下面的 buildHTML 印出來 —— 這時候 DOM 還沒生出來，
     * 直接呼叫 說() 會找不到 #buddy，閃光那一下就會掉。 */
    台詞 = rec && rec.破紀錄 ? '恭喜刷新你的星際紀錄！'
      : 時間到 ? '時間到了，下次再快一點。'
      : correctCount === TOTAL ? '全部答對！準備返回基地！'
      : '任務完成，準備返回基地！';

    const best = P.topicStat(topicId);
    const 計時格 = timed
      ? [['本次用時', 分秒(用時)], ['個人最佳', best.bestMs ? `${best.bestHit} 題 · ${分秒(best.bestMs)}` : '—']]
      : [];

    root.innerHTML = `
      <div class="report">
        <p class="eyebrow" style="justify-content:center">MISSION REPORT / ${topic.code}${timed ? ' · TIME TRIAL' : ''}</p>
        <h1 class="page-title" style="margin-bottom:4px">${U.esc(topic.name)}</h1>
        <div class="report-score num">${correctCount}<small> / ${TOTAL}</small></div>
        <div class="report-stars">${'<b>★</b>'.repeat(res.stars)}${'★'.repeat(3 - res.stars)}</div>
        ${rec && rec.破紀錄 ? `<p class="pb-flag">★ 破個人紀錄！上次是 ${rec.prev.hit} 題 · ${分秒(rec.prev.ms)}</p>`
          : rec && rec.首次 ? '<p class="pb-flag">★ 這是這個模組的第一筆限時紀錄</p>' : ''}
        ${升級了 ? `<p class="pb-flag">▲ 晉階 ${U.esc(ov.rank.name)}　${U.esc(ov.rank.en)}</p>` : ''}
        ${修復 ? `<p class="pb-flag">✦ 錯題修復成功！已從錯題本移除，累計第 ${修復.medals} 枚修復獎章</p>`
          : fixTs ? '<p class="pb-flag is-miss">這一趟沒有全對，那一題還留在錯題本 —— 看完下面的算式再修一次。</p>' : ''}
        ${rec && rec.寶箱 ? '<p class="pb-flag">✦ 任務寶箱開啟！今日啟航的限時挑戰完成，+8 運算晶片</p>' : ''}
        <p class="lede" style="margin:0 auto">${verdict}</p>
        ${buddyHTML()}

        <div class="report-grid">
          ${/* res.bonus 已經含了「答對題數×10」，再加一次會變成畫面顯示兩倍 */ ''}
          ${/* 晶片這一格是配合結算音加的：聽到晶片聲卻找不到數字會讓人以為自己聽錯 */ ''}
          ${/* 晶片要讀 res.chips 不是 correctCount。同一個模組一天只結算兩場獎勵，
                第三場起答對幾題都不發 —— 這裡照 correctCount 印的話，
                畫面會寫「獲得晶片 10」但標本艙的數字一片都沒動。 */ ''}
          ${[['正確率', pct + '%'], ['本次獲得 XP', String(res.bonus)],
            ['獲得晶片', String(res.chips)], ['目前精熟度', P.topicStat(topicId).mastery + '%']]
            .concat(計時格)
            .map(([k, v]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div></div>`).join('')}
        </div>
        ${/* 被每日上限擋掉時一定要講。沉默的話，學生看到兩個 0 只會覺得
             程式壞了，然後再刷一次確認 —— 正好是我們想避免的那件事。
             順帶把下一步寫出來：換一個模組，額度是分開算的。
             res.once 是首次全對／升星那種一次性獎勵，不受每日上限管；
             它大於 0 的時候不講，畫面就會一邊寫「已經超過了」、
             一邊在上面那格寫「本次獲得 XP 100」，兩句話自己打自己。 */ ''}
        ${!res.paid ? `<p class="lede" style="margin:0 auto;color:var(--red)">
          同一個模組每天只結算 ${P.MAX_QS} 題的晶片與 XP，這一場已經超過了${res.once
            ? `（上面那 ${res.once} XP 是首次全對或升星的一次性獎勵，一輩子只給一次，不受每日上限管）` : ''}。題目、精熟度和錯題本照常記錄，
          想繼續累積晶片的話換一個模組 —— 每個模組的額度是分開算的。</p>`
          : res.payLeft === 0 ? `<p class="mono muted" style="font-size:11px;letter-spacing:.1em;text-align:center;margin:0">
            這個模組今天的晶片與 XP 額度已經用完，再練仍然會記精熟度</p>` : ''}
        ${/* 晶片比答對題數少，一定是補救來的。不講的話畫面會變成
             「答對 8 題、獲得晶片 5」，看起來就像少給了。 */ ''}
        ${res.paid && res.chips < correctCount ? `<p class="mono muted" style="font-size:11px;letter-spacing:.1em;text-align:center;margin:0">
          其中 ${correctCount - res.chips} 題是看了提示第二次才答對 —— 算你對，但晶片留給變化題</p>` : ''}

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-primary btn-lg" id="againBtn">再來一組新題目</button>
          ${/* 切換模式一定要重新載入：碼表、提示鈕、題數全都是開頁時決定的 */ ''}
          <a class="btn btn-ghost btn-lg" href="play.html?t=${topicId}${timed ? '' : '&m=timed'}">${timed ? '改成一般練習' : '限時挑戰這個模組'}</a>
          <a class="btn btn-ghost btn-lg" href="${topic.grade ? `grade.html?g=${topic.grade}` : 'index.html'}">${topic.grade ? `回到 ${U.crewPod(topic.grade)}學習艙` : '回星港大廳'}</a>
          <a class="btn btn-ghost btn-lg" href="dashboard.html">能力分析</a>
        </div>

        ${wrongLog.length ? `<div class="review-list">
          <p class="eyebrow">ERROR REVIEW / 錯題回顧（${wrongLog.length}）</p>
          ${wrongLog.map((w) => `<div class="review-item">
            <div class="rq">${w.prompt}</div>
            <div class="ra">你的答案：${U.esc(w.your)}　→　正確：<b style="color:var(--red)">${U.esc(w.right)}</b></div>
            ${w.solution ? `<div class="ra">${w.solution}</div>` : ''}
          </div>`).join('')}
        </div>` : `<div class="review-list"><div class="card" style="padding:20px;text-align:center">
            <span class="mono" style="font-size:11px;letter-spacing:.2em;color:var(--red)">NO ERRORS</span>
            <p style="margin:6px 0 0">全部答對，沒有錯題需要回顧。</p></div></div>`}

        <p class="mono muted" style="font-size:11px;letter-spacing:.14em;margin-top:28px">
          累積 XP ${ov.xp} · ${ov.rank.name} · 連續練習 ${ov.streak} 天
        </p>
      </div>`;

    /* 報告頁一律閃一下：整場任務就這一個收尾，是不折不扣的重要時刻。
     * innerHTML 寫完才呼叫，這時 #buddy 已經在畫面上了。 */
    說(台詞, true);

    U.qs('#againBtn').addEventListener('click', () => {
      questions = buildMission(topicId, TOTAL);
      idx = 0; correctCount = 0; wrongLog.length = 0;
      /* 碼表也要歸零，不然第二輪一開始就顯示上一輪的剩餘時間、
       * 甚至直接判時間到。tick 要先停：逾時那一輪的 interval 還活著的話，
       * 新的一輪會有兩支碼錶同時在跑，舊的那支一進來就再判一次時間到。 */
      clearInterval(tick); tick = null;
      startedAt = 0; 時間到 = false;
      /* qTimedIdx 回到 -1，單題碼錶才會在第一題重新起算。
       * 停在 0 的話 idx 也是 0，renderQuestion 會以為沒換題而沿用上一輪的
       * qShownAt，第一題就被記成想了好幾分鐘。 */
      qTimedIdx = -1; qShownAt = 0; q離開累計 = 0;
      hintShown = false; answered = false; selected = null;
      /* 補救狀態也要歸零。rescue 沒清的話，新的一輪第一題會直接畫成上一輪
       * 那道變化題；晶片數沒清則是整個第二輪都在領第一輪的片。 */
      tries = 0; rescue = null; 晶片數 = 0;
      /* 連擊也要歸零：上一輪連對 2 題，新的一輪第一題答對就會喊「連擊 3 題」。
       * 台詞回到開場白，不然新的一輪第一題上面還掛著「任務完成，準備返回基地」。 */
      連對 = 0; 台詞 = 開場白;
      renderQuestion();
      window.scrollTo(0, 0);
    });
  }

  /* ---------- 鍵盤操作 ---------- */
  document.addEventListener('keydown', (e) => {
    /* 注音／拼音選字途中按 Enter 是在選字，不是要送出；
     * 長按不放也不該連跳好幾題 */
    if (e.isComposing || e.keyCode === 229 || e.repeat) return;
    const el = e.target;
    const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');

    if (e.key === 'Enter') {
      /* 焦點已經在按鈕上時，瀏覽器自己會觸發 click，這裡再補一次會變兩次 */
      if (el && (el.tagName === 'BUTTON' || el.tagName === 'A')) return;
      /* 分數題有兩格。在分子按 Enter 的直覺是「換下一格」，但這裡會直接送出 ——
       * 分母還空著，於是變成答錯，而且學生不會知道自己是被鍵盤坑的。
       * 分子填好、分母還沒填時，Enter 改成跳到分母；兩格都有字才送出。
       * 不無條件跳，否則在分母按 Enter 想送出的人會被彈回分子。 */
      const nn = U.qs('#ansN'), dd = U.qs('#ansD');
      if (el === nn && dd && nn.value.trim() && !dd.value.trim()) {
        e.preventDefault();
        dd.focus();
        return;
      }
      const nextBtn = U.qs('#nextBtn');
      if (nextBtn) { e.preventDefault(); nextBtn.click(); }
      else if (U.qs('#submitBtn')) { e.preventDefault(); submit(); }
      return;
    }
    /* 數字鍵選選項：正在填答案的輸入框裡不能搶鍵 */
    if (!answered && !typing && /^[1-4]$/.test(e.key)) {
      const b = U.qs(`.choice[data-i="${Number(e.key) - 1}"]`);
      if (b) b.click();
    }
  });

  renderQuestion();
})();
