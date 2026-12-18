/* 逗點 AI 數學未來實驗室 — 家長分享成績圖
 * 在 canvas 上畫一張 1080×1350 的 PNG，手機用系統分享面板丟 LINE，
 * 電腦則下載圖檔。站是純靜態的，沒有後端可以存「家長點進來的頁面」，
 * 所以分享的是圖，不是連結。 */
(function (global) {
  'use strict';
  const ML = global.MathLab;

  const W = 1080, H = 1350;
  const RED = '#e63946';
  const ION = '#6fe3ff';
  const DIM = '#6d7693';
  const SANS = '-apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  const MONO = 'ui-monospace, "SF Mono", Menlo, monospace';

  const f = (w, size, family) => `${w} ${size}px ${family || SANS}`;

  /** 成就全部從既有統計推出來，不另外存狀態，
   *  不然清除進度／換裝置會出現「有成就但沒資料」的矛盾。 */
  function achievements(ov, topics) {
    const full = topics.filter((t) => ML.progress.topicStat(t.id).stars >= 3).length;
    const played = topics.filter((t) => ML.progress.topicStat(t.id).attempts > 0).length;
    const list = [];
    if (ov.streak >= 3) list.push(`連續練習 ${ov.streak} 天`);
    if (full > 0) list.push(`${full} 個模組拿到滿星`);
    if (played >= 3) list.push(`挑戰過 ${played} 個模組`);
    if (ov.accuracy >= 80 && ov.attempts >= 20) list.push(`正確率 ${ov.accuracy}%`);
    if (ov.attempts >= 100) list.push(`累計作答 ${ov.attempts} 題`);
    if (!list.length) list.push('已經踏出第一步');
    return list.slice(0, 3);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function bg(ctx) {
    ctx.fillStyle = '#04050c';
    ctx.fillRect(0, 0, W, H);
    const neb = [
      [W * 0.78, -60, 620, 'rgba(230,57,70,0.26)'],
      [W * 0.06, 90, 560, 'rgba(72,58,170,0.3)'],
      [W * 0.5, H + 80, 700, 'rgba(111,227,255,0.12)'],
    ];
    for (const [x, y, r, c] of neb) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    /* 星點用固定亂數種子，同一張卡每次畫出來要一樣，
     * 不然學生連按兩次分享會拿到兩張不同的圖，看起來像壞掉。 */
    let seed = 20261218;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (let i = 0; i < 160; i++) {
      const a = rnd() * 0.5 + 0.08;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, rnd() * 1.7 + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    roundRect(ctx, 40, 40, W - 80, H - 80, 6);
    ctx.stroke();
  }

  function radar(ctx, cx, cy, r, data) {
    const n = data.length;
    const pt = (i, frac) => {
      const a = (Math.PI * 2 * i) / n - Math.PI / 2;
      return [cx + Math.cos(a) * r * frac, cy + Math.sin(a) * r * frac];
    };
    const poly = (frac) => {
      ctx.beginPath();
      data.forEach((_, i) => {
        const [x, y] = pt(i, frac);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.closePath();
    };
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    [0.25, 0.5, 0.75, 1].forEach((fr) => { poly(fr); ctx.stroke(); });
    data.forEach((_, i) => {
      ctx.beginPath(); ctx.moveTo(cx, cy);
      const [x, y] = pt(i, 1); ctx.lineTo(x, y); ctx.stroke();
    });

    /* 值為 0 的軸也要有一點點長度，不然整張圖縮成一個點，
     * 家長會以為圖沒畫出來。 */
    const pts = data.map((d, i) => pt(i, Math.max(0.04, d.value / 100)));
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.fillStyle = 'rgba(230,57,70,0.3)';
    ctx.fill();
    ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = RED;
    pts.forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill(); });

    ctx.font = f(600, 23);
    data.forEach((d, i) => {
      const [x, y] = pt(i, 1.2);
      const dx = x - cx;
      ctx.textAlign = Math.abs(dx) < r * 0.14 ? 'center' : dx > 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = d.value > 0 ? '#ffffff' : DIM;
      ctx.fillText(d.label, x + (ctx.textAlign === 'left' ? 10 : ctx.textAlign === 'right' ? -10 : 0), y);
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /** 畫一張成績卡。grade 為 null 代表全部六艙。 */
  function draw(grade) {
    const P = ML.progress;
    const ov = P.overall();
    const pod = grade ? ML.CURRICULUM.find((x) => x.grade === grade) : null;
    const gst = pod ? P.gradeStat(pod.grade) : null;

    let at = ov.attempts, co = ov.correct;
    if (pod) {
      const ss = pod.topics.map((t) => P.topicStat(t.id));
      at = ss.reduce((a, b) => a + b.attempts, 0);
      co = ss.reduce((a, b) => a + b.correct, 0);
    }
    const acc = at ? Math.round((co / at) * 100) : 0;
    const mastery = gst ? gst.mastery
      : Math.round(ML.CURRICULUM.reduce((a, g) => a + P.gradeStat(g.grade).mastery, 0) / ML.CURRICULUM.length);

    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    bg(ctx);

    /* 抬頭 */
    ctx.fillStyle = RED;
    ctx.fillRect(84, 120, 64, 5);
    ctx.font = f(700, 24, MONO);
    ctx.fillStyle = RED;
    ctx.fillText('COMMA CLASSROOM', 84, 112);
    ctx.font = f(800, 58);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('逗點 AI 數學未來實驗室', 84, 196);
    ctx.font = f(500, 26);
    ctx.fillStyle = DIM;
    ctx.fillText(pod ? `${pod.code} ${pod.name} · ${pod.grade} 年級學習艙` : '全部六艙 · 一到六年級', 84, 238);

    /* 學生名字與階級。名字最長可到 12 個字（progress.setName 的上限），
     * 72px 排下去會把階級擠出畫布，所以先量寬度再縮字級。 */
    const nm = (ov.name || '研究員').slice(0, 12);
    ctx.font = f(600, 30);
    const rw = ctx.measureText(ov.rank.name).width;
    const 可用 = W - 168 - rw - 24;
    let ns = 72;
    ctx.font = f(800, ns);
    while (ctx.measureText(nm).width > 可用 && ns > 30) {
      ns -= 2; ctx.font = f(800, ns);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(nm, 84, 338);
    const nw = ctx.measureText(nm).width;
    ctx.font = f(600, 30);
    ctx.fillStyle = ION;
    ctx.fillText(ov.rank.name, 84 + nw + 24, 334);

    /* 雷達圖。看單一學習艙時一個模組一軸（8–9 軸）；
     * 看全部六艙時改成一個艙一軸 —— 49 個模組攤平會變成 49 軸，
     * 標籤疊成一團，印出來誰也讀不出來。 */
    const data = pod
      ? pod.topics.map((t) => {
        const s = P.topicStat(t.id);
        return { label: t.name.length > 5 ? t.name.slice(0, 4) : t.name, value: s.attempts ? s.mastery : 0 };
      })
      : ML.CURRICULUM.map((g) => ({ label: `${g.grade}年級`, value: P.gradeStat(g.grade).mastery }));
    /* 半徑留到 170 是因為外圈還有一圈文字標籤（1.2 倍），
     * 再大一點，最上面那個模組名就會撞到上方的 MASTERY RADAR 抬頭。 */
    radar(ctx, W / 2, 650, 170, data);

    ctx.font = f(700, 26, MONO);
    ctx.fillStyle = DIM;
    ctx.textAlign = 'center';
    ctx.fillText('MASTERY RADAR / 精熟度', W / 2, 400);
    ctx.font = f(800, 44);
    ctx.fillStyle = mastery >= 60 ? RED : '#ffffff';
    ctx.fillText(`平均精熟 ${mastery}%`, W / 2, 926);
    ctx.textAlign = 'left';

    /* 四格數字 */
    const cells = [
      ['星星', gst ? `${gst.stars}/${gst.maxStars}` : `${ov.stars}/${ov.maxStars}`],
      ['正確率', `${acc}%`],
      ['作答題數', String(at)],
      ['連續天數', `${ov.streak} 天`],
    ];
    const cw = (W - 168 - 36) / 4;
    cells.forEach(([k, v], i) => {
      const x = 84 + i * (cw + 12);
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      roundRect(ctx, x, 968, cw, 132, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = f(700, 20, MONO);
      ctx.fillStyle = DIM;
      ctx.fillText(k, x + cw / 2, 1010);
      /* 星數會長到「147/147」，固定字級會超出格子 */
      let size = 42;
      ctx.font = f(800, size, MONO);
      while (ctx.measureText(v).width > cw - 24 && size > 22) {
        size -= 2; ctx.font = f(800, size, MONO);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillText(v, x + cw / 2, 1070);
      ctx.textAlign = 'left';
    });

    /* 成就。範圍跟著卡走：看單艙就只算那一艙，看全部就算課程表裡的全部模組
     * （不含課程表外的資優題，否則「x 個模組滿星」會超過畫面上寫的模組數）。 */
    const ach = achievements(ov, pod ? pod.topics : ML.CURRICULUM.flatMap((g) => g.topics));
    ctx.font = f(700, 22, MONO);
    ctx.fillStyle = RED;
    ctx.fillText('ACHIEVEMENTS / 本期成就', 84, 1152);
    ctx.font = f(600, 30);
    ach.forEach((a, i) => {
      const y = 1196 + i * 42;
      ctx.fillStyle = RED;
      ctx.beginPath(); ctx.arc(94, y - 10, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(a, 116, y);
    });

    /* 網址固定在最底，不跟著成就條數浮動 —— 成就最多三條，
     * 第三條的基線在 1280，再往下就壓到邊框了。 */
    ctx.font = f(600, 22, MONO);
    ctx.fillStyle = DIM;
    ctx.textAlign = 'right';
    ctx.fillText('yifanh-cyber.github.io/comma-math-lab', W - 84, 1292);
    ctx.textAlign = 'left';

    return cv;
  }

  const blobOf = (cv) => new Promise((res) => cv.toBlob(res, 'image/png'));
  const fileName = (grade) => `逗點數學成績_${grade ? 'L' + grade : '全部'}_${ML.progress.load().name || '研究員'}.png`;

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  /** 分享：能叫系統分享面板就叫（手機按了直接選 LINE），不行就下載。 */
  async function share(grade) {
    const U = ML.ui;
    let blob;
    try {
      blob = await blobOf(draw(grade));
    } catch (e) {
      U.toast('成績圖產生失敗，請改用截圖');
      return { ok: false, how: 'error' };
    }
    if (!blob) { U.toast('成績圖產生失敗，請改用截圖'); return { ok: false, how: 'error' }; }
    const name = fileName(grade);
    const file = new File([blob], name, { type: 'image/png' });
    /* canShare 要連檔案一起問。Android Chrome 有 share 但不一定收檔案，
     * 只看 navigator.share 存在就送，會丟 NotAllowedError。 */
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: '逗點 AI 數學未來實驗室 — 學習成績' });
        return { ok: true, how: 'share' };
      } catch (e) {
        /* 使用者自己按取消也會走到這裡，不要再跳下載硬塞一張圖給他 */
        if (e && e.name === 'AbortError') return { ok: false, how: 'abort' };
      }
    }
    download(blob, name);
    U.toast('成績圖已下載，可直接傳給家長');
    return { ok: true, how: 'download' };
  }

  global.MathLab = Object.assign(global.MathLab || {}, {
    share: { draw, share, achievements },
  });
})(window);
