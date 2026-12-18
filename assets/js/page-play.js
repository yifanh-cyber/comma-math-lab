/* 答題頁 — 任務執行 */
(function () {
  'use strict';
  const { TOPIC_INDEX, buildMission } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;
  const root = U.qs('#playRoot');

  U.renderConsole('grade');
  U.renderFoot();

  const topicId = U.param('t');
  const topic = TOPIC_INDEX[topicId];
  if (!topic) {
    root.innerHTML = `<div class="card bracket" style="padding:40px;text-align:center">
      <p class="eyebrow" style="justify-content:center">ERROR 404</p>
      <h1 class="page-title">找不到這個任務模組</h1>
      <a class="btn btn-primary" href="index.html">回到實驗室大廳</a></div>`;
    return;
  }
  document.title = `${topic.name} — 逗點 AI 數學實驗室`;

  /* 注音：一二年級與初階資優預設開啟，小一小二還在學認字 */
  const ZY_KEY = 'commaMathLab.zhuyin';
  const zyDefault = topic.grade ? topic.grade <= 2 : topic.band === 1;
  let zyOn = (() => {
    try { const v = localStorage.getItem(ZY_KEY); return v === null ? zyDefault : v === '1'; }
    catch (e) { return zyDefault; }
  })();
  const zy = (el) => { if (zyOn && MathLab.zhuyin) MathLab.zhuyin.annotate(el); };

  const TOTAL = 10;
  let questions = buildMission(topicId, TOTAL);
  let idx = 0;
  let correctCount = 0;
  let answered = false;
  let selected = null;
  /* 切注音會重畫整題，提示開過就要跟著回來，不然學生會以為提示被吃掉了 */
  let hintShown = false;
  const wrongLog = [];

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

  /* ---------- 繪製 ---------- */
  function renderQuestion() {
    const q = questions[idx];
    answered = false;
    selected = null;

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

    root.innerHTML = `
      <div class="play-bar">
        <a class="btn btn-sm btn-ghost" href="${topic.grade ? `grade.html?g=${topic.grade}` : 'index.html'}">← 離開</a>
        ${U.segBar(idx, TOTAL)}
        <span class="mono num" style="font-size:13px;color:var(--txt-hi);font-weight:700"
          role="progressbar" aria-valuemin="1" aria-valuemax="${TOTAL}" aria-valuenow="${idx + 1}"
          aria-label="第 ${idx + 1} 題，共 ${TOTAL} 題">${idx + 1}/${TOTAL}</span>
      </div>
      <div class="play-meta">
        <span>${topic.code} · ${topic.grade ? topic.grade + '年級' : U.esc(topic.gradeName || '資優挑戰')} · ${U.esc(topic.name)}</span>
        ${/* 注音鈕每個年級都要在。設定是全站共用的，小一打開之後到了五年級還跟著，
              原本只有一二年級看得到按鈕，高年級就關不掉；只在開著時顯示也不行，
              關掉之後按鈕跟著消失就再也開不回來。 */ ''}
        <span>答對 ${correctCount} 題 <button class="zy-toggle" id="zyBtn" type="button" aria-pressed="${zyOn}" aria-label="開啟或關閉注音標示">注音 ${zyOn ? 'ON' : 'OFF'}</button></span>
      </div>

      <div class="q-card">
        <div class="q-head">
          <span class="tag red">${lvTag} LV.${q.level}</span>
          <span class="mono" style="font-size:11px;color:var(--txt-dim);letter-spacing:.14em">
            GENERATED #${String(idx + 1).padStart(2, '0')}
          </span>
        </div>
        <div class="q-body">
          <p class="q-prompt">${q.prompt}</p>
          ${ansZone}
          <div id="hintSlot" aria-live="polite"></div>
          <div id="verdictSlot" role="status" aria-live="assertive"></div>
        </div>
        <div class="q-foot" id="qFoot">
          <button class="btn btn-ghost btn-sm" id="hintBtn">提示</button>
          <button class="btn btn-primary" id="submitBtn">送出答案</button>
        </div>
      </div>`;

    zy(U.qs('.q-body'));

    const zyBtn = U.qs('#zyBtn');
    if (zyBtn) zyBtn.addEventListener('click', () => {
      /* 加上／拿掉注音一定要重畫整題（ruby 無法原地還原），
       * 所以先把學生已經填的內容留下來，重畫完再放回去，不要清空他的作答。 */
      const draft = {
        num: U.qs('#ansNum') ? U.qs('#ansNum').value : null,
        n: U.qs('#ansN') ? U.qs('#ansN').value : null,
        d: U.qs('#ansD') ? U.qs('#ansD').value : null,
        sel: selected,
      };
      zyOn = !zyOn;
      try { localStorage.setItem(ZY_KEY, zyOn ? '1' : '0'); } catch (e) { /* 無痕模式略過 */ }
      renderQuestion();
      if (draft.num !== null && U.qs('#ansNum')) U.qs('#ansNum').value = draft.num;
      if (draft.n !== null && U.qs('#ansN')) U.qs('#ansN').value = draft.n;
      if (draft.d !== null && U.qs('#ansD')) U.qs('#ansD').value = draft.d;
      if (draft.sel !== null) {
        selected = draft.sel;
        const b = U.qs(`.choice[data-i="${draft.sel}"]`);
        if (b) { b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); }
      }
      const back = U.qs('#zyBtn');
      if (back) back.focus();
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
    U.qs('#hintBtn').addEventListener('click', () => {
      hintShown = true;
      showHint(q);
      MathLab.sfx.play('hint');
    });
    if (hintShown) showHint(q);
  }

  function showHint(q) {
    U.qs('#hintSlot').innerHTML = `<div class="hint-box"><b>HINT / 提示</b>${U.esc(q.hint || '仔細讀題目，先找出已知條件。')}</div>`;
    zy(U.qs('#hintSlot'));
    U.qs('#hintBtn').disabled = true;
  }

  function submit() {
    if (answered) return;
    const q = questions[idx];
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

    answered = true;
    const ok = isCorrect(q, got);
    MathLab.sfx.play('send');
    setTimeout(() => MathLab.sfx.play(ok ? 'right' : 'wrong'), 180);
    const yours = q.type === 'mc' ? q.choices[got] : fmtGot(q, got);
    if (ok) correctCount++;
    else wrongLog.push({ prompt: q.prompt, your: yours, right: answerText(q), solution: q.solution });

    P.recordAnswer(topicId, ok, ok ? null : q, ok ? null : yours);

    if (q.type === 'mc') {
      U.qsa('.choice').forEach((b, i) => {
        b.classList.remove('sel');
        b.classList.add(i === q.answer ? 'right' : 'wrong');
        b.disabled = true;
      });
    } else {
      U.qsa('.ans-input').forEach((i) => { i.disabled = true; i.style.borderColor = ok ? 'var(--red)' : 'var(--line)'; });
    }

    const notReduced = ok && q.type === 'frac' && q.answer.d !== 1 && got && got.d !== q.answer.d;
    U.qs('#verdictSlot').innerHTML = `
      <div class="verdict ${ok ? 'ok' : 'ng'}">
        <div class="vhead"><span class="badge">${ok ? 'PASS' : 'RETRY'}</span>${ok ? '答對了' : '再想一次'}</div>
        ${ok
          ? `<p>${notReduced ? `答案正確，不過最簡分數是 <b>${answerText(q)}</b>。` : '運算正確，繼續保持。'}</p>`
          : `<p>正確答案是 <b style="color:var(--red)">${answerText(q)}</b>。</p>`}
        ${q.solution ? `<div class="sol">${q.solution}</div>` : ''}
      </div>`;
    zy(U.qs('#verdictSlot'));
    const zyBtn2 = U.qs('#zyBtn');
    if (zyBtn2) zyBtn2.disabled = true;   // 作答後再切換會把判定結果洗掉

    U.qs('#qFoot').innerHTML = `<button class="btn btn-primary btn-lg" id="nextBtn">${idx + 1 >= TOTAL ? '查看任務報告 →' : '下一題 →'}</button>`;
    U.qs('#nextBtn').focus();
    U.qs('#nextBtn').addEventListener('click', next);
  }

  function fmtGot(q, got) {
    if (q.type === 'frac' && q.answer.d !== 1) return `${got.n}/${got.d}`;
    return String(got);
  }

  function next() {
    idx++;
    hintShown = false;
    if (idx >= TOTAL) renderReport();
    else renderQuestion();
  }

  /* ---------- 任務報告 ---------- */
  function renderReport() {
    const res = P.finishMission(topicId, correctCount, TOTAL);
    MathLab.sfx.play('done');
    /* 星數有進步才加那顆亮晶晶的音，不然每次結算都一樣就不特別了 */
    if (res.stars > res.prevStars) setTimeout(() => MathLab.sfx.play('star'), 620);
    const ov = P.overall();
    const pct = Math.round((correctCount / TOTAL) * 100);
    const verdict = res.stars === 3 ? '完美通過，模組已精熟。'
      : res.stars === 2 ? '表現穩定，再一次就能全對。'
      : res.stars === 1 ? '基本通過，建議看過錯題後再練一次。'
      : '這個模組還需要再練習，先看懂錯題的算式。';

    root.innerHTML = `
      <div class="report">
        <p class="eyebrow" style="justify-content:center">MISSION REPORT / ${topic.code}</p>
        <h1 class="page-title" style="margin-bottom:4px">${U.esc(topic.name)}</h1>
        <div class="report-score num">${correctCount}<small> / ${TOTAL}</small></div>
        <div class="report-stars">${'<b>★</b>'.repeat(res.stars)}${'★'.repeat(3 - res.stars)}</div>
        <p class="lede" style="margin:0 auto">${verdict}</p>

        <div class="report-grid">
          ${/* res.bonus 已經含了「答對題數×10」，再加一次會變成畫面顯示兩倍 */ ''}
          ${[['正確率', pct + '%'], ['本次獲得 XP', String(res.bonus)], ['目前精熟度', P.topicStat(topicId).mastery + '%']]
            .map(([k, v]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div></div>`).join('')}
        </div>

        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
          <button class="btn btn-primary btn-lg" id="againBtn">再來一組新題目</button>
          <a class="btn btn-ghost btn-lg" href="${topic.grade ? `grade.html?g=${topic.grade}` : 'index.html'}">${topic.grade ? `回到 ${topic.grade}年級學習艙` : '回星港大廳'}</a>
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

    U.qs('#againBtn').addEventListener('click', () => {
      questions = buildMission(topicId, TOTAL);
      idx = 0; correctCount = 0; wrongLog.length = 0;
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
