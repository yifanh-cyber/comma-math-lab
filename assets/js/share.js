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
   *  不然清除進度／換裝置會出現「有成就但沒資料」的矛盾。
   *
   *  acc 與 at 一定要由外面傳進來、不能直接讀 ov：ov 是全站累計，
   *  但這張卡看的是單一學習艙。混用的話同一張卡會上面寫「正確率 50%」、
   *  下面寫「正確率 81%」，家長只會覺得這張表在唬爛。
   *  連續天數沒有這個問題，它本來就是跨艙的同一條紀錄。 */
  function achievements(ov, topics, acc, at) {
    const full = topics.filter((t) => ML.progress.topicStat(t.id).stars >= 3).length;
    const played = topics.filter((t) => ML.progress.topicStat(t.id).attempts > 0).length;
    const list = [];
    if (ov.streak >= 3) list.push(`連續練習 ${ov.streak} 天`);
    if (full > 0) list.push(`${full} 個模組拿到滿星`);
    if (played >= 3) list.push(`挑戰過 ${played} 個模組`);
    if (acc >= 80 && at >= 20) list.push(`正確率 ${acc}%`);
    if (at >= 100) list.push(`累計作答 ${at} 題`);
    if (!list.length) list.push('已經踏出第一步');
    return list.slice(0, 3);
  }

  /** 把答案字串轉成數字，轉不動就回 null。
   *  錯題本存的是顯示用字串，可能帶單位（「12 公分」）或是分數（「3/4」），
   *  兩種都要能比，不然能分析的錯題會少掉一大半。 */
  function toNum(str) {
    const s = String(str == null ? '' : str).replace(/[,\s]/g, '');
    const fr = s.match(/^(-?\d+)\/(\d+)$/);
    if (fr) return +fr[2] ? +fr[1] / +fr[2] : null;
    const m = s.match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }

  /** 看一疊錯題，判斷「錯成什麼樣子」。
   *
   *  只知道錯幾題，家長能做的只有叫孩子多寫幾題；知道是差一點還是整組觀念錯，
   *  才知道該陪著重教，還是只要盯直式和驗算。分法刻意只有三種，每一種都對應
   *  一件家長今晚做得到的事：
   *    near  學生答案跟正解差 1～2 → 計算或抄寫失誤
   *    carry 差距剛好是 10 的倍數 → 進退位、位值沒對齊
   *    其餘  差很遠 → 觀念本身還沒建立
   *  比不出數字的題（選擇題選到文字選項、單位換算寫錯單位）不算進分母。 */
  function errShape(ws) {
    let n = 0, near = 0, carry = 0;
    for (const w of ws) {
      const a = toNum(w.answer), y = toNum(w.yours);
      if (a === null || y === null || a === y) continue;
      n += 1;
      const d = Math.abs(a - y);
      if (d <= 2) near += 1;
      else if (Number.isInteger(d) && d % 10 === 0) carry += 1;
    }
    if (n < 3) return null;
    if (near / n >= 0.5) return 'near';
    if (carry / n >= 0.4) return 'carry';
    if ((n - near - carry) / n >= 0.6) return 'concept';
    return null;
  }

  /** 下一步建議。跟成就一樣全部現推，不另外存狀態。
   *
   *  成就講的是「已經做到什麼」，給家長看了高興；建議講的是「接下來做什麼」，
   *  是家長真正會拿去用的那一半 —— 一張只有分數的成績單，家長看完也不知道
   *  今晚該怎麼幫。所以每一條都要指名模組、指出錯在哪，不寫「多加練習」。
   *
   *  三條的角色是固定的，這樣三句連起來才是一段完整的診斷：
   *    1 哪一塊最該補（看錯題數，不是看精熟度 —— 精熟度是加權平均，
   *      一個常錯但最近剛好連對幾題的模組會被它藏起來）
   *    2 為什麼錯（錯題難度分布＋錯的樣子＋作答秒數）
   *    3 接下來做什麼（最快看得到成果的那一個動作）
   *  每一層都可能因為資料不足而空手，所以每層都備有退路。 */
  function suggestions(ov, topics, acc, at, grade) {
    const P = ML.progress;
    const name = new Map(topics.map((t) => [t.id, t.name]));
    const ss = topics.map((t) => ({ t, s: P.topicStat(t.id) }));
    const 練過 = ss.filter((x) => x.s.attempts > 0);
    const 沒開 = ss.length - 練過.length;

    /* 每題合理秒數，跟 page-play.js 的限時標準同一組數字（低年級 30、其餘 20）。
     * 看全部六艙時沒有單一年級，用 20 秒當基準。 */
    const 基準 = grade && grade <= 2 ? 30 : 20;

    const wrong = P.wrong.filter((w) => name.has(w.topicId));
    const byTopic = new Map();
    for (const w of wrong) {
      const a = byTopic.get(w.topicId) || { n: 0, 基礎: 0, 挑戰: 0, ws: [] };
      a.n += 1;
      if (w.level && w.level <= 1) a.基礎 += 1;
      if (w.level >= 3) a.挑戰 += 1;
      a.ws.push(w);
      byTopic.set(w.topicId, a);
    }
    const 錯最多 = [...byTopic.entries()].sort((a, b) => b[1].n - a[1].n)[0];

    const L1 = [], L2 = [], L3 = [];

    /* ── 第 1 句：哪一塊最該補 ───────────────────────────── */
    let 焦點 = null;
    if (錯最多 && 錯最多[1].n >= 3) {
      焦點 = { id: 錯最多[0], nm: name.get(錯最多[0]), a: 錯最多[1] };
      L1.push(`錯最多的是「${焦點.nm}」，近期錯了 ${焦點.a.n} 題`);
    } else {
      const 弱 = 練過.filter((x) => x.s.attempts >= 5 && x.s.mastery < 60)
        .sort((a, b) => a.s.mastery - b.s.mastery)[0];
      if (弱) L1.push(`「${弱.t.name}」精熟度只有 ${弱.s.mastery}%，先補這一塊`);
    }

    /* ── 第 2 句：為什麼錯 ──────────────────────────────── */
    if (焦點) {
      const a = 焦點.a;
      const shape = errShape(a.ws);
      const secs = a.ws.map((w) => w.sec).filter((s) => s > 0);
      const 錯平 = secs.length >= 4 ? secs.reduce((x, y) => x + y, 0) / secs.length : 0;
      /* 秒數排在最前面。一題只花兩秒就按下去的孩子，他的錯誤長什麼樣子
       * 根本沒有意義 —— 那不是算錯，是沒看題目。這時候跟家長講「觀念要重教」
       * 會害他花一晚上重教一個其實孩子會的單元。先把讀題這件事解決。 */
      if (錯平 && 錯平 <= 基準 * 0.25) {
        L2.push(`錯的題平均只花 ${Math.round(錯平)} 秒，是沒讀完題就按`);
      } else if (a.基礎 >= Math.ceil(a.n * 0.6)) {
        L2.push(`錯的多是基礎題，觀念要從頭講一次，別急著加量`);
      } else if (a.挑戰 >= Math.ceil(a.n * 0.5)) {
        L2.push(`基礎題都對，卡在挑戰題：陪他把題目拆成小步驟`);
      } else if (shape === 'near') {
        L2.push(`答案常只差一點，是計算失誤：要求寫直式並驗算`);
      } else if (shape === 'carry') {
        L2.push(`錯的差距都是整十整百，進退位沒對齊，練位值`);
      } else if (錯平 >= 基準 * 1.5) {
        L2.push(`錯的題平均想 ${Math.round(錯平)} 秒才放棄，需要有人陪解`);
      } else if (shape === 'concept') {
        L2.push(`答案偏離很多，不是粗心，這個觀念要重新教`);
      }
    }
    if (!L2.length) {
      /* 退路改看秒數。答對、答錯分開記就是為了這裡：
       * 兩邊都很快＝在亂按；錯的拖很久＝真的卡住；對的拖很久＝會算但不熟。 */
      const 焦 = 焦點 ? ss.find((x) => x.t.id === 焦點.id) : null;
      const pool = 焦 ? [焦] : 練過;
      const ok秒 = pool.reduce((v, x) => v + (x.s.okSec || 0), 0);
      const okN = pool.reduce((v, x) => v + (x.s.okN || 0), 0);
      const ng秒 = pool.reduce((v, x) => v + (x.s.ngSec || 0), 0);
      const ngN = pool.reduce((v, x) => v + (x.s.ngN || 0), 0);
      const ok平 = okN ? ok秒 / okN : 0;
      const ng平 = ngN ? ng秒 / ngN : 0;
      if (ngN >= 4 && ng平 <= 基準 * 0.25) {
        L2.push(`錯的題平均只花 ${Math.round(ng平)} 秒，是沒讀完題就按`);
      } else if (ngN >= 4 && okN >= 4 && ng平 >= ok平 * 2) {
        L2.push(`錯的題平均想 ${Math.round(ng平)} 秒才放棄，需要有人陪解`);
      } else if (okN >= 10 && ok平 >= 基準) {
        L2.push(`答對平均要 ${Math.round(ok平)} 秒，算得對但還不夠熟`);
      } else if (acc < 70 && at >= 20) {
        L2.push(`正確率 ${acc}%，先把題目做慢做對，再追求速度`);
      }
    }

    /* ── 第 3 句：接下來做什麼 ──────────────────────────── */
    const 差一星 = 練過.filter((x) => x.s.stars === 2).sort((a, b) => b.s.mastery - a.s.mastery)[0];
    if (差一星) L3.push(`「${差一星.t.name}」再全對一次就能拿到三星`);
    else if (沒開 >= 2) L3.push(`還有 ${沒開} 個模組沒開啟，各做一輪才看得出弱項`);
    else if (ov.streak < 3) L3.push(`每天固定 10 題，先連滿 3 天養成習慣`);
    else if (焦點) L3.push(`先從「${焦點.nm}」開始，一天一輪就好`);
    else L3.push(`各模組都在水準上，可以改用限時模式拉速度`);

    const list = [...L1, ...L2, ...L3].slice(0, 3);
    if (!list.length) list.push('資料還太少，先各做一輪再看分析');
    return list;
  }

  /** 把字級縮到塞得進 max 為止。模組名最長 5 個字，加上引號和百分比
   *  會長到十幾個字，固定字級會直接寫出欄位外面疊到隔壁那一欄。 */
  function fitFont(ctx, text, max, size, weight) {
    let s = size;
    ctx.font = f(weight, s);
    while (ctx.measureText(text).width > max && s > 17) {
      s -= 1; ctx.font = f(weight, s);
    }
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
    /* 菁英艙沒有年級，印成「EX 7 年級學習艙」會讓家長以為孩子還差一年沒上 */
    ctx.fillText(pod
      ? (pod.elite ? `${pod.code} ${pod.name} · 私中挑戰加練艙` : `${pod.code} ${pod.name} · ${pod.grade} 年級學習艙`)
      : '全部學習艙 · 一到六年級＋菁英艙', 84, 238);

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
      : ML.CURRICULUM.map((g) => ({ label: g.elite ? '菁英艙' : `${g.grade}年級`, value: P.gradeStat(g.grade).mastery }));
    /* 半徑從 170 縮到 140，為的是把底下讓出來的 100px 給建議欄。
     * 圖好看，但家長真正帶得走的是文字 —— 一張雷達圖只能告訴他「哪裡低」，
     * 下面那三句才告訴他今晚要做什麼。外圈還有一圈文字標籤（1.2 倍），
     * 再大一點，最上面那個模組名就會撞到 MASTERY RADAR 抬頭。 */
    radar(ctx, W / 2, 580, 140, data);

    ctx.font = f(700, 26, MONO);
    ctx.fillStyle = DIM;
    ctx.textAlign = 'center';
    ctx.fillText('MASTERY RADAR / 精熟度', W / 2, 384);
    ctx.font = f(800, 44);
    ctx.fillStyle = mastery >= 60 ? RED : '#ffffff';
    ctx.fillText(`平均精熟 ${mastery}%`, W / 2, 814);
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
      roundRect(ctx, x, 842, cw, 112, 4); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = f(700, 20, MONO);
      ctx.fillStyle = DIM;
      ctx.fillText(k, x + cw / 2, 876);
      /* 星數會長到「147/147」，固定字級會超出格子 */
      let size = 42;
      ctx.font = f(800, size, MONO);
      while (ctx.measureText(v).width > cw - 24 && size > 22) {
        size -= 2; ctx.font = f(800, size, MONO);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillText(v, x + cw / 2, 932);
      ctx.textAlign = 'left';
    });

    /* 成就與建議。範圍跟著卡走：看單艙就只算那一艙，看全部就算課程表裡的全部模組
     * （不含課程表外的資優題，否則「x 個模組滿星」會超過畫面上寫的模組數）。
     *
     * 成就壓成一行、建議吃滿整個寬度，是因為兩邊的用途不一樣：成就是三個
     * 名詞，一行掃過去就夠；建議是三個句子，要講清楚「哪一塊、為什麼、做什麼」，
     * 擠在半欄裡只剩十幾個字，寫出來的都是「多加練習」這種廢話。
     * 全寬有 876px，一句排得下三十幾個字。 */
    const scope = pod ? pod.topics : ML.CURRICULUM.flatMap((g) => g.topics);
    const ach = achievements(ov, scope, acc, at);
    const sug = suggestions(ov, scope, acc, at, pod ? pod.grade : null);
    const LX = 84, FULL = W - 168;

    ctx.font = f(700, 21, MONO);
    ctx.fillStyle = RED;
    ctx.fillText('ACHIEVEMENTS / 本期成就', LX, 1004);
    /* 成就一行排完，中間用細點分隔。項目再多也只有三個，
     * 真的太長就讓 fitFont 把字縮小，不換行 —— 換行會把建議區整個往下推。 */
    fitFont(ctx, ach.join('  ·  '), FULL, 26, 600);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ach.join('  ·  '), LX, 1044);

    ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(LX, 1070); ctx.lineTo(W - 84, 1070); ctx.stroke();

    ctx.font = f(700, 21, MONO);
    ctx.fillStyle = ION;
    ctx.fillText('NEXT STEPS / 給家長的三個建議', LX, 1112);
    /* 建議用三角形而不是圓點，跟上面成就的點分得開 ——
     * 縮圖掃過去就知道底下這一段是「要往前走」的事。 */
    sug.forEach((s, i) => {
      const y = 1160 + i * 42;
      ctx.fillStyle = ION;
      ctx.beginPath();
      ctx.moveTo(LX + 4, y - 18); ctx.lineTo(LX + 17, y - 9); ctx.lineTo(LX + 4, y);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      fitFont(ctx, s, FULL - 36, 26, 600);
      ctx.fillText(s, LX + 36, y);
    });

    /* 落款固定在最底，不跟著條數浮動 —— 建議最多三條，第三條的基線在 1256。
     * 這裡放名字不放網址：這張圖是傳給家長看的，家長要的是「誰出的成績單」，
     * 一串英文網域只會被當成浮水印略過。真要連過來，上面已經有 QR 以外的
     * 入口（LINE 裡的連結、聯絡簿），不必靠這行字。 */
    ctx.font = f(600, 24);
    ctx.fillStyle = DIM;
    ctx.textAlign = 'right';
    ctx.fillText('逗點 AI 數學未來實驗室', W - 84, 1292);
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
    share: { draw, share, achievements, suggestions },
  });
})(window);
