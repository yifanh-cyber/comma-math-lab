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
    U.qs('#wrongList').innerHTML = wrong.length
      ? `<div class="review-list" style="margin-top:0">${wrong.slice(0, 顯示上限).map((w) => {
        const t = TOPIC_INDEX[w.topicId];
        return `<div class="review-item">
          <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
            <div style="flex:1;min-width:0">
              <span class="tag">${t ? t.code + ' ' + U.esc(t.name) : w.topicId}</span>
              <div class="rq" style="margin-top:8px">${w.prompt}</div>
              ${w.yours ? `<div class="ra">你的答案：<b style="color:var(--txt-dim)">${U.esc(w.yours)}</b></div>` : ''}
              <div class="ra">正確答案：<b style="color:var(--red)">${U.esc(w.answer)}</b></div>
              ${w.solution ? `<div class="ra">${w.solution}</div>` : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0">
              <a class="btn btn-sm btn-primary" href="play.html?t=${w.topicId}">重練</a>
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
