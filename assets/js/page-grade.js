/* 年級頁 — 任務模組列表 */
(function () {
  'use strict';
  const { CURRICULUM } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('grade');
  U.renderFoot();

  // 沒帶 ?g 時，用太空人選的年級；都沒有才預設一年級
  // ?g 只接受 1–6 的整數：?g=99、?g=abc 以前會把學生選好的年級洗成一年級
  const raw = U.param('g');
  // 7 是菁英艙，不是七年級
  const asked = /^[1-7]$/.test(String(raw || '').trim()) ? Number(raw) : null;
  const g = asked || P.getGrade() || 1;
  const pod = CURRICULUM.find((x) => x.grade === g) || CURRICULUM[0];
  if (asked) P.setGrade(pod.grade);
  const st = P.gradeStat(pod.grade);

  /* 整頁套這一艙的代表色（色票在 app.css 的 :root 下面）。
   * 掛在 <body> 而不是逐個元素掛：這一頁從頭到尾都在同一艙裡，
   * 星數條、按鈕、太空人光暈要一起換，一個一個掛會漏。 */
  document.body.dataset.pod = pod.grade;

  const rk = U.crewRank(pod.grade);
  /* 菁英艙的 crewPod() 回傳就是「菁英艙」，跟 pod.name 同字，串起來會變「菁英艙 菁英艙」 */
  document.title = `${pod.elite ? pod.name : `${pod.grade}年級 ${pod.name}`} — 逗點 AI 數學未來實驗室`;
  U.qs('#gradeEyebrow').textContent = `POD ${pod.code} / ${pod.en} · ${rk.en}`;
  U.qs('#gradeTitle').innerHTML = pod.elite ? U.esc(pod.name) : `${pod.grade}年級　${U.esc(pod.name)}`;
  U.qs('#gradeEyebrow').insertAdjacentHTML('beforebegin', `
    <div class="grade-crew${pod.elite ? ' elite' : ''}">
      ${/* width 只是佔位用的比例（CSS 鎖的是高度 88px，寬度交給圖自己）。
           少了它，圖載到之前會先排成 88×88 的正方形，旁邊的階級文字跟著跳一下；
           萬一整張載不到、被換成佔位圖，也會變成正方形。 */ ''}
      <img class="gc-art" src="assets/img/crew-${U.crewFile(pod.grade)}.webp" width="74" height="88"
        alt="${U.crewWho(pod.grade)}" decoding="async">

      <div>
        <div class="gc-rank">${U.crewPips(pod.grade)}　${rk.name}</div>
        <div class="gc-sub mono">${U.crewWho(pod.grade)} · ${pod.elite ? '六艙之外的加練艙' : `階級 ${pod.grade} / 6`}</div>
      </div>
    </div>`);
  U.qs('#gradeDesc').textContent = pod.desc;
  U.qs('#podCode').textContent = pod.code;

  /* 標籤走 U.crewPod()：菁英艙沒有年級，印成「EX 7年級」會被當成「還差一年沒上」 */
  U.qs('#gradeSwitch').innerHTML = CURRICULUM.map((x) =>
    `<a href="grade.html?g=${x.grade}" data-pod="${x.grade}" class="${x.grade === pod.grade ? 'on' : ''}${x.elite ? ' elite' : ''}">${x.code} ${U.crewPod(x.grade)}</a>`).join('')
    // 資優挑戰依年級給對應難度，小一不會直接撞上工程問題和時鐘夾角
    + `<a href="play.html?t=${MathLab.challengeFor(pod.grade).id}" class="xc-chip">${MathLab.challengeFor(pod.grade).code} 資優挑戰</a>`;

  U.qs('#dockMsg').textContent = `HATCH OPEN · ${pod.code} 艙門已開啟`;
  U.qs('#railR').textContent = `O₂ 100% · GRAV 1.0G · CREW 1 · MOD ${st.attempted}/${st.total}`;

  /** 艙內舷窗：往外看的宇宙（星點位移 + 一顆遠方行星） */
  function viewport(seed) {
    const W = 272, H = 118;
    const rnd = (() => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); })();
    const tile = Array.from({ length: 34 }, () => {
      const x = rnd() * 120, y = 8 + rnd() * (H - 16), r = 0.5 + rnd() * 1.1;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="rgba(255,255,255,${(0.3 + rnd() * 0.6).toFixed(2)})"/>`;
    }).join('');
    return `<div class="viewport"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="艙外景觀">
      <defs>
        <clipPath id="vpClip"><rect x="8" y="8" width="${W - 16}" height="${H - 16}" rx="48"/></clipPath>
        <linearGradient id="vpGlass" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stop-color="rgba(255,255,255,.1)"/>
          <stop offset="55%" stop-color="rgba(255,255,255,0)"/>
        </linearGradient>
        <radialGradient id="vpPl" cx="0.34" cy="0.3">
          <stop offset="0" stop-color="#ff9aa2"/><stop offset="55%" stop-color="#e63946"/><stop offset="100%" stop-color="#5d0f18"/>
        </radialGradient>
      </defs>
      <g clip-path="url(#vpClip)">
        <rect class="vp-sky" x="0" y="0" width="${W}" height="${H}"/>
        <g class="vp-stars">${[0, 120, 240, 360].map((dx) => `<g transform="translate(${dx},0)">${tile}</g>`).join('')}</g>
        <g class="vp-planet">
          ${[0, 120, 240, 360].map((dx) => `<g transform="translate(${dx + 182},0)">
            <circle cx="0" cy="40" r="26" fill="url(#vpPl)"/>
            <ellipse cx="0" cy="40" rx="42" ry="10" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="1.6" transform="rotate(-16 0 40)"/>
          </g>`).join('')}
        </g>
        <rect class="vp-glass" x="0" y="0" width="${W}" height="${H}"/>
      </g>
      <rect class="vp-rim" x="8" y="8" width="${W - 16}" height="${H - 16}" rx="48"/>
      <rect class="vp-rim-hi" x="6.5" y="6.5" width="${W - 13}" height="${H - 13}" rx="49"/>
      <rect class="vp-rim-in" x="13" y="13" width="${W - 26}" height="${H - 26}" rx="43"/>
      ${[[32, 18], [136, 11], [240, 18], [32, 100], [136, 107], [240, 100]]
        .map(([x, y]) => `<circle class="vp-bolt" cx="${x}" cy="${y}" r="1.9"/>`).join('')}
    </svg></div>`;
  }

  /* 儀表板讀數：舷窗加四角定位記號、星數放到一眼就看得到的大小，
   * 下面接分段進度條與兩個小讀數。排版全交給 .hud-* 的 CSS。 */
  U.qs('#podStat').innerHTML = `
    <div class="hud-scope">${viewport(pod.grade)}</div>
    <div class="hud-read">
      <span class="hr-num num">${st.stars}</span>
      <span class="hr-den mono">/ ${st.maxStars} ★</span>
      <span class="hr-tag mono">STARS<br>累積星數</span>
    </div>
    <div class="hud-bar">${U.segBar(st.stars, st.maxStars)}</div>
    <div class="hud-foot mono">
      <span><svg class="hf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6 20.5 7v10L12 21.4 3.5 17V7Z"/><path d="M3.5 7 12 11.6 20.5 7M12 11.6V21.4"/></svg>模組 <b>${st.attempted}/${st.total}</b> 已開啟</span>
      <span><svg class="hf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h3.2l2.3-6.6 3.1 13.2 3-9.9 1.9 3.3H22"/></svg>平均精熟 <b>${st.mastery}%</b></span>
    </div>`;

  const 分秒 = (ms) => {
    const s = Math.max(0, Math.round(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  function masteryLabel(s) {
    if (!s.attempts) return { t: '未開啟', c: 'var(--txt-dim)' };
    if (s.mastery >= 85) return { t: '精熟', c: 'var(--red)' };
    if (s.mastery >= 60) return { t: '穩定', c: 'var(--txt)' };
    return { t: '待加強', c: 'var(--txt-hi)' };
  }

  /* ---- 課本版本對照 ----
   * 學校不見得整科都用同一家，所以讓使用者自己選，不要三家並列硬塞。
   * 一～六年級上下兩冊都有對照（來源見 engine.js 的 BOOK_MAP），
   * 對不到的模組照實顯示查不到，不用名稱相近的單元硬湊。 */
  const BOOK_KEY = 'commaMathLab.book';
  const BOOKS = MathLab.BOOKS;
  let book = '';
  try { book = localStorage.getItem(BOOK_KEY) || ''; } catch (e) { book = ''; }
  if (!BOOKS.some((b) => b.key === book)) book = '';
  /* 菁英艙的題目來自國一、國二，國小課本本來就不會有對應單元。
   * 不排除掉的話整頁九個模組都會印「康軒7上　查不到對應單元」，
   * 看起來像資料漏掉，其實是這一艙根本不在對照表的範圍裡。 */
  const hasBook = !pod.elite;

  function bookLine(t) {
    if (!book || !hasBook) return '';
    const v = t && t.book && t.book[book];
    const bn = (BOOKS.find((b) => b.key === book) || {}).name;
    /* 值的格式是「上|下 編號 名稱」。對不到就照實說沒有對應單元 ——
     * 寫「查不到」會讓人以為是資料缺漏，但多數情況是課綱把這個主題排在別的年級。 */
    const units = String(v || '').split('｜').map((x) => {
      const m = x.match(/^(上|下)\s+(\d+)\s+(.+)$/);
      return m ? { sem: m[1], no: m[2], name: m[3] } : null;
    }).filter(Boolean);
    if (!units.length) return `<p class="topic-book none">${bn}${pod.grade}年級　課本沒有對應單元</p>`;
    /* 同一冊就把「上」「下」收進開頭寫成「康軒3上」，跨兩冊才逐項標 ——
     * 家長是拿這一行去翻書架上那本課本的，冊別要在最前面就看到。 */
    const 同冊 = units.every((u) => u.sem === units[0].sem);
    /* 用「／」而不是頓號分隔：單元名稱本身就有頓號（「方盒、圓罐、球」
     * 「2、5、4、8的乘法」），再用頓號接會看不出來哪裡是一個單元的結尾。 */
    const body = units.map((u) => `${同冊 ? '' : u.sem}第 ${u.no} 單元 ${U.esc(u.name)}`).join('／');
    return `<p class="topic-book">${bn}${pod.grade}${同冊 ? units[0].sem : ''}　${body}</p>`;
  }

  function renderBookBar() {
    const bar = U.qs('#bookBar');
    if (!bar) return;
    if (!hasBook) {
      bar.innerHTML = '<span class="book-note">菁英艙銜接國一到國二，不對照國小課本單元。</span>';
      return;
    }
    bar.innerHTML = `<span class="book-lab">課本版本</span>`
      + [{ key: '', name: '不顯示' }].concat(BOOKS).map((b) =>
        `<button type="button" class="book-chip${b.key === book ? ' on' : ''}" data-b="${b.key}"
          aria-pressed="${b.key === book}">${b.name}</button>`).join('')
      + '<span class="book-note">含上下兩冊；翰林上學期為 115 學年度，其餘為 114 學年度，請以學校實際課本為準。</span>';
    bar.querySelectorAll('.book-chip').forEach((el) => el.addEventListener('click', () => {
      book = el.dataset.b;
      try { localStorage.setItem(BOOK_KEY, book); } catch (e) { /* 無痕模式寫不進去就算了 */ }
      renderBookBar();
      renderTopics();
    }));
  }

  function topicRow(t, i) {
    const s = P.topicStat(t.id);
    const ml = masteryLabel(s);
    return `<div class="topic-row">
        <span class="topic-idx">${String(i + 1).padStart(2, '0')}</span>
        <div>
          ${/* ahead：這一關的內容在課本裡其實排在更後面的年級。
                標出來而不是搬走，是因為搬了會跟目的地的模組撞同一個概念。
                title 寫完整句子，滑過去（或讀螢幕）就知道這個徽章在講什麼。 */ ''}
          <h3 class="topic-name">${U.esc(t.name)}　<span class="tag">${U.esc(t.tag)}</span>${t.ahead
            ? `<span class="tag tag-ahead" title="課本把這個單元排在${U.esc(t.ahead)}，這一關是超前練習">超前 · ${U.esc(t.ahead)}</span>`
            : ''}</h3>
          <p class="topic-desc">${U.esc(t.desc)}</p>
          ${bookLine(MathLab.TOPIC_INDEX[t.id])}
        </div>
        <div class="topic-metrics">
          <div class="line"><span>MASTERY</span><span style="color:${ml.c}">${s.attempts ? s.mastery + '% · ' + ml.t : ml.t}</span></div>
          <div class="meter"><span style="width:${s.attempts ? s.mastery : 0}%"></span></div>
          <div class="line"><span>作答 ${s.attempts} 題</span><span>${U.starStr(s.stars || 0)}</span></div>
          ${/* 個人最佳只在跑過限時挑戰之後才顯示。沒有紀錄卻寫一行「--:--」
                只會讓學生以為自己漏做了什麼。 */ ''}
          ${s.bestMs ? `<div class="line pb"><span>個人最佳</span><span>${s.bestHit} 題 · ${分秒(s.bestMs)}</span></div>` : ''}
        </div>
        <div class="topic-act">
          <a class="btn btn-sm ${s.attempts ? 'btn-ghost' : 'btn-primary'}" href="play.html?t=${t.id}">${s.attempts ? '再挑戰' : '開始任務'}</a>
          <a class="btn btn-sm btn-ghost timed-link" href="play.html?t=${t.id}&m=timed"
            aria-label="限時挑戰 ${U.esc(t.name)}">⏱ 限時</a>
        </div>
      </div>`;
  }

  /* ---- 菁英艙：按訓練目的分段 ----
   * 十五個模組平鋪成一條線的時候，這一艙看起來就只是「國一先修」。
   * 但考私中要練的不只是超前內容：國小的底要補、四大應用題型要熟、
   * 推理要另外練、考場上的時間要抓。分成七段之後，每一段各自回答
   * 「我現在該練哪一種」，而不是「我進度到第幾關」。
   *
   * 「弱點修復」沒有自己的模組 —— 它用的是跨艙共用的錯題本，所以那一段
   * 畫成一條連結而不是空白。有錯題就直接連到修復流程（點了就開始練），
   * 沒有錯題才連回錯題本說明；不要畫成一個永遠練不了的灰格子。 */
  function aimHead(a, right) {
    return `<div class="aim-head">
      <div class="aim-id">
        <p class="aim-k mono">${a.en}</p>
        <h3 class="aim-name">${U.esc(a.name)}</h3>
      </div>
      <p class="aim-say">${U.esc(a.zh)}</p>
      <span class="aim-n mono">${U.esc(right)}</span>
    </div>`;
  }

  function repairRow() {
    const 艙內 = P.wrong.filter((w) => pod.topics.some((t) => t.id === w.topicId));
    const 待修 = 艙內[0] || P.wrong[0] || null;
    const n = P.wrong.length;
    return `<div class="topic-row aim-row">
      <span class="topic-idx">··</span>
      <div>
        <h3 class="topic-name">錯題本修復　<span class="tag">跨艙共用</span></h3>
        <p class="topic-desc">${n
          ? `模擬測驗與平常練習答錯的題目都會收進錯題本，點修復會出三題同觀念的題目。`
          : `目前沒有錯題可以修 —— 之後答錯的題目會自動收進錯題本。`}</p>
      </div>
      <div class="topic-metrics">
        <div class="line"><span>待修題數</span><span style="color:${n ? 'var(--red)' : 'var(--txt-dim)'}">${n} 題</span></div>
        <div class="line"><span>累計修復獎章</span><span>${P.medals} 枚</span></div>
      </div>
      <div class="topic-act">
        <a class="btn btn-sm ${待修 ? 'btn-primary' : 'btn-ghost'}"
          href="${待修 ? `play.html?t=${待修.topicId}&fix=${待修.ts}` : 'dashboard.html#wrongLog'}">${待修 ? '修復 · 3 題' : '看錯題本'}</a>
      </div>
    </div>`;
  }

  function renderTopics() {
    const list = U.qs('#topicList');
    const AIMS = MathLab.EX_AIMS;
    if (!pod.elite || !AIMS) {
      list.innerHTML = pod.topics.map((t, i) => topicRow(t, i)).join('');
      return;
    }
    list.classList.add('topic-list-aim');
    let n = 0;
    list.innerHTML = AIMS.map((a) => {
      const ts = pod.topics.filter((t) => t.aim === a.key);
      if (!ts.length) return aimHead(a, P.wrong.length ? `${P.wrong.length} 題待修` : '無待修') + repairRow();
      const 開 = ts.filter((t) => P.topicStat(t.id).attempts).length;
      return aimHead(a, `${開}/${ts.length} 已開啟`) + ts.map((t) => topicRow(t, n++)).join('');
    }).join('');
  }

  /* ---- 入艙檢測 ----
   * 第一次進一艙的時候，底下十幾個模組長得一模一樣（都是 0%、都是未開啟），
   * 「該從哪一個開始」只能亂點。檢測一艙一題、十分鐘內答完，
   * 之後今日任務與 AI 推薦才有東西可以排（見 progress.js 的 probeOf）。
   *
   * 檢測過後這一格不收起來，改成結果摘要 —— 兩個理由：
   * 一是待補清單本身就是這一頁最該被看到的東西；
   * 二是學期中間還要能重測，鈕藏起來就沒人找得到。 */
  function renderProbe() {
    const box = U.qs('#probeBox');
    const pb = P.probeOf(pod.grade);
    /* 題數不等於模組數：模組超過 PROBE_MAX 的艙（菁英艙 15 個）會等距抽 10 個。
     * 這裡照 pod.topics.length 印的話，菁英艙的鈕會寫「15 題」然後只出 10 題。 */
    const n題 = Math.min(MathLab.PROBE_MAX, pod.topics.length);
    if (!pb) {
      box.innerHTML = `<div class="probe-cta">
        <div class="probe-cta-main">
          <p class="eyebrow">ENTRY PROBE / 入艙檢測</p>
          <h3>不知道從哪一個開始？先做一次掃描</h3>
          <p>${n題} 個模組各抽一題，不給提示、不會的可以跳過，答完就知道哪幾塊要先補。結果不計入星星與精熟度，完成就有 ${P.PROBE_XP} XP。</p>
        </div>
        <a class="btn btn-primary btn-lg" href="play.html?probe=${pod.grade}">開始檢測 · ${n題} 題</a>
      </div>`;
      return;
    }
    /* 待補的照艙內順序列，不照答題順序：要先會前面那幾個才輪得到後面的。 */
    const 艙序 = pod.topics.map((t) => t.id);
    const 待補 = pb.weak.filter((id) => 艙序.includes(id)).sort((a, b) => 艙序.indexOf(a) - 艙序.indexOf(b));
    /* 已經練過的就不再列進待補 —— 檢測那一題是幾週前的事，
     * 他這中間已經把那個模組練到兩顆星了，還掛在待補上只會讓人不信任這份清單。 */
    const 還沒練 = 待補.filter((id) => !P.topicStat(id).attempts);
    box.innerHTML = `<div class="probe-cta is-done">
      <div class="probe-cta-main">
        ${/* 日期寫進標題那一句，不是掛在 eyebrow 後面。eyebrow 是 flex 不換行，
              日期擠進去之後在手機上會從中間斷成「2026-」「12-21」兩截。
              而且日期放在句子裡本來就比較清楚 —— 這份結果是那一天的快照，不是現況。 */ ''}
        <p class="eyebrow">ENTRY PROBE / 檢測結果</p>
        <h3>${U.esc(pb.date || '')} 掃描：${pb.total} 個模組中有 ${pb.hit} 個已掌握</h3>
        <p>${還沒練.length
          ? `還沒開始練的待補模組：${還沒練.map((id) => `<a href="play.html?t=${id}">${U.esc(MathLab.TOPIC_INDEX[id].name)}</a>`).join('、')}`
          : 待補.length ? '檢測當天的待補模組都已經練過了，接下來看精熟度決定要補哪一個就好。'
          : '檢測當天抽到的題目全部答對。接下來照自己的節奏把每個模組練到三顆星。'}</p>
      </div>
      <a class="btn btn-ghost" href="play.html?probe=${pod.grade}">重新檢測</a>
    </div>`;
  }

  renderBookBar();
  renderProbe();
  renderTopics();

  /* ---- 今日任務 ---- */
  const TOPIC_INDEX = MathLab.TOPIC_INDEX;
  const daily = P.dailyMission();

  /* ---- 每日啟航 ----
   * 四件小事的勾選表。詳細的設計理由寫在 progress.js 的 LAUNCH 那一段。
   * 這裡只負責：算出每一項該連去哪裡、畫出來。
   *
   * 連結要具體到「點了就開始」。寫「去做一場限時挑戰」然後丟回模組列表，
   * 等於要他自己再選一次 —— 每多一個選擇就少一批人會走完。 */
  {
    const l = P.launchToday();
    /* 這一艙精熟度最低的模組，拿來當暖身與限時的預設對象。
     * 沒練過的（attempts 0）排最前面：那是他最需要碰、也最容易有進展的。 */
    const 最弱 = pod.topics.slice().sort((a, b) => {
      const sa = P.topicStat(a.id), sb = P.topicStat(b.id);
      return (sa.attempts ? sa.mastery : -1) - (sb.attempts ? sb.mastery : -1);
    })[0];
    /* 修復要指定某一題錯題。優先挑這一艙的，這一艙沒有才用別艙的 ——
     * 錯題本是跨艙共用的，為了「這一頁是 L3」就說沒有錯題可修並不誠實。 */
    const 艙內錯題 = P.wrong.filter((w) => pod.topics.some((t) => t.id === w.topicId));
    const 待修 = 艙內錯題[0] || P.wrong[0] || null;
    const 剩下 = P.wrong.length;

    const 去處 = {
      warm: { href: `play.html?t=${最弱.id}&n=5`, cta: '開始', sub: `${最弱.name} · 5 題` },
      weak: { href: `play.html?t=${daily.topics[0] || 最弱.id}`, cta: '前往', sub: '今日任務三選一 · 10 題' },
      timed: { href: `play.html?t=${最弱.id}&m=timed`, cta: '挑戰', sub: `${最弱.name} · 限時` },
      fix: 待修
        ? { href: `play.html?t=${待修.topicId}&fix=${待修.ts}`, cta: '修復', sub: `錯題本還有 ${剩下} 題` }
        : { href: '', cta: '', sub: '錯題本是空的，這一項直接算完成' },
    };
    /* 錯題本空的時候不要留一個永遠勾不掉的格子。沒有錯題本來就是好事，
     * 把它畫成「未完成」會變成在懲罰全對的孩子。 */
    const 完成 = (k) => l[k] || (k === 'fix' && !待修);
    const 完成數 = P.LAUNCH.filter((x) => 完成(x.key)).length;

    U.qs('#launchTag').textContent = `LAUNCH · ${完成數}/${P.LAUNCH.length}`;
    U.qs('#launchList').innerHTML = P.LAUNCH.map((x) => {
      const ok = 完成(x.key);
      const to = 去處[x.key];
      return `<div class="task-item ${ok ? 'done' : ''}">
        <span class="task-no">${ok ? '✓' : '○'}</span>
        ${/* 錯題本空的時候不要印獎勵 —— 這一項是自動算完成的，沒有人會拿到那 25 XP，
              寫出來等於承諾一個不會發生的獎勵。 */ ''}
        <span class="task-main"><b>${U.esc(x.name)}</b>
          <span>${U.esc(to.sub)}${x.key === 'fix' && !待修 ? '' : `　·　${U.esc(x.prize)}`}</span></span>
        ${ok || !to.href ? '' : `<a class="btn btn-sm btn-primary" href="${to.href}">${to.cta}</a>`}
      </div>`;
    }).join('') + `<div class="task-item" style="background:var(--surf)">
      <span class="task-main"><b style="font-weight:600;font-size:13px">${完成數 === P.LAUNCH.length
        ? '今天的啟航全部完成了 —— 明天見。'
        : '每天做完這四件小事就好，不必一次練很久。'}</b>
      <span>每日 00:00 重新開始${P.medals ? `　·　累計錯題修復獎章 ${P.medals} 枚` : ''}</span></span></div>`;
  }
  U.qs('#dailyTag').textContent = `DAILY · ${daily.done.length}/${daily.topics.length} 完成`;
  U.qs('#dailyList').innerHTML = daily.topics.filter((id) => TOPIC_INDEX[id]).map((id, i) => {
    /* progress.js 已經會濾掉不存在的 id，這裡再擋一次：
     * 任務區塊炸掉會連帶讓底下的研究員狀態、統計都停在空白。 */
    const t = TOPIC_INDEX[id];
    const done = daily.done.includes(id);
    const s = P.topicStat(id);
    return `<div class="task-item ${done ? 'done' : ''}">
      <span class="task-no">${done ? '✓' : i + 1}</span>
      <span class="task-main">
        <b>${U.esc(t.name)}</b>
        <span>${t.code} · ${t.grade ? U.crewPod(t.grade) : '資優挑戰'} · ${U.esc(t.tag)}　精熟度 ${s.attempts ? s.mastery : 0}%</span>
      </span>
      ${U.starStr(s.stars || 0)}
      <a class="btn btn-sm ${done ? 'btn-ghost' : 'btn-primary'}" href="play.html?t=${id}">${done ? '再練一次' : '開始'}</a>
    </div>`;
  }).join('') + `<div class="task-item" style="background:var(--surf)">
      <span class="task-main"><b style="font-weight:600;font-size:13px">完成全部三項可獲得額外 90 XP</b>
      <span>每日 00:00 依弱項重新指派</span></span></div>`;

  /* ---- 研究員狀態 ---- */
  const ov = P.overall();
  U.qs('#rankTag').textContent = ov.rank.en;
  U.qs('#pilotBox').innerHTML = `
    <div style="display:flex;align-items:baseline;gap:10px;margin-bottom:4px">
      <span style="font-size:22px;font-weight:800;color:var(--txt-hi)">${U.esc(ov.name)}</span>
      <button class="btn btn-sm btn-ghost" id="renameBtn" style="margin-left:auto">改代號</button>
    </div>
    <div class="mono" style="font-size:11px;letter-spacing:.16em;color:var(--red);margin-bottom:14px">
      ${ov.rank.name}　·　${pod.elite ? '' : `${pod.grade} 年級`}${U.crewRank(pod.grade).name}</div>
    <div class="meter"><span style="width:${Math.round(ov.rankProgress * 100)}%"></span></div>
    <div class="mono" style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--txt-dim);margin-top:6px">
      <span>XP ${ov.xp}</span><span>${ov.next ? `下一階 ${ov.next.min}` : 'MAX'}</span>
    </div>
    ${U.rankLadder(ov.xp, true)}`;
  U.qs('#renameBtn').addEventListener('click', () => {
    const n = prompt('輸入你的研究員代號（最多 12 字）', ov.name);
    if (n !== null) { P.setName(n); location.reload(); }
  });

  /* 這四格算的是「這個人」，不是「這個艙」 —— 星數是全部 64 個模組的總和，
   * 晶片和連續天數更是跨艙共用。但頁面抬頭寫著 L3 推進艙，格子又只寫
   * 「累積星數」，看起來就像是這一艙的統計，數字對不起來（艙內 8 個模組
   * 最多 24 顆，這裡卻寫 / 192）。同一頁的能力分析是照艙統計的，
   * 兩邊用同一組字就會互相矛盾，所以這裡把範圍寫進標籤裡。 */
  U.qs('#statRow').innerHTML = [
    ['TOTAL STARS', `${ov.stars}<small> / ${ov.maxStars}</small>`, '全艙累積星數'],
    /* 一題都還沒作答時印「0%」是錯的：0% 的意思是「答了一堆、全錯」，
     * 跟「還沒開始」是兩回事。新同學第一次進來就看到滿屏的 0%，
     * 等於開場先告訴他你什麼都不會。沒有分母就畫「—」。 */
    ['ACCURACY', ov.attempts ? `${ov.accuracy}<small>%</small>` : '—', '全艙總正確率'],
    ['CHIPS', String(ov.chips), '運算晶片'],
    ['STREAK', `${ov.streak}<small> 天</small>`, '連續練習'],
  ].map(([k, v, zh]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div><div class="k" style="letter-spacing:0;text-transform:none">${zh}</div></div>`).join('');

  /* AI 推薦：本艙內精熟度最低 / 未開啟的模組 */
  U.qs('#autoPick').addEventListener('click', () => {
    /* 還沒練過的模組彼此之間分不出先後（attempts、mastery、stars 全是 0），
     * 所以這一顆鈕在第一天其實只會推第一個模組。入艙檢測就是來補這一段的：
     * 檢測待補的往前推、檢測會了的往後壓，但只在「還沒練過」時算 ——
     * 練過之後精熟度是十幾題累積出來的，拿檢測那一題去推翻沒有道理。 */
    const pb = P.probeOf(pod.grade);
    const ranked = pod.topics.map((t) => {
      const s = P.topicStat(t.id);
      const probe = !pb || s.attempts > 0 || pb.result[t.id] === undefined
        ? 0 : (pb.result[t.id] ? -60 : 90);
      return { id: t.id, name: t.name, score: (s.attempts === 0 ? 120 : 0) + (100 - s.mastery) + (3 - (s.stars || 0)) * 12 + probe };
    }).sort((a, b) => b.score - a.score);
    U.toast(`推薦：${ranked[0].name}`);
    setTimeout(() => { location.href = `play.html?t=${ranked[0].id}`; }, 600);
  });
})();
