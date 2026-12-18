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
  const asked = /^[1-6]$/.test(String(raw || '').trim()) ? Number(raw) : null;
  const g = asked || P.getGrade() || 1;
  const pod = CURRICULUM.find((x) => x.grade === g) || CURRICULUM[0];
  if (asked) P.setGrade(pod.grade);
  const st = P.gradeStat(pod.grade);

  const rk = U.crewRank(pod.grade);
  document.title = `${pod.grade}年級 ${pod.name} — 逗點 AI 數學實驗室`;
  U.qs('#gradeEyebrow').textContent = `POD ${pod.code} / ${pod.en} · ${rk.en}`;
  U.qs('#gradeTitle').innerHTML = `${pod.grade}年級　${U.esc(pod.name)}`;
  U.qs('#gradeEyebrow').insertAdjacentHTML('beforebegin', `
    <div class="grade-crew">
      ${U.mascot({ size: 84, badge: pod.grade, rank: pod.grade, suit: U.crewSuit(pod.grade), title: `${pod.grade} 年級太空人` })}
      <div>
        <div class="gc-rank">${'●'.repeat(pod.grade)}　${rk.name}</div>
        <div class="gc-sub mono">${pod.grade} 年級太空人 · 階級 ${pod.grade} / 6</div>
      </div>
    </div>`);
  U.qs('#gradeDesc').textContent = pod.desc;
  U.qs('#podCode').textContent = pod.code;

  U.qs('#gradeSwitch').innerHTML = CURRICULUM.map((x) =>
    `<a href="grade.html?g=${x.grade}" class="${x.grade === pod.grade ? 'on' : ''}">${x.code} ${x.grade}年級</a>`).join('')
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
      <rect class="vp-rim-in" x="14" y="14" width="${W - 28}" height="${H - 28}" rx="42"/>
      ${[[32, 18], [136, 11], [240, 18], [32, 100], [136, 107], [240, 100]]
        .map(([x, y]) => `<circle class="vp-bolt" cx="${x}" cy="${y}" r="1.9"/>`).join('')}
    </svg></div>`;
  }

  U.qs('#podStat').innerHTML = `
    ${viewport(pod.grade)}
    <div style="display:flex;align-items:baseline;gap:8px">
      <span style="font-size:34px;font-weight:850;color:var(--txt-hi)" class="num">${st.stars}</span>
      <span class="mono muted" style="font-size:12px">/ ${st.maxStars} ★</span>
    </div>
    <div style="margin:10px 0 14px">${U.segBar(st.stars, st.maxStars)}</div>
    <div class="mono" style="display:flex;justify-content:space-between;font-size:11px;color:var(--txt-dim);letter-spacing:.1em">
      <span>模組 ${st.attempted}/${st.total} 已開啟</span><span>平均精熟 ${st.mastery}%</span>
    </div>`;

  function masteryLabel(s) {
    if (!s.attempts) return { t: '未開啟', c: 'var(--txt-dim)' };
    if (s.mastery >= 85) return { t: '精熟', c: 'var(--red)' };
    if (s.mastery >= 60) return { t: '穩定', c: 'var(--txt)' };
    return { t: '待加強', c: 'var(--txt-hi)' };
  }

  U.qs('#topicList').innerHTML = pod.topics.map((t, i) => {
    const s = P.topicStat(t.id);
    const ml = masteryLabel(s);
    return `<div class="topic-row">
      <span class="topic-idx">${String(i + 1).padStart(2, '0')}</span>
      <div>
        <h3 class="topic-name">${U.esc(t.name)}　<span class="tag">${U.esc(t.tag)}</span></h3>
        <p class="topic-desc">${U.esc(t.desc)}</p>
      </div>
      <div class="topic-metrics">
        <div class="line"><span>MASTERY</span><span style="color:${ml.c}">${s.attempts ? s.mastery + '% · ' + ml.t : ml.t}</span></div>
        <div class="meter"><span style="width:${s.attempts ? s.mastery : 0}%"></span></div>
        <div class="line"><span>作答 ${s.attempts} 題</span><span>${U.starStr(s.stars || 0)}</span></div>
      </div>
      <div class="topic-act">
        <a class="btn btn-sm ${s.attempts ? 'btn-ghost' : 'btn-primary'}" href="play.html?t=${t.id}">${s.attempts ? '再挑戰' : '開始任務'}</a>
      </div>
    </div>`;
  }).join('');

  /* ---- 今日任務 ---- */
  const TOPIC_INDEX = MathLab.TOPIC_INDEX;
  const daily = P.dailyMission();
  U.qs('#dailyTag').textContent = `DAILY · ${daily.done.length}/${daily.topics.length} 完成`;
  U.qs('#dailyList').innerHTML = daily.topics.map((id, i) => {
    const t = TOPIC_INDEX[id];
    const done = daily.done.includes(id);
    const s = P.topicStat(id);
    return `<div class="task-item ${done ? 'done' : ''}">
      <span class="task-no">${done ? '✓' : i + 1}</span>
      <span class="task-main">
        <b>${U.esc(t.name)}</b>
        <span>${t.code} · ${t.grade ? t.grade + '年級' : '資優挑戰'} · ${U.esc(t.tag)}　精熟度 ${s.attempts ? s.mastery : 0}%</span>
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
      ${ov.rank.name}　·　${pod.grade} 年級${U.crewRank(pod.grade).name}</div>
    <div class="meter"><span style="width:${Math.round(ov.rankProgress * 100)}%"></span></div>
    <div class="mono" style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--txt-dim);margin-top:6px">
      <span>XP ${ov.xp}</span><span>${ov.next ? `下一階 ${ov.next.min}` : 'MAX'}</span>
    </div>
    ${U.rankLadder(ov.xp, true)}`;
  U.qs('#renameBtn').addEventListener('click', () => {
    const n = prompt('輸入你的研究員代號（最多 12 字）', ov.name);
    if (n !== null) { P.setName(n); location.reload(); }
  });

  U.qs('#statRow').innerHTML = [
    ['TOTAL STARS', `${ov.stars}<small> / ${ov.maxStars}</small>`, '累積星數'],
    ['ACCURACY', `${ov.accuracy}<small>%</small>`, '總正確率'],
    ['CHIPS', String(ov.chips), '運算晶片'],
    ['STREAK', `${ov.streak}<small> 天</small>`, '連續練習'],
  ].map(([k, v, zh]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div><div class="k" style="letter-spacing:0;text-transform:none">${zh}</div></div>`).join('');

  /* AI 推薦：本艙內精熟度最低 / 未開啟的模組 */
  U.qs('#autoPick').addEventListener('click', () => {
    const ranked = pod.topics.map((t) => {
      const s = P.topicStat(t.id);
      return { id: t.id, name: t.name, score: (s.attempts === 0 ? 120 : 0) + (100 - s.mastery) + (3 - (s.stars || 0)) * 12 };
    }).sort((a, b) => b.score - a.score);
    U.toast(`推薦：${ranked[0].name}`);
    setTimeout(() => { location.href = `play.html?t=${ranked[0].id}`; }, 600);
  });
})();
