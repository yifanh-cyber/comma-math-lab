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
    /* 門檻從 3 提到 5。3 題裡有 2 題差一點就判「計算失誤」，但三題的 2/3
     * 跟丟銅板差不多，家長照著去盯直式，盯的可能是個不存在的毛病。 */
    if (n < 5) return null;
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
  /* 每題合理秒數，用來判斷「只花 3 秒＝沒讀題」還是「想了 40 秒＝真的卡住」。
   * 依年級給，不是全站一個數字：一年級讀「小明有幾顆糖」要唸完整句話，
   * 六年級看「3/4 ÷ 2/5」一眼就知道要做什麼，拿同一把尺量，
   * 一年級會被整批判成「沒讀完題就按」。菁英艙題幹長又要列式，比照低年級放寬。
   *
   * 這裡只管成績圖的診斷基準，不動 page-play.js 的限時總時限 ——
   * 限時時限改了會讓學生已經存下來的個人最佳沒得比。 */
  const SEC_PER_Q = { 1: 35, 2: 30, 3: 26, 4: 23, 5: 20, 6: 20, 7: 30 };
  const 每題秒 = (grade) => SEC_PER_Q[Number(grade)] || 22;

  /** 最少要這麼多題才開始下診斷。低於這個數的樣本講什麼都是猜的 */
  const 最低題數 = 10;

  function suggestions(ov, topics, acc, at, grade) {
    const P = ML.progress;
    const IDX = ML.TOPIC_INDEX;
    /* 只看一個艙時模組名直接寫；看全部的時候同一個名字會在好幾艙出現
     * （「分數」三、四、五年級都有），不帶艙別，家長不知道要陪哪一本。 */
    const 多艙 = !grade;
    const 稱呼 = (id) => {
      const t = IDX[id];
      if (!t) return '';
      return 多艙 && t.code ? `${t.code} ${t.name}` : t.name;
    };
    const ids = new Set(topics.map((t) => t.id));
    const ss = topics.map((t) => ({ t, s: P.topicStat(t.id) }));
    const 練過 = ss.filter((x) => x.s.attempts > 0);
    const 沒開 = ss.length - 練過.length;

    /* ── 證據門檻 ──────────────────────────────────────────
     * 10 題以下不下任何診斷。五題錯兩題算出來的「正確率 60%」只是雜訊，
     * 但家長看到的是一句斬釘截鐵的話，會真的照著去重教一個單元。 */
    if (at < 最低題數) {
      /* at 為 0 時不能寫「只作答 0 題」—— 那句話讀起來像有在練但練很爛，
       * 實際上是還沒開始，兩件事對家長的意思完全不同。 */
      return [
        at ? `目前只作答 ${at} 題，資料還太少` : '這一艙還沒有作答紀錄',
        '每個模組各做一輪，分析才看得準',
      ];
    }

    const 基準 = 每題秒(grade);

    /* 錯題加時間窗：只看近 14 天。
     * 錯題本留 60 筆、不會自己過期，所以一個月前練壞的模組會永遠掛在榜首 ——
     * 孩子早就練起來了，成績圖還在叫家長重教。
     * 另外用精熟度把「已經克服」的濾掉：精熟度是近期加權，作答夠多又 ≥80，
     * 代表現在穩了，那些舊錯題是歷史不是現況。 */
    const 窗 = Date.now() - 14 * 864e5;
    const wrong = P.wrong.filter((w) => ids.has(w.topicId) && (w.ts || 0) >= 窗);
    const byTopic = new Map();
    for (const w of wrong) {
      const a = byTopic.get(w.topicId) || { n: 0, 基礎: 0, 挑戰: 0, ws: [] };
      a.n += 1;
      if (w.level && w.level <= 1) a.基礎 += 1;
      if (w.level >= 3) a.挑戰 += 1;
      a.ws.push(w);
      byTopic.set(w.topicId, a);
    }
    /* 排序看錯誤率不看錯題數：做 100 題錯 5 題跟做 12 題錯 5 題，
     * 原始筆數一樣，但前者根本沒問題。 */
    const 候選 = [...byTopic.entries()]
      .map(([id, a]) => {
        const s = P.topicStat(id);
        return { id, a, s, 錯率: s.attempts ? a.n / s.attempts : 1 };
      })
      /* 門檻 5 題。原本是 3 —— 一週練三百題錯個三題是常態，卻足以讓某個模組
       * 被寫成「近兩週錯最多，先補這一塊」，家長照著這句去重教一個其實沒壞的單元。
       * 而且第 2 句（為什麼錯）本來就要 a.n >= 5 才給得出判斷，門檻不一致的話
       * 會出現「點名了，但說不出哪裡有問題」的建議。 */
      .filter((x) => x.a.n >= 5)
      .filter((x) => !(x.s.attempts >= 10 && x.s.mastery >= 80))
      .sort((a, b) => b.錯率 - a.錯率 || b.a.n - a.a.n);

    const L1 = [], L2 = [], L3 = [];
    const 弱項 = 練過.filter((x) => x.s.attempts >= 10 && x.s.mastery < 60)
      .sort((a, b) => a.s.mastery - b.s.mastery);

    /* ── 第 1 句：哪一塊最該補 ───────────────────────────── */
    let 焦點 = null;
    if (候選[0]) {
      const c = 候選[0];
      焦點 = { id: c.id, nm: 稱呼(c.id), a: c.a, s: c.s };
      L1.push(`近兩週「${焦點.nm}」錯最多：${c.a.n} 題（每 ${Math.max(2, Math.round(1 / c.錯率))} 題錯 1 題）`);
    } else if (弱項[0]) {
      L1.push(`「${稱呼(弱項[0].t.id)}」精熟度只有 ${弱項[0].s.mastery}%，先補這一塊`);
    } else if (acc >= 90) {
      L1.push(`正確率 ${acc}%，近兩週沒有明顯弱項`);
    }

    /* ── 第 2 句：為什麼錯 ──────────────────────────────── */
    if (焦點) {
      const a = 焦點.a;
      const shape = errShape(a.ws);
      const secs = a.ws.map((w) => w.sec).filter((s) => s > 0);
      const 錯平 = secs.length >= 5 ? secs.reduce((x, y) => x + y, 0) / secs.length : 0;
      /* 秒數排在最前面。一題只花兩秒就按下去的孩子，他的錯誤長什麼樣子
       * 根本沒有意義 —— 那不是算錯，是沒看題目。這時候跟家長講「觀念要重教」
       * 會害他花一晚上重教一個其實孩子會的單元。先把讀題這件事解決。
       *
       * 用字一律留餘地：這些全是從十幾筆紀錄推出來的傾向，不是驗過的事實。
       * 「是沒讀完題就按」講死了，家長會直接拿這句去罵人；寫「可能還沒讀完」，
       * 他會先去旁邊看孩子寫一輪 —— 那才是我們要的動作。 */
      if (錯平 && 錯平 <= 基準 * 0.25) {
        L2.push(`錯的題平均只花 ${Math.round(錯平)} 秒，可能還沒讀完題就按`);
      } else if (a.n >= 5 && a.基礎 >= Math.ceil(a.n * 0.6)) {
        L2.push(`錯的多半是基礎題，建議觀念從頭講一次，別急著加量`);
      } else if (a.n >= 5 && a.挑戰 >= Math.ceil(a.n * 0.5)) {
        L2.push(`基礎題多半答得出來，卡在挑戰題：陪他把題目拆成小步驟`);
      } else if (shape === 'near') {
        L2.push(`答案常只差一點，多半是計算失誤：要求寫直式並驗算`);
      } else if (shape === 'carry') {
        L2.push(`錯的差距多半是整十整百，像是進退位沒對齊，可以練位值`);
      } else if (錯平 >= 基準 * 1.5) {
        L2.push(`錯的題平均想 ${Math.round(錯平)} 秒才放棄，可能需要有人陪解`);
      } else if (shape === 'concept') {
        L2.push(`答案偏離較多，不太像粗心，這個觀念建議重新教`);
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
      if (ngN >= 5 && ng平 <= 基準 * 0.25) {
        L2.push(`錯的題平均只花 ${Math.round(ng平)} 秒，可能還沒讀完題就按`);
      } else if (ngN >= 5 && okN >= 5 && ng平 >= ok平 * 2) {
        L2.push(`錯的題平均想 ${Math.round(ng平)} 秒才放棄，可能需要有人陪解`);
      } else if (okN >= 10 && ok平 >= 基準) {
        L2.push(`答對平均要 ${Math.round(ok平)} 秒，算得對但還不夠熟`);
      } else if (acc < 70 && at >= 20) {
        L2.push(`正確率 ${acc}%，先把題目做慢做對，再追求速度`);
      } else if (acc >= 90 && okN >= 10 && ok平 <= 基準 * 0.6) {
        L2.push(`答對平均只要 ${Math.round(ok平)} 秒，又快又穩`);
      }
    }

    /* ── 第 3 句：接下來做什麼 ──────────────────────────────
     * 「都在水準上」這句只有在真的都在水準上時才能出現。
     * 以前它是最後的 else，所以正確率 50%、底下還掛著弱項的孩子，
     * 也會拿到一句「各模組都在水準上，可以改用限時模式拉速度」——
     * 跟上面兩句自己打自己，整張卡的可信度一次賠光。 */
    const 一切正常 = acc >= 80 && !焦點 && !弱項.length;
    const 差一星 = 練過.filter((x) => x.s.stars === 2).sort((a, b) => b.s.mastery - a.s.mastery)[0];
    if (焦點) L3.push(`今晚先從「${焦點.nm}」開始，一天一輪就好`);
    else if (弱項[0]) L3.push(`「${稱呼(弱項[0].t.id)}」一天一輪，先把精熟度拉過 60%`);
    else if (acc < 70) L3.push(`正確率 ${acc}%，先回到做得慢但做得對，別急著加題數`);
    else if (差一星) L3.push(`「${稱呼(差一星.t.id)}」再全對一次就能拿到三星`);
    else if (沒開 >= 2) L3.push(`還有 ${沒開} 個模組沒開啟，各做一輪才看得出弱項`);
    else if (ov.streak < 3) L3.push(`每天固定 10 題，先連滿 3 天養成習慣`);
    else if (一切正常) L3.push(`各模組都在水準上，可以改用限時模式拉速度`);
    else L3.push(`維持每天一輪，下一張卡就看得出進步`);

    /* 去重：第 2 句的退路和第 3 句都可能講到正確率，連著出現兩句會很蠢 */
    const list = [];
    for (const s of [...L1, ...L2, ...L3]) {
      if (s && !list.includes(s) && list.length < 3) list.push(s);
    }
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
     * 家長會以為圖沒畫出來。value 為 null 是「一題都沒作答」，
     * 整張都 null 就不畫形狀，改在中央寫「未開啟」—— 畫成一個小紅點的話
     * 跟「練過但全錯」長得一樣，家長會以為孩子考壞了。 */
    if (data.every((d) => d.value === null)) {
      ctx.font = f(700, 30, MONO);
      ctx.fillStyle = DIM; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('未開啟', cx, cy);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    } else {
      const pts = data.map((d, i) => pt(i, Math.max(0.04, (d.value || 0) / 100)));
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = 'rgba(230,57,70,0.3)';
      ctx.fill();
      ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = RED;
      pts.forEach((p) => { ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill(); });
    }

    ctx.font = f(600, 23);
    data.forEach((d, i) => {
      const [x, y] = pt(i, 1.2);
      const dx = x - cx;
      ctx.textAlign = Math.abs(dx) < r * 0.14 ? 'center' : dx > 0 ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = d.value ? '#ffffff' : DIM;
      const ox = x + (ctx.textAlign === 'left' ? 10 : ctx.textAlign === 'right' ? -10 : 0);
      /* 跟網頁版同一套：超過 5 個字折兩行，不砍字。
       * 這張圖是要傳給家長的，軸上寫「一元一次」家長根本不知道那是什麼單元。 */
      const ls = String(d.label).length <= 5
        ? [String(d.label)]
        : [String(d.label).slice(0, Math.ceil(String(d.label).length / 2)), String(d.label).slice(Math.ceil(String(d.label).length / 2))];
      ls.forEach((t, j) => ctx.fillText(t, ox, y + (j - (ls.length - 1) / 2) * 26));
    });
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  }

  /** 畫一張成績卡。grade 為 null 代表全部七艙（含菁英艙）。 */
  function draw(grade) {
    const P = ML.progress;
    const ov = P.overall();
    const pod = grade ? ML.CURRICULUM.find((x) => x.grade === grade) : null;
    const gst = pod ? P.gradeStat(pod.grade) : null;

    /* 卡上每一個數字都只算 scope 裡的模組，包含「看全部」那一張。
     * 以前沒有 pod 時直接用 ov.attempts，那是全站累計、含課程表外的資優挑戰，
     * 於是同一張卡的「作答題數」含資優、「成就：x 個模組滿星」不含資優，
     * 家長自己加一加對不起來。 */
    const scope = pod ? pod.topics : ML.CURRICULUM.flatMap((g) => g.topics);
    const sst = scope.map((t) => P.topicStat(t.id));
    const at = sst.reduce((a, b) => a + b.attempts, 0);
    const co = sst.reduce((a, b) => a + b.correct, 0);
    /* 一題都沒作答時正確率不是 0%，是「還沒有資料」。印 0% 會讓家長
     * 以為孩子全錯 —— 全錯跟沒寫是兩件完全不同的事。 */
    const acc = at ? Math.round((co / at) * 100) : null;
    /* 以前這裡自己把七艙的 mastery 平均一次，跟儀表板的模組加權算出來的
     * 不是同一個數字 —— 同一個孩子，網頁寫 42%、傳給家長的卡片寫 55%。
     * 現在兩邊都讀 P 的 masteryOf()。null 代表還沒作答。 */
    const mastery = gst ? gst.mastery : ov.mastery;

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
     * 看全部七艙時改成一個艙一軸 —— 64 個模組攤平會變成 64 軸，
     * 標籤疊成一團，印出來誰也讀不出來。 */
    const data = pod
      ? pod.topics.map((t) => {
        const s = P.topicStat(t.id);
        return { label: t.name, value: s.attempts ? s.mastery : null };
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
    ctx.fillStyle = mastery !== null && mastery >= 60 ? RED : '#ffffff';
    ctx.fillText(mastery === null ? '平均精熟 尚未開啟' : `平均精熟 ${mastery}%`, W / 2, 814);
    ctx.textAlign = 'left';

    /* 四格數字 */
    const cells = [
      ['星星', gst ? `${gst.stars}/${gst.maxStars}` : `${ov.stars}/${ov.maxStars}`],
      ['正確率', acc === null ? '—' : `${acc}%`],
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
    /* 標題跟著實際條數走。寫死「三個建議」但底下只印兩句，
     * 家長第一個反應是「第三條是不是被切掉了」，整張卡就不可信了。 */
    ctx.fillText(`NEXT STEPS / 給家長的${'一二三'[sug.length - 1] || sug.length}個建議`, LX, 1112);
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
