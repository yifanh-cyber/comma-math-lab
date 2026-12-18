/* 標本艙 — 晶片的出口：收藏品與補簽卡 */
(function () {
  'use strict';
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('collect');
  U.renderFoot();

  const RED = '#e63946';
  const ION = '#6fe3ff';

  /* 每件標本一張小圖。沒換到之前只畫輪廓（CSS 把整塊灰掉），
   * 看得到形狀才會想去換；整格空白的話誰也不知道裡面是什麼。 */
  const ART = {
    'c-comet': `<circle cx="42" cy="22" r="9" fill="${ION}"/>
      <path d="M35 29 L8 56 M39 31 L18 58 M31 25 L6 44" stroke="${ION}" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>
      <circle cx="42" cy="22" r="4" fill="#fff"/>`,
    'c-rover': `<rect x="12" y="24" width="40" height="16" rx="3" fill="#e6e6e6"/>
      <rect x="26" y="14" width="13" height="10" rx="2" fill="${RED}"/>
      <path d="M32 14 L32 7" stroke="${ION}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="32" cy="6" r="2.4" fill="${ION}"/>
      ${[18, 32, 46].map((x) => `<circle cx="${x}" cy="45" r="6" fill="none" stroke="#e6e6e6" stroke-width="2.6"/>`).join('')}`,
    'c-moon': `<path d="M12 40 Q20 16 34 14 Q50 12 54 28 Q56 42 40 48 Q22 52 12 40Z" fill="#cfd4de"/>
      <circle cx="26" cy="30" r="4.5" fill="#9aa2b1"/><circle cx="40" cy="36" r="3" fill="#9aa2b1"/>
      <circle cx="42" cy="22" r="2.2" fill="#9aa2b1"/>`,
    'c-ring': `<ellipse cx="32" cy="32" rx="26" ry="9" fill="none" stroke="${ION}" stroke-width="3" transform="rotate(-18 32 32)"/>
      <ellipse cx="32" cy="32" rx="19" ry="6" fill="none" stroke="#e6e6e6" stroke-width="2" transform="rotate(-18 32 32)"/>
      <circle cx="32" cy="32" r="8" fill="${RED}"/>`,
    'c-seed': `<path d="M32 50 Q18 38 20 24 Q32 20 38 30 Q42 40 32 50Z" fill="#7fd4a0"/>
      <path d="M32 50 Q46 40 46 26 Q34 26 32 38Z" fill="#5bb682"/>
      <path d="M32 52 L32 34" stroke="#e6e6e6" stroke-width="2" stroke-linecap="round"/>`,
    'c-suit': `<path d="M14 32 a18 18 0 0 1 36 0 v6 a18 14 0 0 1 -36 0Z" fill="#e6e6e6"/>
      <path d="M19 31 a13 13 0 0 1 26 0 v5 a13 10 0 0 1 -26 0Z" fill="#f0c04a"/>
      <path d="M22 26 q6 -5 14 -4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>
      <rect x="22" y="46" width="20" height="5" rx="2" fill="#cfd4de"/>`,
    'c-tele': `<rect x="10" y="26" width="36" height="11" rx="3" fill="#e6e6e6" transform="rotate(-20 28 31)"/>
      <rect x="42" y="18" width="10" height="15" rx="2" fill="${RED}" transform="rotate(-20 47 25)"/>
      <path d="M22 40 L30 52 M38 34 L30 52" stroke="#cfd4de" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M22 54 h16" stroke="#cfd4de" stroke-width="2.6" stroke-linecap="round"/>`,
    'c-core': `<polygon points="32,8 50,20 50,44 32,56 14,44 14,20" fill="none" stroke="${ION}" stroke-width="2.4"/>
      <polygon points="32,18 42,24 42,40 32,46 22,40 22,24" fill="${RED}" opacity=".85"/>
      <circle cx="32" cy="32" r="5" fill="#fff"/>
      <path d="M32 8 L32 18 M50 20 L42 24 M50 44 L42 40 M32 56 L32 46 M14 44 L22 40 M14 20 L22 24"
        stroke="${ION}" stroke-width="1.6" opacity=".6"/>`,
  };

  const icon = (id) => `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">${ART[id] || ''}</svg>`;

  function render() {
    const ov = P.overall();
    const owned = ov.owned;
    const 全部 = P.COLLECT;

    U.qs('#colStats').innerHTML = [
      ['CHIPS', String(ov.chips), '手上的晶片'],
      ['SPECIMENS', `${owned.length}<small> / ${全部.length}</small>`, '已收藏'],
      ['MAKEUP', `${ov.makeup}<small> / ${P.MAKEUP.max}</small>`, '補簽卡'],
      ['STREAK', `${ov.streak}<small> 天</small>`, '連續練習'],
    ].map(([k, v, zh]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div>
      <div class="k" style="letter-spacing:0;text-transform:none">${zh}</div></div>`).join('');

    /* ---- 補簽卡 ---- */
    const fix = P.repairable();
    U.qs('#streakCard').innerHTML = `
      <p class="eyebrow">STREAK SHIELD / 補簽卡</p>
      <p class="col-say">連續練習斷掉就要從 1 重新算。<b>補簽卡只能補「昨天漏掉的那一天」</b>，
        而且一次只補一張 —— 空了兩天以上就真的接不回來了，這個數字才有意義。</p>
      <div class="col-shield">
        <div>
          <div class="cs-num num">${ov.makeup}<small> / ${P.MAKEUP.max} 張</small></div>
          <div class="mono cs-k">手上的補簽卡</div>
        </div>
        <button class="btn btn-ghost" id="buyMakeup" type="button">用 ${P.MAKEUP.cost} 片晶片換一張</button>
        ${fix
          ? `<button class="btn btn-primary" id="useMakeup" type="button">把 ${fix.days} 天的紀錄接回來</button>`
          : '<span class="mono cs-k">目前沒有可以補的斷點</span>'}
      </div>
      ${fix ? `<p class="col-say" style="color:var(--red)">
        偵測到昨天沒有練習，${fix.days} 天的紀錄正在斷點上。補完之後<b>今天還是要練一次</b>才會接上去。</p>` : ''}`;

    const bm = U.qs('#buyMakeup');
    bm.disabled = ov.makeup >= P.MAKEUP.max || ov.chips < P.MAKEUP.cost;
    bm.addEventListener('click', () => {
      const r = P.buyMakeup();
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('star');
      U.toast(`換到補簽卡，現在有 ${r.left} 張`);
      render();
    });
    const um = U.qs('#useMakeup');
    if (um) um.addEventListener('click', () => {
      const r = P.useMakeup();
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('done');
      U.toast(`已接回 ${r.days} 天，今天再練一次就會繼續往上加`);
      render();
    });

    /* ---- 標本清單 ---- */
    U.qs('#colCount').textContent = `${owned.length}/${全部.length}　共 ${全部.reduce((a, b) => a + b.cost, 0)} 片晶片`;
    U.qs('#colGrid').innerHTML = 全部.map((c) => {
      const 有 = owned.includes(c.id);
      const 買得起 = ov.chips >= c.cost;
      return `<div class="col-card${有 ? ' owned' : ''}">
        <div class="col-art">${icon(c.id)}</div>
        <h3 class="col-name">${U.esc(c.name)}</h3>
        <p class="col-desc">${U.esc(c.zh)}</p>
        ${有
          ? '<span class="col-got mono">已收藏</span>'
          : `<button class="btn btn-sm ${買得起 ? 'btn-primary' : 'btn-ghost'}" data-buy="${c.id}" type="button"
              ${買得起 ? '' : 'disabled'}>${買得起 ? `換（${c.cost} 片）` : `還差 ${c.cost - ov.chips} 片`}</button>`}
      </div>`;
    }).join('');

    U.qsa('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const r = P.buy(b.dataset.buy);
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('star');
      U.toast(`${r.item.name} 已放進標本艙`);
      render();
    }));
  }

  render();
})();
