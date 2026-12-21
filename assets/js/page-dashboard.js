/* 能力分析頁 */
(function () {
  'use strict';
  const { CURRICULUM, TOPIC_INDEX } = MathLab;
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('dash');
  U.renderFoot();

  // 預設只看自己這位太空人的年級；?g= 可切到其他年級，?g=all 看全部
  const qg = U.param('g');
  const viewAll = qg === 'all';
  const myGrade = viewAll ? null : Number(qg) || P.getGrade() || null;
  const pod = myGrade ? CURRICULUM.find((x) => x.grade === myGrade) : null;
  const pods = pod ? [pod] : CURRICULUM;

  if (pod) {
    const rk = U.crewRank(pod.grade);
    U.qs('#dashLede').textContent = `這是${U.crewWho(pod.grade)}的能力報告 —— 只統計 ${pod.code} ${pod.name}的模組。紅色區塊越滿，代表那個主題越穩定。`;
    U.qs('#dashTitle').insertAdjacentHTML('beforebegin', `
      <div class="grade-crew${pod.elite ? ' elite' : ''}">
        ${/* width 同 page-grade.js：CSS 鎖高度 88px，寬度交給圖自己，
             但佔位比例要先給，否則載圖前後、或載不到換成佔位圖時會變成正方形。 */ ''}
        <img class="gc-art" src="assets/img/crew-${U.crewFile(pod.grade)}.webp" width="74" height="88"
          alt="${U.crewWho(pod.grade)}" decoding="async">

        <div>
          <div class="gc-rank">${U.crewPips(pod.grade)}　${rk.name}</div>
          <div class="gc-sub mono">${U.crewWho(pod.grade)} · ${pod.code} ${pod.name}</div>
        </div>
      </div>`);
    U.qs('#radarTitle').textContent = `${pod.code} ${pod.name} 精熟度雷達`;
    U.qs('#radarEyebrow').textContent = `RADAR / ${pod.en}`;
  }
  /* 切換列的標籤走 U.crewPod()：菁英艙沒有年級，寫成「EX 7年級」會讓家長以為
   * 自己的孩子還差一年沒上。全部七艙的那顆也不能再寫死「六艙」。 */
  U.qs('#dashSwitch').innerHTML = CURRICULUM.map((x) =>
    `<a href="dashboard.html?g=${x.grade}" class="${x.grade === myGrade ? 'on' : ''}${x.elite ? ' elite' : ''}">${x.code} ${U.crewPod(x.grade)}</a>`).join('')
    + `<a href="dashboard.html?g=all" class="${viewAll ? 'on' : ''}">ALL 全部學習艙</a>`;

  function render() {
    const ov = P.overall(), gst = pod ? P.gradeStat(pod.grade) : null;

    // 本艙作答統計（只算這個年級的模組）
    let at = ov.attempts, co = ov.correct, scope = '全部學習艙';
    if (pod) {
      const ss = pod.topics.map((t) => P.topicStat(t.id));
      at = ss.reduce((a, b) => a + b.attempts, 0);
      co = ss.reduce((a, b) => a + b.correct, 0);
      scope = `${pod.code} ${pod.name}`;
    }
    /* 沒有分母就沒有正確率。印 0% 會被讀成「全錯」，
     * 但實際上是一題都還沒作答 —— 兩種狀況的下一步完全相反。 */
    const acc = at ? Math.round((co / at) * 100) : null;
    /* 這一頁預設只看一個學習艙。艙內還沒作答時整排會是 0，
     * 但學生可能在別的年級練了一堆題，看到「正確率 0%」會以為紀錄不見了。
     * 把別艙的題數一起寫在副標，數字才對得起來。 */
    const 別艙題數 = ov.attempts - at;
    /* 全部學習艙的平均精熟要照模組數加權。原本把七艙的 mastery 直接平均，
     * 可是各艙模組數不一樣（7、8、9 個都有），EX 的 9 個模組被當成
     * 跟 L1 的 7 個一樣重 —— 只練 EX 的人，數字會被灌水約 1.3 倍。
     * 攤平成模組清單再平均，一個模組就是一票。 */
    const 全艙精熟 = (() => {
      const all = CURRICULUM.reduce((a, g) => a.concat(g.topics), []);
      if (!all.length) return 0;
      /* 權重跟 gradeStat() 同一套：未滿 5 題打六折，沒作答算 0。
       * 兩邊算法不一致的話，單艙頁跟全部頁會給出兜不起來的兩個數字。 */
      const sum = all.reduce((a, t) => {
        const s = P.topicStat(t.id);
        return a + (s.attempts >= 5 ? s.mastery : s.attempts ? s.mastery * 0.6 : 0);
      }, 0);
      return Math.round(sum / all.length);
    })();

    U.qs('#topStats').innerHTML = [
      ['RANK', ov.rank.name, `XP ${ov.xp}`],
      ['STARS', gst ? `${gst.stars}<small> / ${gst.maxStars}</small>` : `${ov.stars}<small> / ${ov.maxStars}</small>`, `${scope}星數`],
      ['ACCURACY', acc === null ? '—' : `${acc}<small>%</small>`, `作答 ${at} 題${pod && 別艙題數 > 0 ? `（其他艙另有 ${別艙題數} 題）` : ''}`],
      ['MASTERY', `${gst ? gst.mastery : 全艙精熟}<small>%</small>`, '平均精熟'],
      ['STREAK', `${ov.streak}<small> 天</small>`, '連續練習'],
    ].map(([k, v, zh]) =>
      `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div>
       <div class="k" style="letter-spacing:0;text-transform:none">${zh}</div></div>`).join('');

    U.qs('#rankLadder').innerHTML = U.rankLadder(ov.xp);

    /* 雷達圖 */
    U.qs('#radarGrid').className = pod ? 'radar-grid solo' : 'radar-grid';
    U.qs('#radarGrid').innerHTML = pods.map((g) => {
      const st = P.gradeStat(g.grade);
      const data = g.topics.map((t) => {
        const s = P.topicStat(t.id);
        /* 整個名字傳下去，U.radar() 自己會折行。這裡砍字的話，
         * 「一元一次方程式」在圖上只會剩「一元一次」。 */
        return { label: t.name, value: s.attempts ? s.mastery : 0 };
      });
      return `<div class="radar-card">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px">
          <div><h4>${g.code} ${U.esc(g.name)}</h4><div class="sub">${U.crewPod(g.grade)} · ${g.en}</div></div>
          <div class="mono" style="font-size:18px;font-weight:700;color:${st.mastery >= 60 ? 'var(--red)' : 'var(--txt-dim)'}">${st.mastery}%</div>
        </div>
        ${U.radar(data)}
        <div style="margin-top:10px">${U.segBar(st.stars, st.maxStars)}</div>
        <div class="mono" style="display:flex;justify-content:space-between;font-size:10px;color:var(--txt-dim);margin-top:6px">
          <span>${st.stars}/${st.maxStars}★</span><a href="grade.html?g=${g.grade}" style="color:var(--red)">進入學習艙 →</a>
        </div>
      </div>`;
    }).join('');

    /* 弱項排序 */
    const ids = pod ? pod.topics.map((t) => t.id) : Object.keys(TOPIC_INDEX);
    const ranked = ids.map((id) => ({ id, t: TOPIC_INDEX[id], s: P.topicStat(id) }));
    const 門檻 = 10;
    /* 上榜要有證據，兩道關卡缺一不可。
     * 一、至少 10 題。精熟度是 EWMA（權重 0.22），答錯第一題就掉到 0、
     *     答對一題也才 22 —— 題數還是個位數時，這個數字幾乎只反映最後一兩題的
     *     手氣。拿它排名，榜首會變成「點進去錯一題就離開」的模組，
     *     真正練了三十題卡在 50% 的那個反而被擠出前十。
     * 二、全對的要排除。全對還掛在「待加強」底下，學生只會以為自己哪裡做錯了。
     *     光靠精熟度擋不住：連對 10 題的 EWMA 也才 91%，照樣排得進榜。 */
    const played = ranked
      .filter((x) => x.s.attempts >= 門檻 && x.s.correct < x.s.attempts)
      .sort((a, b) => a.s.mastery - b.s.mastery).slice(0, 10);
    /* 被兩道關卡擋下來的要各自講清楚，否則榜單空白會被讀成「紀錄不見了」 */
    const 題數不足 = ranked.filter((x) => x.s.attempts > 0 && x.s.attempts < 門檻).length;
    const 全對數 = ranked.filter((x) => x.s.attempts >= 門檻 && x.s.correct === x.s.attempts).length;
    const inScope = (id) => !pod || ids.includes(id);
    /* 空狀態只說「還沒有作答紀錄」會誤導：資料可能只是在別的艙。
     * 有別艙紀錄就要講出來，並給一個切到全部學習艙的入口，
     * 不然學生只會覺得自己練的東西不見了。 */
    const 別艙有紀錄 = !!pod && Object.keys(TOPIC_INDEX)
      .some((id) => !inScope(id) && P.topicStat(id).attempts > 0);
    const 看全部 = '<div style="margin-top:10px"><a class="mono" style="font-size:11px;color:var(--red)" href="dashboard.html?g=all">看全部學習艙 →</a></div>';
    U.qs('#weakList').innerHTML = played.length
      ? `<div class="bars">${played.map((x) => `
          <div class="bar-row">
            <a class="nm" href="play.html?t=${x.id}" title="${U.esc(x.t.name)}">${x.t.code} ${U.esc(x.t.name)}</a>
            <div class="meter"><span style="width:${x.s.mastery}%"></span></div>
            <span class="pct">${x.s.mastery}%</span>
          </div>`).join('')}</div>
        <p class="mono muted" style="font-size:11px;letter-spacing:.1em;margin:16px 0 0">點模組名稱可直接開始練習${題數不足 > 0 ? `　·　另有 ${題數不足} 個模組未滿 ${門檻} 題，還排不出名次` : ''}</p>`
      /* 榜單空白有三種原因，講錯一種就等於叫學生做錯事：
       * 全對的那種要叫他往前走，題數不足的要叫他多練幾題，
       * 真的沒紀錄的才是「先完成一組任務」。 */
      : 全對數 > 0 && 題數不足 === 0
        ? `<div class="empty"><span class="mono">ALL CLEAR</span>${pod ? `${pod.code} ${pod.name}` : '目前'}練滿 ${門檻} 題的模組全部都是滿分，沒有待加強的項目。
           <div style="margin-top:14px"><a class="btn btn-primary btn-sm" href="grade.html?g=${pod ? pod.grade : 1}">挑新的模組</a></div></div>`
        : 題數不足 > 0
          ? `<div class="empty"><span class="mono">NOT ENOUGH</span>有 ${題數不足} 個模組練過，但都還沒滿 ${門檻} 題 —— 題數太少時精熟度只反映最後一兩題的手氣，排出來的名次沒有參考價值。每個模組再多做幾題就會出現。
             <div style="margin-top:14px"><a class="btn btn-primary btn-sm" href="grade.html?g=${pod ? pod.grade : 1}">繼續練習</a></div></div>`
          : `<div class="empty"><span class="mono">NO DATA</span>${pod ? `${pod.code} ${pod.name}還沒有作答紀錄，先完成一組任務。` : '還沒有作答紀錄，先去任一個學習艙完成一組任務。'}
             <div style="margin-top:14px"><a class="btn btn-primary btn-sm" href="grade.html?g=${pod ? pod.grade : 1}">前往 ${pod ? pod.code + ' ' + pod.name : 'L1 啟航艙'}</a></div>
             ${別艙有紀錄 ? `<p class="mono" style="font-size:11px;margin:14px 0 0">其他學習艙有紀錄。</p>${看全部}` : ''}</div>`;

    /* 最近紀錄 */
    const log = P.log.filter((l) => inScope(l.topicId));
    const 別艙紀錄數 = P.log.length - log.length;
    U.qs('#logList').innerHTML = log.length
      ? log.slice(0, 8).map((l) => {
        const t = TOPIC_INDEX[l.topicId];
        const d = new Date(l.ts);
        return `<div class="task-item">
          <span class="task-main"><b>${t ? U.esc(t.name) : l.topicId}</b>
            <span>${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} · ${l.correct}/${l.total}</span>
          </span>${U.starStr(l.stars)}</div>`;
      }).join('')
      : `<div class="empty"><span class="mono">EMPTY</span>${pod ? `${pod.code} ${pod.name}尚無任務紀錄` : '尚無任務紀錄'}${別艙紀錄數 > 0 ? `，其他學習艙還有 ${別艙紀錄數} 筆。${看全部}` : ''}</div>`;

    /* 錯題本 */
    const wrong = P.wrong.filter((w) => inScope(w.topicId));
    const 別艙錯題 = P.wrong.length - wrong.length;
    const 顯示上限 = 30;
    /* 錯題本只畫前 30 題。不寫總數的話，第 31 題之後等於人間蒸發，
     * 學生以為清完了，實際上還掛著一堆。 */
    U.qs('#wrongCount').innerHTML = wrong.length
      ? `共 ${wrong.length} 題${wrong.length > 顯示上限 ? `，以下顯示最近 ${顯示上限} 題` : ''}${別艙錯題 > 0 ? `；其他學習艙另有 ${別艙錯題} 題` : ''}`
      : (別艙錯題 > 0 ? `${pod ? pod.code + ' ' + pod.name : ''}沒有錯題；其他學習艙另有 ${別艙錯題} 題` : '目前沒有錯題');
    renderCause(wrong);
    U.qs('#wrongList').innerHTML = wrong.length
      ? `<div class="review-list" style="margin-top:0">${wrong.slice(0, 顯示上限).map((w) => {
        const t = TOPIC_INDEX[w.topicId];
        const c = MathLab.diagnose.of(w);
        return `<div class="review-item">
          <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
            <div style="flex:1;min-width:0">
              <span class="tag">${t ? t.code + ' ' + U.esc(t.name) : w.topicId}</span>
              ${/* 原因標籤跟模組標籤同一行。hard 的那幾種才上紅框 ——
                    推測出來的（觀念、沒讀題）用灰的，免得整本錯題本看起來都在斷言。 */ ''}
              ${c ? `<span class="tag ${c.hard ? 'red' : ''}" title="${U.esc(c.desc)}">${U.esc(c.name)}</span>` : ''}
              <div class="rq" style="margin-top:8px">${w.prompt}</div>
              ${w.yours ? `<div class="ra">你的答案：<b style="color:var(--txt-dim)">${U.esc(w.yours)}</b></div>` : ''}
              <div class="ra">正確答案：<b style="color:var(--red)">${U.esc(w.answer)}</b></div>
              ${w.solution ? `<div class="ra">${w.solution}</div>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0">
              ${/* 原本這裡是「重練」，點下去是整個模組 10 題 —— 錯一題要練十題，
                    所以幾乎沒有人點，錯題本就只是一份看的清單。
                    改成同觀念 3 題，全對才把這一題劃掉（見 progress.js 的每日啟航）。 */ ''}
              <a class="btn btn-sm btn-primary" href="play.html?t=${w.topicId}&fix=${w.ts}">修復 · 3 題</a>
              <button class="btn btn-sm btn-ghost" data-del="${w.ts}">已學會</button>
            </div>
          </div>
        </div>`;
      }).join('')}</div>`
      : `<div class="card bracket empty"><span class="mono">CLEAN</span>${別艙錯題 > 0
        ? `${pod ? pod.code + ' ' + pod.name : '這裡'}沒有錯題，但其他學習艙還有 ${別艙錯題} 題沒清。${看全部}`
        : '錯題本是空的 —— 保持下去。'}</div>`;

    U.qsa('[data-del]').forEach((b) => b.addEventListener('click', () => {
      P.removeWrong(Number(b.dataset.del));
      U.toast('已從錯題本移除');
      render();
    }));
  }

  /* ---- 錯誤原因分析 ----
   * 錯題本回答的是「錯了哪幾題」，可是那份清單沒辦法回答家長真正在問的那一句：
   * 「他到底是不會，還是粗心？」—— 這兩個答案對應的做法完全相反，
   * 一個要回去重講觀念，一個只要練直式對齊。清單上它們長得一模一樣。
   *
   * 所以這一格把錯題按原因重新分堆（規則見 diagnose.js）。刻意不寫百分比而寫題數：
   * 「5 題裡有 3 題」是 60%，但那個 60% 會被當成一個穩定的數字拿去跟上週比，
   * 而它其實是三題。題數寫出來，樣本有多小就看得出來有多小。
   *
   * 建議只在最大宗那一類累積到 3 題以上才給：一兩題湊出來的「主因」是雜訊，
   * 照著它去調整練法，調的是運氣不是問題。 */
  function renderCause(wrong) {
    const box = U.qs('#causeBox');
    if (!wrong.length) { box.innerHTML = ''; return; }
    const rows = MathLab.diagnose.tally(wrong);
    const 最多 = rows[0] ? rows[0].n : 0;
    /* 粗心類（hard：進位、位值、顛倒、差一步）跟觀念類分開加總。
     * 這是整格裡唯一一句家長真的會記住的話，所以要讓它站在最上面。 */
    const 粗心 = rows.filter((r) => r.hard).reduce((s, r) => s + r.n, 0);
    const 主因 = 最多 >= 3 ? rows[0] : null;
    box.innerHTML = `<div class="panel" style="margin-bottom:16px">
      <div class="panel-head"><h3>錯誤原因分析<i class="hh-en">WHY</i></h3><span class="tag red">${wrong.length} 題</span></div>
      <div class="panel-body">
        ${/* 三題以下不講「主要是粗心／主要是觀念」。兩題全是進位失誤就下結論說
              「他只是粗心」，家長會照著這句話把觀念那一塊整個放掉 ——
              而那句話的根據只有兩題。 */ ''}
        <p class="cause-sum">${wrong.length < 3
          ? `錯題只有 ${wrong.length} 題，還看不出模式 —— 下面是這幾題各自的分類，累積多一點再看比例。`
          : 粗心 >= wrong.length - 粗心
            ? `這 ${wrong.length} 題裡有 <b>${粗心} 題</b>看得出是計算或寫法上的失誤，不是觀念不會 —— 這種錯誤練直式、養成回頭核對的習慣就會掉下來。`
            : `這 ${wrong.length} 題裡有 <b>${wrong.length - 粗心} 題</b>看不出特定的計算失誤，比較像觀念還沒建立。先把對應的模組重新練過，再談速度。`}</p>
        <div class="cause-rows">
          ${rows.map((r) => `<div class="cause-row ${r.hard ? 'is-hard' : ''}">
            <span class="cause-name">${U.esc(r.name)}</span>
            <span class="cause-bar"><i style="width:${Math.round((r.n / 最多) * 100)}%"></i></span>
            <span class="cause-n num">${r.n}</span>
          </div>`).join('')}
        </div>
        ${主因 ? `<div class="notice" style="margin-top:14px"><span><b>最常發生的是「${U.esc(主因.name)}」（${主因.n} 題）</b><br>${U.esc(主因.fix)}</span></div>`
          : '<p class="mono muted" style="font-size:11px;letter-spacing:.14em;margin:12px 0 0">錯題還不夠多，先不下結論 —— 累積到同一類 3 題以上才會給建議</p>'}
      </div>
    </div>`;
  }

  /* ---- 本週學習報告 ----
   * 家長問的永遠是「這禮拜到底有沒有在練」，可是這一頁原本只給得出累積總量：
   * 精熟度、總星數、全部錯題 —— 那些數字三個月前練出來的跟昨天練出來的長得一樣，
   * 回答不了「最近」。這張表只看最近兩週，而且一律跟上週對照，因為家長真正在
   * 判斷的是趨勢不是絕對值：正確率 72% 本身沒有好壞，從 61% 變成 72% 才有。
   *
   * 範圍刻意不跟著上面的學習艙切換走，一律統計全部學習艙：孩子在 L5 練了三天、
   * 在資優挑戰練了兩天，家長要的答案是「五天」。切到 L5 看到「三天」會被當成偷懶。
   *
   * 一週從星期一算起（跟分校日會那邊的週期一致），星期日是一週的最後一天。 */
  function 本週一(ts) {
    const x = new Date(ts); x.setHours(0, 0, 0, 0);
    /* getDay() 的星期日是 0。(d + 6) % 7 把它挪成「距離本週一幾天」：
     * 週一 → 0、週二 → 1 …… 週日 → 6。直接用 getDay() 的話，
     * 星期日會被算成下一週的開頭，禮拜天練的題目就跑到下週去了。 */
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  }
  const 週起 = 本週一(Date.now());
  const 週末 = new Date(+週起 + 7 * 864e5);
  const 前週起 = new Date(+週起 - 7 * 864e5);

  function 區間統計(from, to) {
    const rows = P.log.filter((l) => l.ts >= +from && l.ts < +to);
    const total = rows.reduce((a, b) => a + b.total, 0);
    const correct = rows.reduce((a, b) => a + b.correct, 0);
    return {
      rows,
      /* 「練習天數」算的是不同日期的數量，不是任務場次。
       * 同一天連做五場是一天，這才是家長問的那個「練了幾天」。 */
      days: new Set(rows.map((l) => new Date(l.ts).toDateString())).size,
      total,
      correct,
      acc: total ? Math.round((correct / total) * 100) : null,
    };
  }

  function 畫本週報告() {
    const 本 = 區間統計(週起, 週末);
    const 前 = 區間統計(前週起, 週起);
    const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
    const 期間 = `${md(週起)} – ${md(new Date(+週末 - 864e5))}`;

    /* 任務紀錄只留最近 80 場（progress.js）。一週練超過 40 場的話，
     * 上週的紀錄會被本週擠掉，這時「上週 0 題」是假的，不能拿來算進步。
     * 用最舊那筆的時間判斷：它如果晚於上週一，表示上週已經被截掉了。 */
    const 最舊 = P.log.length ? P.log[P.log.length - 1].ts : 0;
    const 上週被截掉 = P.log.length >= 80 && 最舊 > +前週起;

    /* 變化欄。沒有上週資料就印「—」，不要印「+100%」——
     * 那會被讀成「進步一倍」，實際上只是上週沒資料。 */
    function 變化(now, prev, unit) {
      if (prev === null || prev === undefined || 上週被截掉) return '<span class="wk-flat">—</span>';
      const d = now - prev;
      if (d === 0) return '<span class="wk-flat">持平</span>';
      return `<span class="${d > 0 ? 'wk-up' : 'wk-down'}">${d > 0 ? '▲ +' : '▼ '}${d}${unit}</span>`;
    }

    /* 優勢／待加強只看這一週練過的模組，而且至少 10 題才排。
     * 題數太少時正確率跳動極大：練 3 題錯 1 題就是 67%，會被寫成「待加強」，
     * 但那其實什麼都沒說。門檻跟上面「最需要加強的模組」同一個，不要兩套。 */
    const 分組 = {};
    本.rows.forEach((l) => {
      const o = 分組[l.topicId] || (分組[l.topicId] = { t: 0, c: 0 });
      o.t += l.total; o.c += l.correct;
    });
    const 排 = Object.keys(分組).filter((id) => 分組[id].t >= 10).map((id) => {
      const t = TOPIC_INDEX[id];
      return { id, name: t ? t.name : id, acc: Math.round((分組[id].c / 分組[id].t) * 100), t: 分組[id].t };
    });
    const 優勢 = 排.filter((x) => x.acc >= 80).sort((a, b) => b.acc - a.acc).slice(0, 2);
    const 待加強 = 排.filter((x) => x.acc < 70).sort((a, b) => a.acc - b.acc).slice(0, 2);
    /* 練了但不到 10 題的也要交代，不然家長看到兩欄都空白會以為系統壞了 */
    const 題數不足 = Object.keys(分組).length - 排.length;

    const 名單 = (list) => list.map((x) =>
      `<a href="play.html?t=${x.id}">${U.esc(x.name)} <b>${x.acc}%</b></a>`).join('');

    /* 建議只給一句，而且必須是「下週可以做的一件事」。
     * 列三點等於沒有重點，家長看完不會知道先做哪一個。 */
    const 建議 = (() => {
      if (待加強.length) return `下週先把「${U.esc(待加強[0].name)}」再練 2 到 3 組，目標拉到 8 成。這一週它只有 ${待加強[0].acc}%。`;
      if (本.days < 2) return '下週試著練到 2 天。一次 10 題大約 5 分鐘，分兩天做比一次做完有效。';
      if (優勢.length) return `「${U.esc(優勢[0].name)}」已經穩了，下週可以往同一艙還沒開的模組走，或者挑戰資優題。`;
      return '保持現在的節奏，每週練 2 到 3 天，數字會自己往上走。';
    })();

    const 空 = `<div class="panel">
      <div class="panel-head"><h3>本週學習報告</h3><span class="tag red">${期間}</span></div>
      <div class="panel-body">
        <div class="empty"><span class="mono">NO DATA</span>這一週（${md(週起)} 起）還沒有任何練習紀錄。${前.days ? `上週練了 ${前.days} 天、${前.total} 題。` : ''}
          <div style="margin-top:14px"><a class="btn btn-primary btn-sm" href="grade.html?g=${pod ? pod.grade : (P.getGrade() || 1)}">現在去練一組</a></div>
        </div>
      </div>
    </div>`;

    U.qs('#weekReport').innerHTML = 本.rows.length ? `<div class="panel">
      <div class="panel-head"><h3>本週學習報告</h3><span class="tag red">${期間}</span></div>
      <div class="panel-body flush">
        <table class="wk-table">
          <thead><tr><th>項目</th><th>本週</th><th>上週</th><th>變化</th></tr></thead>
          <tbody>
            <tr><th>練習天數</th><td class="num">${本.days}<small> 天</small></td><td class="num dim">${前.days}<small> 天</small></td><td>${變化(本.days, 前.days, ' 天')}</td></tr>
            <tr><th>完成題數</th><td class="num">${本.total}<small> 題</small></td><td class="num dim">${前.total}<small> 題</small></td><td>${變化(本.total, 前.total, ' 題')}</td></tr>
            <tr><th>正確率</th><td class="num">${本.acc}<small>%</small></td><td class="num dim">${前.acc === null ? '—' : `${前.acc}<small>%</small>`}</td><td>${變化(本.acc, 前.acc, '%')}</td></tr>
          </tbody>
        </table>
        <div class="wk-cols">
          <div><div class="wk-k">本週優勢</div>${優勢.length ? `<div class="wk-list is-good">${名單(優勢)}</div>` : '<p class="wk-none">這一週還沒有練滿 10 題又達到 8 成的模組。</p>'}</div>
          <div><div class="wk-k">待加強</div>${待加強.length ? `<div class="wk-list is-bad">${名單(待加強)}</div>` : '<p class="wk-none">這一週練滿 10 題的模組都在 7 成以上，沒有明顯弱項。</p>'}</div>
        </div>
        <p class="wk-advice"><b>下週建議</b>${建議}</p>
        <p class="wk-note mono">統計全部學習艙，一週從星期一算起${題數不足 > 0 ? `　·　另有 ${題數不足} 個模組本週未滿 10 題，題數太少排不出高低` : ''}${上週被截掉 ? '　·　紀錄只保留最近 80 場任務，上週的已被擠掉，所以不列變化' : ''}</p>
      </div>
    </div>` : 空;
  }
  畫本週報告();

  /* 成績圖。先讓學生看過再送出 —— 這張是要傳給家長的，
   * 直接跳系統分享面板的話，誰也不知道圖上寫了什麼。 */
  U.qs('#shareBtn').addEventListener('click', () => {
    const cv = MathLab.share.draw(pod ? pod.grade : null);
    const box = document.createElement('div');
    box.className = 'share-modal';
    box.innerHTML = `<div class="share-sheet">
      <div class="share-head"><b>成績圖預覽</b><button class="btn btn-ghost btn-sm" data-close>關閉</button></div>
      <div class="share-pic"></div>
      <div class="share-act">
        <button class="btn btn-primary" data-go>傳給家長</button>
        <span class="mono">手機會打開系統分享面板，可直接選 LINE；電腦則下載圖檔。</span>
      </div>
    </div>`;
    cv.style.cssText = 'width:100%;height:auto;display:block;border-radius:4px';
    cv.setAttribute('role', 'img');
    cv.setAttribute('aria-label', '學習成績圖');
    box.querySelector('.share-pic').appendChild(cv);
    document.body.appendChild(box);
    const close = () => box.remove();
    box.addEventListener('click', (e) => { if (e.target === box || e.target.hasAttribute('data-close')) close(); });
    box.querySelector('[data-go]').addEventListener('click', async (e) => {
      e.target.disabled = true;
      const r = await MathLab.share.share(pod ? pod.grade : null);
      e.target.disabled = false;
      /* 取消分享不關視窗，不然學生會以為自己把圖弄不見了 */
      if (r.ok) close();
    });
  });

  U.qs('#resetBtn').addEventListener('click', () => {
    if (confirm('確定要清除這台裝置上的全部學習進度嗎？此動作無法復原。')) {
      P.resetAll();
      U.toast('進度已清除');
      /* 整頁重載：主控列的名字、階級、年級都是進頁時畫好的，
       * 只重跑 render() 會留下一堆清不掉的舊數字 */
      setTimeout(() => location.reload(), 900);
    }
  });

  render();
})();
