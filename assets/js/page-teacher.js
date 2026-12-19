/* 派作業頁 — 產生作業連結與 QR Code */
(function () {
  'use strict';
  const { CURRICULUM, CHALLENGES, TOPIC_INDEX } = MathLab;
  const U = MathLab.ui;

  U.renderConsole('teacher');
  U.renderFoot();

  /* 網址基底從目前頁面推回去，不要寫死 GitHub Pages 的網址：
   * 老師在本機或內網試的時候，寫死的那串會指到線上版，
   * 他改了什麼都看不到。 */
  const BASE = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');

  const GRADES = CURRICULUM.map((g) => ({ key: String(g.grade), label: g.elite ? '菁英艙' : `${g.grade}年級`, topics: g.topics }))
    .concat([{ key: 'x', label: '資優挑戰', topics: CHALLENGES }]);
  const NS = [5, 10, 15, 20];
  const MODES = [
    { key: '', label: '一般練習', desc: '有提示、有詳解，不計時。想讓學生弄懂觀念就選這個。' },
    { key: 'timed', label: '限時挑戰', desc: '不給提示，總時限是每題 20 秒（一二年級 30 秒），時間到當場結算，會記個人最佳。適合當複習或小考前的計時練習。' },
  ];

  const S = { grade: String(MathLab.progress.getGrade() || 1), topic: '', n: 10, mode: '', name: '' };

  const chips = (host, list, cur, onPick) => {
    host.innerHTML = list.map((x) => `<button type="button" class="hw-chip${x.key === cur ? ' on' : ''}"
      data-k="${U.esc(x.key)}" aria-pressed="${x.key === cur}">${U.esc(x.label)}</button>`).join('');
    U.qsa('.hw-chip', host).forEach((b) => b.addEventListener('click', () => onPick(b.dataset.k)));
  };

  function topicsOf(key) {
    return (GRADES.find((g) => g.key === key) || GRADES[0]).topics;
  }

  function renderTopics() {
    const list = topicsOf(S.grade);
    if (!list.some((t) => t.id === S.topic)) S.topic = list[0].id;
    /* 前面掛編號而不是 code：CURRICULUM 原始的主題物件上根本沒有 code
     * （那是 TOPIC_INDEX 併進去的艙別代號，同一個年級還全部一樣），
     * 直接讀會變成「undefined　數與數列」。編號對老師也比較好用，
     * 口頭交代「做第 3 個模組」就講得清楚。 */
    U.qs('#hwTopic').innerHTML = list.map((t, i) =>
      `<option value="${U.esc(t.id)}"${t.id === S.topic ? ' selected' : ''}>${String(i + 1).padStart(2, '0')}　${U.esc(t.name)}</option>`).join('');
    const t = TOPIC_INDEX[S.topic];
    U.qs('#hwTopicDesc').textContent = t ? t.desc : '';
  }

  /** 組出作業連結。沒填的欄位就不要放進網址 ——
   *  ?n=10&m= 這種空參數看起來像壞掉，老師貼出去也不敢用。 */
  function url() {
    const p = new URLSearchParams();
    p.set('t', S.topic);
    if (S.n !== 10) p.set('n', String(S.n));
    if (S.mode) p.set('m', S.mode);
    if (S.name.trim()) p.set('hw', S.name.trim().slice(0, 20));
    return `${BASE}play.html?${p.toString()}`;
  }

  function render() {
    const u = url();
    U.qs('#hwUrl').value = u;
    U.qs('#hwOpen').href = u;
    const t = TOPIC_INDEX[S.topic];
    try {
      U.qs('#hwQr').innerHTML = MathLab.qr.svg(u, { px: 252, label: `作業 QR Code：${t ? t.name : ''}` });
      U.qs('#hwNote').textContent = `掃進去會是「${t ? t.name : ''}」${S.n} 題${S.mode === 'timed' ? '（限時）' : ''}。`;
    } catch (e) {
      /* 班級名稱塞太長才會走到這裡。寧可明講，也不要畫一張掃不出來的圖。 */
      U.qs('#hwQr').innerHTML = `<p class="hw-hint" style="padding:30px 10px">QR Code 產生失敗：${U.esc(e.message)}<br>把班級名稱縮短一點再試。</p>`;
      U.qs('#hwNote').textContent = '';
    }
  }

  /* 每組 chip 被點了就整組重畫一次（要更新 on 與 aria-pressed），
   * 所以重畫函式得叫得到自己，不能寫成匿名的 callback。 */
  function paintGrades() {
    chips(U.qs('#hwGrade'), GRADES, S.grade, (k) => { S.grade = k; paintGrades(); renderTopics(); render(); });
  }
  function paintNs() {
    chips(U.qs('#hwN'), NS.map((n) => ({ key: String(n), label: `${n} 題` })), String(S.n),
      (k) => { S.n = Number(k); paintNs(); render(); });
  }
  function paintModes() {
    chips(U.qs('#hwMode'), MODES, S.mode, (k) => { S.mode = k; paintModes(); render(); });
    U.qs('#hwModeDesc').textContent = (MODES.find((m) => m.key === S.mode) || MODES[0]).desc;
  }
  paintGrades(); paintNs(); paintModes();
  renderTopics();

  U.qs('#hwTopic').addEventListener('change', (e) => {
    S.topic = e.target.value;
    const t = TOPIC_INDEX[S.topic];
    U.qs('#hwTopicDesc').textContent = t ? t.desc : '';
    render();
  });
  U.qs('#hwName').addEventListener('input', (e) => { S.name = e.target.value; render(); });

  U.qs('#hwCopy').addEventListener('click', async () => {
    const u = url();
    try {
      await navigator.clipboard.writeText(u);
      U.toast('連結已複製');
    } catch (e) {
      /* http 以外的來源、或使用者擋了剪貼簿權限時 clipboard 會丟錯。
       * 退回「幫他選起來」，至少 Ctrl+C 按得到。 */
      const el = U.qs('#hwUrl');
      el.focus(); el.select();
      U.toast('請按 Ctrl/⌘ + C 複製');
    }
  });

  U.qs('#hwPrint').addEventListener('click', () => {
    /* 列印用的版面另外開一個視窗，不要直接 print 這一頁：
     * 深色背景印出來會吃掉半罐碳粉，QR Code 也會變成灰底掃不到。 */
    const t = TOPIC_INDEX[S.topic];
    const u = url();
    let qrHtml;
    try { qrHtml = MathLab.qr.svg(u, { px: 300, label: '作業 QR Code' }); }
    catch (e) { U.toast('QR Code 太長，請縮短班級名稱'); return; }
    const w = window.open('', '_blank');
    if (!w) { U.toast('瀏覽器擋住了新視窗，請允許彈出視窗'); return; }
    w.document.write(`<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8">
      <title>作業單 — ${U.esc(t ? t.name : '')}</title>
      <style>
        body { font-family: -apple-system, "PingFang TC", "Microsoft JhengHei", sans-serif;
          color: #111; margin: 0; padding: 40px; }
        .sheet { max-width: 640px; margin: 0 auto; text-align: center; }
        h1 { font-size: 26px; margin: 0 0 4px; }
        .sub { color: #555; font-size: 14px; margin: 0 0 24px; }
        .hwname { display: inline-block; border: 2px solid #e63946; color: #e63946;
          padding: 5px 14px; border-radius: 4px; font-weight: 700; margin-bottom: 18px; }
        .u { font-family: ui-monospace, Menlo, monospace; font-size: 12px; word-break: break-all;
          background: #f2f2f2; padding: 10px; border-radius: 4px; margin-top: 18px; }
        .note { font-size: 13px; color: #444; text-align: left; margin-top: 22px; line-height: 1.8; }
        .sign { margin-top: 30px; font-size: 13px; color: #555; }
        .sign span { display: inline-block; border-bottom: 1px solid #999; width: 150px; margin-left: 6px; }
      </style></head><body><div class="sheet">
      ${S.name.trim() ? `<div class="hwname">${U.esc(S.name.trim())}</div><br>` : ''}
      <h1>${U.esc(t ? t.name : '')}</h1>
      ${/* 艙別一律走 U.crewPod()：菁英艙的 grade 是 7，直接印成「7年級」的話，
           作業單發下去就變成學校裡不存在的年級，家長會以為拿錯別人的單子。 */ ''}
      <p class="sub">逗點 AI 數學未來實驗室　·　${U.esc(t && t.grade ? U.crewPod(t.grade) : '資優挑戰')}　·　${S.n} 題${S.mode === 'timed' ? '　·　限時挑戰' : ''}</p>
      ${qrHtml}
      <div class="u">${U.esc(u)}</div>
      <div class="note">
        用手機相機對著上面的 QR Code 掃，或直接輸入網址。<br>
        題目是即時生成的，每個人拿到的數字都不一樣。<br>
        做完畫面會出現成績，請把成績截圖或用「分享成績圖」傳給老師。
      </div>
      <div class="sign">姓名<span></span>　完成日期<span></span></div>
      </div><script>window.onload=function(){window.print()}<\/script></body></html>`);
    w.document.close();
  });

  render();
})();
