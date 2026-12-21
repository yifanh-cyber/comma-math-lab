/* 逗點 AI 數學未來實驗室 — 題目生成引擎
 * 所有題目由演算法即時生成，無題庫檔案。
 * 題目物件格式：
 *   { type:'num'|'mc'|'frac', prompt, answer, choices?, unit?, hint, solution }
 */
(function (global) {
  'use strict';

  /* ---------- 基礎工具 ---------- */
  const R = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const pick = (arr) => arr[R(0, arr.length - 1)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = R(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const gcd = (a, b) => (b ? gcd(b, Math.abs(a % b)) : Math.abs(a));
  const lcm = (a, b) => (a / gcd(a, b)) * b;
  /* 剛好落在 0.5 的那一刀會被浮點誤差吃掉：3.14 × 9 × 9 × 90/360 的真值是
   * 63.585，double 存成 63.58499999999999，直接 Math.round 四捨成 63.58，
   * 跟孩子手算的 63.59 差一分。先乘一個相對誤差把它推回 0.5 以上再捨入。
   * 取絕對值是為了讓負數也往外捨（Math.round(-2.5) 在 JS 會變 -2，
   * 跟課本教的「四捨五入看絕對值」不一樣）。 */
  const round = (n, p = 2) => {
    const k = 10 ** p, x = n * k;
    return Math.sign(x) * Math.round(Math.abs(x) * (1 + 1e-12)) / k;
  };

  /** 負數一律印數學減號 U+2212，跟題幹裡手寫的「−」同一個字元。
   * 直接寫 `${-15}` 出來的是 ASCII 連字號，跟同一行的 − 寬度、高度都不一樣，
   * 詳解讀起來像兩種符號混用。 */
  const 負 = (n) => (n < 0 ? `−${-n}` : `${n}`);
  /** 係數 1 不寫出來。課本印的是 x，不是 1x；孩子看到 1x 會以為是另一種東西。 */
  const 項 = (v, s = 'x') => (v === 1 ? s : v === -1 ? `−${s}` : `${負(v)}${s}`);

  /** 分數排版 */
  const F = (n, d, whole) => {
    const w = whole ? `<b class="mix">${whole}</b>` : '';
    return `${w}<span class="frac"><i>${n}</i><i>${d}</i></span>`;
  };
  const reduce = (n, d) => {
    const g = gcd(n, d) || 1;
    return [n / g, d / g];
  };
  /** 算式裡的分數文字：約分後分母是 1 就直接寫成整數，不要寫「12/1」 */
  const 分數文字 = (n, d) => (d === 1 ? String(n) : `${n}/${d}`);

  /* ---------- 題目建構子 ---------- */
  const numQ = (prompt, answer, o = {}) =>
    Object.assign({ type: 'num', prompt, answer: round(answer, 4) }, o);
  const fracQ = (prompt, n, d, o = {}) =>
    Object.assign({ type: 'frac', prompt, answer: { n, d } }, o);
  /** 選擇題：一律去重，否則學生點到「另一個一模一樣的選項」會被誤判為錯 */
  const mcQ = (prompt, choices, answerIndex, o = {}) => {
    const right = choices[answerIndex];
    const uniq = choices.filter((c, i) => choices.indexOf(c) === i);
    return Object.assign({ type: 'mc', prompt, choices: uniq, answer: uniq.indexOf(right) }, o);
  };

  /** 由正解衍生四個選項（數字型） */
  function mcFromNumber(prompt, answer, o = {}) {
    const span = o.span || Math.max(2, Math.round(Math.abs(answer) * 0.25));
    const set = new Set([answer]);
    let guard = 0;
    while (set.size < 4 && guard++ < 200) {
      let v = answer + R(-span, span);
      if (v === answer) continue;
      if (o.min !== undefined && v < o.min) continue;
      set.add(round(v, 2));
    }
    const list = shuffle([...set]);
    return mcQ(prompt, list.map((v) => String(v)), list.indexOf(answer), o);
  }

  /** 文字型選擇題：自動去重、補齊、定位正解 */
  function mcText(prompt, correct, wrongs, o = {}) {
    const list = [correct];
    wrongs.forEach((w) => { if (w !== correct && !list.includes(w)) list.push(w); });
    if (list.length < 3) return null;
    const final = shuffle(list.slice(0, 4));
    return mcQ(prompt, final, final.indexOf(correct), o);
  }

  const 中文數 = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const 名字 = ['小逗', '小點'];
  /* 物品要連量詞一起帶，否則會出現「5 個鉛筆」「3 個貼紙」這種怪句子 */
  const 物品 = [['貼紙', '張'], ['積木', '塊'], ['彈珠', '顆'], ['鉛筆', '枝'],
    ['卡片', '張'], ['橡皮擦', '塊'], ['氣球', '顆'], ['硬幣', '枚']];
  // 「吃掉」「盤子裡」這類情境只能配食物，不然會變成「鉛筆被吃掉」
  const 食物 = [['餅乾', '片'], ['糖果', '顆'], ['草莓', '顆'], ['葡萄', '顆'],
    ['小饅頭', '顆'], ['果凍', '個'], ['水餃', '顆']];
  /** 隨機取一樣東西：t = 名稱、m = 量詞 */
  const 物 = (list = 物品) => { const [t, m] = pick(list); return { t, m }; };
  /** 長方形的長與寬：長一定不小於寬，不然會出現「長 4 公分、寬 23 公分」 */
  const 長寬 = (lo, hi) => { const a = R(lo, hi), b = R(lo, hi); return [Math.max(a, b), Math.min(a, b)]; };
  /** 把分鐘數寫成時刻；整點講「8 點整」，不要寫成「8 點 0 分」 */
  const 時刻 = (totalM) => {
    const hh = Math.floor(totalM / 60), mm = totalM % 60;
    return mm === 0 ? `${hh} 點整` : `${hh} 點 ${mm} 分`;
  };
  /** 最簡真分數 [n, d]（n < d 且已約分），避免出現 3/6、9/9 這種沒化簡或等於 1 的分數 */
  const 真分數 = (lo = 2, hi = 10) => {
    for (let i = 0; i < 60; i++) {
      const d = R(Math.max(2, lo), hi);
      const n = R(1, d - 1);
      if (gcd(n, d) === 1) return [n, d];
    }
    return [1, 2];
  };
  /** 最簡分數 [n, d]，可以是假分數（分子最大到 maxN 倍分母） */
  const 最簡分數 = (lo = 2, hi = 10, maxN = 12) => {
    for (let i = 0; i < 60; i++) {
      const d = R(Math.max(2, lo), hi);
      const n = R(1, maxN);
      if (n !== d && gcd(n, d) === 1) return [n, d];
    }
    return [1, 2];
  };
  /** 小數點後一位、且個位數之外一定有小數（避免小數單元冒出 3、21 這種整數） */
  const 一位小數 = (lo = 11, hi = 99) => {
    for (let i = 0; i < 60; i++) {
      const v = R(lo, hi);
      if (v % 10 !== 0) return v / 10;
    }
    return 1.5;
  };

  /* ---------- 情境包裝 ----------
   * 同一道算式換上不同生活場景，避免一組任務裡十題長得一模一樣。
   * story(op, a, b, bare, drop) → { p: 題幹, u: 單位 }
   *
   * 模板可以標記自己的限制，呼叫端用 drop 把不合用的模板剔掉：
   *   intB    — {b} 必須是整數（幾包、幾段、幾瓶，不會有 3.7 段）
   *   properB — {b} 必須小於 1（「其中的 {b}」不能是假分數）
   *   cash    — 數值是錢（台幣沒有 84.4 元，也沒有 2/9 元）
   *   bigA    — {a} 要比 {b} 大（「6 的 58 倍」唸起來是反的）
   *   intAns  — 答案必須是整數（「可以裝滿幾瓶」不會是 1.02 瓶）
   *   clock   — 時間量（沒有人練琴「5/7 分鐘」）
   *
   * cap(n) 另外標出這個場景在生活中的合理上限（加法／乘法看結果，減法／除法看 {a}）。
   * 光靠呼叫端壓數值範圍不夠：同一組數字放進不同場景，合理程度差很多
   * （「果園採了 1330 顆蘋果」沒問題，「小逗有 893 枝鉛筆」就不行）。
   * 超過上限的場景直接從候選裡剔掉，數字本身不動。
   */
  const flag = (k) => (fn) => { fn[k] = true; return fn; };
  const cap = (n) => (fn) => { fn.cap = n; return fn; };
  /* cap 看的是「學生會看到的最大數」（加乘看結果、減除看被減數），
   * 管不到「一份有多少」。一瓶果汁 9.9 公升、一包糖 9.9 公斤、一包餅乾 893 元，
   * 乘出來的結果都還在 cap 之內，但單份量本身就已經荒謬了。
   * 每份(which, n)：which 指出哪一個數代表「一份」，n 是它的生活上限。 */
  const 每份 = (which, n) => (fn) => { fn.perKey = which; fn.perCap = n; return fn; };
  const intB = flag('intB');
  const properB = flag('properB');
  const cash = flag('cash');
  const bigA = flag('bigA');
  const intAns = flag('intAns');
  const clock = flag('clock');
  const 小場景 = flag('small');

  const 場景 = {
    add: [
      cap(300)(() => { const n = pick(名字), { t, m } = 物(); return { u: m, p: `${n}原本有 {a} ${m}${t}，又得到 {b} ${m}。<br>現在一共有幾${m}${t}？` }; }),
      cap(600)(() => ({ u: '本', p: `書架上層有 {a} 本書，下層有 {b} 本書。<br>兩層合起來一共幾本書？` })),
      () => ({ u: '元', p: `${pick(名字)}存了 {a} 元，媽媽再給他 {b} 元。<br>現在一共有多少錢？` }),
      小場景(() => ({ u: '人', p: `操場上原本有 {a} 人，又跑來 {b} 人。<br>操場上現在有幾人？` })),
      cap(1000)(() => ({ u: '下', p: `${pick(名字)}昨天跳繩 {a} 下，今天跳 {b} 下。<br>兩天一共跳幾下？` })),
      () => ({ u: '顆', p: `果園上午採了 {a} 顆蘋果，下午又採了 {b} 顆。<br>這一天總共採了幾顆？` }),
      小場景(() => ({ u: '輛', p: `停車場早上停了 {a} 輛車，中午又開進 {b} 輛。<br>現在停車場有幾輛車？` })),
      小場景(() => ({ u: '張', p: `${pick(名字)}做了 {a} 張卡片，同學又幫他做 {b} 張。<br>一共完成幾張卡片？` })),
      /* 星際版：加減法＝能量晶石補給。跟上面的生活情境並存，抽到哪個都可以，
       * 兩種一起出才看得出孩子是真的在算，不是背那一句話的套路。 */
      cap(2000)(() => ({ u: '顆', p: `補給艙原本有 {a} 顆能量晶石，運補船又送來 {b} 顆。<br>補給艙現在有幾顆晶石？` })),
      小場景(() => ({ u: '塊', p: `${pick(名字)}今天修好 {a} 塊太陽能板，隊友修好 {b} 塊。<br>兩人一共修好幾塊？` })),
      cap(1000)(() => ({ u: '顆', p: `觀測站昨晚記錄到 {a} 顆流星，今晚又記錄到 {b} 顆。<br>兩晚一共記錄到幾顆？` })),
      () => ({ u: '', p: `比 {a} 多 {b} 的數是多少？` }),
      () => ({ u: '', p: `<u>？</u> − {b} = {a}` }),
      () => ({ u: '', p: `{a} + {b} = ?` }),
    ],
    sub: [
      小場景(() => { const { t, m } = 物(); return { u: m, p: `桌上有 {a} ${m}${t}，被拿走 {b} ${m}。<br>還剩下幾${m}${t}？` }; }),
      () => ({ u: '元', p: `${pick(名字)}帶了 {a} 元去買文具，花掉 {b} 元。<br>還剩下多少錢？` }),
      小場景(() => ({ u: '人', p: `公車上原本有 {a} 人，到站下車 {b} 人。<br>車上還剩幾人？` })),
      cap(600)(() => ({ u: '頁', p: `一本書有 {a} 頁，${pick(名字)}已經看了 {b} 頁。<br>還有幾頁沒看？` })),
      cap(500)(() => ({ u: '公分', p: `一條繩子長 {a} 公分，剪掉 {b} 公分。<br>剩下的繩子有幾公分？` })),
      小場景(() => ({ u: '顆', p: `樹上有 {a} 顆果實，掉下來 {b} 顆。<br>樹上還有幾顆？` })),
      cap(300)(() => ({ u: '張', p: `${pick(名字)}有 {a} 張貼紙，送給妹妹 {b} 張。<br>自己還留下幾張？` })),
      cap(1000)(() => ({ u: '單位', p: `能量槽裡有 {a} 單位的電力，啟動引擎用掉 {b} 單位。<br>還剩下幾單位？` })),
      小場景(() => ({ u: '人', p: `太空站上原本有 {a} 名組員，{b} 名搭接駁艇返回地球。<br>站上還剩幾人？` })),
      cap(300)(() => ({ u: '項', p: `出發前的檢查清單有 {a} 項，${pick(名字)}已經完成 {b} 項。<br>還有幾項沒做？` })),
      () => ({ u: '', p: `{a} 比 {b} 多多少？` }),
      () => ({ u: '', p: `比 {a} 少 {b} 的數是多少？` }),
      () => ({ u: '', p: `{b} + <u>？</u> = {a}` }),
      () => ({ u: '', p: `{a} − {b} = ?` }),
    ],
    mul: [
      cap(300)(每份('b', 99)(() => { const { t, m } = 物(); return { u: m, p: `一盒有 {b} ${m}${t}，買了 {a} 盒。<br>一共有幾${m}${t}？` }; })),
      每份('b', 99)(() => ({ u: '元', p: `一包餅乾 {b} 元，${pick(名字)}買了 {a} 包。<br>一共要付多少錢？` })),
      小場景(每份('b', 40)(() => ({ u: '人', p: `每一排坐 {b} 人，教室裡排了 {a} 排。<br>一共可以坐幾人？` }))),
      每份('b', 99)(() => ({ u: '頁', p: `${pick(名字)}每天讀 {b} 頁書，連讀 {a} 天。<br>總共讀了幾頁？` })),
      每份('b', 99)(() => ({ u: '瓶', p: `一箱飲料有 {b} 瓶，搬來 {a} 箱。<br>一共有幾瓶？` })),
      每份('b', 99)(() => ({ u: '顆', p: `每袋裝 {b} 顆水果，裝滿 {a} 袋。<br>一共裝了幾顆？` })),
      每份('b', 99)(() => ({ u: '公分', p: `一步跨 {b} 公分，連走 {a} 步。<br>一共走了幾公分？` })),
      /* 星際版：乘法＝太空艙零件配置 */
      每份('b', 99)(() => ({ u: '顆', p: `一道艙門要鎖 {b} 顆螺絲，整艘船有 {a} 道艙門。<br>一共要幾顆螺絲？` })),
      每份('b', 99)(() => ({ u: '顆', p: `一組電池模組有 {b} 顆電池，倉庫裡有 {a} 組。<br>一共有幾顆電池？` })),
      每份('b', 99)(() => ({ u: '箱', p: `機械手臂每分鐘搬 {b} 箱補給，連續搬了 {a} 分鐘。<br>一共搬了幾箱？` })),
      bigA(() => ({ u: '', p: `{a} 的 {b} 倍是多少？` })),
      () => ({ u: '', p: `{a} × {b} = ?` }),
    ],
    div: [
      cap(300)(() => { const { t, m } = 物(); return { u: m, p: `{a} ${m}${t}平分給 {b} 個人。<br>每人可以分到幾${m}？` }; }),
      () => ({ u: '元', p: `{a} 元要平分給 {b} 個小朋友。<br>每人可以拿到多少錢？` }),
      cap(600)(每份('b', 99)(() => ({ u: '袋', p: `有 {a} 顆糖果，每 {b} 顆裝成一袋。<br>可以裝成幾袋？` }))),
      cap(252)(() => ({ u: '人', p: `{a} 位同學平均分成 {b} 組。<br>每一組有幾人？` })),
      cap(1000)(() => ({ u: '公分', p: `一條 {a} 公分的緞帶剪成 {b} 段一樣長。<br>每段是幾公分？` })),
      cap(600)(每份('b', 99)(() => ({ u: '排', p: `{a} 張椅子排成每排 {b} 張。<br>一共可以排成幾排？` }))),
      cap(300)(() => ({ u: '顆', p: `{a} 顆能量晶石平分給 {b} 座學習艙。<br>每座艙分到幾顆？` })),
      cap(600)(() => ({ u: '箱', p: `{a} 箱補給要平均放進 {b} 個貨艙。<br>每個貨艙放幾箱？` })),
      cap(600)(每份('b', 99)(() => ({ u: '盒', p: `有 {a} 顆螺絲，每 {b} 顆裝成一盒。<br>可以裝成幾盒？` }))),
      () => ({ u: '', p: `{a} 是 {b} 的幾倍？` }),
      () => ({ u: '', p: `{b} × <u>？</u> = {a}` }),
      () => ({ u: '', p: `{a} ÷ {b} = ?` }),
    ],
    /* 小數／分數可用的連續量情境 */
    qAdd: [
      cap(30)(() => ({ u: '公斤', p: `一袋米重 {a} 公斤，另一袋重 {b} 公斤。<br>兩袋合起來重幾公斤？` })),
      cap(300)(() => ({ u: '公尺', p: `工人今天鋪了 {a} 公尺步道，明天要多鋪 {b} 公尺。<br>明天會鋪幾公尺？` })),
      cap(20)(() => ({ u: '公升', p: `水桶裡原有 {a} 公升的水，再倒入 {b} 公升。<br>現在有幾公升？` })),
      cash(() => ({ u: '元', p: `${pick(名字)}買文具花了 {a} 元，買點心花了 {b} 元。<br>一共花了多少錢？` })),
      cap(15)(() => ({ u: '公里', p: `上午走了 {a} 公里，下午再走 {b} 公里。<br>這一天共走幾公里？` })),
      clock(cap(180)(() => ({ u: '分鐘', p: `${pick(名字)}昨天練琴 {a} 分鐘，今天練 {b} 分鐘。<br>兩天共練幾分鐘？` }))),
      cap(20)(() => ({ u: '公升', p: `主燃料槽裡有 {a} 公升燃料，運補船再補進 {b} 公升。<br>現在有幾公升？` })),
      cap(300)(() => ({ u: '公尺', p: `艙外漫步時先前進 {a} 公尺，再前進 {b} 公尺。<br>一共前進幾公尺？` })),
      cap(30)(() => ({ u: '公斤', p: `回收艙裡已有 {a} 公斤樣本，又放進 {b} 公斤。<br>回收艙現在重幾公斤？` })),
      () => ({ u: '', p: `比 {a} 多 {b} 的數是多少？` }),
      () => ({ u: '', p: `{a} + {b} = ?` }),
    ],
    qSub: [
      cap(30)(() => ({ u: '公斤', p: `一箱水果連箱重 {a} 公斤，空箱重 {b} 公斤。<br>水果本身重幾公斤？` })),
      cap(100)(() => ({ u: '公尺', p: `一條繩子長 {a} 公尺，用掉 {b} 公尺。<br>還剩幾公尺？` })),
      cap(20)(() => ({ u: '公升', p: `油桶裡有 {a} 公升的油，倒出 {b} 公升。<br>桶裡還剩幾公升？` })),
      cash(() => ({ u: '元', p: `${pick(名字)}有 {a} 元，付了 {b} 元。<br>還剩多少錢？` })),
      cap(42)(() => ({ u: '公里', p: `全程 {a} 公里，已經走了 {b} 公里。<br>還有幾公里沒走？` })),
      /* 星際版：分數／小數＝燃料剩餘量 */
      cap(20)(() => ({ u: '公升', p: `燃料槽裡有 {a} 公升燃料，變換軌道燒掉 {b} 公升。<br>還剩幾公升？` })),
      cap(30)(() => ({ u: '公斤', p: `氧氣瓶裡有 {a} 公斤氧氣，艙外活動用掉 {b} 公斤。<br>還剩幾公斤？` })),
      cap(42)(() => ({ u: '公里', p: `這段轉移軌道長 {a} 公里，太空船已經飛了 {b} 公里。<br>還差幾公里？` })),
      () => ({ u: '', p: `{a} 比 {b} 多多少？` }),
      () => ({ u: '', p: `{a} − {b} = ?` }),
    ],
    qMul: [
      intB(每份('a', 5)(() => ({ u: '公斤', p: `一包糖重 {a} 公斤，買了 {b} 包。<br>一共重幾公斤？` }))),
      intB(每份('a', 20)(() => ({ u: '公尺', p: `一段緞帶長 {a} 公尺，接了 {b} 段一樣長的。<br>全長是幾公尺？` }))),
      cash(() => ({ u: '元', p: `一公斤蘋果 {a} 元，買 {b} 公斤。<br>要付多少錢？` })),
      intB(每份('a', 2)(() => ({ u: '公升', p: `一瓶果汁 {a} 公升，共有 {b} 瓶。<br>一共是幾公升？` }))),
      intB(每份('a', 5)(() => ({ u: '公斤', p: `一塊太陽能板重 {a} 公斤，艙身裝了 {b} 塊。<br>一共重幾公斤？` }))),
      intB(每份('a', 20)(() => ({ u: '公尺', p: `一節燃料管長 {a} 公尺，接上 {b} 節一樣長的。<br>全長是幾公尺？` }))),
      intB(每份('a', 2)(() => ({ u: '公升', p: `一個樣本罐裝 {a} 公升溶液，共有 {b} 罐。<br>一共是幾公升？` }))),
      () => ({ u: '', p: `{a} 的 {b} 倍是多少？` }),
      intB(() => ({ u: '', p: `{b} 個 {a} 相加是多少？` })),
      () => ({ u: '', p: `{a} × {b} = ?` }),
    ],
    qDiv: [
      intB(cap(50)(() => ({ u: '公斤', p: `{a} 公斤的米平分裝成 {b} 袋。<br>每袋是幾公斤？` }))),
      intB(cap(100)(() => ({ u: '公尺', p: `{a} 公尺的繩子剪成 {b} 段一樣長。<br>每段幾公尺？` }))),
      cash(intB(() => ({ u: '元', p: `{a} 元平分給 {b} 個人。<br>每人可以拿到多少錢？` }))),
      intB(cap(40)(() => ({ u: '公升', p: `{a} 公升的水平分倒入 {b} 個瓶子。<br>每瓶是幾公升？` }))),
      intB(cap(40)(() => ({ u: '公升', p: `{a} 公升燃料平分注入 {b} 具推進器。<br>每具分到幾公升？` }))),
      intB(cap(50)(() => ({ u: '公斤', p: `{a} 公斤的補給平分裝成 {b} 箱。<br>每箱是幾公斤？` }))),
      intAns(() => ({ u: '', p: `{a} 裡面有幾個 {b}？` })),
      () => ({ u: '', p: `{b} × <u>？</u> = {a}` }),
      () => ({ u: '', p: `{a} ÷ {b} = ?` }),
    ],
    /* 分數乘分數：「a 的 b」句型 */
    fracOf: [
      properB(() => ({ u: '公斤', p: `一袋米重 {a} 公斤，用掉其中的 {b}。<br>用掉幾公斤？` })),
      properB(() => ({ u: '公尺', p: `緞帶長 {a} 公尺，剪下它的 {b}。<br>剪下的部分是幾公尺？` })),
      properB(() => ({ u: '公升', p: `水壺裡有 {a} 公升的水，倒出其中的 {b}。<br>倒出幾公升？` })),
      properB(() => ({ u: '公升', p: `燃料槽裡有 {a} 公升燃料，變換軌道用掉其中的 {b}。<br>用掉幾公升？` })),
      properB(() => ({ u: '公斤', p: `氧氣瓶裡有 {a} 公斤氧氣，艙外活動用掉其中的 {b}。<br>用掉幾公斤？` })),
      () => ({ u: '', p: `{a} 的 {b} 是多少？` }),
      () => ({ u: '', p: `求 {a} 與 {b} 的乘積。` }),
      () => ({ u: '', p: `{a} × {b} = ?` }),
    ],
    /* 分數除分數：包含除句型 */
    fracBy: [
      intAns(() => ({ u: '段', p: `一條 {a} 公尺的繩子，每 {b} 公尺剪成一段。<br>可以剪成幾段？` })),
      intAns(() => ({ u: '瓶', p: `{a} 公升的果汁，每瓶裝 {b} 公升。<br>可以裝滿幾瓶？` })),
      intAns(() => ({ u: '包', p: `{a} 公斤的麵粉，每包裝 {b} 公斤。<br>可以裝成幾包？` })),
      intAns(() => ({ u: '具', p: `{a} 公升的燃料，每具推進器加 {b} 公升。<br>可以加滿幾具？` })),
      intAns(() => ({ u: '箱', p: `{a} 公斤的補給，每箱裝 {b} 公斤。<br>可以裝成幾箱？` })),
      intAns(() => ({ u: '', p: `{a} 裡面有幾個 {b}？` })),
      bigA(() => ({ u: '', p: `{a} 是 {b} 的幾倍？` })),
      () => ({ u: '', p: `{b} × <u>？</u> = {a}` }),
      () => ({ u: '', p: `{a} ÷ {b} = ?` }),
    ],
  };

  /** 這個情境裡學生會看到的最大數：加／乘看結果，減／除看被減（除）數 */
  function 情境峰值(op, a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    if (op === 'add' || op === 'qAdd') return a + b;
    if (op === 'mul' || op === 'qMul') return a * b;
    return Math.max(a, b);
  }

  /** 取一個情境並代入數字。bare 為 true 時固定回傳裸算式；drop 列出要排除的模板限制。 */
  function story(op, a, b, bare, drop) {
    const bank = 場景[op];
    let list = bank;
    if (drop && drop.length) list = bank.filter((f) => !drop.some((k) => f[k]));
    /* 數字放不進這個場景就換一個場景，不要硬塞出「小逗有 893 枝鉛筆」 */
    const peak = 情境峰值(op, a, b);
    if (peak !== null) list = list.filter((f) => !f.cap || peak <= f.cap);
    /* 代進來的數可能是 F() 排版出來的分數 HTML（「一包糖重 2又1/4 公斤」），
     * 那也要讀得出大小，不然分數模組就整個繞過了單份量的限制。 */
    const 數值 = (v) => {
      if (Number.isFinite(v)) return v;
      const m = String(v).match(/^(?:<b class="mix">(-?\d+)<\/b>)?<span class="frac"><i>(-?\d+)<\/i><i>(\d+)<\/i><\/span>$/);
      return m ? Number(m[1] || 0) + Number(m[2]) / Number(m[3]) : null;
    };
    list = list.filter((f) => {
      if (!f.perCap) return true;
      const v = 數值(f.perKey === 'a' ? a : f.perKey === 'b' ? b : null);
      return v === null || Math.abs(v) <= f.perCap;
    });
    if (!list.length) list = [bank[bank.length - 1]];
    const s = bare ? bank[bank.length - 1]() : pick(list)();
    return { p: s.p.replace(/\{a\}/g, a).replace(/\{b\}/g, b), u: s.u };
  }

  /** 題幹骨架：抽掉標籤與數字，用來判斷兩題是不是同一個模板 */
  const skeleton = (p) => String(p).replace(/<[^>]*>/g, '').replace(/\d+([.,]\d+)?/g, '#');

  /** 情境皮：同一道數學，一半講生活、一半講星際，兩種並存。
   * 不整組換成星際是刻意的 —— 全部都在講太空船，就只是把「買鉛筆」
   * 換成另一種固定套路，孩子照樣跳過敘述直接抓數字。兩種交錯出現，
   * 他才得把題目真的讀完才知道要算什麼。 */
  const 星際皮 = () => Math.random() < 0.5;

  /* =========================================================
   *  一年級
   * ========================================================= */
  const G1 = {
    'g1-count': (lv) => {
      const mode = pick(['more', 'order', 'tens']);
      if (mode === 'more') {
        const a = R(5, 10 + lv * 5), b = R(5, 10 + lv * 5);
        if (a === b) return G1['g1-count'](lv);
        const { t: thing, m } = 物();
        return mcQ(
          `${名字[0]}有 <b>${a}</b> ${m}${thing}，${名字[1]}有 <b>${b}</b> ${m}${thing}。<br>誰的${thing}比較多？`,
          [名字[0], 名字[1], '一樣多'],
          a > b ? 0 : 1,
          { hint: '把兩個數字排排看，大的那個比較多。', solution: `${a} ${a > b ? '>' : '<'} ${b}` }
        );
      }
      if (mode === 'order') {
        const start = R(1, 20 - 4);
        const step = lv >= 2 ? pick([1, 2]) : 1;
        const seq = [start, start + step, start + step * 2, start + step * 3];
        const miss = R(1, 3);
        const shown = seq.map((v, i) => (i === miss ? '<u>？</u>' : v)).join('　,　');
        return numQ(`按照規律填出空格的數：<br><span class="seq">${shown}</span>`, seq[miss], {
          hint: `每次都增加 ${step}。`,
          solution: `${seq.join(' → ')}`,
        });
      }
      const t = R(1, 9), o = R(0, 9);
      return numQ(`${t} 個十和 ${o} 個一合起來是多少？`, t * 10 + o, {
        hint: '十位放十的個數，個位放一的個數。',
        solution: `${t} 個十 = ${t * 10}，再加 ${o} 就是 ${t * 10 + o}`,
        /* 題目已經把十和一講出來了，積木圖是幫他「看見」而不是洩題 */
        art: { kind: 'blocks', tens: t, ones: o },
      });
    },

    'g1-add': (lv) => {
      const max = lv === 1 ? 10 : lv === 2 ? 18 : 20;
      const a = R(1, max - 1);
      const b = R(1, max - a);
      const story = Math.random() < 0.45;
      const sum = a + b;
      if (story) {
        const [n1] = shuffle(名字);
        /* 星際版：加法＝能量晶石補給。一年級的數只到 20，
         * 「收集 7 顆晶石」剛好是孩子看得懂的尺度。 */
        if (星際皮()) {
          return numQ(`${n1}原本收集了 ${a} 顆能量晶石，隊長又給他 ${b} 顆。<br>現在一共有幾顆晶石？`, sum, {
            unit: '顆',
            hint: '原有的加上新得到的。',
            solution: `${a} + ${b} = ${sum}`,
          });
        }
        const { t: th, m } = 物();
        return numQ(`${n1}原本有 ${a} ${m}${th}，老師又給他 ${b} ${m}。<br>現在一共有幾${m}${th}？`, sum, {
          unit: m,
          hint: '原有的加上新得到的。',
          solution: `${a} + ${b} = ${sum}`,
        });
      }
      /* art 是給 visual.js 畫教具用的，純資料。
       * 只有「純算式」才附數線 —— 情境題附上去等於把答案直接標在圖上。 */
      return numQ(`${a} + ${b} = ?`, sum, {
        hint: a + b > 10 ? '先把其中一個數湊成 10，再加剩下的。' : '用數數或手指幫忙。',
        solution: `${a} + ${b} = ${sum}`,
        art: { kind: 'numline', from: a, step: b, max: Math.max(20, sum) },
      });
    },

    'g1-sub': (lv) => {
      const max = lv === 1 ? 10 : 20;
      const a = R(3, max);
      const b = R(1, a - 1);
      const diff = a - b;
      if (Math.random() < 0.45) {
        if (星際皮()) {
          return numQ(`補給箱裡有 ${a} 顆能量晶石，${pick(名字)}拿走 ${b} 顆去充電。<br>箱子裡還剩下幾顆？`, diff, {
            unit: '顆',
            hint: '原有的減去被拿走的。',
            solution: `${a} − ${b} = ${diff}`,
          });
        }
        const { t: th, m } = 物(食物);
        return numQ(`盤子裡有 ${a} ${m}${th}，被吃掉 ${b} ${m}。<br>還剩下幾${m}${th}？`, diff, {
          unit: m,
          hint: '原有的減去被拿走的。',
          solution: `${a} − ${b} = ${diff}`,
        });
      }
      return numQ(`${a} − ${b} = ?`, diff, {
        hint: '可以從大的數往下數。',
        solution: `${a} − ${b} = ${diff}`,
        art: { kind: 'numline', from: a, step: -b, max: Math.max(20, a) },
      });
    },

    'g1-compare': (lv) => {
      const big = lv >= 2 ? 20 : 10;
      let a = R(1, big), b = R(1, big);
      if (lv === 3 && Math.random() < 0.5) {
        const x = R(1, 9), y = R(1, 9);
        a = x + y;
        const prompt = `比比看，<b>${x} + ${y}</b> 和 <b>${b}</b> 哪個大？`;
        return mcQ(prompt, ['>', '=', '<'], a > b ? 0 : a === b ? 1 : 2, {
          hint: `先算出 ${x} + ${y} = ${a}，再和 ${b} 比。`,
          solution: `${a} ${a > b ? '>' : a === b ? '=' : '<'} ${b}`,
        });
      }
      const mode = R(1, 4);
      if (mode === 2) {
        // 三個數必須互不相同，否則「哪個最大」會有兩個正解
        const set = new Set([a]);
        let guard = 0;
        while (set.size < 3 && guard++ < 60) set.add(R(1, big));
        if (set.size < 3) return null;
        const nums = shuffle([...set]);
        const mx = Math.max(...nums);
        const opts = nums.map(String);
        return mcQ(`下面哪一個數<b>最大</b>？<br><span class="big-eq">${nums.join('　')}</span>`,
          opts, opts.indexOf(String(mx)), {
            hint: '先比十位，十位一樣再比個位。',
            solution: `${mx} 是三個數裡最大的。`,
          });
      }
      if (mode === 3) {
        const n1 = pick(名字), { t, m } = 物();
        let n2 = pick(名字);
        while (n2 === n1) n2 = pick(名字);
        if (a === b) b = a + 1 <= big ? a + 1 : a - 1;
        const more = a > b ? n1 : n2;
        const opts = shuffle([n1, n2]);
        return mcQ(`${n1}有 ${a} ${m}${t}，${n2}有 ${b} ${m}${t}。<br>誰的${t}比較多？`,
          opts, opts.indexOf(more), {
            hint: `比比看 ${a} 和 ${b} 哪個大。`,
            solution: `${Math.max(a, b)} > ${Math.min(a, b)}，所以是${more}。`,
          });
      }
      if (mode === 4) {
        const c = R(1, big);
        const sorted = [...new Set([a, b, c])].sort((x, y) => x - y);
        if (sorted.length === 3) {
          const right = sorted.join(' < ');
          const wrongs = [
            [...sorted].reverse().join(' < '),
            [sorted[1], sorted[0], sorted[2]].join(' < '),
            [sorted[0], sorted[2], sorted[1]].join(' < '),
          ];
          return mcText(`${a}、${b}、${c} 由小到大排，哪一個正確？`, right, wrongs, {
            hint: '先找出最小的數放在最前面。',
            solution: right,
          });
        }
      }
      return mcQ(`在中間填入符號：<br><span class="big-eq">${a} ◯ ${b}</span>`, ['>', '=', '<'],
        a > b ? 0 : a === b ? 1 : 2, {
          hint: '開口永遠對著大的數。',
          solution: `${a} ${a > b ? '>' : a === b ? '=' : '<'} ${b}`,
        });
    },

    'g1-shape': (lv) => {
      /* 一年級只認三角形、正方形、長方形、圓形。
       * 五邊形、六邊形是二年級的「平面圖形」，已經搬到 g2-shape2。 */
      const shapes = [
        { n: '三角形', edge: 3, corner: 3 },
        { n: '正方形', edge: 4, corner: 4 },
        { n: '長方形', edge: 4, corner: 4 },
      ];
      const s = pick(shapes);
      const askEdge = Math.random() < 0.5;
      if (lv >= 2 && Math.random() < 0.4) {
        /* 誘答只能放「有角」的圖形：以前放了「球」，球同樣沒有角，選球被判錯 */
        const ans = '圓形';
        const opts = shuffle([ans, ...shuffle(['三角形', '正方形', '長方形']).slice(0, 3)]);
        return mcQ('下面哪一個圖形<b>沒有角</b>？', opts, opts.indexOf(ans), {
          hint: '想想看哪個圖形摸起來滑滑的、沒有尖尖的地方。',
          solution: '圓形的邊是彎的，沒有尖尖的角。',
          /* 題幹寫「下面哪一個圖形」，那就真的要有圖。順序跟選項一樣，
           * 圖與名字對得起來，他才知道自己要點的是哪一個。 */
          art: { kind: 'shape', list: opts, label: true },
        });
      }
      /* 只有「邊/角 × 3 種圖形」再加一題「誰沒有角」的話，整個模組的題幹只有 7 種，
       * 派 10 題就得靠 buildMission 補重複題。下面幾種都還在一年級範圍內
       * （只用三角形、正方形、長方形、圓形，不碰五邊形六邊形），湊到十幾種，
       * 一般的 10 題任務就不會出現重複題幹了。 */
      if (lv >= 2 && Math.random() < 0.3) {
        const opts = shuffle(['三角形', '正方形', '長方形', '圓形']);
        return mcQ('下面哪一個圖形的<b>4 條邊一樣長</b>？', opts, opts.indexOf('正方形'), {
          hint: '正方形的四條邊長得一模一樣，長方形是長長扁扁的。',
          solution: '正方形的 4 條邊一樣長。',
          art: { kind: 'shape', list: opts, label: true },
        });
      }
      if (lv >= 2 && Math.random() < 0.3) {
        const opts = shuffle(['三角形', '正方形', '長方形', '圓形']);
        return mcQ('下面哪一個圖形有 <b>3 條邊</b>？', opts, opts.indexOf('三角形'), {
          hint: '「三」角形的名字裡就藏著答案。',
          solution: '三角形有 3 條邊、3 個角。',
          art: { kind: 'shape', list: opts, label: true },
        });
      }
      if (lv >= 3 && Math.random() < 0.4) {
        /* 同樣只問邊與角，但換成「幾個圖形一共有幾條邊」，數字會變，題幹也不同 */
        const k = R(2, 4);
        const t = pick(shapes);
        return numQ(`${k} 個${t.n}一共有幾${askEdge ? '條邊' : '個角'}？`,
          k * (askEdge ? t.edge : t.corner), {
            unit: askEdge ? '條' : '個',
            hint: `1 個${t.n}有 ${askEdge ? t.edge : t.corner} ${askEdge ? '條邊' : '個角'}，有 ${k} 個就數 ${k} 次。`,
            solution: `${askEdge ? t.edge : t.corner} × ${k} = ${k * (askEdge ? t.edge : t.corner)}`,
            /* k 個就畫 k 個。這題本來就是乘法的前身「同樣的數加幾次」，
             * 看得到三個三角形排在一起，才數得出來。 */
            art: { kind: 'shape', list: Array(k).fill(t.n), dots: !askEdge },
          });
      }
      /* 邊的量詞是「條」不是「個」 */
      return mcFromNumber(`${s.n}有幾${askEdge ? '條邊' : '個角'}？`, askEdge ? s.edge : s.corner, {
        span: 3, min: 1,
        hint: '數數看圖形的邊線（或尖角）。',
        solution: `${s.n}有 ${s.edge} 條邊、${s.corner} 個角。`,
        /* 提示寫「數數看圖形的邊線」—— 以前畫面上根本沒有圖形可以數。
         * 問角的時候才點紅點，問邊的時候點了會把視線拉到角上。 */
        art: { kind: 'shape', list: [s.n], dots: !askEdge },
      });
    },

    'g1-time': (lv) => {
      const h = R(1, 12);
      const next = (h % 12) + 1;
      const prev = h === 1 ? 12 : h - 1;
      const half = lv >= 2 && Math.random() < 0.5;
      if (Math.random() < 0.5) {
        const label = half ? `${h} 點半` : `${h} 點整`;
        return mcText(
          `時鐘的<b>短針</b>指在 ${half ? `${h} 和 ${next} 的中間` : h}，<b>長針</b>指在 ${half ? 6 : 12}。<br>現在是幾點？`,
          label,
          [`${next} 點${half ? '半' : '整'}`, `${h} 點${half ? '整' : '半'}`, `${prev} 點${half ? '半' : '整'}`],
          { hint: '長針指 12 是整點，指 6 是半點。', solution: `現在是 ${label}。` }
        );
      }
      const add = half ? 30 : 60;
      const target = half ? `${h} 點半` : `${next} 點整`;
      return mcText(
        `現在是 ${h} 點整，再過 ${add} 分鐘是幾點？`,
        target,
        [`${h} 點${half ? '整' : '半'}`, `${next} 點半`, `${prev} 點整`],
        { hint: '30 分鐘是半小時，60 分鐘是 1 小時。', solution: `答案是 ${target}。` }
      );
    },

    'g1-bond': (lv) => {
      const base = lv === 1 ? 10 : pick([10, 20]);
      const a = R(1, base - 1);
      const b = base - a;
      const mode = R(1, 6);
      if (mode === 1) {
        return numQ(`${a} 和幾合起來是 ${base}？`, b, {
          hint: `從 ${a} 開始往上數到 ${base}。`, solution: `${a} + ${b} = ${base}`,
        });
      }
      if (mode === 2) {
        return numQ(`${a} + <u>？</u> = ${base}`, b, {
          hint: `${base} 減掉 ${a} 就是答案。`, solution: `${base} − ${a} = ${b}`,
        });
      }
      if (mode === 3) {
        const { t, m } = 物();
        return numQ(`盒子裡要放 ${base} ${m}${t}，已經放了 ${a} ${m}。<br>還要再放幾${m}才會滿？`, b, {
          unit: m, hint: `${base} − ${a}。`, solution: `${base} − ${a} = ${b}`,
        });
      }
      if (mode === 4) {
        const c = R(1, base - 1);
        return numQ(`把 ${base} 分成兩堆，一堆有 ${c} 個，<br>另一堆有幾個？`, base - c, {
          unit: '個', hint: '兩堆合起來要等於全部。', solution: `${base} − ${c} = ${base - c}`,
        });
      }
      if (mode === 5) {
        // 誘答必須「和 ≠ base」且彼此不同，b 很小時 b−1 會撞到正解
        const wrongs = [[a, b + 1], [a + 1, b + 1], [a, b - 1], [a + 2, b], [a - 1, b - 1]]
          .filter(([x, y]) => x >= 1 && y >= 1 && x + y !== base)
          .map(([x, y]) => `${x} 和 ${y}`);
        return mcText(`哪一組合起來剛好是 ${base}？`, `${a} 和 ${b}`, wrongs, {
          hint: '一組一組加加看。', solution: `${a} + ${b} = ${base}`,
        });
      }
      const x = R(1, base - 1);
      return numQ(`${base} − <u>？</u> = ${x}`, base - x, {
        hint: `想想 ${x} 再加上多少會變成 ${base}。`, solution: `${base} − ${base - x} = ${x}`,
      });
    },

    'g1-ordinal': (lv) => {
      const n = lv === 1 ? R(5, 8) : R(8, 12);
      const k = R(2, n - 1);
      const mode = R(1, 5);
      const who = pick(名字);
      if (mode === 1) {
        return numQ(`${n} 個人排成一排，${who}從前面數過來是第 ${k} 個。<br>從後面數過來他是第幾個？`, n - k + 1, {
          unit: '個', hint: `前面 ${k - 1} 個人，他自己 1 個，剩下的在後面。`,
          solution: `${n} − ${k} + 1 = ${n - k + 1}`,
        });
      }
      if (mode === 2) {
        /* 前後都至少要站一個人，不然會問出「後面有 0 個人」 */
        const k2 = R(1, n - 2);
        return numQ(`排隊時，${who}的前面有 ${k2} 個人，後面有 ${n - k2 - 1} 個人。<br>這一排一共有幾個人？`, n, {
          unit: '人', hint: '別忘了把他自己也算進去。',
          solution: `${k2} + 1 + ${n - k2 - 1} = ${n}`,
        });
      }
      if (mode === 3) {
        /* 中間至少要隔一個人，答案才不會是 0 */
        const k3 = R(3, n);
        const j = R(1, k3 - 2);
        let other = pick(名字);
        while (other === who) other = pick(名字);
        return numQ(`${who}是第 ${k3} 個，${other}是第 ${j} 個。<br>他們中間隔了幾個人？`, k3 - j - 1, {
          unit: '人', hint: '把兩個人自己扣掉。', solution: `${k3} − ${j} − 1 = ${k3 - j - 1}`,
        });
      }
      if (mode === 4) {
        const { t, m } = 物();
        return numQ(`${n} ${m}${t}排成一列，從左邊數第 ${k} ${m}做記號。<br>這個記號右邊還有幾${m}${t}？`, n - k, {
          unit: m, hint: `全部扣掉前面 ${k} ${m}。`, solution: `${n} − ${k} = ${n - k}`,
        });
      }
      const opts = shuffle([`第 ${k} 個`, `${k} 個`, `第 ${k + 1} 個`, `${n} 個`]);
      return mcQ(`「從前面數過來，他排在 ${k} 號的位置」<br>要怎麼說才正確？`, opts, opts.indexOf(`第 ${k} 個`), {
        hint: '「幾個」是數量，「第幾個」是順序。',
        solution: '表示順序要用「第 ⋯ 個」。',
      });
    },
  };

  /* =========================================================
   *  二年級
   * ========================================================= */
  const G2 = {
    'g2-add2': (lv) => {
      const a = R(lv === 1 ? 10 : 20, lv === 3 ? 89 : 69);
      const bMax = Math.max(10, Math.min(lv === 3 ? 99 : 50, 99 - a));
      const b = R(10, bMax);
      const sum = a + b;
      const carry = (a % 10) + (b % 10) >= 10;
      const s = story('add', a, b, lv === 1 && Math.random() < 0.5);
      return numQ(s.p, sum, {
        unit: s.u,
        hint: carry ? '個位加起來超過 10，要進位到十位。' : '十位加十位、個位加個位。',
        solution: `${Math.floor(a / 10) * 10} + ${Math.floor(b / 10) * 10} = ${Math.floor(a / 10) * 10 + Math.floor(b / 10) * 10}，${a % 10} + ${b % 10} = ${(a % 10) + (b % 10)}，合計 ${sum}`,
      });
    },

    'g2-sub2': (lv) => {
      const a = R(lv === 1 ? 20 : 40, 99);
      const b = R(10, a - 1);
      const borrow = a % 10 < b % 10;
      const s = story('sub', a, b, lv === 1 && Math.random() < 0.5);
      return numQ(s.p, a - b, {
        unit: s.u,
        hint: borrow ? '個位不夠減，要向十位借 1（也就是借 10）。' : '十位減十位、個位減個位。',
        solution: `${a} − ${b} = ${a - b}`,
      });
    },

    'g2-mul': (lv) => {
      const a = R(2, lv === 1 ? 5 : 9);
      const b = R(2, 9);
      if (Math.random() < 0.35) {
        const { t: th, m } = 物();
        /* 國小乘法慣例是「每份量 × 份數」，所以要寫 6 × 2 盒，不是 2 × 6 */
        return numQ(`一盒有 ${b} ${m}${th}，${a} 盒一共有幾${m}${th}？`, a * b, {
          unit: m,
          hint: `${a} 個 ${b} 相加，就是 ${b} × ${a}。`,
          solution: `${b} × ${a} = ${a * b}`,
        });
      }
      if (lv === 3 && Math.random() < 0.4) {
        return numQ(`${a} × <u>？</u> = ${a * b}`, b, {
          hint: `想想九九乘法表裡，${a} 乘上多少會得到 ${a * b}。`,
          solution: `${a} × ${b} = ${a * b}`,
        });
      }
      return numQ(`${a} × ${b} = ?`, a * b, {
        hint: '背九九乘法表。',
        solution: `${a} × ${b} = ${a * b}`,
      });
    },

    'g2-money': (lv) => {
      const mode = R(1, 5);
      if (mode === 1) {
        /* 錢幣用「枚」，而且 0 枚的幣值不要寫進題目裡 */
        const coins = [[50, R(1, 4)], [10, R(1, 3)], [5, R(0, 2)]].filter(([, n]) => n > 0);
        const total = coins.reduce((s, [v, n]) => s + v * n, 0);
        return numQ(`${coins.map(([v, n]) => `${n} 枚 ${v} 元`).join('、')}，一共是多少錢？`, total, {
          unit: '元',
          hint: '先各自算出小計，再全部加起來。',
          solution: `${coins.map(([v, n]) => v * n).join(' + ')} = ${total}`,
        });
      }
      if (mode === 2) {
        const price = R(2, 9) * 10 + pick([0, 5]);
        const pay = price < 50 ? pick([50, 100]) : 100;
        return numQ(`買一個 ${price} 元的東西，付 ${pay} 元，應該找回多少錢？`, pay - price, {
          unit: '元',
          hint: '找零 = 付的錢 − 商品價錢。',
          solution: `${pay} − ${price} = ${pay - price}`,
        });
      }
      if (mode === 3) {
        /* 商品要連量詞和自己的價格區間一起帶：共用同一組價格會出現
         * 「一片餅乾 45 元」「一枝鉛筆 45 元」這種離譜定價。單位：元，都取 5 的倍數。 */
        const 甲 = [['麵包', '個', 15, 45], ['鉛筆', '枝', 5, 20], ['牛奶', '瓶', 20, 45],
          ['貼紙', '張', 5, 15], ['果汁', '瓶', 15, 35]];
        const 乙 = [['橡皮擦', '塊', 5, 15], ['餅乾', '片', 5, 10],
          ['筆記本', '本', 15, 50], ['水壺', '個', 50, 100]];
        const [item, m1, lo1, hi1] = pick(甲);
        const [item2, m2, lo2, hi2] = pick(乙);
        const p1 = R(lo1 / 5, hi1 / 5) * 5, p2 = R(lo2 / 5, hi2 / 5) * 5;
        return numQ(`一${m1}${item} ${p1} 元，一${m2}${item2} ${p2} 元。<br>兩樣都買要付多少錢？`, p1 + p2, {
          unit: '元', hint: '把兩個價錢加起來。', solution: `${p1} + ${p2} = ${p1 + p2}`,
        });
      }
      if (mode === 4) {
        const [包物, lo, hi] = pick([['餅乾', 10, 30], ['糖果', 10, 25], ['貼紙', 5, 20]]);
        const unitP = R(lo / 5, hi / 5) * 5;
        const n = R(2, 6);
        return numQ(`一包${包物} ${unitP} 元，${pick(名字)}買了 ${n} 包。<br>一共要付多少錢？`, unitP * n, {
          unit: '元', hint: `${unitP} 元加 ${n} 次，也就是 ${unitP} × ${n}。`,
          solution: `${unitP} × ${n} = ${unitP * n}`,
        });
      }
      const have = R(4, 9) * 10;
      const price2 = R(2, have / 10 - 1) * 10 + pick([0, 5]);
      return numQ(`${pick(名字)}身上有 ${have} 元，想買 ${price2} 元的玩具。<br>買完以後還剩多少錢？`, have - price2, {
        unit: '元', hint: '剩下的錢 = 原有的錢 − 花掉的錢。',
        solution: `${have} − ${price2} = ${have - price2}`,
      });
    },

    'g2-length': (lv) => {
      const mode = pick(['m2cm', 'cm2m', 'add']);
      if (mode === 'm2cm') {
        const m = R(1, 9), cm = R(1, 99);
        return numQ(`${m} 公尺 ${cm} 公分 = <u>？</u> 公分`, m * 100 + cm, {
          unit: '公分',
          hint: '1 公尺 = 100 公分。',
          solution: `${m} × 100 + ${cm} = ${m * 100 + cm}`,
        });
      }
      if (mode === 'cm2m') {
        const total = R(1, 9) * 100 + R(10, 99);
        const m = Math.floor(total / 100), c = total % 100;
        return mcText(`${total} 公分等於多少？`,
          `${m} 公尺 ${c} 公分`,
          [`${c} 公尺 ${m} 公分`, `${Math.floor(total / 10)} 公尺 ${total % 10} 公分`, `${m + 1} 公尺 ${c} 公分`],
          {
            hint: '每 100 公分換成 1 公尺。',
            solution: `${total} 公分 = ${m} 公尺 ${c} 公分`,
          });
      }
      const a = R(20, 90), b = R(20, 90);
      return numQ(`一條緞帶長 ${a} 公分，另一條長 ${b} 公分，接起來一共幾公分？`, a + b, {
        unit: '公分',
        hint: '兩段長度相加。',
        solution: `${a} + ${b} = ${a + b}`,
      });
    },

    'g2-time2': (lv) => {
      const h = R(1, 11), m = pick([5, 10, 15, 20, 30, 40, 45, 50]);
      const add = pick([20, 30, 40, 45, 50, 60]);
      const totalM = h * 60 + m + add;
      const nh = Math.floor(totalM / 60), nm = totalM % 60;
      const mode = R(1, 6);
      if (mode === 1) {
        return mcText(`現在是 ${時刻(h * 60 + m)}，經過 ${add} 分鐘後是幾點幾分？`,
          時刻(totalM),
          [時刻(h * 60 + (m + add) % 60), 時刻(nh * 60 + (nm + 10) % 60), 時刻((nh + 1) * 60 + nm)],
          { hint: '滿 60 分鐘就進位成 1 小時。', solution: `答案是 ${時刻(totalM)}。` });
      }
      if (mode === 2) {
        const dur = R(1, 3) * 30;
        const endM = h * 60 + m + dur;
        return numQ(
          `一場電影從 ${時刻(h * 60 + m)}開始，到 ${時刻(endM)}結束。<br>這場電影放映了幾分鐘？`,
          dur, { unit: '分鐘', hint: '結束時刻減開始時刻。', solution: `共 ${dur} 分鐘` }
        );
      }
      if (mode === 3) {
        const back = pick([20, 30, 40, 45, 50]);
        const hb = Math.max(2, h);
        const sM = hb * 60 + m;
        const pM = sM - back;
        return mcText(`現在是 ${時刻(sM)}，${back} 分鐘<b>前</b>是幾點幾分？`,
          時刻(pM),
          [時刻(Math.floor(pM / 60) * 60 + (pM % 60 + 10) % 60),
            時刻(hb * 60 + (m + back) % 60),
            時刻(pM + 60)],
          { hint: '往回推，分不夠減就向小時借 60 分。', solution: `答案是 ${時刻(pM)}。` });
      }
      if (mode === 4) {
        const hh = R(1, 4), mm = pick([10, 20, 30, 40, 50]);
        return numQ(`${hh} 小時 ${mm} 分鐘一共是幾分鐘？`, hh * 60 + mm, {
          unit: '分鐘', hint: '1 小時 = 60 分鐘。', solution: `${hh} × 60 + ${mm} = ${hh * 60 + mm}`,
        });
      }
      if (mode === 5) {
        const total = R(2, 5) * 60 + pick([10, 20, 30, 40, 50]);
        return mcText(`${total} 分鐘等於幾小時幾分鐘？`,
          `${Math.floor(total / 60)} 小時 ${total % 60} 分鐘`,
          [`${Math.floor(total / 60)} 小時 ${(total % 60) + 10} 分鐘`,
            `${Math.floor(total / 60) + 1} 小時 ${total % 60} 分鐘`,
            `${total % 60} 小時 ${Math.floor(total / 60)} 分鐘`],
          { hint: '每 60 分鐘換成 1 小時。', solution: `${total} ÷ 60 = ${Math.floor(total / 60)} ⋯⋯ ${total % 60}` });
      }
      const sch = pick([['第一節課', 40], ['午休', 30], ['社團活動', 50], ['打掃時間', 20]]);
      const st = h * 60 + m;
      const en = st + sch[1];
      return numQ(`${sch[0]}從 ${時刻(st)}開始，上到 ${時刻(en)}。<br>${pick(名字)}遲到了 ${Math.min(10, sch[1] - 5)} 分鐘，他實際參加了幾分鐘？`,
        sch[1] - Math.min(10, sch[1] - 5), {
          unit: '分鐘', hint: '先算全部時間，再扣掉遲到的時間。',
          solution: `${sch[1]} − ${Math.min(10, sch[1] - 5)} = ${sch[1] - Math.min(10, sch[1] - 5)}`,
        });
    },

    'g2-place': (lv) => {
      const n = lv === 1 ? R(100, 499) : R(100, 999);
      const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10;
      const mode = R(1, 6);
      if (mode === 1) {
        const which = pick([['百', h, 100], ['十', t, 10], ['個', u, 1]]);
        return numQ(`${n} 的${which[0]}位數字是多少？`, which[1], {
          hint: '從右邊數過來：個位、十位、百位。',
          solution: `${n} 的${which[0]}位是 ${which[1]}。`,
        });
      }
      if (mode === 2) {
        const which = pick([['百', h * 100], ['十', t * 10]]);
        return numQ(`${n} 的${which[0]}位數字代表多少？`, which[1], {
          hint: '百位的 1 代表 100，十位的 1 代表 10。',
          solution: `代表 ${which[1]}。`,
        });
      }
      if (mode === 3) {
        return numQ(`${h} 個百、${t} 個十和 ${u} 個一合起來是多少？`, n, {
          hint: `${h}×100 + ${t}×10 + ${u}。`,
          solution: `${h * 100} + ${t * 10} + ${u} = ${n}`,
          art: { kind: 'blocks', hundreds: h, tens: t, ones: u },
        });
      }
      if (mode === 4) {
        const step = pick([1, 10, 100]);
        return numQ(`${n} 再多 ${step} 是多少？`, n + step, {
          hint: step === 100 ? '百位加 1。' : step === 10 ? '十位加 1，滿十要進位。' : '個位加 1。',
          solution: `${n} + ${step} = ${n + step}`,
        });
      }
      if (mode === 5) {
        /* 三個位數要互不相同且十位不為 0，否則誘答會和正解等值
         * （例如 343 的誘答 3 + 40 + 300 也是 343，選了卻被判錯） */
        const H = R(1, 9);
        let T = R(1, 9); while (T === H) T = R(1, 9);
        let U = R(1, 9); while (U === H || U === T) U = R(1, 9);
        const N = H * 100 + T * 10 + U;
        const right = `${H * 100} + ${T * 10} + ${U}`;
        return mcText(`把 ${N} 拆成百、十、個，哪一個正確？`, right,
          [`${H * 100} + ${T} + ${U}`, `${H} + ${T * 10} + ${U * 100}`, `${H * 100} + ${U * 10} + ${T}`],
          { hint: '每一位的位值不一樣。', solution: `${N} = ${right}` });
      }
      const m2 = R(100, 999);
      const big = Math.max(n, m2), sm = Math.min(n, m2);
      if (big === sm) return G2['g2-place'](lv);
      const opts = shuffle([String(big), String(sm)]);
      return mcQ(`${n} 和 ${m2}，哪一個比較大？`, opts, opts.indexOf(String(big)), {
        hint: '先比百位，百位一樣再比十位。',
        solution: `${big} > ${sm}`,
      });
    },

    'g2-group': (lv) => {
      /* 每一類都要帶自己的量詞（汽車用「輛」、鉛筆用「枝」），u 是加總時用的單位 */
      const kind = pick([
        { n: '最喜歡的顏色', u: '人', items: [['紅色', '人'], ['藍色', '人'], ['黃色', '人']] },
        { n: '水果', u: '個', items: [['蘋果', '顆'], ['香蕉', '根'], ['橘子', '顆']] },
        { n: '交通工具', u: '輛', items: [['汽車', '輛'], ['機車', '輛'], ['腳踏車', '輛']] },
        { n: '文具', u: '件', items: [['鉛筆', '枝'], ['橡皮擦', '塊'], ['尺', '把']] },
      ]);
      const names = kind.items.map(([t]) => t);
      /* 三個數量互不相同，不然會出現「相差幾個？」答案是 0 */
      const c = shuffle([...Array(13).keys()].map((i) => i + 3)).slice(0, 3);
      const total = c.reduce((x, y) => x + y, 0);
      const table = kind.items.map(([t, m], i) => `${t} ${c[i]} ${m}`).join('、');
      const mode = R(1, 5);
      if (mode === 1) {
        return numQ(`統計表記錄了${kind.n}的數量：<br>${table}。<br>一共有幾${kind.u}？`, total, {
          unit: kind.u, hint: '把每一類的數量全部加起來。',
          solution: `${c.join(' + ')} = ${total}`,
        });
      }
      if (mode === 2) {
        const mx = Math.max(...c);
        const name = names[c.indexOf(mx)];
        const opts = shuffle(names);
        return mcQ(`統計表：${table}。<br>哪一種<b>最多</b>？`, opts, opts.indexOf(name), {
          hint: '比比看三個數字誰最大。', solution: `${name} ${mx}，最多。`,
        });
      }
      if (mode === 3) {
        const i = R(0, 2); let j = R(0, 2);
        while (j === i) j = R(0, 2);
        const d = Math.abs(c[i] - c[j]);
        /* 兩項量詞不同時（香蕉「根」vs 蘋果「顆」）不能挑其中一個，
         * 要退回這一類共用的單位，否則會問出「香蕉和蘋果相差幾根」 */
        const m = kind.items[i][1] === kind.items[j][1] ? kind.items[i][1] : kind.u;
        return numQ(`統計表：${table}。<br>${names[i]}和${names[j]}相差幾${m}？`, d, {
          unit: m, hint: '大的減小的。',
          solution: `${Math.max(c[i], c[j])} − ${Math.min(c[i], c[j])} = ${d}`,
        });
      }
      if (mode === 4) {
        const mn = Math.min(...c);
        const name = names[c.indexOf(mn)];
        const opts = shuffle(names);
        return mcQ(`統計表：${table}。<br>哪一種<b>最少</b>？`, opts, opts.indexOf(name), {
          hint: '找最小的數字。', solution: `${name}只有 ${mn}，最少。`,
        });
      }
      const i = R(0, 2), more = R(2, 8);
      const m = kind.items[i][1];
      return numQ(`統計表：${table}。<br>如果${names[i]}再增加 ${more} ${m}，${names[i]}會變成幾${m}？`,
        c[i] + more, {
          unit: m, hint: '原來的數量加上新增的數量。',
          solution: `${c[i]} + ${more} = ${c[i] + more}`,
        });
    },

    /* 五邊形、六邊形原本放在一年級的形狀辨識裡，
     * 但一年級課本只到三角形、正方形、長方形、圓形，
     * 多邊形的邊數與頂點數是二年級的「平面圖形」，所以搬到這裡。 */
    'g2-shape2': (lv) => {
      const shapes = [
        { n: '三角形', e: 3 },
        { n: '四邊形', e: 4 },
        { n: '五邊形', e: 5 },
        { n: '六邊形', e: 6 },
      ];
      const s = pick(shapes);
      const mode = lv === 1 ? R(1, 2) : R(1, 4);
      if (mode === 1) {
        /* 邊的量詞是「條」，頂點是「個」 */
        return mcFromNumber(`${s.n}有幾條邊？`, s.e, {
          span: 3, min: 3,
          hint: '圖形的名字裡就藏著答案。',
          solution: `${s.n}有 ${s.e} 條邊。`,
          art: { kind: 'shape', list: [s.n] },
        });
      }
      if (mode === 2) {
        return mcFromNumber(`${s.n}有幾個頂點？`, s.e, {
          span: 3, min: 3,
          hint: '多邊形的頂點數和邊數一樣多。',
          solution: `${s.n}有 ${s.e} 個頂點，和邊數一樣多。`,
          /* 「頂點」是這個單元的新詞。把點標出來，這個詞指的是哪裡就不必用講的。 */
          art: { kind: 'shape', list: [s.n], dots: true },
        });
      }
      if (mode === 3) {
        const opts = shuffle(shapes.map((x) => x.n));
        return mcQ(`有 ${s.e} 條邊的圖形叫什麼？`, opts, opts.indexOf(s.n), {
          hint: '幾條邊就叫幾邊形。',
          solution: `${s.e} 條邊的圖形就是${s.n}。`,
        });
      }
      /* 比較題的兩個圖形必須不同，不然會出現「六邊形比六邊形多幾條邊」這種 0 */
      const 小 = pick(shapes.slice(0, 3));
      const 大 = pick(shapes.filter((x) => x.e > 小.e));
      return numQ(`${大.n}比${小.n}多幾條邊？`, 大.e - 小.e, {
        unit: '條', hint: '先數出兩個圖形各有幾條邊，再相減。',
        solution: `${大.e} − ${小.e} = ${大.e - 小.e}`,
        /* 兩個並排，順序跟題幹一樣（大的在左）。標上名字，才知道哪個是哪個。 */
        art: { kind: 'shape', list: [大.n, 小.n], label: true },
      });
    },
  };

  /* =========================================================
   *  三年級
   * ========================================================= */
  const G3 = {
    'g3-add3': (lv) => {
      const a = R(100, lv === 1 ? 499 : 899);
      const b = R(100, lv === 1 ? 400 : 999 - 100);
      if (Math.random() < 0.5) {
        /* 三位數不能配「操場上有 761 人」「停車場又開進 560 輛車」這種小場景 */
        const s = story('add', a, b, false, ['small']);
        return numQ(s.p, a + b, {
          unit: s.u,
          hint: '直式對齊個位，從個位開始加。',
          solution: `${a} + ${b} = ${a + b}`,
        });
      }
      const big = Math.max(a, b), small = Math.min(a, b);
      const s = story('sub', big, small, false, ['small']);
      return numQ(s.p, big - small, {
        unit: s.u,
        hint: '直式對齊，不夠減就向左邊借位。',
        solution: `${big} − ${small} = ${big - small}`,
      });
    },

    'g3-mul2': (lv) => {
      const a = R(lv === 1 ? 11 : 21, lv === 3 ? 99 : 59);
      const b = R(2, 9);
      if (Math.random() < 0.55) {
        const s = story('mul', b, a, false, ['bigA', 'small']);
        return numQ(s.p, a * b, {
          unit: s.u,
          hint: `${a} × ${b}，可以拆成 ${Math.floor(a / 10) * 10} × ${b} 加 ${a % 10} × ${b}。`,
          solution: `${a} × ${b} = ${a * b}`,
        });
      }
      return numQ(`${a} × ${b} = ?`, a * b, {
        hint: `拆開算：${Math.floor(a / 10) * 10} × ${b} = ${Math.floor(a / 10) * 10 * b}，${a % 10} × ${b} = ${(a % 10) * b}。`,
        solution: `${a} × ${b} = ${a * b}`,
      });
    },

    'g3-div': (lv) => {
      const d = R(2, 9);
      const q0 = R(2, lv === 1 ? 9 : 30);
      const r = lv === 1 ? 0 : R(0, d - 1);
      const n = d * q0 + r;
      if (r === 0 && Math.random() < 0.7) {
        const s = story('div', n, d);
        return numQ(s.p, q0, {
          unit: s.u,
          hint: `想想 ${d} 乘上多少會是 ${n}。`,
          solution: `${d} × ${q0} = ${n}，所以商是 ${q0}`,
        });
      }
      /* 以前兩邊都印「商」，等於先把餘數抄給學生看，這個單元的重點就被送掉了 */
      const askR = r > 0 && Math.random() < 0.5;
      const sol = `${d} × ${q0} = ${d * q0}，${n} − ${d * q0} = ${r}，所以商 ${q0} 餘 ${r}`;
      if (askR) {
        return numQ(`${n} ÷ ${d} = ${q0} ⋯⋯ 餘 <u>？</u><br><span class="note">（請填餘數）</span>`, r, {
          hint: `先算 ${d} × ${q0}，再看被除數還多出多少。`,
          solution: sol,
        });
      }
      return numQ(
        `${n} ÷ ${d} = <u>？</u> ⋯⋯ 餘 ${r}<br><span class="note">（請填商）</span>`,
        q0, {
          hint: '先找出不超過被除數的最大倍數。',
          solution: sol,
        }
      );
    },

    'g3-frac1': (lv) => {
      const d = R(3, lv === 1 ? 6 : 12);
      const mode = pick(['add', 'sub', 'cmp', 'part']);
      if (mode === 'cmp') {
        let n1 = R(1, d - 1), n2 = R(1, d - 1);
        /* 等值情況保留約 15%。以前一律排除，「＝」就變成永遠不是答案的選項，
         * 學生會學到「比較題不要選等號」這種錯誤策略。 */
        if (Math.random() < 0.15) n2 = n1;
        else if (n1 === n2) n2 = n2 === 1 ? n2 + 1 : n2 - 1;
        return mcQ(`比較大小：${F(n1, d)} ◯ ${F(n2, d)}`, ['>', '=', '<'],
          n1 > n2 ? 0 : n1 === n2 ? 1 : 2, {
            hint: '分母相同時，分子大的分數就大；分子也一樣就一樣大。',
            solution: `${n1}/${d} ${n1 > n2 ? '>' : n1 === n2 ? '=' : '<'} ${n2}/${d}`,
          });
      }
      if (mode === 'part') {
        const total = d * R(2, 6);
        /* 題目裡出現的分數要先化到最簡，不然會看到「12 個蘋果的 3/6」 */
        const n = (() => { for (let i = 0; i < 40; i++) { const v = R(1, d - 1); if (gcd(v, d) === 1) return v; } return 1; })();
        return numQ(`${total} 顆蘋果的 ${F(n, d)} 是幾顆？`, (total / d) * n, {
          unit: '顆',
          hint: `先把 ${total} 平分成 ${d} 份，每份 ${total / d} 顆。`,
          solution: `${total} ÷ ${d} × ${n} = ${(total / d) * n}`,
        });
      }
      if (mode === 'add') {
        const n1 = R(1, d - 2), n2 = R(1, d - n1);
        const [rn, rd] = reduce(n1 + n2, d);
        return fracQ(`${F(n1, d)} + ${F(n2, d)} = ?`, rn, rd, {
          hint: '分母不變，分子相加；最後記得約分。',
          solution: `(${n1}+${n2})/${d} = ${n1 + n2}/${d} = ${分數文字(rn, rd)}`,
        });
      }
      const n1 = R(2, d - 1), n2 = R(1, n1 - 1);
      const [rn, rd] = reduce(n1 - n2, d);
      return fracQ(`${F(n1, d)} − ${F(n2, d)} = ?`, rn, rd, {
        hint: '分母不變，分子相減。',
        solution: `(${n1}−${n2})/${d} = ${n1 - n2}/${d} = ${分數文字(rn, rd)}`,
      });
    },

    'g3-perimeter': (lv) => {
      const shape = pick(['rect', 'square', 'tri']);
      if (shape === 'square') {
        const s = R(3, 25);
        return numQ(`一個正方形的邊長是 ${s} 公分，周長是多少公分？`, s * 4, {
          unit: '公分', hint: '正方形四條邊一樣長。', solution: `${s} × 4 = ${s * 4}`,
        });
      }
      if (shape === 'tri') {
        const a = R(3, 20), b = R(3, 20), c = R(Math.abs(a - b) + 1, a + b - 1);
        return numQ(`三角形三邊長分別是 ${a}、${b}、${c} 公分，周長是多少公分？`, a + b + c, {
          unit: '公分', hint: '周長就是所有邊長相加。', solution: `${a} + ${b} + ${c} = ${a + b + c}`,
        });
      }
      const [w, h] = 長寬(3, 30);
      if (lv === 3 && Math.random() < 0.4) {
        const per = (w + h) * 2;
        return numQ(`長方形的周長是 ${per} 公分，長是 ${w} 公分，寬是多少公分？`, h, {
          unit: '公分',
          hint: '周長 ÷ 2 = 長 + 寬。',
          solution: `${per} ÷ 2 = ${per / 2}，${per / 2} − ${w} = ${h}`,
        });
      }
      return numQ(`長方形的長是 ${w} 公分、寬是 ${h} 公分，周長是多少公分？`, (w + h) * 2, {
        unit: '公分',
        hint: '周長 = （長 + 寬）× 2。',
        solution: `(${w} + ${h}) × 2 = ${(w + h) * 2}`,
      });
    },

    'g3-unit': (lv) => {
      const mode = pick(['kg', 'l', 'cmp']);
      if (mode === 'kg') {
        const kg = R(1, 9), g = R(1, 9) * 100;
        if (Math.random() < 0.5) {
          return numQ(`${kg} 公斤 ${g} 公克 = <u>？</u> 公克`, kg * 1000 + g, {
            unit: '公克', hint: '1 公斤 = 1000 公克。', solution: `${kg} × 1000 + ${g} = ${kg * 1000 + g}`,
          });
        }
        return numQ(`${kg * 1000 + g} 公克裡面有幾公斤？（只填整數部分）`, kg, {
          unit: '公斤', hint: '每 1000 公克是 1 公斤。', solution: `${kg * 1000 + g} 公克 = ${kg} 公斤 ${g} 公克`,
        });
      }
      if (mode === 'l') {
        const l = R(1, 9), ml = R(1, 9) * 100;
        return numQ(`${l} 公升 ${ml} 毫升 = <u>？</u> 毫升`, l * 1000 + ml, {
          unit: '毫升', hint: '1 公升 = 1000 毫升。', solution: `${l} × 1000 + ${ml} = ${l * 1000 + ml}`,
        });
      }
      const items = [
        { n: '一個西瓜', u: '公斤' }, { n: '一支鉛筆', u: '公克' },
        { n: '一瓶礦泉水', u: '毫升' }, { n: '一個浴缸的水', u: '公升' },
      ];
      const it = pick(items);
      const opts = shuffle(['公克', '公斤', '毫升', '公升']);
      return mcQ(`量「${it.n}」最適合用哪個單位？`, opts, opts.indexOf(it.u), {
        hint: '想想看它大概有多重（或多少水）。',
        solution: `${it.n}適合用「${it.u}」。`,
      });
    },

    'g3-time3': (lv) => {
      const mode = R(1, 6);
      if (mode === 1) {
        const d = R(2, 6), h = R(1, 23);
        return numQ(`${d} 天 ${h} 小時一共是幾小時？`, d * 24 + h, {
          unit: '小時', hint: '1 天 = 24 小時。', solution: `${d} × 24 + ${h} = ${d * 24 + h}`,
        });
      }
      if (mode === 2) {
        const h = R(2, 9), m = R(1, 59);
        return numQ(`${h} 小時 ${m} 分一共是幾分？`, h * 60 + m, {
          unit: '分', hint: '1 小時 = 60 分。', solution: `${h} × 60 + ${m} = ${h * 60 + m}`,
        });
      }
      if (mode === 3) {
        const m = R(2, 9), s = R(1, 59);
        return numQ(`${m} 分 ${s} 秒一共是幾秒？`, m * 60 + s, {
          unit: '秒', hint: '1 分 = 60 秒。', solution: `${m} × 60 + ${s} = ${m * 60 + s}`,
        });
      }
      if (mode === 4) {
        /* 分一定要進位（m1 + dm > 60），誘答才能是「忘了進位」這個真正的迷思，
         * 而不是「5 點 90 分」這種根本不存在的時刻 */
        const h1 = R(1, 6), m1 = pick([20, 30, 40, 50]);
        const dh = R(1, 4), dm = pick([20, 30, 40, 50].filter((x) => m1 + x > 60));
        const end = h1 * 60 + m1 + dh * 60 + dm;
        const eh = Math.floor(end / 60), em = end % 60;
        /* 情境要配得上長度。dh 最大抽到 4，原本一律寫成「寫作業 4 小時 50 分」——
         * 三年級的孩子知道自己的作業不會寫那麼久，情境一旦不成立，
         * 他就不再把題目當成在描述一件事，直接跳過敘述去抓數字。
         * 兩小時以內還是寫作業，再長就換成講得通的長時間活動。 */
        const 名 = pick(名字);
        const 長 = dh > 2;
        const 事 = 長
          ? `${名}一家人從 ${h1} 點 ${m1} 分出發去外婆家，<br>路上開了 ${dh} 小時 ${dm} 分`
          : `${名}從 ${h1} 點 ${m1} 分開始寫作業，<br>寫了 ${dh} 小時 ${dm} 分`;
        return mcText(`${事}，什麼時候${長 ? '到達' : '寫完'}？`,
          `${eh} 點 ${em} 分`,
          [`${h1 + dh} 點 ${em} 分`,
            `${eh} 點 ${(em + 10) % 60} 分`,
            `${eh + 1} 點 ${em} 分`],
          { hint: '先加小時再加分，分滿 60 要進位。',
            solution: `${h1} 點 ${m1} 分 + ${dh} 小時 = ${h1 + dh} 點 ${m1} 分；再加 ${dm} 分，分超過 60 要進 1 小時，得 ${eh} 點 ${em} 分。` });
      }
      if (mode === 5) {
        const h1 = R(8, 10), h2 = R(13, 16);
        const m1 = pick([15, 30, 45]), m2 = pick([15, 30, 45]);
        const diff = (h2 * 60 + m2) - (h1 * 60 + m1);
        return numQ(`展覽從上午 ${h1} 點 ${m1} 分開放到下午 ${h2 - 12} 點 ${m2} 分。<br>一共開放幾分鐘？`, diff, {
          unit: '分鐘', hint: '下午的時刻要先換成 24 小時制。',
          solution: `${h2 * 60 + m2} − ${h1 * 60 + m1} = ${diff}`,
        });
      }
      const w = R(2, 8);
      return numQ(`${w} 個星期一共是幾天？`, w * 7, {
        unit: '天', hint: '1 星期 = 7 天。', solution: `${w} × 7 = ${w * 7}`,
      });
    },

    'g3-chart': (lv) => {
      const subj = pick([
        { n: '班級喜歡的運動', items: ['籃球', '躲避球', '羽球', '游泳'], u: '人' },
        { n: '一週借書數量', items: ['星期一', '星期二', '星期三', '星期四'], u: '本' },
        { n: '四個班的回收量', items: ['一班', '二班', '三班', '四班'], u: '公斤' },
      ]);
      /* 四項數值互不相同：並列最多時選另一個也對，卻會被判錯；相差也不會是 0 */
      const c = shuffle([...Array(27).keys()].map((i) => i + 4)).slice(0, subj.items.length);
      const total = c.reduce((x, y) => x + y, 0);
      /* 條長 = 數值 × 6px。之前用 █ 重複 round(值/3) 格，21 與 22 都畫成 7 格，
       * 圖跟數字對不起來，學生照圖判讀就會錯。 */
      const bars = subj.items.map((it, i) =>
        `<span class="bchart-row"><span class="bchart-lab">${it}</span>`
        + `<span class="bchart-bar" style="width:${c[i] * 6}px"></span>`
        + `<span class="bchart-val">${c[i]}</span></span>`).join('');
      const head = `<b>${subj.n}</b>（單位：${subj.u}）<span class="bchart">${bars}</span>`;
      const mode = R(1, 5);
      if (mode === 1) {
        return numQ(`${head}<br><br>四項合計是多少${subj.u}？`, total, {
          unit: subj.u, hint: '把長條圖上的數字全部加起來。',
          solution: `${c.join(' + ')} = ${total}`,
        });
      }
      if (mode === 2) {
        const mx = Math.max(...c), mn = Math.min(...c);
        return numQ(`${head}<br><br>最多和最少相差多少${subj.u}？`, mx - mn, {
          unit: subj.u, hint: '先找出最大和最小的長條。',
          solution: `${mx} − ${mn} = ${mx - mn}`,
        });
      }
      if (mode === 3) {
        const mx = Math.max(...c);
        const name = subj.items[c.indexOf(mx)];
        const opts = shuffle([...subj.items]);
        return mcQ(`${head}<br><br>哪一項<b>最多</b>？`, opts, opts.indexOf(name), {
          hint: '最長的那一條就是最多。', solution: `${name}有 ${mx} ${subj.u}。`,
        });
      }
      if (mode === 4) {
        const i = R(0, 3); let j = R(0, 3);
        while (j === i) j = R(0, 3);
        return numQ(`${head}<br><br>${subj.items[i]}和${subj.items[j]}合起來是多少${subj.u}？`, c[i] + c[j], {
          unit: subj.u, hint: '讀出兩項的數值再相加。',
          solution: `${c[i]} + ${c[j]} = ${c[i] + c[j]}`,
        });
      }
      /* 原本這裡出「四項的平均（四捨五入到整數）」。
       * 平均數是五年級（g5-average）、四捨五入是四年級（g4-round），
       * 三年級都還沒學過，改成同一張圖就能回答的「最少是哪一項」。 */
      const mn = Math.min(...c);
      const least = subj.items[c.indexOf(mn)];
      const lopts = shuffle([...subj.items]);
      return mcQ(`${head}<br><br>哪一項<b>最少</b>？`, lopts, lopts.indexOf(least), {
        hint: '最短的那一條就是最少。', solution: `${least}只有 ${mn} ${subj.u}，是四項裡最少的。`,
      });
    },
  };

  /* =========================================================
   *  四年級
   * ========================================================= */
  const G4 = {
    'g4-bignum': (lv) => {
      const mode = pick(['place', 'build', 'cmp']);
      /* 四年級的課本單元就叫「一億以內的數」＝ 最多八位數（99,999,999）。
       * 挑戰級原本給九位數，億位是五年級才教的，所以壓回八位。 */
      const digits = lv === 1 ? 5 : lv === 2 ? 7 : 8;
      let n = R(1, 9);
      for (let i = 1; i < digits; i++) n = n * 10 + R(0, 9);
      if (mode === 'place') {
        const names = ['個', '十', '百', '千', '萬', '十萬', '百萬', '千萬', '億'];
        const pos = R(2, digits - 1);
        const digit = Math.floor(n / 10 ** pos) % 10;
        return numQ(`${n.toLocaleString('en-US')} 這個數中，<b>${names[pos]}位</b>上的數字是多少？`, digit, {
          hint: '從右邊的個位開始往左數。',
          solution: `${names[pos]}位是 ${digit}。`,
        });
      }
      if (mode === 'build') {
        const w = R(1, 99), q = R(1, 9), b = R(0, 9);
        const val = w * 10000 + q * 1000 + b * 100;
        return numQ(`${w} 個萬、${q} 個千、${b} 個百合起來是多少？`, val, {
          hint: '萬 = 10000，千 = 1000，百 = 100。',
          solution: `${w}×10000 + ${q}×1000 + ${b}×100 = ${val}`,
        });
      }
      /* 偏移量要跟著 n 的大小走。原本固定 ±50000，碰到五位數會被夾到下限，
       * 出現「17,257 ◯ 1」這種送分題（約 9%）；比例式偏移永遠不會掉到 0 以下。 */
      const span = Math.max(9, Math.round(n * 0.2));
      /* 偏移往上加有機會衝破一億（八位數 × 1.2）。四年級的範圍就是一億以內，
       * 所以另一個數也要壓在 99,999,999 以內。 */
      let m = Math.min(99999999, n + R(-span, span));
      /* 保留一部分「位數不同」的題目，那才是提示「位數多的比較大」在講的情況 */
      if (Math.random() < 0.2) m = Math.max(1, Math.floor(n / 10));
      /* 等值情況保留約 15%，理由同 g3-frac1：不留等號，學生就學會永遠不選它 */
      if (Math.random() < 0.15) m = n;
      else if (m === n) m += 1;
      return mcQ(`比較大小：<br><span class="big-eq">${n.toLocaleString('en-US')} ◯ ${m.toLocaleString('en-US')}</span>`,
        ['>', '=', '<'], n > m ? 0 : n === m ? 1 : 2, {
          hint: '位數多的比較大；位數一樣就從最高位一位一位比下去。',
          solution: `${n} ${n > m ? '>' : n === m ? '=' : '<'} ${m}`,
        });
    },

    'g4-order': (lv) => {
      const a = R(2, 20), b = R(2, 12), c = R(2, 12), d = R(2, 9);
      if (lv === 1) {
        const ans = a + b * c;
        return numQ(`${a} + ${b} × ${c} = ?`, ans, {
          hint: '先乘除後加減。',
          solution: `${b} × ${c} = ${b * c}，再加 ${a} 得 ${ans}`,
        });
      }
      if (lv === 2) {
        const ans = (a + b) * c;
        return numQ(`( ${a} + ${b} ) × ${c} = ?`, ans, {
          hint: '有括號先算括號裡面。',
          solution: `(${a}+${b}) = ${a + b}，${a + b} × ${c} = ${ans}`,
        });
      }
      const inner = a + b;
      /* 減數不能大過前面算出來的積，四年級還沒學負數 */
      const d3 = Math.min(d, Math.floor(inner * c / 2));
      const ans = inner * c - d3 * 2;
      return numQ(`( ${a} + ${b} ) × ${c} − ${d3} × 2 = ?`, ans, {
        hint: '順序：括號 → 乘除 → 加減。',
        solution: `${inner} × ${c} = ${inner * c}；${d3} × 2 = ${d3 * 2}；${inner * c} − ${d3 * 2} = ${ans}`,
      });
    },

    'g4-factor': (lv) => {
      const mode = pick(['isFactor', 'listCount', 'multiple']);
      if (mode === 'isFactor') {
        const n = pick([12, 14, 15, 16, 18, 20, 21, 24, 25, 27, 28, 30, 32, 35, 36, 40, 42, 45, 48, 50, 54, 56, 60]);
        const cands = [];
        for (let i = 2; i < n; i++) if (n % i === 0) cands.push(i);
        const yes = pick(cands);
        const nos = [];
        for (let i = 2; i < n && nos.length < 3; i++) if (n % i !== 0) nos.push(i);
        const opts = shuffle([yes, ...shuffle(nos).slice(0, 3)]).map(String);
        return mcQ(`下面哪一個數是 <b>${n}</b> 的因數？`, opts, opts.indexOf(String(yes)), {
          hint: '能把它整除（沒有餘數）的才是因數。',
          solution: `${n} ÷ ${yes} = ${n / yes}，整除，所以 ${yes} 是因數。`,
        });
      }
      if (mode === 'listCount') {
        const n = pick([12, 16, 18, 20, 24, 28, 30, 36, 40, 48]);
        let cnt = 0;
        for (let i = 1; i <= n; i++) if (n % i === 0) cnt++;
        return numQ(`${n} 一共有幾個因數？`, cnt, {
          unit: '個',
          hint: '成對找：1 和它本身、2 和 n÷2 ⋯⋯',
          solution: `${n} 的因數有 ${Array.from({ length: n }, (_, i) => i + 1).filter((i) => n % i === 0).join('、')}，共 ${cnt} 個。`,
        });
      }
      const b = R(3, 12), k = R(3, 9);
      return numQ(`${b} 的第 ${k} 個倍數是多少？`, b * k, {
        hint: `倍數就是 ${b} × 1、${b} × 2 ⋯⋯`,
        solution: `${b} × ${k} = ${b * k}`,
      });
    },

    'g4-frac2': (lv) => {
      const d = R(3, 12);
      const mode = lv === 1 ? 'add' : pick(['add', 'sub', 'mixed']);
      if (mode === 'mixed') {
        /* 分數部分要先最簡，否則 4 又 2/8 的答案 34/8 自己就沒化簡，
         * 學生寫 17/4 會被回饋成「最簡分數是 34/8」。gcd(n,d)=1 時 gcd(wd+n,d) 也必為 1。 */
        const w = R(1, 5);
        const n = (() => { for (let i = 0; i < 40; i++) { const v = R(1, d - 1); if (gcd(v, d) === 1) return v; } return 1; })();
        const imp = w * d + n;
        if (Math.random() < 0.5) {
          return fracQ(`把帶分數 ${F(n, d, w)} 化成假分數。`, imp, d, {
            hint: `整數部分 × 分母 + 分子 = ${w} × ${d} + ${n}`,
            solution: `${w} × ${d} + ${n} = ${imp}，所以是 ${imp}/${d}`,
          });
        }
        return numQ(`假分數 ${F(imp, d)} 的整數部分是多少？`, w, {
          hint: `用 ${imp} ÷ ${d}，商就是整數部分。`,
          solution: `${imp} ÷ ${d} = ${w} ⋯ ${n}，所以是 ${w} 又 ${n}/${d}`,
        });
      }
      if (mode === 'add') {
        const n1 = R(1, d - 1), n2 = R(1, d - 1);
        const [rn, rd] = reduce(n1 + n2, d);
        return fracQ(`${F(n1, d)} + ${F(n2, d)} = ?<br><span class="note">（結果請約分到最簡，可用假分數）</span>`, rn, rd, {
          hint: '同分母：分子相加，分母不變。',
          solution: `${n1 + n2}/${d} = ${分數文字(rn, rd)}`,
        });
      }
      const n1 = R(2, d), n2 = R(1, n1 - 1);
      const [rn, rd] = reduce(n1 - n2, d);
      return fracQ(`${F(n1, d)} − ${F(n2, d)} = ?`, rn, rd, {
        hint: '同分母：分子相減。',
        solution: `${n1 - n2}/${d} = ${分數文字(rn, rd)}`,
      });
    },

    'g4-decimal': (lv) => {
      const dp = lv === 3 ? 2 : 1;
      /* 一定要留小數部分，否則小數單元會冒出「84 + 12 = ?」這種純整數題 */
      /* 情境題的數值要留在生活尺度內，否則會冒出「水桶裡有 92.3 公升」「上午走了 88.8 公里」 */
      const dec = (hi) => {
        for (let i = 0; i < 60; i++) {
          const v = R(10, hi * 10 ** dp);
          if (v % 10 ** dp !== 0) return round(v / 10 ** dp, dp);
        }
        return round(1 + 1 / 10 ** dp, dp);
      };
      /* 台幣沒有小數，錢的情境不能拿來當小數題 */
      if (Math.random() < 0.5) {
        /* 加法兩數各壓到 10 以內，否則「水桶 17.55 + 18.85 公升」這種總量
         * 會超出生活尺度，可用的情境也會被 cap 擋光只剩裸算式 */
        const a = dec(10);
        const b = dec(10);
        const s = story('qAdd', a, b, false, ['cash', 'clock']);
        return numQ(s.p, round(a + b, dp), {
          unit: s.u,
          hint: '直式要把小數點對齊。',
          solution: `${a} + ${b} = ${round(a + b, dp)}`,
        });
      }
      let a = dec(20);
      let b = dec(20);
      if (b > a) [a, b] = [b, a];
      const s = story('qSub', a, b, false, ['cash', 'clock']);
      return numQ(s.p, round(a - b, dp), {
        unit: s.u,
        hint: '小數點對齊，位數不夠補 0。',
        solution: `${a} − ${b} = ${round(a - b, dp)}`,
      });
    },

    'g4-area': (lv) => {
      const mode = pick(['rect', 'square', 'back', 'lshape']);
      if (mode === 'square') {
        const s = R(3, 20);
        return numQ(`邊長 ${s} 公分的正方形，面積是多少平方公分？`, s * s, {
          unit: '平方公分', hint: '面積 = 邊長 × 邊長。', solution: `${s} × ${s} = ${s * s}`,
        });
      }
      if (mode === 'back' && lv >= 2) {
        const [w, h] = 長寬(3, 20);
        return numQ(`長方形的面積是 ${w * h} 平方公分，長是 ${w} 公分，寬是多少公分？`, h, {
          unit: '公分', hint: '寬 = 面積 ÷ 長。', solution: `${w * h} ÷ ${w} = ${h}`,
        });
      }
      if (mode === 'lshape' && lv === 3) {
        const a = R(5, 15), b = R(5, 15), c = R(2, a - 2), d = R(2, b - 2);
        const area = a * b - c * d;
        return numQ(
          `一個 ${a} × ${b} 公分的長方形紙，從角落剪掉一塊 ${c} × ${d} 公分的小長方形。<br>剩下的面積是多少平方公分？`,
          area, {
            unit: '平方公分',
            hint: '大長方形面積減掉剪掉的部分。',
            solution: `${a}×${b} = ${a * b}；${c}×${d} = ${c * d}；${a * b} − ${c * d} = ${area}`,
          }
        );
      }
      const [w, h] = 長寬(3, 25);
      /* 星際版：面積＝太空基地建設。單位要跟著換成公尺 ——
       * 一塊 25 公分的太陽能板場說不通，數學本身完全一樣。 */
      if (星際皮()) {
        return numQ(`太空基地要鋪一塊長 ${w} 公尺、寬 ${h} 公尺的長方形太陽能板場。<br>這塊板場的面積是多少平方公尺？`, w * h, {
          unit: '平方公尺', hint: '面積 = 長 × 寬。', solution: `${w} × ${h} = ${w * h}`,
        });
      }
      return numQ(`長 ${w} 公分、寬 ${h} 公分的長方形，面積是多少平方公分？`, w * h, {
        unit: '平方公分', hint: '面積 = 長 × 寬。', solution: `${w} × ${h} = ${w * h}`,
      });
    },

    'g4-angle': (lv) => {
      /* 原本還有一個 'tri'（三角形內角和 180°）。內角和是五年級的
       * 「三角形與四邊形的性質」，四年級只量角、認角的種類，
       * 所以那一型搬到 g5-area5 去了。 */
      const mode = pick(['type', 'sum']);
      if (mode === 'type') {
        const deg = pick([R(1, 89), 90, R(91, 179), 180]);
        const name = deg < 90 ? '銳角' : deg === 90 ? '直角' : deg < 180 ? '鈍角' : '平角';
        const opts = ['銳角', '直角', '鈍角', '平角'];
        return mcQ(`${deg}° 的角是哪一種角？`, opts, opts.indexOf(name), {
          hint: '小於 90° 是銳角，等於 90° 是直角，介於 90°～180° 是鈍角。',
          solution: `${deg}° 是${name}。`,
        });
      }
      const a = R(20, 160);
      return numQ(`一個角是 ${a}°，它的補角（兩角合成平角）是幾度？`, 180 - a, {
        unit: '度', hint: '平角是 180°。', solution: `180 − ${a} = ${180 - a}`,
      });
    },

    'g4-round': (lv) => {
      const place = lv === 1 ? pick([10, 100]) : pick([10, 100, 1000]);
      const name = { 10: '十', 100: '百', 1000: '千' }[place];
      /* 不能剛好是整十／整百，否則會出現「把 180 無條件進入到十位」這種答案等於原數的題 */
      let n = R(place * 2, place * 90);
      if (n % place === 0) n += R(1, place - 1);
      const mode = R(1, 5);
      if (mode === 1) {
        return numQ(`把 ${n} 四捨五入到${name}位，是多少？`, Math.round(n / place) * place, {
          hint: `看${name}位的<b>下一位</b>，滿 5 就進位。`,
          solution: `${n} ≈ ${Math.round(n / place) * place}`,
        });
      }
      if (mode === 2) {
        return numQ(`把 ${n} <b>無條件捨去</b>到${name}位，是多少？`, Math.floor(n / place) * place, {
          hint: '後面的位數直接變成 0。',
          solution: `${n} ≈ ${Math.floor(n / place) * place}`,
        });
      }
      if (mode === 3) {
        return numQ(`把 ${n} <b>無條件進入</b>到${name}位，是多少？`, Math.ceil(n / place) * place, {
          hint: '只要後面不是 0，就往上進一位。',
          solution: `${n} ≈ ${Math.ceil(n / place) * place}`,
        });
      }
      if (mode === 4) {
        const boxCap = pick([10, 12, 20, 24]);
        const items = R(boxCap * 3 + 1, boxCap * 9 - 1);
        return numQ(`有 ${items} 個蛋要裝盒，每盒裝 ${boxCap} 個。<br>要全部裝完，至少需要幾個盒子？`,
          Math.ceil(items / boxCap), {
            unit: '盒', hint: '剩下不滿一盒也要多拿一個盒子 → 無條件進入。',
            solution: `${items} ÷ ${boxCap} = ${Math.floor(items / boxCap)} ⋯⋯ ${items % boxCap}，所以要 ${Math.ceil(items / boxCap)} 盒`,
          });
      }
      const price = R(15, 60);
      const money = R(price * 3, price * 9);
      return numQ(`一枝筆 ${price} 元，${pick(名字)}帶了 ${money} 元。<br>最多可以買幾枝？`,
        Math.floor(money / price), {
          unit: '枝', hint: '錢不夠買下一枝就買不了 → 無條件捨去。',
          solution: `${money} ÷ ${price} = ${Math.floor(money / price)} ⋯⋯ ${money % price}，最多 ${Math.floor(money / price)} 枝`,
        });
    },
  };

  /* =========================================================
   *  五年級
   * ========================================================= */
  const G5 = {
    'g5-gcdlcm': (lv) => {
      /* 情境題要有意義：刻意讓兩數有共同因數，別出現公因數只有 1 的敘述題 */
      const g0 = pick([2, 3, 4, 5, 6]);
      const a = g0 * R(2, lv === 3 ? 12 : 7);
      let b = g0 * R(2, lv === 3 ? 12 : 7);
      if (a === b) b += g0;
      const G = gcd(a, b), L = lcm(a, b);
      const gcdQ = [
        { u: '', p: `${a} 和 ${b} 的<b>最大公因數</b>是多少？` },
        { u: '公分', p: `兩條繩子分別長 ${a} 公分和 ${b} 公分，<br>都要剪成一樣長且不剩餘，每段最長可以是幾公分？` },
        { u: '人', p: `有 ${a} 顆糖和 ${b} 片餅乾，<br>要平分給小朋友且都不剩，最多可以分給幾個人？` },
        { u: '公分', p: `一塊 ${a} 公分 × ${b} 公分的長方形紙，<br>要剪成一樣大的正方形且不浪費，正方形邊長最長幾公分？` },
        { u: '盒', p: `${a} 枝鉛筆和 ${b} 本筆記本要裝成內容相同的禮盒，<br>最多可以裝成幾盒？` },
        { u: '', p: `(${a}, ${b}) = <u>？</u>` },
      ];
      const lcmQ = [
        { u: '', p: `${a} 和 ${b} 的<b>最小公倍數</b>是多少？` },
        { u: '分鐘', p: `甲車每 ${a} 分鐘發一班，乙車每 ${b} 分鐘發一班。<br>同時發車後，至少再過幾分鐘會再次同時發車？` },
        { u: '公分', p: `用 ${a} 公分 × ${b} 公分的磁磚拼成正方形，<br>最小的正方形邊長是幾公分？` },
        { u: '天', p: `${pick(名字)}每 ${a} 天游泳一次，每 ${b} 天打球一次。<br>今天兩件事剛好同一天，至少再過幾天會再同一天？` },
        { u: '', p: `${a} 和 ${b} 共同的倍數中，最小的是多少？` },
        { u: '', p: `[${a}, ${b}] = <u>？</u>` },
      ];
      if (Math.random() < 0.5) {
        const s = pick(gcdQ);
        return numQ(s.p, G, {
          unit: s.u, hint: '用短除法，把共同的質因數一直除下去。',
          solution: `(${a}, ${b}) = ${G}`,
        });
      }
      const s = pick(lcmQ);
      return numQ(s.p, L, {
        unit: s.u, hint: '最小公倍數 = 兩數相乘 ÷ 最大公因數。',
        solution: `${a} × ${b} ÷ ${G} = ${L}`,
      });
    },

    'g5-frac-add': (lv) => {
      /* 兩個加數都取最簡真分數，否則題目會先出現 3/6 這種沒化簡的分數 */
      const [n1, d1] = 真分數(2, 9);
      let [n2, d2] = 真分數(2, 12);
      for (let i = 0; i < 20 && d2 === d1; i++) [n2, d2] = 真分數(2, 12);
      if (d2 === d1) return G5['g5-frac-add'](lv);
      const L = lcm(d1, d2);
      if (Math.random() < 0.5) {
        const [rn, rd] = reduce(n1 * (L / d1) + n2 * (L / d2), L);
        const s = story('qAdd', F(n1, d1), F(n2, d2), false, ['cash', 'clock']);
        return fracQ(s.p, rn, rd, {
          unit: s.u,
          hint: `先通分成分母 ${L}。`,
          solution: `${n1 * (L / d1)}/${L} + ${n2 * (L / d2)}/${L} = ${n1 * (L / d1) + n2 * (L / d2)}/${L} = ${分數文字(rn, rd)}`,
        });
      }
      /* 相減也要維持異分母原樣（之前先幫學生通分成 22/33 − 3/33，單元就白練了） */
      let [p1, q1, p2, q2] = [n1, d1, n2, d2];
      if (p1 / q1 < p2 / q2) { [p1, q1, p2, q2] = [p2, q2, p1, q1]; }
      if (p1 / q1 === p2 / q2) return G5['g5-frac-add'](lv);
      const A = p1 * (L / q1), B = p2 * (L / q2);
      const [rn, rd] = reduce(A - B, L);
      const s = story('qSub', F(p1, q1), F(p2, q2), false, ['cash', 'clock']);
      return fracQ(`${s.p}<br><span class="note">（請化到最簡分數）</span>`, rn, rd, {
        unit: s.u,
        hint: `先通分成分母 ${L}，再相減。`,
        solution: `${A}/${L} − ${B}/${L} = ${A - B}/${L} = ${分數文字(rn, rd)}`,
      });
    },

    'g5-frac-mul': (lv) => {
      /* 第一個量可以是假分數，但「其中的 {b}」一定要是真分數，不然會變成「用掉其中的 5/4」 */
      const [n1, d1] = 最簡分數(2, 10, 9);
      const [n2, d2] = 真分數(2, 10);
      if (Math.random() < 0.4) {
        const whole = R(2, 20);
        const [rn, rd] = reduce(n1 * whole, d1);
        const s = story('qMul', F(n1, d1), whole, false, ['cash']);
        return fracQ(s.p, rn, rd, {
          unit: s.u,
          hint: '整數乘分子，分母不變。',
          solution: `${whole} × ${n1} = ${whole * n1}，${whole * n1}/${d1} = ${分數文字(rn, rd)}`,
        });
      }
      const [rn, rd] = reduce(n1 * n2, d1 * d2);
      const s = story('fracOf', F(n1, d1), F(n2, d2), false, ['cash']);
      return fracQ(s.p, rn, rd, {
        unit: s.u,
        hint: '分子乘分子、分母乘分母，能約分就先約分。',
        solution: `(${n1}×${n2}) / (${d1}×${d2}) = ${n1 * n2}/${d1 * d2} = ${分數文字(rn, rd)}`,
      });
    },

    'g5-dec-mul': (lv) => {
      if (Math.random() < 0.5) {
        const a = 一位小數();
        const b = lv === 1 ? R(2, 9) : 一位小數();
        /* b 是小數時不能用「買了 b 包」「接了 b 段」這類只能整數的情境；台幣也沒有小數 */
        const s = story('qMul', a, b, false, Number.isInteger(b) ? ['cash'] : ['cash', 'intB']);
        return numQ(s.p, round(a * b, 3), {
          unit: s.u,
          hint: '先當整數乘，再數小數點後共有幾位。',
          solution: `${a} × ${b} = ${round(a * b, 3)}`,
        });
      }
      const d = R(2, 9);
      const q0 = 一位小數();
      const n = round(q0 * d, 2);
      /* 商是小數，「裡面有幾個」這種要整數答案的情境不能用 */
      const s = story('qDiv', n, d, false, ['cash', 'intAns']);
      return numQ(s.p, q0, {
        unit: s.u,
        hint: '直式除法，商的小數點對齊被除數。',
        solution: `${n} ÷ ${d} = ${q0}`,
      });
    },

    'g5-percent': (lv) => {
      const mode = pick(['of', 'rate', 'discount']);
      if (mode === 'of') {
        const p = pick([5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 80]);
        const base = R(2, 40) * 10;
        return numQ(`${base} 的 ${p}% 是多少？`, round(base * p / 100, 2), {
          hint: `${p}% = ${p}/100，用乘的。`,
          solution: `${base} × ${p} ÷ 100 = ${round(base * p / 100, 2)}`,
        });
      }
      if (mode === 'rate') {
        /* 星際版：濃度＝實驗室溶液調配。總量只取 200/250/400 毫升，
         * 這三個數除出來的百分率最多兩位小數，不會逼孩子去湊一個除不盡的數。 */
        if (星際皮()) {
          const total = pick([200, 250, 400]);
          const part = R(20, total - 20);
          return numQ(`太空實驗室調配 ${total} 毫升的溶液，其中 ${part} 毫升是濃縮營養液。<br>濃縮營養液佔整瓶溶液的百分之幾？<br><span class="note">（只填數字）</span>`,
            round(part / total * 100, 2), {
              unit: '%',
              hint: '部分 ÷ 全部 × 100%。',
              solution: `${part} ÷ ${total} × 100 = ${round(part / total * 100, 2)}%`,
            });
        }
        /* 班級人數要像真的一班，100 人、200 人的「全班」太離譜 */
        const total = pick([20, 25, 40]);
        const part = R(2, total - 2);
        return numQ(`全班 ${total} 人，其中 ${part} 人戴眼鏡，戴眼鏡的人佔全班的百分之幾？<br><span class="note">（只填數字）</span>`,
          round(part / total * 100, 2), {
            unit: '%',
            hint: '部分 ÷ 全部 × 100%。',
            solution: `${part} ÷ ${total} × 100 = ${round(part / total * 100, 2)}%`,
          });
      }
      const price = R(2, 50) * 100;
      /* 台灣講「打 7.5 折」，不是「打 75 折」 */
      const off = pick([7, 7.5, 8, 8.5, 9]);
      const rate = off / 10;
      return numQ(`原價 ${price} 元的商品打 ${off} 折，售價是多少元？`, round(price * rate, 2), {
        unit: '元',
        hint: `打 ${off} 折就是付原價的 ${rate * 100}%。`,
        solution: `${price} × ${rate} = ${round(price * rate, 2)}`,
      });
    },

    'g5-volume': (lv) => {
      const mode = pick(['box', 'cube', 'back']);
      if (mode === 'cube') {
        const s = R(2, 12);
        return numQ(`邊長 ${s} 公分的正方體，體積是多少立方公分？`, s ** 3, {
          unit: '立方公分', hint: '體積 = 邊長³。', solution: `${s} × ${s} × ${s} = ${s ** 3}`,
        });
      }
      if (mode === 'back' && lv >= 2) {
        const a = R(2, 12), b = R(2, 12), c = R(2, 12);
        return numQ(`長方體的體積是 ${a * b * c} 立方公分，底面積是 ${a * b} 平方公分，高是多少公分？`, c, {
          unit: '公分', hint: '高 = 體積 ÷ 底面積。', solution: `${a * b * c} ÷ ${a * b} = ${c}`,
        });
      }
      const a = R(2, 15), b = R(2, 15), c = R(2, 15);
      /* 星際版：體積＝燃料儲存艙。邊長換成公尺，不然會冒出一個
       * 15 公分高的「燃料艙」，數學一樣、單位要跟著走。 */
      if (星際皮()) {
        return numQ(`燃料儲存艙是一個長 ${a} 公尺、寬 ${b} 公尺、高 ${c} 公尺的長方體。<br>它的容積是多少立方公尺？`, a * b * c, {
          unit: '立方公尺', hint: '體積 = 長 × 寬 × 高。', solution: `${a} × ${b} × ${c} = ${a * b * c}`,
        });
      }
      return numQ(`長 ${a}、寬 ${b}、高 ${c} 公分的長方體，體積是多少立方公分？`, a * b * c, {
        unit: '立方公分', hint: '體積 = 長 × 寬 × 高。', solution: `${a} × ${b} × ${c} = ${a * b * c}`,
      });
    },

    'g5-average': (lv) => {
      const n = R(3, lv === 1 ? 4 : 6);
      const base = R(40, 95);
      const data = Array.from({ length: n }, () => R(Math.max(0, base - 20), Math.min(100, base + 20)));
      const sum = data.reduce((x, y) => x + y, 0);
      if (lv >= 3 && Math.random() < 0.4) {
        const avg = Math.round(sum / n);
        const target = avg + R(1, 5);
        /* 下一次要考的分數不能超過 100 分 */
        if (target * (n + 1) - sum > 100) return G5['g5-average'](lv);
        return numQ(
          `${n} 次小考成績是 ${data.join('、')} 分。<br>如果想讓 ${n + 1} 次的平均變成 ${target} 分，下一次要考幾分？`,
          target * (n + 1) - sum, {
            unit: '分',
            hint: '總分 = 平均 × 次數。',
            solution: `${target} × ${n + 1} = ${target * (n + 1)}；${target * (n + 1)} − ${sum} = ${target * (n + 1) - sum}`,
          }
        );
      }
      /* 除不盡時答案本來就是近似值：題目要講清楚要四捨五入，詳解也要寫 ≈ 而不是 = */
      const avg = round(sum / n, 2);
      const exact = Math.abs(avg - sum / n) < 1e-12;
      return numQ(`有 ${n} 個數：${data.join('、')}，它們的平均是多少？`
        + (exact ? '' : '<span class="note">（四捨五入到小數第二位）</span>'), avg, {
        hint: '平均 = 總和 ÷ 個數。',
        solution: `(${data.join('+')}) ÷ ${n} = ${sum} ÷ ${n} ${exact ? '=' : '≈'} ${avg}`,
      });
    },

    'g5-area5': (lv) => {
      const mode = R(1, 7);
      if (mode === 7) {
        /* 從四年級的角度量測搬過來：三角形內角和屬於五年級的
         * 「三角形與四邊形的性質」，跟這個模組的三角形題同一個單元。 */
        const a = R(20, 100), b = R(20, 170 - a);
        return numQ(`三角形的兩個角分別是 ${a}° 和 ${b}°。<br>第三個角是幾度？`, 180 - a - b, {
          unit: '度', hint: '三角形內角和是 180°。',
          solution: `180 − ${a} − ${b} = ${180 - a - b}`,
        });
      }
      if (mode === 1) {
        const bb = R(2, 15) * 2, h = R(4, 24);
        return numQ(`一個三角形的底是 ${bb} 公分，高是 ${h} 公分。<br>面積是多少平方公分？`, (bb * h) / 2, {
          unit: '平方公分', hint: '三角形面積 = 底 × 高 ÷ 2。',
          solution: `${bb} × ${h} ÷ 2 = ${(bb * h) / 2}`,
        });
      }
      if (mode === 2) {
        const b = R(4, 30), h = R(4, 24);
        return numQ(`一個平行四邊形的底是 ${b} 公分，高是 ${h} 公分。<br>面積是多少平方公分？`, b * h, {
          unit: '平方公分', hint: '平行四邊形面積 = 底 × 高。',
          solution: `${b} × ${h} = ${b * h}`,
        });
      }
      if (mode === 3) {
        const u = R(3, 18), d = R(u + 1, 30), h = R(2, 12) * 2;
        return numQ(`一個梯形的上底 ${u} 公分、下底 ${d} 公分、高 ${h} 公分。<br>面積是多少平方公分？`,
          ((u + d) * h) / 2, {
            unit: '平方公分', hint: '梯形面積 = (上底 + 下底) × 高 ÷ 2。',
            solution: `(${u} + ${d}) × ${h} ÷ 2 = ${((u + d) * h) / 2}`,
          });
      }
      if (mode === 4) {
        const b = R(2, 10) * 2, h = R(4, 20);
        const area = (b * h) / 2;
        return numQ(`三角形的面積是 ${area} 平方公分，底是 ${b} 公分。<br>高是幾公分？`, h, {
          unit: '公分', hint: '高 = 面積 × 2 ÷ 底。',
          solution: `${area} × 2 ÷ ${b} = ${h}`,
        });
      }
      if (mode === 5) {
        const d1 = R(4, 20) * 2, d2 = R(4, 20);
        return numQ(`一個菱形的兩條對角線分別長 ${d1} 公分和 ${d2} 公分。<br>面積是多少平方公分？`,
          (d1 * d2) / 2, {
            unit: '平方公分', hint: '菱形面積 = 兩對角線相乘 ÷ 2。',
            solution: `${d1} × ${d2} ÷ 2 = ${(d1 * d2) / 2}`,
          });
      }
      const w = R(8, 24), hh = R(8, 24);
      const b2 = R(2, w - 1);
      const h2 = R(1, Math.floor((hh - 1) / 2)) * 2;
      return numQ(
        `一塊 ${w} × ${hh} 公分的長方形紙板，<br>剪掉一個底 ${b2} 公分、高 ${h2} 公分的三角形。<br>剩下的面積是多少平方公分？`,
        w * hh - (b2 * h2) / 2, {
          unit: '平方公分', hint: '先算長方形，再扣掉三角形。',
          solution: `${w * hh} − ${(b2 * h2) / 2} = ${w * hh - (b2 * h2) / 2}`,
        });
    },
  };

  /* =========================================================
   *  六年級
   * ========================================================= */
  const G6 = {
    'g6-frac-div': (lv) => {
      /* 兩個分數都取最簡（不會出現 4/4、6/2），而且被除數要比除數大，
       * 否則「1/2 裡面有幾個 3/4？」答案會不到 1。 */
      let [n1, d1] = 最簡分數(2, 12, 11);
      let [n2, d2] = 最簡分數(2, 12, 9);
      if (n1 / d1 < n2 / d2) { [n1, d1, n2, d2] = [n2, d2, n1, d1]; }
      if (n1 / d1 === n2 / d2) return G6['g6-frac-div'](lv);
      if (Math.random() < 0.35) {
        const whole = R(2, 12);
        const [rn, rd] = reduce(n1 * 1, d1 * whole);
        const s = story('qDiv', F(n1, d1), whole, false, ['cash', 'intAns']);
        return fracQ(s.p, rn, rd, {
          unit: s.u,
          hint: '除以整數，等於乘上它的倒數。',
          solution: `${n1}/${d1} × 1/${whole} = ${n1}/${d1 * whole} = ${分數文字(rn, rd)}`,
        });
      }
      const [rn, rd] = reduce(n1 * d2, d1 * n2);
      /* 商不是整數時，就不能問「可以裝滿幾瓶」「裡面有幾個」 */
      const s = story('fracBy', F(n1, d1), F(n2, d2), false, rd === 1 ? ['cash'] : ['cash', 'intAns']);
      return fracQ(s.p, rn, rd, {
        unit: s.u,
        hint: '除以一個分數，就是乘上它的倒數。',
        solution: `${n1}/${d1} × ${d2}/${n2} = ${n1 * d2}/${d1 * n2} = ${分數文字(rn, rd)}`,
      });
    },

    'g6-ratio': (lv) => {
      const mode = pick(['simplify', 'value', 'share']);
      if (mode === 'simplify') {
        /* a : b 自己要先是最簡比，否則 10 : 30 的「正解」會印成 2 : 6，真正的 1 : 3 根本不在選項裡 */
        const g = R(2, 12);
        const [a, b] = reduce(R(2, 9), R(2, 9));
        if (a === b) return G6['g6-ratio'](lv);
        return mcText(`把 ${a * g} : ${b * g} 化成最簡單整數比。`,
          `${a} : ${b}`,
          [`${b} : ${a}`, `${a * 2} : ${b * 2}`, `${a + 1} : ${b}`],
          { hint: '兩邊同除以最大公因數。', solution: `同除以 ${g}，得 ${a} : ${b}` });
      }
      if (mode === 'value') {
        const a = R(2, 20), b = R(2, 20);
        const [rn, rd] = reduce(a, b);
        return fracQ(`${a} : ${b} 的比值是多少？<span class="note">（用最簡分數）</span>`, rn, rd, {
          hint: '比值 = 前項 ÷ 後項。',
          solution: `${a} ÷ ${b} = ${分數文字(rn, rd)}`,
        });
      }
      /* 兩份不能一樣多，不然「拿比較多的那個人」無從判斷 */
      const a = R(1, 7);
      let b = R(1, 7);
      while (b === a) b = R(1, 7);
      const unit = R(3, 20);
      const total = (a + b) * unit;
      if (星際皮()) {
        return numQ(`${total} 顆能量晶石要按照 ${a} : ${b} 分給兩座學習艙。<br>分到比較多的那一座拿到幾顆？`,
          Math.max(a, b) * unit, {
            unit: '顆',
            hint: `總共分成 ${a + b} 份，先求 1 份是多少。`,
            solution: `${total} ÷ ${a + b} = ${unit}，${unit} × ${Math.max(a, b)} = ${Math.max(a, b) * unit}`,
          });
      }
      return numQ(`把 ${total} 元按照 ${a} : ${b} 分給兩個人，拿比較多的那個人得到多少元？`,
        Math.max(a, b) * unit, {
          unit: '元',
          hint: `總共分成 ${a + b} 份，先求 1 份是多少。`,
          solution: `${total} ÷ ${a + b} = ${unit}，${unit} × ${Math.max(a, b)} = ${Math.max(a, b) * unit}`,
        });
    },

    'g6-propor': (lv) => {
      /* 五種題型原本等機率，於是反比（mode 4、5）佔掉 40%。
       * 但三本課本在六年級都只教正比 —— 康軒「數量關係」、南一「正比」，
       * 反比要到國中一年級的「反比例關係」才正式出現。
       * 模組叫「正比與反比」，所以不是把反比拿掉，而是收成 20%：
       * 正比 30/30/20，反比 10/10。先把正比練熟，再碰反比才讀得懂
       * 「人越多天數越少」為什麼是相乘是定值而不是相除。 */
      const r = R(1, 10);
      const mode = r <= 3 ? 1 : r <= 6 ? 2 : r <= 8 ? 3 : r === 9 ? 4 : 5;
      if (mode === 1) {
        const k = R(2, 15), x1 = R(2, 9), x2 = R(10, 40);
        /* 星際版：比例＝星際地圖比例尺。比例尺本來就是正比，
         * 數學跟「單價 × 數量」一模一樣，只是把單價換成「1 公分代表多遠」。 */
        if (星際皮()) {
          return numQ(
            `星圖上 ${x1} 公分代表實際 ${k * x1} 萬公里。<br>照同一個比例尺，${x2} 公分代表實際多少萬公里？`,
            k * x2, {
              unit: '萬公里',
              hint: '先求 1 公分代表幾萬公里。',
              solution: `${k * x1} ÷ ${x1} = ${k} 萬公里/公分，${k} × ${x2} = ${k * x2}`,
            }
          );
        }
        return numQ(
          `${x1} 支原子筆要 ${k * x1} 元。照同樣的價錢，買 ${x2} 支要多少元？`,
          k * x2, {
            unit: '元',
            hint: '先求 1 支多少錢（單價）。',
            solution: `${k * x1} ÷ ${x1} = ${k} 元/支，${k} × ${x2} = ${k * x2}`,
          }
        );
      }
      if (mode === 2) {
        const k = R(2, 9), t1 = R(2, 8), t2 = R(10, 30);
        if (星際皮()) {
          return numQ(
            `機械手臂 ${t1} 分鐘可以裝好 ${k * t1} 個艙體零件。<br>照同樣的速度，${t2} 分鐘可以裝好幾個？`,
            k * t2, {
              unit: '個', hint: '先求每分鐘裝好幾個。',
              solution: `${k * t1} ÷ ${t1} = ${k} 個/分，${k} × ${t2} = ${k * t2}`,
            }
          );
        }
        return numQ(
          `一台機器 ${t1} 分鐘可以印 ${k * t1} 張海報。<br>照同樣的速度，${t2} 分鐘可以印幾張？`,
          k * t2, {
            unit: '張', hint: '先求每分鐘印幾張。',
            solution: `${k * t1} ÷ ${t1} = ${k} 張/分，${k} × ${t2} = ${k * t2}`,
          }
        );
      }
      if (mode === 3) {
        const k = R(2, 12), a1 = R(2, 9), total = R(20, 60) * k;
        return numQ(
          `${a1} 公斤的麵粉可以做 ${k * a1} 個麵包。<br>要做 ${total} 個麵包，需要幾公斤的麵粉？`,
          round(total / k, 2), {
            unit: '公斤', hint: '1 公斤可做幾個？再用總數去除。',
            solution: `${k * a1} ÷ ${a1} = ${k} 個/公斤；${total} ÷ ${k} = ${round(total / k, 2)}`,
          }
        );
      }
      if (mode === 4) {
        const y = pick([2, 3, 4, 5, 6]);
        const x = pick([12, 18, 24, 36]);
        return mcText(`下列哪一組是<b>反比</b>關係？`,
          `每人分到的糖果數與分的人數（糖果總數 ${x * y} 顆固定）`,
          ['買的鉛筆枝數與總價', '正方形的邊長與周長', '走路的時間與走的距離（速度固定）'],
          { hint: '兩量相乘是定值 → 反比；兩量相除是定值 → 正比。',
            solution: '人數 × 每人分到的數 = 糖果總數（定值），所以成反比。' });
      }
      const work = pick([24, 36, 48, 60, 72, 120]);
      const p1 = pick([2, 3, 4, 6]);
      const p2 = pick([2, 3, 4, 6, 8, 12].filter((x) => x !== p1));
      return numQ(
        `${p1} 個工人 ${work / p1} 天可以完成一件工程。<br>如果改成 ${p2} 個工人，需要幾天？（工作效率相同）`,
        round(work / p2, 2), {
          unit: '天',
          hint: '人數和天數成反比，人數 × 天數是定值。',
          solution: `${p1} × ${work / p1} = ${work}（總工作量）；${work} ÷ ${p2} = ${round(work / p2, 2)}`,
        }
      );
    },

    'g6-circle': (lv) => {
      const r = R(2, 20);
      const mode = pick(['circ', 'area', 'back']);
      if (mode === 'circ') {
        return numQ(`半徑 ${r} 公分的圓，周長是多少公分？<span class="note">（圓周率用 3.14）</span>`,
          round(2 * 3.14 * r, 2), {
            unit: '公分',
            hint: '圓周長 = 2 × π × 半徑。',
            solution: `2 × 3.14 × ${r} = ${round(2 * 3.14 * r, 2)}`,
          });
      }
      if (mode === 'back' && lv >= 2) {
        const d = r * 2;
        return numQ(`一個圓的直徑是 ${d} 公分，面積是多少平方公分？<span class="note">（π = 3.14）</span>`,
          round(3.14 * r * r, 2), {
            unit: '平方公分',
            hint: `半徑是直徑的一半，先求出半徑 ${r}。`,
            solution: `半徑 = ${d} ÷ 2 = ${r}；3.14 × ${r} × ${r} = ${round(3.14 * r * r, 2)}`,
          });
      }
      return numQ(`半徑 ${r} 公分的圓，面積是多少平方公分？<span class="note">（π = 3.14）</span>`,
        round(3.14 * r * r, 2), {
          unit: '平方公分',
          hint: '圓面積 = π × 半徑 × 半徑。',
          solution: `3.14 × ${r} × ${r} = ${round(3.14 * r * r, 2)}`,
        });
    },

    'g6-prism': (lv) => {
      const mode = pick(['tri', 'cyl', 'rect']);
      if (mode === 'cyl') {
        const r = R(2, 10), h = R(3, 20);
        return numQ(`底面半徑 ${r} 公分、高 ${h} 公分的圓柱，體積是多少立方公分？<span class="note">（π = 3.14）</span>`,
          round(3.14 * r * r * h, 2), {
            unit: '立方公分',
            hint: '柱體體積 = 底面積 × 高。',
            solution: `底面積 = 3.14 × ${r}² = ${round(3.14 * r * r, 2)}；× ${h} = ${round(3.14 * r * r * h, 2)}`,
          });
      }
      if (mode === 'tri') {
        const b = R(2, 20), ht = R(2, 20), h = R(3, 20);
        return numQ(`三角柱的底面是底 ${b} 公分、高 ${ht} 公分的三角形，柱高 ${h} 公分。<br>體積是多少立方公分？`,
          round(b * ht / 2 * h, 2), {
            unit: '立方公分',
            hint: '先算三角形底面積 = 底 × 高 ÷ 2。',
            solution: `${b} × ${ht} ÷ 2 = ${b * ht / 2}；× ${h} = ${round(b * ht / 2 * h, 2)}`,
          });
      }
      const a = R(2, 15), b = R(2, 15), h = R(2, 15);
      return numQ(`底面是 ${a} × ${b} 公分的長方形、高 ${h} 公分的柱體，體積是多少立方公分？`, a * b * h, {
        unit: '立方公分', hint: '底面積 × 高。', solution: `${a} × ${b} × ${h} = ${a * b * h}`,
      });
    },

    'g6-speed': (lv) => {
      const v = pick([40, 50, 60, 72, 80, 90, 100]);
      const t = pick([1.5, 2, 2.5, 3, 4]);
      const mode = pick(['d', 'v', 't']);
      const d = round(v * t, 2);
      /* 星際版：速率。載具用月面探測車而不是星艦 —— 這裡的時速只有
       * 40~100 公里，寫成「星艦以時速 60 公里飛行」會被孩子吐槽，
       * 探測車在月球上跑這個速度剛好。數學完全沒動。 */
      if (星際皮()) {
        if (mode === 'd') {
          return numQ(`月面探測車以時速 ${v} 公里前進 ${t} 小時，走了多少公里？`, d, {
            unit: '公里', hint: '距離 = 速率 × 時間。', solution: `${v} × ${t} = ${d}`,
          });
        }
        if (mode === 'v') {
          return numQ(`月面探測車走 ${d} 公里花了 ${t} 小時。<br>它的平均時速是多少公里？`, v, {
            unit: '公里/小時', hint: '速率 = 距離 ÷ 時間。', solution: `${d} ÷ ${t} = ${v}`,
          });
        }
        return numQ(`月面探測車以時速 ${v} 公里前進，要開到 ${d} 公里外的基地。<br>需要幾小時？`, t, {
          unit: '小時', hint: '時間 = 距離 ÷ 速率。', solution: `${d} ÷ ${v} = ${t}`,
        });
      }
      if (mode === 'd') {
        return numQ(`車子以時速 ${v} 公里行駛 ${t} 小時，走了多少公里？`, d, {
          unit: '公里', hint: '距離 = 速率 × 時間。', solution: `${v} × ${t} = ${d}`,
        });
      }
      if (mode === 'v') {
        return numQ(`走 ${d} 公里花了 ${t} 小時，平均時速是多少公里？`, v, {
          unit: '公里/小時', hint: '速率 = 距離 ÷ 時間。', solution: `${d} ÷ ${t} = ${v}`,
        });
      }
      return numQ(`以時速 ${v} 公里前進 ${d} 公里，需要幾小時？`, t, {
        unit: '小時', hint: '時間 = 距離 ÷ 速率。', solution: `${d} ÷ ${v} = ${t}`,
      });
    },

    'g6-algebra': (lv) => {
      const x = R(2, 20);
      const a = R(2, 9), b = R(1, 30);
      if (lv === 1) {
        return numQ(`${a} × <i>x</i> = ${a * x}，<i>x</i> 是多少？`, x, {
          hint: '兩邊同除以係數。',
          solution: `x = ${a * x} ÷ ${a} = ${x}`,
        });
      }
      if (lv === 2) {
        return numQ(`${a}<i>x</i> + ${b} = ${a * x + b}，求 <i>x</i>。`, x, {
          hint: `先兩邊同減 ${b}，再同除以 ${a}。`,
          solution: `${a}x = ${a * x}，x = ${x}`,
        });
      }
      /* lv3 是一場任務的最後 20%，原本固定出「兩邊都有 x」的移項題 ——
       * 那是國中一年級的一元一次方程式，六年級課本只到等量公理（ax ± b = c）。
       * 整個模組 20% 是國中題，對只想把六年級練熟的孩子太重。
       * 改成一半一半：移項降到全場 10%（當成銜接國中的那一題），
       * 另一半換成同樣用等量公理、但多一個除法步驟的「x ÷ a + b = c」。 */
      if (Math.random() < 0.5) {
        const d = pick([2, 3, 4, 5, 6]);
        const xd = x * d; // 先湊成整除，免得出現 x = 7.5
        return numQ(`<i>x</i> ÷ ${d} + ${b} = ${x + b}，求 <i>x</i>。`, xd, {
          hint: `先兩邊同減 ${b}，再兩邊同乘 ${d}。`,
          solution: `x ÷ ${d} = ${x}，x = ${x} × ${d} = ${xd}`,
        });
      }
      const c = R(2, 6);
      const k = (a * x + b) - (a + c) * x; // 右邊常數，可能是負的，不能直接印成「+ -14」
      const rhs = k === 0 ? '' : ` ${k < 0 ? '−' : '+'} ${Math.abs(k)}`;
      return numQ(`${a}<i>x</i> + ${b} = ${a + c}<i>x</i>${rhs}，求 <i>x</i>。`, x, {
        hint: '把含 x 的項移到同一邊、常數移到另一邊。',
        solution: `x = ${x}`,
      });
    },

    'g6-stats': (lv) => {
      const n = R(5, 8);
      /* 每月數量不重複：並列最多時「哪一個月最多」會有兩個正解，但只認第一個 */
      const data = shuffle([...Array(30).keys()].map((i) => i + 1)).slice(0, n);
      const sum = data.reduce((a, b) => a + b, 0);
      const mode = pick(['sum', 'max', 'diff', 'avg']);
      const labels = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月'].slice(0, n);
      const table = `<table class="qtable"><tr>${labels.map((l) => `<th>${l}</th>`).join('')}</tr><tr>${data.map((d) => `<td>${d}</td>`).join('')}</tr></table>`;
      if (mode === 'sum') {
        return numQ(`下表是每月的借書數量（本）：${table}總共借了幾本？`, sum, {
          unit: '本', hint: '把每個月的數量相加。', solution: `${data.join(' + ')} = ${sum}`,
        });
      }
      if (mode === 'max') {
        const mx = Math.max(...data);
        return mcQ(`下表是每月的借書數量（本）：${table}哪一個月借得最多？`,
          labels, data.indexOf(mx), {
            hint: '找出數字最大的那一欄。', solution: `${labels[data.indexOf(mx)]}最多，有 ${mx} 本。`,
          });
      }
      if (mode === 'diff') {
        return numQ(`下表是每月的借書數量（本）：${table}最多的月份比最少的月份多幾本？`,
          Math.max(...data) - Math.min(...data), {
            unit: '本', hint: '最大值減最小值。',
            solution: `${Math.max(...data)} − ${Math.min(...data)} = ${Math.max(...data) - Math.min(...data)}`,
          });
      }
      /* 除不盡時答案本來就是近似值。詳解寫「119 ÷ 6 = 19.83」是個錯的等式，
       * 而且題幹沒說要四捨五入，學生算出 19.8333… 也不知道該填到第幾位。
       * 比照 g5-average：題幹標明四捨五入，詳解用 ≈。 */
      const avg = round(sum / n, 2);
      const exact = Math.abs(avg - sum / n) < 1e-12;
      return numQ(`下表是每月的借書數量（本）：${table}平均每月借幾本？`
        + (exact ? '' : '<span class="note">（四捨五入到小數第二位）</span>'), avg, {
        unit: '本', hint: '總和 ÷ 月數。',
        solution: `${sum} ÷ ${n} ${exact ? '=' : '≈'} ${avg}`,
      });
    },
  };
  /* =========================================================
   *  資優挑戰：不分年級，考思考不考進度
   *  每題只需要四則運算就能解，難的是「怎麼想」
   * ========================================================= */
  /* band 1＝一二年級（20 以內加減、數數、推理）
   * band 2＝三四年級（和差、倍數、植樹、餘數）
   * band 3＝五六年級（分數、比例、組合、角度） */
  const B1 = [
    /* 排隊：前後都數得到自己 */
    (lv) => {
      const 前 = R(1, 4 + lv), 後 = R(1, 4 + lv);
      return numQ(`小逗排隊買冰淇淋。他的前面有 <b>${前}</b> 個人，後面有 <b>${後}</b> 個人。<br>這一排一共有幾個人？`,
        前 + 後 + 1, {
          unit: '人', hint: '別忘了小逗自己也站在隊伍裡。',
          solution: `${前} + ${後} + 1（小逗自己）= ${前 + 後 + 1} 人。`,
        });
    },
    /* 剪繩子：刀數與段數 */
    (lv) => {
      const 刀 = R(2, 4 + lv * 2);
      return numQ(`一條長繩子，從中間剪了 <b>${刀}</b> 刀（每一刀都剪斷）。<br>繩子會變成幾段？`, 刀 + 1, {
        unit: '段', hint: '先想剪 1 刀變幾段、剪 2 刀變幾段，找找看規律。',
        solution: `剪 1 刀 2 段、剪 2 刀 3 段⋯⋯段數永遠比刀數多 1，所以是 ${刀} + 1 = ${刀 + 1} 段。`,
      });
    },
    /* 簡單和差 */
    (lv) => {
      const 差 = R(1, 2 + lv) * 2, 少 = R(2, 5 + lv * 2);
      const 多 = 少 + 差, 和 = 多 + 少;
      return numQ(`小逗和小點一起有 <b>${和}</b> 張貼紙，小逗比小點多 <b>${差}</b> 張。<br>小逗有幾張貼紙？`, 多, {
        unit: '張', hint: `先把小逗多出來的 ${差} 張拿掉，剩下的兩人就一樣多了。`,
        solution: `${和} − ${差} = ${和 - 差}，兩人各 ${少} 張；小逗再加回 ${差} 張 = ${多} 張。`,
      });
    },
    /* 最少幾枚硬幣 */
    () => {
      const 元 = R(2, 19) * 5 + pick([0, 1, 2, 3, 4]);
      let 剩 = 元, 枚 = 0;
      [50, 10, 5, 1].forEach((v) => { 枚 += Math.floor(剩 / v); 剩 %= v; });
      return numQ(`只能用 <b>50 元、10 元、5 元、1 元</b> 的硬幣，湊出 <b>${元}</b> 元。<br>最少要用幾枚硬幣？`, 枚, {
        unit: '枚', hint: '先用最大的硬幣，不夠了再換小的。',
        solution: `先盡量用 50 元，再用 10 元、5 元，最後用 1 元補齊，一共 ${枚} 枚。`,
      });
    },
    /* 邏輯推理：比高矮 */
    () => {
      const 人 = shuffle(['小逗', '小點', '阿星']);
      return mcText(`<b>${人[0]}</b>比<b>${人[1]}</b>高，<b>${人[1]}</b>比<b>${人[2]}</b>高。<br>誰最矮？`,
        人[2], [人[0], 人[1]], {
          hint: `把三個人照高矮排成一排，${人[1]}會在中間。`,
          solution: `由高到矮是 ${人[0]} → ${人[1]} → ${人[2]}，所以${人[2]}最矮。`,
        });
    },
    /* 簡單數列規律 */
    (lv) => {
      const a = R(1, 5), d = pick(lv === 1 ? [2, 5] : [2, 3, 5, 10]);
      const seq = [0, 1, 2, 3].map((i) => a + d * i);
      return numQ(`找出規律，填出下一個數：<br><b>${seq.join('，')}，？</b>`, a + d * 4, {
        hint: '看看前一個數和後一個數差多少。',
        solution: `每次加 ${d}，所以下一個是 ${seq[3]} + ${d} = ${a + d * 4}。`,
      });
    },
    /* 三人分東西：誰拿最多 */
    (lv) => {
      const c = shuffle([...Array(8 + lv * 3).keys()].map((i) => i + 2)).slice(0, 3);
      const 人 = ['小逗', '小點', '阿星'];
      const mx = Math.max(...c);
      return mcText(`${人.map((p, i) => `${p}有 <b>${c[i]}</b> 顆彈珠`).join('、')}。<br>誰的彈珠最多？`,
        人[c.indexOf(mx)], 人.filter((_, i) => c[i] !== mx), {
          hint: '把三個數字排一排，找最大的。',
          solution: `${mx} 最大，所以是${人[c.indexOf(mx)]}。`,
        });
    },
    /* 握手（小人數） */
    () => {
      const n = R(3, 5);
      return numQ(`有 <b>${n}</b> 個小朋友，每兩個人都要握一次手。<br>一共握了幾次手？`, (n * (n - 1)) / 2, {
        unit: '次', hint: `第 1 個人要握 ${n - 1} 次，第 2 個人只剩 ${n - 2} 個人還沒握到⋯⋯`,
        solution: `${Array.from({ length: n - 1 }, (_, i) => n - 1 - i).join(' + ')} = ${(n * (n - 1)) / 2} 次。`,
      });
    },
  ];

  const XG = [
    /* 雞兔同籠 */
    (lv) => {
      const 雞 = R(3, 6 + lv * 4), 兔 = R(3, 6 + lv * 4);
      const 頭 = 雞 + 兔, 腳 = 雞 * 2 + 兔 * 4;
      return numQ(`籠子裡有雞和兔子，從上面數有 <b>${頭}</b> 個頭，從下面數有 <b>${腳}</b> 隻腳。請問兔子有幾隻？`, 兔, {
        unit: '隻', hint: '假設全部都是雞，腳會少算多少？每把一隻雞換成兔子，腳就多 2 隻。',
        solution: `全是雞 → ${頭}×2 = ${頭 * 2} 隻腳，少了 ${腳 - 頭 * 2} 隻；${腳 - 頭 * 2} ÷ 2 = ${兔} 隻兔子。`,
      });
    },
    /* 和差問題 */
    (lv) => {
      const 差 = R(2, 6) * (lv + 1), 小 = R(5, 20 * lv);
      const 大 = 小 + 差, 和 = 大 + 小;
      return numQ(`哥哥和弟弟的積木合起來有 <b>${和}</b> 塊，哥哥比弟弟多 <b>${差}</b> 塊。哥哥有幾塊？`, 大, {
        unit: '塊', hint: '先把多出來的那一段拿掉，剩下的就能平分。',
        solution: `(${和} + ${差}) ÷ 2 = ${大} 塊。`,
      });
    },
    /* 年齡問題 */
    (lv) => {
      /* 從爸爸的年齡反推，不然 2 倍差 5 歲會算出「爸爸 10 歲」 */
      const 倍 = R(2, 2 + lv);
      const 子 = R(Math.ceil(26 / 倍), Math.floor(52 / 倍));
      const 父 = 子 * 倍, 差 = 父 - 子;
      return numQ(`今年爸爸的年齡是兒子的 <b>${倍}</b> 倍，兩人相差 <b>${差}</b> 歲。兒子今年幾歲？`, 子, {
        unit: '歲', hint: '年齡差永遠不變。兒子是 1 份，爸爸是 ' + 倍 + ' 份，差是幾份？',
        solution: `差佔 ${倍 - 1} 份，${差} ÷ ${倍 - 1} = ${子} 歲。`,
      });
    },
    /* 植樹問題 */
    (lv) => {
      const 間隔 = pick([2, 4, 5, 8, 10]), 段 = R(4, 6 + lv * 4);
      const 長 = 間隔 * 段;
      const 兩端 = Math.random() < 0.5;
      return numQ(`一條 <b>${長}</b> 公尺長的直線步道，每隔 <b>${間隔}</b> 公尺種一棵樹${兩端 ? '，<b>兩端都要種</b>' : '，<b>兩端都不種</b>'}。一共要種幾棵？`,
        兩端 ? 段 + 1 : 段 - 1, {
          unit: '棵', hint: `${長} ÷ ${間隔} = ${段}，這是「間隔數」不是樹的棵數。`,
          solution: 兩端 ? `兩端都種：間隔數 + 1 = ${段} + 1 = ${段 + 1} 棵。` : `兩端都不種：間隔數 − 1 = ${段} − 1 = ${段 - 1} 棵。`,
        });
    },
    /* 數列規律 */
    (lv) => {
      const mode = lv === 1 ? pick(['ad', 'ad']) : pick(['ad', 'geo', 'fib', 'sq']);
      let seq = [], ans = 0, why = '';
      if (mode === 'ad') {
        const a = R(2, 9), d = R(2, 7);
        seq = [0, 1, 2, 3, 4].map((i) => a + d * i); ans = a + d * 5;
        why = `每次加 ${d}。`;
      } else if (mode === 'geo') {
        const a = R(1, 4), r = pick([2, 3]);
        seq = [0, 1, 2, 3, 4].map((i) => a * r ** i); ans = a * r ** 5;
        why = `每次乘 ${r}。`;
      } else if (mode === 'fib') {
        seq = [R(1, 4), R(2, 6)];
        for (let i = 2; i < 6; i++) seq.push(seq[i - 1] + seq[i - 2]);
        ans = seq.pop(); why = '每一項是前兩項相加。';
      } else {
        const s = R(1, 4);
        seq = [0, 1, 2, 3, 4].map((i) => (s + i) ** 2); ans = (s + 5) ** 2;
        why = `這些是 ${s}、${s + 1}、${s + 2}… 的平方。`;
      }
      return numQ(`找出規律，填出第 6 個數：<br><b>${seq.join('，')}，？</b>`, ans, {
        hint: '先算出相鄰兩項的差，看看差有沒有規律。', solution: `${why}答案是 ${ans}。`,
      });
    },
    /* 時鐘夾角 */
    () => {
      const h = R(1, 12), m = pick([0, 10, 20, 30, 40]);
      /* h % 12 讓 12 點的時針歸零，否則詳解會寫出「時針 360°」 */
      const ha = round((30 * (h % 12) + 0.5 * m) % 360, 1);
      const ma = 6 * m;
      const raw = round(Math.abs(ha - ma), 1);
      const a = raw > 180 ? round(360 - raw, 1) : raw;
      return numQ(`時鐘指到 <b>${h}:${String(m).padStart(2, '0')}</b> 的時候，時針和分針的夾角是幾度？（取較小的那個角）`, a, {
        unit: '度', hint: '分針每分鐘走 6°，時針每分鐘只走 0.5°，別忘了時針也會移動。',
        /* 超過 180° 時要把「360° −」那一步寫出來，不然詳解的數字會跟答案對不起來 */
        solution: `時針 ${ha}°、分針 ${ma}°，相差 ${raw}°`
          + (raw > 180 ? `，取較小的角 360° − ${raw}° = ${a}°。` : '。'),
      });
    },
    /* 握手 / 連線問題 */
    (lv) => {
      const n = R(5, 6 + lv * 3);
      const 握 = (n * (n - 1)) / 2;
      return numQ(`會議室裡有 <b>${n}</b> 個人，每兩個人都要握一次手。一共握了幾次手？`, 握, {
        unit: '次', hint: `每個人要和另外 ${n - 1} 個人握手，但每次握手被算了兩次。`,
        solution: `${n} × ${n - 1} ÷ 2 = ${握} 次。`,
      });
    },
    /* 工程問題 */
    (lv) => {
      const a = pick([2, 3, 4, 5, 6]), b = pick([3, 4, 6, 8, 12].filter((x) => x !== a));
      const t = (a * b) / (a + b);
      /* a*b 除以 a+b 大多除不盡（例如 3 天與 8 天合做是 24/11 = 2.1818…）。
       * 詳解寫「24/11 = 2.182」是錯的等式，而且題幹沒講要填到第幾位。
       * 比照 g5-average：除不盡就標明四捨五入，詳解改寫 ≈。 */
      const ans = round(t, 3);
      const exact = Math.abs(ans - t) < 1e-12;
      return numQ(`同一件工作，小安自己做要 <b>${a}</b> 天完成，阿哲自己做要 <b>${b}</b> 天完成。兩人一起做，幾天可以完成？`
        + (exact ? '' : '<span class="note">（四捨五入到小數第三位）</span>'), ans, {
        unit: '天', hint: '把整件工作看成 1。小安一天做 1/' + a + '，阿哲一天做 1/' + b + '。',
        solution: `一天合做 1/${a} + 1/${b} = ${a + b}/${a * b}，所以需要 ${a * b}/${a + b} ${exact ? '=' : '≈'} ${ans} 天。`,
      });
    },
    /* 數字謎：倒推（保證每一步都整除） */
    (lv) => {
      const x = R(3, 9 + lv * 6), m = R(2, 5), d = pick([2, 3, 4, 5]);
      const p = (d - ((x * m) % d)) % d + d * R(1, 5);   // 讓 (x·m + p) 可被 d 整除
      const 結果 = (x * m + p) / d;
      return numQ(`我想了一個數：把它乘以 <b>${m}</b>，再加上 <b>${p}</b>，然後除以 <b>${d}</b>，得到 <b>${結果}</b>。我原本想的數是多少？`, x, {
        hint: '把每一步反過來做：先乘回去、再減、再除。',
        solution: `${結果} × ${d} = ${結果 * d}；${結果 * d} − ${p} = ${x * m}；${x * m} ÷ ${m} = ${x}。`,
      });
    },
    /* 盈虧問題 */
    (lv) => {
      const 人 = R(5, 6 + lv * 3), 每人 = R(3, 6);
      const 多 = R(1, 人 - 1), 少 = 人 - 多;
      const 糖 = 人 * 每人 + 多;
      return numQ(`把一袋糖分給小朋友：每人分 <b>${每人}</b> 顆會剩下 <b>${多}</b> 顆，每人分 <b>${每人 + 1}</b> 顆就少 <b>${少}</b> 顆。糖果一共幾顆？`,
        糖, {
          unit: '顆', hint: '兩種分法每人差 1 顆，所以「剩下的 + 不夠的」就是人數。',
          solution: `人數 = ${多} + ${少} = ${人} 人；總數 = ${人} × ${每人} + ${多} = ${糖} 顆。`,
        });
    },
    /* 等差數列求和 */
    (lv) => {
      const n = R(8, 10 + lv * 10), d = pick([1, 2, 3]), a = R(1, 5);
      const last = a + d * (n - 1), sum = ((a + last) * n) / 2;
      return numQ(`把 <b>${a}</b> 開始、每次加 <b>${d}</b> 的數一直寫到第 <b>${n}</b> 個（也就是 ${a}，${a + d}，${a + 2 * d}，⋯，${last}），全部加起來是多少？`, sum, {
        hint: '把頭和尾配成一對：第一個 + 最後一個 = 第二個 + 倒數第二個 = ⋯',
        solution: `(${a} + ${last}) × ${n} ÷ 2 = ${sum}。`,
      });
    },
    /* 邏輯推理：天平換算 */
    () => {
      const a = R(2, 5), b = R(2, 5), c = R(2, 4);
      const x = b * c;                       // x 顆草莓 = b 顆橘子 = a 顆蘋果
      return mcText(`天平上：<b>${a}</b> 顆蘋果和 <b>${b}</b> 顆橘子一樣重，<b>1</b> 顆橘子和 <b>${c}</b> 顆草莓一樣重。<br>那麼 <b>${x}</b> 顆草莓和幾顆蘋果一樣重？`,
        `${a} 顆蘋果`, shuffle([`${b} 顆蘋果`, `${c} 顆蘋果`, `${x} 顆蘋果`, `${a + 1} 顆蘋果`, '1 顆蘋果']), {
          hint: '先把草莓換成橘子，再把橘子換成蘋果。',
          solution: `${x} 顆草莓 ÷ ${c} = ${b} 顆橘子；${b} 顆橘子 = ${a} 顆蘋果。`,
        });
    },
    /* 日期星期 */
    () => {
      const w = ['日', '一', '二', '三', '四', '五', '六'];
      const start = R(0, 6), days = R(15, 120);
      const end = (start + days) % 7;
      return mcText(`今天是星期<b>${w[start]}</b>，再過 <b>${days}</b> 天是星期幾？`,
        `星期${w[end]}`, shuffle(w.filter((x) => x !== w[end]).map((x) => `星期${x}`)), {
          hint: '每 7 天星期就重複一次，所以只要看餘數。',
          solution: `${days} ÷ 7 餘 ${days % 7}，從星期${w[start]} 往後數 ${days % 7} 天 → 星期${w[end]}。`,
        });
    },
  ];

  /* 三四年級只抽不需要分數、角度、組合的那幾題（索引對應上面 XG 的順序） */
  const B2 = [0, 1, 3, 4, 8, 11, 12].map((i) => XG[i]);
  const BANDS = { 'x-genius-1': B1, 'x-genius-2': B2, 'x-genius-3': XG };
  const XGENIUS = (id) => (lv) => { const b = BANDS[id]; return b[R(0, b.length - 1)](lv); };

  /* =========================================================
   *  EX 菁英艙 — 私中入學考
   *  前五個模組是私中入學考的常客（正負數、質因數、濃度、速率、
   *  陰影面積），後四個直接接到國一上與國二上的基礎單元。
   *  難度刻意高過六年級一整階：這一艙不照年級開放，
   *  是給已經把六艙打完、要往私中衝的孩子加練的。
   *
   *  三個共同原則，寫在這裡不在每一支底下重複：
   *   1. 答案一律是整數或最多兩位小數。私中考場不給計算機，
   *      出一題答案是 7.3333… 的，考的就不是數學是耐心。
   *      所以數字全部用「先挑答案、再倒推題目」的方式生成。
   *   2. π 一律取 3.14，跟國小課本一致，題幹也會寫出來。
   *   3. 指數不用 <sup>：全站 CSS 沒有為上標調過行高，
   *      夾在一行題幹裡會把行距頂開，改用「的 n 次方」。
   * ========================================================= */
  const EXG = {
    /* ---- 正負數運算（國一上） ---- */
    'ex-int': (lv) => {
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(3, 4) : R(5, 6);
      if (t === 1) {
        const a = R(8, 45), b = R(8, 60), ans = b - a;
        if (ans === 0) return EXG['ex-int'](lv);
        return numQ(`計算：<b>(−${a}) + ${b}</b>`, ans, {
          hint: '一正一負就相減，結果跟絕對值大的那一個同號。',
          solution: ans > 0
            ? `${b} 的絕對值比較大，所以取正號：${b} − ${a} = ${ans}。`
            : `${a} 的絕對值比較大，所以取負號：−(${a} − ${b}) = ${負(ans)}。`,
        });
      }
      if (t === 2) {
        const a = R(8, 50), b = R(8, 50);
        return numQ(`計算：<b>${a} − (−${b})</b>`, a + b, {
          hint: '減去一個負數，等於加上它的相反數。',
          solution: `${a} − (−${b}) = ${a} + ${b} = ${a + b}。`,
        });
      }
      if (t === 3) {
        const a = R(3, 12), b = R(3, 12), c = pick([2, 3, 4, 6]);
        const p = a * b * c;
        return numQ(`計算：<b>(−${p}) ÷ ${c} × (−${a})</b>`, a * b * a, {
          hint: '先決定符號：負 ÷ 正 得負，負 × 負 得正。',
          solution: `兩個負號相乘得正號；${p} ÷ ${c} = ${a * b}，${a * b} × ${a} = ${a * b * a}。`,
        });
      }
      if (t === 4) {
        const a = R(5, 30), b = R(5, 30), c = R(5, 30), d = Math.abs(a - b);
        return numQ(`計算：<b>|${a} − ${b}| − |−${c}|</b>`, d - c, {
          hint: '絕對值是這個數到 0 的距離，拆開來一定不是負的。',
          solution: `|${a} − ${b}| = ${d}，|−${c}| = ${c}，${d} − ${c} = ${負(d - c)}。`,
        });
      }
      if (t === 5) {
        const a = R(2, 6), n = pick([2, 3]), ans = (-a) ** n;
        return numQ(`計算：<b>(−${a})</b> 的 <b>${n}</b> 次方`, ans, {
          hint: '負數的偶數次方是正的，奇數次方是負的。',
          solution: `${n} 是${n % 2 ? '奇' : '偶'}數，結果為${n % 2 ? '負' : '正'}；${a} 的 ${n} 次方 = ${a ** n}，所以答案是 ${負(ans)}。`,
        });
      }
      const a = R(3, 15), b = R(2, 9), c = R(2, 9), d = R(3, 20);
      return numQ(`計算：<b>−${a} + ${b} × (−${c}) − (−${d})</b>`, -a - b * c + d, {
        hint: '先乘除後加減；「減去負數」要先改寫成「加上正數」。',
        solution: `${b} × (−${c}) = −${b * c}；−${a} − ${b * c} + ${d} = ${負(-a - b * c + d)}。`,
      });
    },

    /* ---- 質因數分解與因數個數 ---- */
    'ex-prime': (lv) => {
      /* 把數字寫成「2 的 2 次方 × 3 × 5」。這個模組叫質因數分解，
       * 但公倍數那兩型的詳解以前只給「最大公因數是 12」這種結論，
       * 孩子看不到結論是怎麼來的，等於把唯一要練的步驟跳過去。
       * 指數 1 不寫「的 1 次方」，跟課本排版一致。 */
      const 分解 = (n) => {
        const out = [];
        let m = n;
        for (let p = 2; p * p <= m; p += 1) {
          let e = 0;
          while (m % p === 0) { m /= p; e += 1; }
          if (e) out.push(e === 1 ? `${p}` : `${p} 的 ${e} 次方`);
        }
        if (m > 1) out.push(`${m}`);
        return out.join(' × ');
      };
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 3) : R(3, 4);
      if (t === 1) {
        const p1 = pick([2, 3]), p2 = pick([5, 7]);
        const e1 = R(2, 4), e2 = R(1, 2);
        const n = p1 ** e1 * p2 ** e2, cnt = (e1 + 1) * (e2 + 1);
        return numQ(`<b>${n}</b> 一共有幾個正因數？`, cnt, {
          unit: '個',
          hint: '先做質因數分解，再把每個質因數的指數加 1，然後乘起來。',
          solution: `${n} = ${p1} 的 ${e1} 次方 × ${p2} 的 ${e2} 次方，`
            + `因數個數 = (${e1} + 1) × (${e2} + 1) = ${cnt} 個。`,
        });
      }
      if (t === 2) {
        const g0 = pick([4, 6, 8, 12, 15]), p = pick([3, 5, 7]), q = pick([2, 4, 9, 11]);
        if (gcd(p, q) !== 1) return EXG['ex-prime'](lv);
        const a = g0 * p, b = g0 * q;
        return numQ(`<b>${a}</b> 和 <b>${b}</b> 的最小公倍數是多少？`, g0 * p * q, {
          hint: '先求最大公因數，最小公倍數 = 兩數相乘 ÷ 最大公因數。',
          solution: `${a} = ${分解(a)}，${b} = ${分解(b)}；共同的部分是 ${g0}，`
            + `所以最小公倍數 = ${a} × ${b} ÷ ${g0} = ${g0 * p * q}。`,
        });
      }
      if (t === 3) {
        const base = pick([2, 3, 5, 6, 7, 10]), sq = R(2, 6);
        const n = base * sq * sq;
        return numQ(`把 <b>${n}</b> 乘以一個最小的正整數，結果就會是完全平方數。這個數是多少？`, base, {
          hint: '先做質因數分解，看看哪些質因數沒有「成雙成對」。',
          solution: `${n} = ${base} × ${sq} × ${sq}，${base} 沒有配對，所以要再乘一次 ${base}；`
            + `${n} × ${base} = ${n * base} = ${base * sq} × ${base * sq}。`,
        });
      }
      /* 乘積 = 最大公因數 × 最小公倍數。
       *
       * 兩個數不能有一個剛好等於最大公因數。原本寫 a = g0、b = g0 × p，
       * 於是最小公倍數也正好是 g0 × p —— 題幹已經把答案印出來了，
       * 整個 LV3 有一半的題目只要把「最小公倍數」那個數字抄下來就對，
       * 連乘除都不用做。
       * 改成 a = g0 × u、b = g0 × v，u 與 v 互質且都大於 1：
       * 最大公因數仍是 g0，最小公倍數是 g0 × u × v，跟兩個數都不一樣，
       * 非得算 g0 × (g0uv) ÷ a 才會出來。 */
      const g0 = pick([6, 8, 12, 18]);
      const u = pick([2, 3, 4, 5]);
      const v = pick([3, 5, 7, 9, 11].filter((x) => gcd(x, u) === 1));
      const a = g0 * u, b = g0 * v, lcm = g0 * u * v;
      return numQ(`兩個數的最大公因數是 <b>${g0}</b>，最小公倍數是 <b>${lcm}</b>，其中一個數是 <b>${a}</b>，另一個數是多少？`, b, {
        hint: '兩數相乘 = 最大公因數 × 最小公倍數，所以另一個數 = 最大公因數 × 最小公倍數 ÷ 已知的那個數。',
        solution: `${g0} × ${lcm} ÷ ${a} = ${b}。驗算：${a} = ${分解(a)}，${b} = ${分解(b)}，`
          + `兩邊共同的部分是 ${g0}，合起來是 ${lcm}。`,
      });
    },

    /* ---- 一元一次方程式（國一上） ---- */
    'ex-linear': (lv) => {
      const sign = (v) => (v < 0 ? `− ${-v}` : `+ ${v}`);
      const t = lv === 1 ? 1 : lv === 2 ? R(2, 3) : R(3, 4);
      if (t === 1) {
        const x = R(2, 20), a = R(2, 9);
        const c = pick([2, 3, 4, 5, 6, 7, 8, 9].filter((v) => v !== a));
        const b = R(1, 30), d = (a - c) * x + b;
        /* d 剛好是 0 的時候，題幹會印出「4x + 10 = 5x + 0」。
         * 「+ 0」在任何課本裡都不會出現，而且它會讓孩子以為那是題目的一部分、
         * 得想辦法處理掉；詳解那行也會變成「0 − 10」。重抽就好。 */
        if (d === 0) return EXG['ex-linear'](lv);
        return numQ(`解方程式：<b>${a}x ${sign(b)} = ${c}x ${sign(d)}</b>，求 x 的值。`, x, {
          hint: '把含 x 的項移到同一邊，常數移到另一邊。',
          solution: `${a}x − ${c}x = ${負(d)} − ${b}，${項(a - c)} = ${負(d - b)}，x = ${x}。`,
        });
      }
      if (t === 2) {
        const x = R(2, 15), a = R(2, 8), b = R(1, 12);
        return numQ(`解方程式：<b>${a}(x + ${b}) = ${a * (x + b)}</b>，求 x 的值。`, x, {
          hint: '先把括號乘開，或是兩邊同除以括號前面那個數。',
          solution: `兩邊同除以 ${a}：x + ${b} = ${x + b}，所以 x = ${x}。`,
        });
      }
      if (t === 3) {
        /* 先選分母再乘出 x，確保 x ÷ 分母 一定整除 */
        const dnm = pick([2, 3, 4, 6]);
        const x = R(2, 12) * dnm, b = R(2, 20);
        return numQ(`解方程式：<b>x ÷ ${dnm} + ${b} = ${x / dnm + b}</b>，求 x 的值。`, x, {
          hint: '先把常數移到等號右邊，再把除法還原成乘法。',
          solution: `x ÷ ${dnm} = ${x / dnm + b} − ${b} = ${x / dnm}，x = ${x / dnm} × ${dnm} = ${x}。`,
        });
      }
      /* 年齡問題：先選答案（幾年後）再倒推父親年齡，保證整數 */
      const k = pick([2, 3, 4]), son = R(6, 14), yr = R(2, 12);
      const dad = k * (son + yr) - yr;
      /* 父子年齡差至少 18 歲。原本只擋 16，於是抽得到「爸爸 31 歲、兒子 14 歲」
       * 這種差 17 歲的組合 —— 數學解得出來，但孩子讀到的是一個 17 歲生小孩的爸爸。
       * 應用題的情境一旦不成立，他就不會再把題目當成真的在描述一件事。
       * 上限 60 不動：再往上就會配出「爸爸 58 歲、兒子 7 歲」那一端的問題。 */
      if (dad < son + 18 || dad > 60) return EXG['ex-linear'](lv);
      return numQ(`爸爸今年 <b>${dad}</b> 歲，兒子今年 <b>${son}</b> 歲。幾年後爸爸的年齡剛好是兒子的 <b>${k}</b> 倍？`, yr, {
        unit: '年',
        hint: `設 x 年後，列式 ${dad} + x = ${k}(${son} + x)。`,
        solution: `${dad} + x = ${項(k)} + ${k * son}，${項(k - 1)} = ${dad - k * son}，x = ${yr} 年。`,
      });
    },

    /* ---- 二元一次聯立（國一下） ---- */
    'ex-simul': (lv) => {
      if (lv >= 3 && Math.random() < 0.5) {
        /* 以前這型叫「半票」，但價格是兩邊各自亂數抽的，
         * 有 75.3% 的題目半票根本不是全票的一半（全票 150、半票 40）。
         * 孩子只要看一眼就知道哪裡怪，而且「半票」這個詞本身帶著條件 ——
         * 真的照字面算 150 ÷ 2 去解，還會被判錯。
         * 改叫「優待票」：售票口本來就有敬老票、學生票這些不是半價的票種，
         * 任何價差都說得通，也不必為了湊整除而把題目變簡單。 */
        const 大 = pick([80, 100, 120, 150]), 小 = pick([40, 50, 60]);
        const x = R(2, 9), y = R(2, 9);
        return numQ(`展覽的全票 <b>${大}</b> 元、優待票 <b>${小}</b> 元。一共買了 <b>${x + y}</b> 張票，付了 <b>${大 * x + 小 * y}</b> 元。買了幾張全票？`, x, {
          unit: '張',
          hint: `先假設全部都買優待票，會比實際少付多少？每換一張全票就多 ${大 - 小} 元。`,
          solution: `全買優待票要 ${小} × ${x + y} = ${小 * (x + y)} 元，差了 ${大 * x + 小 * y - 小 * (x + y)} 元；`
            + `${大 * x + 小 * y - 小 * (x + y)} ÷ ${大 - 小} = ${x} 張全票。`,
        });
      }
      /* 四個係數各有 1/6 機率抽到 1，至少出現一個「1x」的機率是 52.7%，
       * 所以這裡一律走 項()（定義在檔案開頭）把係數 1 省掉。 */
      /* LV1 跟 LV2 原本抽同一組係數（四個都是 1～6），兩個難度出的題目
       * 完全無法分辨 —— LV1 就可能撞到 5x + 6y / 4x + 3y 這種要兩邊互乘的，
       * 而難度條卻寫著「入門」。
       * 現在 LV1 固定讓 x 的係數有一邊是 1：相減前只要乘一條式子，
       * 這正是課本教加減消去法時的第一個例子。LV2 才放開到兩邊都要乘。 */
      const 入門 = lv === 1;
      const x = 入門 ? R(2, 9) : R(2, 15), y = 入門 ? R(2, 9) : R(2, 15);
      const a1 = 入門 ? 1 : R(1, 6), b1 = R(1, 6);
      const a2 = 入門 ? R(2, 5) : R(1, 6), b2 = R(1, 6);
      /* a1b2 = a2b1 代表兩條線平行或重合，解不唯一，整題作廢 */
      if (a1 * b2 === a2 * b1) return EXG['ex-simul'](lv);
      const c1 = a1 * x + b1 * y, c2 = a2 * x + b2 * y;
      const ask = pick(['x', 'y']);
      /* 消 x 之後是 係y = 右。係 是負的就把整條式子變號再印，
       * 「−3y = −27」雖然沒錯，但詳解是拿來照著抄一遍的，不該多一個坑。 */
      const s = b1 * a2 - b2 * a1 < 0 ? -1 : 1;
      const 係 = s * (b1 * a2 - b2 * a1), 右 = s * (c1 * a2 - c2 * a1);
      /* 「× 1」也要省掉。係數省成 x 之後，詳解卻寫「第一式 × 1、第二式 × 2」，
       * 等於自己示範了一個不用做的步驟 —— 孩子照著抄，下次真的會先乘一遍 1。
       * 另一式的係數本來就是 1 時，只要乘另外一條就好。 */
      const 步 = [];
      if (a2 !== 1) 步.push(`第一式 × ${a2}`);
      if (a1 !== 1) 步.push(`第二式 × ${a1}`);
      const 乘 = a1 === a2
        ? `兩式的 x 係數都是 ${a1}，直接相減`
        : `${步.join('、')}，x 的係數都變成 ${a1 * a2}，相減`;
      return numQ(`解聯立方程式：<br><b>${項(a1, 'x')} + ${項(b1, 'y')} = ${c1}</b><br><b>${項(a2, 'x')} + ${項(b2, 'y')} = ${c2}</b><br>求 <b>${ask}</b> 的值。`,
        ask === 'x' ? x : y, {
          hint: '把兩式的 x（或 y）係數乘成一樣大，再相減消掉它。',
          solution: `${乘}得 ${項(係, 'y')} = ${右}，y = ${y}，代回第一式得 x = ${x}。`,
        });
    },

    /* ---- 濃度與混合 ---- */
    /* 所有濃度一律壓在 25% 以下。食鹽在常溫水裡最多只溶得到約 26%，
     * 再多就是沉在杯底的鹽、濃度不會再上去 —— 「濃度 40% 的鹽水」
     * 這杯東西在自然課上是不存在的，而這個年紀的孩子剛好同時在學溶解度。
     * 25% 這條線是照飽和點抓的，不是隨手取的整數。 */
    'ex-concent': (lv) => {
      const t = lv === 1 ? 1 : lv === 2 ? R(1, 2) : R(2, 3);
      if (t === 1) {
        const 鹽 = R(2, 12) * 5, k = pick([3, 4, 9, 19]);
        const 水 = 鹽 * k, 濃 = 100 / (1 + k);
        return numQ(`把 <b>${鹽}</b> 公克的鹽完全溶解在 <b>${水}</b> 公克的水裡，鹽水的濃度是百分之多少？`, 濃, {
          unit: '%',
          hint: '濃度 = 鹽 ÷ 鹽水總重。分母是「鹽水」不是「水」，這一步最多人錯。',
          solution: `鹽水共 ${鹽} + ${水} = ${鹽 + 水} 公克，${鹽} ÷ ${鹽 + 水} = ${濃 / 100}，也就是 ${濃}%。`,
        });
      }
      if (t === 2) {
        const S = R(2, 10) * 5;
        /* k1 原本含 2，也就是 50% 的鹽水，這杯泡不出來。最濃只到 1/4。 */
        const k1 = pick([4, 5, 10]), k2 = pick([5, 10, 20, 25].filter((v) => v > k1));
        const w1 = S * k1, w2 = S * k2;
        return numQ(`濃度 <b>${100 / k1}%</b> 的鹽水 <b>${w1}</b> 公克，再加入 <b>${w2 - w1}</b> 公克的水。新的濃度是百分之多少？`, 100 / k2, {
          unit: '%',
          hint: '加水只會讓鹽水變多，鹽的重量完全沒變。先把鹽算出來。',
          solution: `鹽 = ${w1} × ${100 / k1}% = ${S} 公克；加水後鹽水共 ${w2} 公克，`
            + `${S} ÷ ${w2} = ${1 / k2}，也就是 ${100 / k2}%。`,
        });
      }
      /* 濃的那杯原本抽得到 30% 與 40%，一樣是泡不出來的鹽水，收到 25% 為止。 */
      const c1 = pick([15, 20, 25]), c2 = pick([5, 10]);
      const a = R(1, 4), b = R(1, 4);
      if ((a * c1 + b * c2) % (a + b) !== 0) return EXG['ex-concent'](lv);
      const w1 = a * 100, w2 = b * 100, 濃 = (a * c1 + b * c2) / (a + b);
      return numQ(`濃度 <b>${c1}%</b> 的鹽水 <b>${w1}</b> 公克，和濃度 <b>${c2}%</b> 的鹽水 <b>${w2}</b> 公克倒在一起。混合後的濃度是百分之多少？`, 濃, {
        unit: '%',
        hint: '分別算出兩杯各有多少鹽，加起來再除以總重。',
        solution: `鹽 = ${w1 * c1 / 100} + ${w2 * c2 / 100} = ${(w1 * c1 + w2 * c2) / 100} 公克，`
          + `總重 ${w1 + w2} 公克，${(w1 * c1 + w2 * c2) / 100} ÷ ${w1 + w2} = ${濃}%。`,
      });
    },

    /* ---- 速率綜合：相遇、追及、流水、過橋 ---- */
    'ex-speed': (lv) => {
      /* 相遇與追及的速率是 15～85 公里/小時，那不是「人」走得出來的。
       * 以前題幹寫「小安以每小時 85 公里出發」，數學沒錯，但孩子讀到的是
       * 一個跑得比高速公路還快的國中生 —— 應用題的前提一旦荒謬，
       * 他就不會再把題目當成真的情境在讀，只剩抓數字套公式。
       * 不降速率（降了相遇題的距離也要跟著變小、題目反而變鬆），
       * 改成按速率配交通工具，每個數字都落在該工具的常識範圍裡。 */
      const 載具 = (v) => (v <= 20 ? '騎腳踏車' : v <= 60 ? '騎機車' : '開車');
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 3) : R(3, 4);
      if (t === 1) {
        const a = R(3, 9) * 5, b = R(3, 9) * 5, h = R(2, 6);
        return numQ(`甲、乙兩地相距 <b>${(a + b) * h}</b> 公里。小安${載具(a)}從甲地以每小時 <b>${a}</b> 公里出發，阿哲同時${載具(b)}從乙地以每小時 <b>${b}</b> 公里相向而行。幾小時後兩人相遇？`, h, {
          unit: '小時',
          hint: '相向而行，兩人每小時合起來縮短的距離就是兩個速率相加。',
          solution: `每小時靠近 ${a} + ${b} = ${a + b} 公里，${(a + b) * h} ÷ ${a + b} = ${h} 小時。`,
        });
      }
      if (t === 2) {
        const a = R(2, 8) * 5, d = R(2, 9) * 5, b = a + d, h = R(2, 6);
        return numQ(`小安${載具(a)}以每小時 <b>${a}</b> 公里先出發，阿哲在 <b>${d * h}</b> 公里後方${載具(b)}以每小時 <b>${b}</b> 公里同向追趕。幾小時後追上？`, h, {
          unit: '小時',
          hint: '同向追趕，每小時拉近的距離是兩個速率相減。',
          solution: `每小時追近 ${b} − ${a} = ${d} 公里，${d * h} ÷ ${d} = ${h} 小時。`,
        });
      }
      if (t === 3) {
        const v = R(3, 9) * 5, c = pick([3, 5, 6]), h = R(2, 5);
        return numQ(`一艘船在靜水中的速率是每小時 <b>${v}</b> 公里，河水流速是每小時 <b>${c}</b> 公里。順流而下 <b>${(v + c) * h}</b> 公里，要花幾小時？`, h, {
          unit: '小時',
          hint: '順流時水會幫忙推，實際速率是船速加水流速。',
          solution: `順流速率 = ${v} + ${c} = ${v + c} 公里/小時，${(v + c) * h} ÷ ${v + c} = ${h} 小時。`,
        });
      }
      const L = R(8, 20) * 10, B = R(20, 60) * 10, v = pick([10, 15, 20, 25]);
      if ((L + B) % v !== 0) return EXG['ex-speed'](lv);
      return numQ(`一列長 <b>${L}</b> 公尺的火車，以每秒 <b>${v}</b> 公尺的速率通過一座長 <b>${B}</b> 公尺的橋。從車頭上橋到車尾離開橋，一共要幾秒？`, (L + B) / v, {
        unit: '秒',
        hint: '車尾離開橋的瞬間，火車走的距離是「橋長 + 車身長」，不是只有橋長。',
        solution: `(${B} + ${L}) ÷ ${v} = ${(L + B) / v} 秒。`,
      });
    },

    /* ---- 陰影面積（π 取 3.14） ---- */
    'ex-shade': (lv) => {
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 3) : R(3, 4);
      if (t === 1) {
        const a = R(2, 10) * 2, r = a / 2;
        const ans = round(a * a - 3.14 * r * r, 2);
        return numQ(`一個邊長 <b>${a}</b> 公分的正方形，裡面剛好畫了一個最大的圓。圓以外的陰影面積是多少平方公分？<span class="note">（π 取 3.14）</span>`, ans, {
          unit: '平方公分',
          hint: '最大的圓，直徑就等於正方形的邊長。用正方形面積減掉圓面積。',
          solution: `正方形 ${a} × ${a} = ${a * a}；圓半徑 ${r}，面積 3.14 × ${r} × ${r} = ${round(3.14 * r * r, 2)}；`
            + `相減得 ${ans} 平方公分。`,
        });
      }
      if (t === 2) {
        const r2 = R(2, 6), r1 = r2 + R(2, 6);
        const ans = round(3.14 * (r1 * r1 - r2 * r2), 2);
        return numQ(`兩個同心圓，大圓半徑 <b>${r1}</b> 公分、小圓半徑 <b>${r2}</b> 公分。中間圓環的面積是多少平方公分？<span class="note">（π 取 3.14）</span>`, ans, {
          unit: '平方公分',
          hint: '圓環面積 = 大圓面積 − 小圓面積，可以先把兩個半徑的平方相減。',
          solution: `3.14 × (${r1} × ${r1} − ${r2} × ${r2}) = 3.14 × ${r1 * r1 - r2 * r2} = ${ans} 平方公分。`,
        });
      }
      if (t === 3) {
        const r = R(2, 10), deg = pick([90, 120, 180, 270]);
        /* 這一型是整個模組裡唯一除不盡的：120 度要除以 3（3.14×4×120/360 = 4.1866…），
         * 90 度與 270 度則會跑出小數第三位（r = 5、90 度是 19.625）。
         * 其他三型的答案都是 157r²/100 這種形狀，必定兩位小數，所以只有這裡要講。
         * 不講的話，孩子算出 4.19 被判對、算出 4.1866 也被判對（容許 0.01 誤差），
         * 但他不知道該交哪一個，下次考卷上就會寫錯。 */
        const 精確 = 3.14 * r * r * deg / 360;
        const ans = round(精確, 2);
        const 約 = Math.abs(精確 - ans) > 1e-9 ? '≈' : '=';
        return numQ(`一個半徑 <b>${r}</b> 公分、圓心角 <b>${deg}</b> 度的扇形，面積是多少平方公分？<span class="note">（π 取 3.14，四捨五入到小數第二位）</span>`, ans, {
          unit: '平方公分',
          hint: `扇形是整個圓的 ${deg}/360，先算整圓面積再乘上這個比例。`,
          solution: `整圓 3.14 × ${r} × ${r} = ${round(3.14 * r * r, 2)}；× ${deg}/360 ${約} ${ans} 平方公分。`,
        });
      }
      /* 寬一定要小於長。原本長寬各自亂數，有 28.6% 的機率抽出「長 4 公分、
       * 寬 12 公分」這種自相矛盾的長方形 —— 題目的圖在孩子腦中是橫的，
       * 算出來的數字卻是直的，連要把半圓接在哪一邊都講不通。 */
      const d = R(2, 8) * 2, w = R(2, Math.min(12, d - 1)), r = d / 2;
      const ans = round(d * w + 3.14 * r * r / 2, 2);
      return numQ(`一個長 <b>${d}</b> 公分、寬 <b>${w}</b> 公分的長方形，在長的那一邊外面接上一個直徑 <b>${d}</b> 公分的半圓。整個圖形的面積是多少平方公分？<span class="note">（π 取 3.14）</span>`, ans, {
        unit: '平方公分',
        hint: '拆成長方形和半圓兩塊分別算，再相加。半圓的半徑是直徑的一半。',
        solution: `長方形 ${d} × ${w} = ${d * w}；半圓 3.14 × ${r} × ${r} ÷ 2 = ${round(3.14 * r * r / 2, 2)}；`
          + `相加得 ${ans} 平方公分。`,
      });
    },

    /* ---- 指數律與科學記號（國二上） ---- */
    'ex-power': (lv) => {
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 3) : R(3, 4);
      const a = pick([2, 3, 5, 7]);
      if (t === 1) {
        const m = R(2, 6), n = R(2, 6);
        return numQ(`<b>${a}</b> 的 <b>${m}</b> 次方 × <b>${a}</b> 的 <b>${n}</b> 次方 = <b>${a}</b> 的幾次方？`, m + n, {
          hint: '底數相同的兩個次方相乘，指數要相加。',
          solution: `${m} + ${n} = ${m + n}，所以是 ${a} 的 ${m + n} 次方。`,
        });
      }
      if (t === 2) {
        const m = R(5, 12), n = R(2, 4);
        return numQ(`<b>${a}</b> 的 <b>${m}</b> 次方 ÷ <b>${a}</b> 的 <b>${n}</b> 次方 = <b>${a}</b> 的幾次方？`, m - n, {
          hint: '底數相同的兩個次方相除，指數要相減。',
          solution: `${m} − ${n} = ${m - n}，所以是 ${a} 的 ${m - n} 次方。`,
        });
      }
      if (t === 3) {
        const m = R(2, 5), n = R(2, 4);
        return numQ(`（<b>${a}</b> 的 <b>${m}</b> 次方）的 <b>${n}</b> 次方 = <b>${a}</b> 的幾次方？`, m * n, {
          hint: '次方再取次方，指數要相乘，不是相加。',
          solution: `${m} × ${n} = ${m * n}，所以是 ${a} 的 ${m * n} 次方。`,
        });
      }
      /* 科學記號：負指數那半邊才是私中真正會考的地方。
       *
       * 題幹那個數字一律用字串拼，不要用浮點數乘除再印出來：
       * 4.4 * 10 ** 2 在 JS 裡是 440.00000000000006，而 0.04 走 toFixed(k+1)
       * 會印成「0.040」。兩個都是「看起來就不像課本會出現的數字」，
       * 小孩會先懷疑自己讀錯題目。
       * 這裡直接從兩位有效數字推：d2 是 0 就只有一位有效數字，
       * 大數後面補 k−(位數−1) 個零，小數前面補 k−1 個零，兩種都是整數運算。 */
      const 小 = Math.random() < 0.5;
      const d1 = R(1, 9), d2 = R(0, 9), k = R(2, 6);
      const 有效 = d2 === 0 ? `${d1}` : `${d1}${d2}`;
      const 首 = d2 === 0 ? `${d1}` : `${d1}.${d2}`;
      const v = 小
        ? `0.${'0'.repeat(k - 1)}${有效}`
        : `${有效}${'0'.repeat(k - (有效.length - 1))}`;
      const 指 = 小 ? -k : k;
      return numQ(`把 <b>${v}</b> 寫成科學記號 <b>${首} × 10</b> 的 n 次方，n 是多少？`, 指, {
        hint: '科學記號的前面那個數要落在 1 到 10 之間；小數要往右移幾位，指數就是負幾。',
        solution: 小
          ? `小數點往右移 ${k} 位才變成 ${首}，所以 n = −${k}。`
          : `小數點往左移 ${k} 位才變成 ${首}，所以 n = ${k}。`,
      });
    },

    /* ---- 平方根與畢氏定理（國二） ---- */
    'ex-sqrt': (lv) => {
      /* 畢氏三元數組。原本只有 10 組，而 t=2、t=3 兩種題型都從這裡抽 ——
       * 一場 10 題裡出現兩次「3、4、5」是常態，練到第三場就開始背答案。
       * 補到 24 組（都驗算過 p²+q²=c²，股長壓在 63 以內，私中筆算得動）。 */
      const 三角 = [[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [7, 24, 25],
        [9, 12, 15], [20, 21, 29], [9, 40, 41], [12, 16, 20], [10, 24, 26],
        [15, 20, 25], [30, 40, 50], [18, 24, 30], [21, 28, 35], [24, 32, 40],
        [12, 35, 37], [16, 30, 34], [11, 60, 61], [20, 48, 52], [15, 36, 39],
        [14, 48, 50], [28, 45, 53], [33, 56, 65], [16, 63, 65]];
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 3) : R(3, 4);
      if (t === 1) {
        /* 11～60：上界從 40 拉到 60，被開的數到 3600。
         * 開平方本來就是「看個位、估十位」，位數多一位反而更需要估算。 */
        const n = R(11, 60);
        return numQ(`<b>${n * n}</b> 的正平方根是多少？`, n, {
          hint: '想想看哪一個數自己乘自己會等於它。先看個位數字可以縮小範圍。',
          solution: `${n} × ${n} = ${n * n}，所以正平方根是 ${n}。`,
        });
      }
      if (t === 2) {
        const [p, q] = pick(三角).slice(0, 2);
        const c = Math.round(Math.sqrt(p * p + q * q));
        return numQ(`一個直角三角形的兩股分別長 <b>${p}</b> 公分和 <b>${q}</b> 公分，斜邊長幾公分？`, c, {
          unit: '公分',
          hint: '畢氏定理：兩股的平方和等於斜邊的平方。',
          solution: `${p} × ${p} + ${q} × ${q} = ${p * p} + ${q * q} = ${c * c}，${c} × ${c} = ${c * c}，所以斜邊 ${c} 公分。`,
        });
      }
      if (t === 3) {
        const [p, q, c] = pick(三角);
        const 給 = Math.random() < 0.5 ? p : q, 求 = 給 === p ? q : p;
        return numQ(`一個直角三角形的斜邊長 <b>${c}</b> 公分，其中一股長 <b>${給}</b> 公分。另一股長幾公分？`, 求, {
          unit: '公分',
          hint: '畢氏定理反過來用：斜邊的平方減掉已知股的平方。',
          solution: `${c} × ${c} − ${給} × ${給} = ${c * c} − ${給 * 給} = ${求 * 求}，開平方得 ${求} 公分。`,
        });
      }
      /* k 2～12、m 十個無平方因數的數（有平方因數的話「化簡成 a×根號 m」
       * 就不只一種寫法，答案會變成兩個都對）。原本 8×5＝40 種，現在 11×10＝110 種。 */
      const k = R(2, 12), m = pick([2, 3, 5, 6, 7, 10, 11, 13, 14, 15]);
      return numQ(`把 <b>根號 ${k * k * m}</b> 化簡成 <b>a × 根號 ${m}</b> 的樣子，a 是多少？`, k, {
        hint: '先把根號裡的數拆成「完全平方數 × 剩下的」，完全平方那一半可以開出來。',
        solution: `${k * k * m} = ${k * k} × ${m}，根號 ${k * k} = ${k}，所以 a = ${k}。`,
      });
    },

    /* ---- 工程問題（綜合應用）----
     * 私中考題裡的工程問題幾乎一定出現，但這個站原本只有 g6-propor 擦到邊，
     * 那裡練的是「正比反比」，不是「甲乙合作要幾天」。
     *
     * 數字一律先選「合作天數」再倒推，不是隨便挑兩個數再去算 ——
     * 隨機挑的話答案多半是 7.2 天這種小數，孩子算到一半就會以為自己錯了。 */
    'ex-work': (lv) => {
      /* 第一級放兩型（合作天數、水管注水）而不是一型。
       * 一型的話一場十題的前四題題幹骨架完全一樣，buildMission 的去重會一直
       * 退貨、空轉掉大半個 guard，最後還是印出三題長得一模一樣的題目。
       * 這兩型數學完全相同、情境不同，當第一級剛好。 */
      const t = lv === 1 ? pick([1, 3]) : lv === 2 ? R(2, 3) : R(3, 4);
      /* 一組「單獨 a 天、單獨 b 天、合作剛好整數天」的解。
       * 1/a + 1/b = 1/c 的整數解，手算驗過。 */
      const 組 = [[3, 6, 2], [4, 12, 3], [6, 12, 4], [10, 15, 6], [12, 24, 8],
        [20, 30, 12], [15, 10, 6], [8, 24, 6], [9, 18, 6], [14, 35, 10],
        [21, 28, 12], [5, 20, 4], [18, 9, 6], [30, 20, 12], [16, 48, 12]];
      if (t === 1) {
        const [a, b, c] = pick(組);
        return numQ(`一件工程，甲單獨做要 <b>${a}</b> 天完成，乙單獨做要 <b>${b}</b> 天完成。兩人合作幾天可以完成？`, c, {
          unit: '天',
          hint: `把整件工程當成 1。甲一天做 1/${a}，乙一天做 1/${b}，加起來就是合作一天的量。`,
          solution: `甲一天做 1/${a}，乙一天做 1/${b}，合作一天做 1/${a} + 1/${b} = 1/${c}，所以 ${c} 天完成。`,
        });
      }
      if (t === 2) {
        /* 反過來問：知道合作與其中一人，求另一人。同一組數字換一個問法，
         * 但要練的步驟完全不同（這一型要先做減法）。 */
        const [a, b, c] = pick(組);
        return numQ(`一件工程，甲乙合作 <b>${c}</b> 天完成；甲單獨做要 <b>${a}</b> 天。乙單獨做要幾天？`, b, {
          unit: '天',
          hint: '合作一天的量減掉甲一天的量，剩下的就是乙一天的量。',
          solution: `合作一天做 1/${c}，甲一天做 1/${a}，乙一天做 1/${c} − 1/${a} = 1/${b}，所以乙要 ${b} 天。`,
        });
      }
      if (t === 3) {
        /* 水管注水：同一個數學，換成水池。換情境不是為了好玩 ——
         * 私中題目就是在同一個算式上換皮，看得出來是同一題才算真的會。 */
        const [a, b, c] = pick(組);
        return numQ(`一個空水池，甲管單獨注滿要 <b>${a}</b> 小時，乙管單獨注滿要 <b>${b}</b> 小時。兩管同時開，幾小時注滿？`, c, {
          unit: '小時',
          hint: '跟「兩人合作」是同一題：把整池水當成 1，兩管一小時的量加起來。',
          solution: `甲管一小時注 1/${a} 池，乙管 1/${b} 池，合計 1/${c} 池，所以 ${c} 小時注滿。`,
        });
      }
      /* 做一半換人。這一型才是私中真正會考的：要先算「做掉多少」再算剩下的。 */
      const [a, b, c] = pick(組);
      const 先 = R(1, Math.max(1, c - 1));
      /* 甲先做 先 天，做掉 先/a；剩下 (1 − 先/a) 由兩人合作，要 (1 − 先/a) ÷ (1/c) 天。
       * 用分數算到底，答案不是整數就重抽 —— 這一型數字很難控，直接重來最乾淨。 */
      const 剩分子 = a - 先, 答 = (剩分子 * c) / a;
      if (!Number.isInteger(答) || 答 <= 0) return EXG['ex-work'](lv);
      return numQ(`一件工程，甲單獨做要 <b>${a}</b> 天，乙單獨做要 <b>${b}</b> 天。甲先單獨做了 <b>${先}</b> 天後，乙才加入一起做。還要幾天才能完成？`, 答, {
        unit: '天',
        hint: '先算甲自己做掉了幾分之幾，剩下的才是兩人一起要做的量。',
        solution: `甲 ${先} 天做掉 ${先}/${a}，剩下 ${剩分子}/${a}；合作一天做 1/${c}，${剩分子}/${a} ÷ 1/${c} = ${答}，所以還要 ${答} 天。`,
      });
    },

    /* ---- 數列與圖形規律（邏輯推理）----
     * 這一類在私中考卷上的比重很高，而且它不吃計算能力 ——
     * 一個計算還不夠快的孩子也可能很會看規律。放進來是為了讓
     * 「數學好」不要只有一種長相。 */
    'ex-seq': (lv) => {
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 4) : R(4, 6);
      if (t === 1) {
        /* 等差。問第 n 項而不是「下一個」—— 問下一個只要做一次加法，
         * 問第 20 項才逼他找出通項。 */
        const a = R(3, 20), d = R(3, 12), n = pick([12, 15, 20, 25, 30]);
        const 前 = [0, 1, 2, 3].map((i) => a + i * d).join('、');
        return numQ(`數列 <b>${前}、…</b> 照同樣的規律排下去，第 <b>${n}</b> 個數是多少？`, a + (n - 1) * d, {
          hint: `每一項都比前一項多 ${d}。第 n 項 = 第 1 項 + (n − 1) × 公差。`,
          solution: `公差是 ${d}，第 ${n} 項 = ${a} + (${n} − 1) × ${d} = ${a} + ${(n - 1) * d} = ${a + (n - 1) * d}。`,
        });
      }
      if (t === 2) {
        /* 等比。倍數壓在 2、3，項數壓在 7 以內，不然數字會大到沒辦法筆算。 */
        const a = R(2, 6), r = pick([2, 3]), n = R(5, 7);
        const 前 = [0, 1, 2, 3].map((i) => a * r ** i).join('、');
        return numQ(`數列 <b>${前}、…</b> 照同樣的規律排下去，第 <b>${n}</b> 個數是多少？`, a * r ** (n - 1), {
          hint: `這一列不是每次加固定的數，是每次乘以 ${r}。`,
          solution: `公比是 ${r}，第 ${n} 項 = ${a} × ${r} 的 ${n - 1} 次方 = ${a * r ** (n - 1)}。`,
        });
      }
      if (t === 3) {
        /* 等差數列求和。高斯那一招，私中很愛考。 */
        const a = R(2, 9), d = pick([2, 3, 4, 5]), n = pick([10, 12, 15, 20]);
        const 末 = a + (n - 1) * d, 和 = ((a + 末) * n) / 2;
        return numQ(`從 <b>${a}</b> 開始，每次加 <b>${d}</b>，一共寫下 <b>${n}</b> 個數。這 ${n} 個數的總和是多少？`, 和, {
          hint: '頭尾兩個數加起來，跟第二個與倒數第二個加起來是一樣的。配對之後再乘。',
          solution: `最後一個數是 ${a} + (${n} − 1) × ${d} = ${末}；總和 = (${a} + ${末}) × ${n} ÷ 2 = ${和}。`,
        });
      }
      if (t === 4) {
        /* 圖形規律：三角形數／正方形數。用「擺棋子」講，不講公式名稱。 */
        const 型 = pick(['三角', '正方']);
        const n = R(8, 20);
        const ans = 型 === '三角' ? (n * (n + 1)) / 2 : n * n;
        const 前 = [1, 2, 3, 4].map((i) => (型 === '三角' ? (i * (i + 1)) / 2 : i * i)).join('、');
        return numQ(`小逗用棋子排圖形，第 1 到第 4 個圖形分別用了 <b>${前}</b> 顆棋子。照同樣的規律，第 <b>${n}</b> 個圖形要用幾顆棋子？`, ans, {
          hint: 型 === '三角'
            ? '每一層比上一層多一顆：1 + 2 + 3 + … 一路加到 n。'
            : '每一個圖形都排成正方形，邊長就是它是第幾個。',
          solution: 型 === '三角'
            ? `第 ${n} 個是 1 + 2 + … + ${n} = (1 + ${n}) × ${n} ÷ 2 = ${ans} 顆。`
            : `第 ${n} 個是邊長 ${n} 的正方形，${n} × ${n} = ${ans} 顆。`,
        });
      }
      if (t === 5) {
        /* 循環節：求第 n 個是什麼。這一型只要會除法取餘數，但很多孩子想不到。 */
        const 串 = pick([['紅', '黃', '藍'], ['紅', '紅', '黃', '藍'], ['甲', '乙', '丙', '丁', '戊'],
          ['△', '○', '□', '○']]);
        const L = 串.length, n = R(40, 200);
        const idx = ((n - 1) % L);
        const 展 = 串.concat(串).concat(串.slice(0, 2)).join('、');
        return mcText(`一串珠子照 <b>${展}…</b> 的順序一直排下去，第 <b>${n}</b> 顆是什麼？`,
          串[idx], 串.filter((x) => x !== 串[idx]), {
            hint: `每 ${L} 顆重複一次。${n} 除以 ${L}，看餘數是多少。`,
            solution: `每 ${L} 顆一個循環。${n} ÷ ${L} = ${Math.floor(n / L)} 餘 ${n % L}，${n % L === 0
              ? `餘 0 代表剛好排到一個循環的最後一顆，是「${串[L - 1]}」。`
              : `所以是循環裡的第 ${n % L} 顆，也就是「${串[idx]}」。`}`,
          }) || EXG['ex-seq'](lv);
      }
      /* 費氏型：前兩項相加。給前五項問第 n 項，n 壓在 10 以內。 */
      const a = R(1, 5), b = R(2, 8), n = R(8, 10);
      const seq = [a, b];
      while (seq.length < n) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
      return numQ(`數列 <b>${seq.slice(0, 5).join('、')}、…</b> 裡，從第 3 個數開始，每一個數都等於前面兩個數的和。第 <b>${n}</b> 個數是多少？`, seq[n - 1], {
        hint: '不要找「每次加多少」，這一列的規律是「前兩個加起來」。一個一個往下寫就好。',
        solution: `往下接：${seq.join('、')}，第 ${n} 個是 ${seq[n - 1]}。`,
      });
    },

    /* ---- 計數與排列（邏輯推理）----
     * 「有幾種方法」這類題目在私中考卷上也很常見，而且國小課本幾乎沒教。
     * 全部壓在乘法原理、加法原理與簡單組合，不碰階乘符號。 */
    'ex-count': (lv) => {
      const t = lv === 1 ? R(1, 2) : lv === 2 ? R(2, 3) : R(3, 5);
      if (t === 1) {
        /* 乘法原理最素的樣子：兩段路線。 */
        const a = R(3, 6), b = R(3, 6);
        return numQ(`從太空站到月球基地有 <b>${a}</b> 條航線，從月球基地到火星前哨有 <b>${b}</b> 條航線。從太空站經過月球基地到火星前哨，一共有幾種走法？`, a * b, {
          unit: '種',
          hint: '第一段每選一條，第二段都還有同樣多的選擇。這是乘法不是加法。',
          solution: `${a} × ${b} = ${a * b} 種。`,
        });
      }
      if (t === 2) {
        const a = R(3, 5), b = R(3, 5), c = R(2, 4);
        return numQ(`餐廳有 <b>${a}</b> 種主餐、<b>${b}</b> 種配菜、<b>${c}</b> 種飲料，各選一樣組成一份套餐。一共可以組出幾種套餐？`, a * b * c, {
          unit: '種',
          hint: '三個都要選，而且互相不影響，所以三個數字相乘。',
          solution: `${a} × ${b} × ${c} = ${a * b * c} 種。`,
        });
      }
      if (t === 3) {
        /* 排列：n 個人排一列。n 壓在 6 以內，720 已經是孩子算得動的上限。 */
        const n = R(4, 6);
        const ans = [1, 1, 2, 6, 24, 120, 720][n];
        return numQ(`<b>${n}</b> 位太空人排成一列拍照，一共有幾種排法？`, ans, {
          unit: '種',
          hint: `第一個位置有 ${n} 個人可以站，站掉一個之後第二個位置剩 ${n - 1} 個，依此類推。`,
          solution: `${Array.from({ length: n }, (_, i) => n - i).join(' × ')} = ${ans} 種。`,
        });
      }
      if (t === 4) {
        /* 組合：從 n 個挑 2 個（握手問題）。這是最常被算成排列的那一型。 */
        const n = R(5, 12), ans = (n * (n - 1)) / 2;
        return numQ(`<b>${n}</b> 位研究員聚會，每兩個人都握手一次。一共握了幾次手？`, ans, {
          unit: '次',
          hint: `每個人都要跟其他 ${n - 1} 個人握手，但「甲跟乙」和「乙跟甲」是同一次。`,
          solution: `${n} × ${n - 1} = ${n * (n - 1)}，每一次都被算了兩遍，所以 ${n * (n - 1)} ÷ 2 = ${ans} 次。`,
        });
      }
      /* 有限制的排列：某兩個人一定要相鄰（綁在一起當一個）。 */
      const n = R(4, 5);
      const f = [1, 1, 2, 6, 24, 120];
      const ans = f[n - 1] * 2;
      return numQ(`<b>${n}</b> 位太空人排成一列，其中隊長和副隊長一定要站在一起。一共有幾種排法？`, ans, {
        unit: '種',
        hint: '把一定要站在一起的那兩個人綁成一個人，先排，再考慮他們兩個誰左誰右。',
        solution: `綁成一個之後剩 ${n - 1} 個單位，排法 ${Array.from({ length: n - 1 }, (_, i) => n - 1 - i).join(' × ')} = ${f[n - 1]}；兩人之間還有 2 種前後順序，${f[n - 1]} × 2 = ${ans} 種。`,
      });
    },
  };

  /* =========================================================
   *  菁英艙的三個混合模組
   *
   *  這三個不是新的題型，是把已經有的出題函式混起來抽。
   *  私中考卷不會一整張都考同一個單元 —— 真正難的地方從來不是
   *  「會不會算分數」，而是「看到一題的時候，知不知道該用哪一招」。
   *  分單元練永遠練不到那一下，所以要有混合的模組。
   *
   *  三個的差別只在抽題的池子：
   *    ex-review 只抽國小的 → 基礎強化，複習用
   *    ex-multi  只抽多步驟的應用題 → 真的在練「拆解」
   *    ex-mock   整個菁英艙都抽 → 全真模擬，配限時模式跑
   * ========================================================= */
  /** 從一組出題函式裡隨機抽一支來出題。
   *  抽到的那一支自己丟例外（有些函式會用重抽來控數字）時換一支再試，
   *  不要讓整場任務因為一支函式的一次失敗就少一題。 */
  const 混合 = (池) => (lv) => {
    for (let i = 0; i < 12; i++) {
      const g = GENERATORS[pick(池)];
      if (!g) continue;
      try {
        const q = g(lv);
        if (q && q.answer !== undefined && q.answer !== null) return q;
      } catch (e) { /* 換一支 */ }
    }
    /* 十二次都抽不到就回一題最穩的。回 null 的話 buildMission 會一直空轉，
     * 直到 guard 用完才放棄，那一場就變成不足 10 題。 */
    return GENERATORS['g5-frac-add'](lv);
  };
  const EX_REVIEW_POOL = ['g4-order', 'g4-factor', 'g4-frac2', 'g4-decimal', 'g4-area', 'g4-round',
    'g5-gcdlcm', 'g5-frac-add', 'g5-frac-mul', 'g5-dec-mul', 'g5-percent', 'g5-volume', 'g5-average', 'g5-area5',
    'g6-frac-div', 'g6-ratio', 'g6-propor', 'g6-circle', 'g6-prism', 'g6-speed', 'g6-algebra'];
  const EX_MULTI_POOL = ['ex-linear', 'ex-concent', 'ex-speed', 'ex-work',
    'g6-ratio', 'g6-propor', 'g5-percent', 'g5-average', 'ex-simul'];
  const EX_MOCK_POOL = ['ex-int', 'ex-prime', 'ex-linear', 'ex-simul', 'ex-concent', 'ex-speed',
    'ex-shade', 'ex-power', 'ex-sqrt', 'ex-work', 'ex-seq', 'ex-count'];
  EXG['ex-review'] = 混合(EX_REVIEW_POOL);
  EXG['ex-multi'] = 混合(EX_MULTI_POOL);
  EXG['ex-mock'] = 混合(EX_MOCK_POOL);

  /* =========================================================
   *  課程結構
   * ========================================================= */
  /* 查表物件一律用 null 原型。
   * 以前是一般物件，play.html?t=__proto__ / constructor / toString / hasOwnProperty / valueOf
   * 這五個 id 都能從 Object.prototype 上「查到東西」，於是 `if (!topic)` 的 404 檢查全通過，
   * 接著 GENERATORS[id] 拿到的不是出題函式，產出 0 題，題目區整片空白。
   * 改成 Object.create(null) 之後，繼承來的那些名字一律 undefined，
   * 現有的 `if (!topic)`、`if (!gen)` 不必改寫就全部擋得住。 */
  const GENERATORS = Object.assign(Object.create(null), G1, G2, G3, G4, G5, G6, EXG, {
    'x-genius-1': XGENIUS('x-genius-1'),
    'x-genius-2': XGENIUS('x-genius-2'),
    'x-genius-3': XGENIUS('x-genius-3'),
  });

  /** 資優挑戰：獨立於年級之外，但分三個難度帶，低年級才挑戰得動 */
  const CHALLENGES = [
    {
      id: 'x-genius-1', code: 'XC1', name: '資優挑戰 · 初階', en: 'GENIUS I',
      tag: '思考', grade: 0, band: 1, grades: [1, 2], gradeName: '挑戰艙',
      desc: '一二年級的思考題：排隊、剪繩子、和差、湊硬幣與邏輯推理',
    },
    {
      id: 'x-genius-2', code: 'XC2', name: '資優挑戰 · 中階', en: 'GENIUS II',
      tag: '思考', grade: 0, band: 2, grades: [3, 4], gradeName: '挑戰艙',
      desc: '三四年級的思考題：雞兔同籠、和差、植樹、數列規律與天平換算',
    },
    {
      id: 'x-genius-3', code: 'XC3', name: '資優挑戰 · 高階', en: 'GENIUS III',
      tag: '思考', grade: 0, band: 3, grades: [5, 6], gradeName: '挑戰艙',
      desc: '五六年級的思考題：工程問題、盈虧、時鐘夾角、握手組合與數列求和',
    },
  ];
  /* 依年級挑一個難度帶；沒選年級時給中階。
   * 7 是菁英艙，沒被寫進任何一關的 grades 裡，落到 || 分支會拿到中階 XC2 ——
   * 已經在練私中題的孩子回頭做中階挑戰沒有意義，直接給高階。 */
  const challengeFor = (grade) => (Number(grade) === 7 ? CHALLENGES[2]
    : CHALLENGES.find((c) => c.grades.includes(Number(grade))) || CHALLENGES[1]);
  const CHALLENGE = CHALLENGES[1];

  const CURRICULUM = [
    {
      grade: 1, code: 'L1', name: '啟航艙', en: 'BOOTSTRAP',
      desc: '數感的第一行程式碼：數數、加減、形狀與時間',
      topics: [
        { id: 'g1-count', name: '數與數列', tag: '數感', desc: '100 以內的數、位值與規律' },
        { id: 'g1-add', name: '加法模組', tag: '運算', desc: '20 以內的加法與湊十' },
        { id: 'g1-sub', name: '減法模組', tag: '運算', desc: '20 以內的減法與借位前置' },
        { id: 'g1-compare', name: '大小比較器', tag: '數感', desc: '> = < 符號判讀' },
        { id: 'g1-shape', name: '形狀辨識', tag: '幾何', desc: '平面圖形的邊與角' },
        { id: 'g1-time', name: '時間感測', tag: '生活', desc: '鐘面整點、半點與經過時間' },
        { id: 'g1-bond', name: '湊十合成器', tag: '數感', desc: '10 與 20 的合成分解' },
        { id: 'g1-ordinal', name: '序數定位', tag: '數感', desc: '第幾個、前後排序與間隔' },
      ],
    },
    {
      grade: 2, code: 'L2', name: '運算艙', en: 'ARITHMETIC',
      desc: '把運算自動化：二位數加減、九九乘法與生活度量',
      topics: [
        { id: 'g2-add2', name: '進位加法', tag: '運算', desc: '二位數加法（含進位）' },
        { id: 'g2-sub2', name: '借位減法', tag: '運算', desc: '二位數減法（含借位）' },
        { id: 'g2-mul', name: '乘法表核心', tag: '運算', desc: '九九乘法與反推因數' },
        { id: 'g2-money', name: '金錢計算', tag: '生活', desc: '錢幣加總與找零' },
        { id: 'g2-length', name: '長度單位', tag: '度量', desc: '公尺與公分換算' },
        { id: 'g2-time2', name: '時刻與時距', tag: '生活', desc: '時分計算與經過時間' },
        { id: 'g2-place', name: '三位數位值', tag: '數感', desc: '百十個位的合成與比較' },
        { id: 'g2-group', name: '分類統計表', tag: '統計', desc: '統計表的整理與讀取' },
        { id: 'g2-shape2', name: '平面圖形', tag: '幾何', desc: '多邊形的邊數與頂點數' },
      ],
    },
    {
      grade: 3, code: 'L3', name: '分解艙', en: 'DECOMPOSE',
      desc: '學會把問題拆開：除法、分數與圖形周長',
      topics: [
        { id: 'g3-add3', name: '三位數加減', tag: '運算', desc: '直式加減與連續借位' },
        { id: 'g3-mul2', name: '多位數乘法', tag: '運算', desc: '二位數 × 一位數' },
        { id: 'g3-div', name: '除法與餘數', tag: '運算', desc: '商與餘數的意義' },
        { id: 'g3-frac1', name: '分數初探', tag: '分數', desc: '同分母比較與加減' },
        { id: 'g3-perimeter', name: '周長計算', tag: '幾何', desc: '正方形、長方形、三角形周長' },
        { id: 'g3-unit', name: '重量與容量', tag: '度量', desc: '公斤公克、公升毫升' },
        { id: 'g3-time3', name: '時間單位換算', tag: '度量', desc: '日時分秒與時距計算' },
        { id: 'g3-chart', name: '長條圖判讀', tag: '統計', desc: '長條圖的讀取與比較' },
      ],
    },
    {
      grade: 4, code: 'L4', name: '結構艙', en: 'STRUCTURE',
      desc: '建立數的結構：大數、因數倍數、小數與面積',
      topics: [
        { id: 'g4-bignum', name: '大數與位值', tag: '數感', desc: '萬、十萬到千萬的位值' },
        { id: 'g4-order', name: '四則運算律', tag: '運算', desc: '括號與先乘除後加減' },
        /* 因數與倍數三本課本都排在五年級上（g5-gcdlcm 的前一單元），
         * 所以它掛在四年級艙其實早了一年。不搬也不刪：
         * 四年級剛學完除法、正在練整除，這裡接因數是順的，
         * 而且真的搬到五年級會跟 g5-gcdlcm 疊在同一艙、同一個概念出兩個模組。
         * 改成標出來 —— 學生和家長看得到「這一關超前」，
         * 練不動的時候才知道是進度問題，不是自己變笨了。 */
        { id: 'g4-factor', name: '因數與倍數', tag: '數論', desc: '整除、因數個數、倍數', ahead: '5 年級' },
        { id: 'g4-frac2', name: '分數進階', tag: '分數', desc: '假分數、帶分數與同分母加減' },
        { id: 'g4-decimal', name: '小數加減', tag: '小數', desc: '小數點對齊的直式計算' },
        { id: 'g4-area', name: '面積計算', tag: '幾何', desc: '長方形、正方形與複合圖形' },
        { id: 'g4-angle', name: '角度量測', tag: '幾何', desc: '銳角、直角、鈍角與平角' },
        { id: 'g4-round', name: '概數估算', tag: '數感', desc: '四捨五入、無條件進入與捨去' },
      ],
    },
    {
      grade: 5, code: 'L5', name: '比例艙', en: 'PROPORTION',
      desc: '處理連續量：異分母分數、小數乘除、百分率與體積',
      topics: [
        { id: 'g5-gcdlcm', name: '公因數公倍數', tag: '數論', desc: '最大公因數與最小公倍數' },
        { id: 'g5-frac-add', name: '異分母加減', tag: '分數', desc: '通分、約分與加減' },
        { id: 'g5-frac-mul', name: '分數乘法', tag: '分數', desc: '分數 × 分數、整數 × 分數' },
        { id: 'g5-dec-mul', name: '小數乘除', tag: '小數', desc: '小數點位移規則' },
        { id: 'g5-percent', name: '百分率應用', tag: '比例', desc: '百分比、折扣與比率' },
        { id: 'g5-volume', name: '體積計算', tag: '幾何', desc: '長方體與正方體體積' },
        { id: 'g5-average', name: '平均數', tag: '統計', desc: '平均的計算與反推' },
        { id: 'g5-area5', name: '多邊形面積與性質', tag: '幾何', desc: '三角形內角和、平行四邊形、梯形與菱形面積' },
      ],
    },
    {
      grade: 6, code: 'L6', name: '模型艙', en: 'MODELING',
      desc: '用數學建模：比與比例、圓、柱體、速率與代數',
      topics: [
        { id: 'g6-frac-div', name: '分數除法', tag: '分數', desc: '倒數與除法的關係' },
        { id: 'g6-ratio', name: '比與比值', tag: '比例', desc: '最簡整數比與按比例分配' },
        { id: 'g6-propor', name: '正比與反比', tag: '比例', desc: '單價問題與工作效率問題' },
        { id: 'g6-circle', name: '圓的周長面積', tag: '幾何', desc: 'π 的應用' },
        { id: 'g6-prism', name: '柱體體積', tag: '幾何', desc: '三角柱、圓柱與長方柱' },
        { id: 'g6-speed', name: '速率問題', tag: '應用', desc: '距離、速率、時間三角關係' },
        { id: 'g6-algebra', name: '代數初階', tag: '代數', desc: '以符號表示並解一元一次式' },
        { id: 'g6-stats', name: '資料判讀', tag: '統計', desc: '表格與統計量的解讀' },
      ],
    },
    /* 菁英艙不是「七年級」，是六艙之外的加練艙。
     * grade 給 7 只是為了沿用現成的 gradeStat / grade.html?g= 那一整套，
     * 全站凡是要「六個年級」的地方都用 CURRICULUM.filter(g => g.grade <= 6)，
     * 不要直接拿 CURRICULUM 的長度當年級數。 */
    {
      grade: 7, code: 'EX', name: '菁英艙', en: 'ELITE', elite: true,
      /* 原本寫「把國小的天花板掀開，直接接上國一到國二的基礎」——
       * 那句話描述的是「超前」，可是要考私中的孩子不是只缺超前。
       * 一張私中考卷裡真正拉開差距的是國小重點有沒有紮實、看到綜合題
       * 知不知道要用哪一招，以及規律題會不會看。所以改成講訓練目的。 */
      desc: '私中挑戰・菁英養成：從國小重點總複習到超前探索，七種訓練目的各練各的',
      topics: [
        /* ---- 基礎強化 ---- */
        { id: 'ex-review', name: '國小重點總複習', tag: '複習', aim: 'base', desc: '四到六年級混合抽題，一次掃過所有重點單元' },
        /* ---- 綜合應用：年齡、行程、濃度、工程 ---- */
        { id: 'ex-linear', name: '一元一次方程式', tag: '代數', aim: 'apply', desc: '移項、括號、除法還原與年齡問題' },
        { id: 'ex-speed', name: '速率綜合', tag: '應用', aim: 'apply', desc: '相遇、追及、流水與火車過橋' },
        { id: 'ex-concent', name: '濃度與混合', tag: '比例', aim: 'apply', desc: '鹽水濃度、稀釋與兩液混合' },
        { id: 'ex-work', name: '工程問題', tag: '應用', aim: 'apply', desc: '合作完工、水管注水與做一半換人' },
        /* ---- 邏輯推理：數列、排列、圖形規律 ---- */
        { id: 'ex-seq', name: '數列與圖形規律', tag: '推理', aim: 'logic', desc: '等差等比、求和、圖形數、循環節與費氏數列' },
        { id: 'ex-count', name: '計數與排列', tag: '推理', aim: 'logic', desc: '乘法原理、排列、握手問題與相鄰限制' },
        /* ---- 多步驟解題 ---- */
        { id: 'ex-multi', name: '跨單元綜合題', tag: '綜合', aim: 'multi', desc: '混合抽題，練「看到題目知道該用哪一招」' },
        /* ---- 高階探索：國一到國二的超前內容 ---- */
        { id: 'ex-int', name: '正負數運算', tag: '代數', aim: 'ahead', desc: '負數的四則、絕對值與次方' },
        { id: 'ex-prime', name: '質因數分解', tag: '數論', aim: 'ahead', desc: '因數個數、公倍數與完全平方' },
        /* 原本寫「分數係數」，對不上內容：那一型印出來是「x ÷ 3 + 7 = 12」，
         * 是除法還原，不是 x/3 那種分數形式的係數。 */
        { id: 'ex-simul', name: '二元一次聯立', tag: '代數', aim: 'ahead', desc: '加減消去法與購票問題' },
        { id: 'ex-shade', name: '陰影面積', tag: '幾何', aim: 'ahead', desc: '方減圓、圓環、扇形與複合圖形' },
        { id: 'ex-power', name: '指數與科學記號', tag: '代數', aim: 'ahead', desc: '指數律與正負指數的科學記號' },
        { id: 'ex-sqrt', name: '平方根與畢氏', tag: '幾何', aim: 'ahead', desc: '開平方、根號化簡與直角三角形' },
        /* ---- 全真模擬 ---- */
        { id: 'ex-mock', name: '全真模擬測驗', tag: '模擬', aim: 'mock', desc: '整個菁英艙混合抽題，配限時模式當考前模擬' },
      ],
    },
  ];
  /** 六個年級的學習艙（不含菁英艙）。首頁停泊圖、年級選擇都只看這一份 */
  const GRADES = CURRICULUM.filter((g) => !g.elite);
  const ELITE = CURRICULUM.find((g) => g.elite);

  /* =========================================================
   *  菁英艙的七種訓練目的
   *
   *  只做「進階數學」不等於在準備私中。一張私中考卷拉開差距的地方
   *  大多不是國一的內容 —— 是國小重點夠不夠紮實、看到綜合題知不知道
   *  要用哪一招、規律題會不會看、以及限時之下還剩多少實力。
   *  所以菁英艙按訓練目的分成七塊，而不是按數學單元排成一長列。
   *
   *  前五塊是模組（topics 裡的 aim 對得上），後兩塊沒有自己的模組：
   *  mock 用的是 ex-mock 配限時模式，weak 用的是整站共用的錯題本。
   *  把它們列出來是因為它們本來就是訓練的一環，只是入口在別的地方。
   *
   *  ⚠️ 這七塊是「訓練目的」，不是對到任何一所私中的考試範圍。
   *     要用在招生上之前，一定要拿目標私中近年的考古題核對一次 ——
   *     各校差很多，有些完全不考國一內容，有些整張都是應用題。
   * ========================================================= */
  const EX_AIMS = [
    { key: 'base', name: '基礎強化', en: 'FOUNDATION', zh: '國小數學重點總複習。考私中第一件事是把國小的底補滿，不是學國一。' },
    { key: 'apply', name: '綜合應用', en: 'APPLICATION', zh: '年齡、行程、濃度、工程 —— 私中考卷上出現頻率最高的四種應用題。' },
    { key: 'logic', name: '邏輯推理', en: 'REASONING', zh: '數列、排列、圖形規律。這一塊不太吃計算速度，算得慢的孩子也可能很強。' },
    { key: 'multi', name: '多步驟解題', en: 'MULTI-STEP', zh: '跨單元混合出題，練的是「看到題目知道該用哪一招」。' },
    { key: 'ahead', name: '高階探索', en: 'ADVANCED', zh: '國一到國二的內容。有餘力再來，不是考私中的必要條件。' },
    { key: 'mock', name: '全真模擬', en: 'MOCK TEST', zh: '限時綜合測驗。平常會寫不代表考場上寫得完，這一關練的是時間。' },
    { key: 'weak', name: '弱點修復', en: 'REPAIR', zh: '模擬測驗寫錯的題目會進錯題本，從那裡點「修復」就會出同觀念的三題。' },
  ];

  /* =========================================================
   *  課本單元對照
   *  資料來源：黃偉豪（高雄市立楠梓特殊學校）〈數學課本單元對照表〉，
   *  https://class.kh.edu.tw/19061/bulletin/msg_view/1083
   *  該表註明三版本國小六個年級、十二個學期的單元都已逐一核對課本 PDF 目次；
   *  翰林上學期為 115 學年度，其餘（含翰林下學期）為 114 學年度。
   *
   *  ⚠️ 換過來源。原本用的是林晟數學的對照表 PDF，那份只有四個上學期、
   *     沒有標學年度，而且跟這份核對後有實際出入 —— 例如翰林三上，
   *     舊資料寫「第 5 單元 認識乘法算式」，實際課本是第 4 單元「乘法」；
   *     南一六上舊資料有「第 10 單元 等量公理」，但南一六上只有 8 個單元。
   *     家長是拿這一行去翻手邊的課本的，單元編號對不上比沒有還糟。
   *
   *  值的格式：'學期 單元編號 單元名稱'，學期只會是「上」或「下」，
   *  同一個模組橫跨兩個單元用「｜」隔開。
   *  查不到對應單元就留空字串，不要用名稱相近的單元硬湊 ——
   *  國小低年級沒有統計表、沒有平均數，四年級沒有因數倍數，
   *  那是課綱本來就排在別的年級，不是資料漏了。
   * ========================================================= */
  const BOOKS = [
    { key: 'k', name: '康軒' },
    { key: 'h', name: '翰林' },
    { key: 'n', name: '南一' },
  ];
  const BOOK_MAP = {
    /* ---- 一年級 ---- */
    'g1-count': { k: '上 6 30以內的數｜下 6 100以內的數', h: '上 1 10以內的數｜下 4 100以內的數', n: '上 5 數到30｜下 1 數到100' },
    'g1-add': { k: '上 7 10以內的加法｜下 2 18以內的加法', h: '下 1 20以內的加法', n: '下 2 18以內的加法' },
    'g1-sub': { k: '上 8 10以內的減法｜下 4 18以內的減法', h: '下 3 20以內的減法', n: '下 4 18以內的減法' },
    /* 大於小於等於這三個符號，翰林與南一是放在「100以內的數」裡當一節教的
     * （子目各是「數的大小比較」與「比大小」）。康軒的對照表只到單元層級，
     * 單元名稱裡看不出來符號教在哪一單元，所以康軒留空。 */
    'g1-compare': { k: '', h: '下 4 100以內的數', n: '下 1 數到100' },
    'g1-shape': { k: '上 5 方盒、圓罐、球｜下 3 圖形與分類', h: '上 5 認識形狀｜下 5 形狀與形體', n: '下 5 圖形和形體' },
    /* 鐘面只有康軒排在一年級（上 9 幾點鐘）；翰林與南一一年級兩冊都沒有時間單元。 */
    'g1-time': { k: '上 9 幾點鐘', h: '', n: '' },
    'g1-bond': { k: '上 4 分與合', h: '上 4 分與合', n: '上 3 分與合' },
    'g1-ordinal': { k: '上 3 排順序、比多少', h: '上 3 順序與多少', n: '上 4 順序和多少' },
    /* ---- 二年級 ---- */
    'g2-add2': { k: '上 2 二位數的直式加減', h: '上 2 二位數的加減法', n: '上 2 二位數的加減' },
    'g2-sub2': { k: '上 2 二位數的直式加減', h: '上 2 二位數的加減法', n: '上 2 二位數的加減' },
    'g2-mul': { k: '上 7 2、5、4、8的乘法｜上 9 3、6、9、7的乘法', h: '下 5 乘法', n: '上 7 2、5、4、8的乘法｜上 9 3、6、7、9的乘法' },
    /* 錢幣：翰林與南一併在「幾百幾十幾」那個單元裡教（子目「付錢」「使用錢幣」
     * 「認識錢幣及應用」）。康軒把它獨立成一下第 7 單元「認識錢幣」，
     * 二年級反而沒有，所以康軒留空 —— 寫一年級的單元會對不上這一頁的年級。 */
    'g2-money': { k: '', h: '上 1 200以內的數｜下 1 1000以內的數', n: '下 1 數到1000' },
    'g2-length': { k: '下 7 公尺和公分', h: '下 6 公尺與公分', n: '下 3 幾公尺' },
    'g2-time2': { k: '上 8 幾時幾分', h: '', n: '上 8 幾時幾分' },
    'g2-place': { k: '上 1 200以內的數｜下 1 1000以內的數', h: '上 1 200以內的數｜下 1 1000以內的數', n: '上 1 數到300｜下 1 數到1000' },
    /* 統計表是三年級才有的單元。康軒二下第 8 單元雖然叫「分類與立體形體」，
     * 那個「分類」分的是形體不是資料，不能拿來充數。 */
    'g2-group': { k: '', h: '', n: '' },
    'g2-shape2': { k: '下 3 平面圖形', h: '下 4 平面圖形與立體形體', n: '上 10 平面圖形' },
    /* ---- 三年級 ---- */
    'g3-add3': { k: '上 2 四位數的加減', h: '上 2 10000以內的加減', n: '上 2 四位數的加減' },
    'g3-mul2': { k: '上 4 乘法｜下 7 乘法與除法', h: '上 4 乘法｜下 8 乘與除', n: '上 3 乘法｜下 8 乘除的應用' },
    'g3-div': { k: '上 7 除法｜下 2 除法', h: '上 6 除法｜下 1 除法', n: '上 6 除法｜下 1 除法' },
    'g3-frac1': { k: '上 9 分數｜下 1 分數的加減', h: '上 8 分數｜下 3 分數與加減', n: '上 8 分數｜下 7 分數的加減' },
    /* 周長在翰林與南一是二年級平面圖形單元裡的一節，三年級沒有獨立單元；
     * 康軒三上第 6 單元「面積」同時教周長與面積，所以只有康軒對得上。 */
    'g3-perimeter': { k: '上 6 面積', h: '', n: '' },
    'g3-unit': { k: '上 8 公升和毫升｜下 4 公斤和公克', h: '上 7 公斤與公克｜下 2 公升與毫升', n: '下 2 公升和毫升｜下 6 公斤和公克' },
    'g3-time3': { k: '下 8 時間', h: '下 7 時間', n: '下 3 時間' },
    /* 翰林三上第 9 單元「列表與規律」的列表是解題用的，不是統計圖表，
     * 翰林的統計圖表要到四上，所以這裡留空。 */
    'g3-chart': { k: '下 9 統計表', h: '', n: '下 10 報讀表格' },
    /* ---- 四年級 ---- */
    'g4-bignum': { k: '上 1 一億以內的數', h: '上 1 一億以內的數', n: '上 1 一億以內的數' },
    'g4-order': { k: '上 8 整數四則計算｜下 8 簡化計算', h: '上 8 兩步驟問題與併式｜下 2 四則運算', n: '上 8 整數四則' },
    /* 因數與倍數是五年級的單元，四年級三個版本都沒有。 */
    'g4-factor': { k: '', h: '', n: '' },
    'g4-frac2': { k: '上 9 分數｜下 7 等值分數', h: '上 4 假分數與帶分數｜下 4 分數（一）', n: '上 6 分數｜下 8 等值分數' },
    'g4-decimal': { k: '上 7 小數｜下 5 小數乘法', h: '上 9 二位小數｜下 6 小數乘法', n: '上 9 小數｜下 6 小數乘以整數' },
    'g4-area': { k: '下 6 周長與面積', h: '下 7 周長與面積', n: '下 7 周長和面積' },
    'g4-angle': { k: '上 3 角度｜上 6 三角形', h: '上 3 角度｜上 7 三角形與全等', n: '上 3 角度｜上 5 三角形' },
    'g4-round': { k: '下 3 概數', h: '下 1 概數', n: '下 4 概數' },
    /* ---- 五年級 ---- */
    'g5-gcdlcm': { k: '上 2 因數與公因數｜上 3 倍數與公倍數', h: '上 2 倍數與因數｜上 4 公倍數與公因數', n: '上 2 因數和倍數' },
    'g5-frac-add': { k: '上 4 擴分、約分與通分｜上 6 異分母分數的加減', h: '上 7 擴、約分與加減', n: '上 4 擴分、約分和通分｜上 6 異分母分數的加減' },
    'g5-frac-mul': { k: '下 2 分數的計算', h: '上 9 乘以幾分之一｜下 2 分數的計算', n: '下 1 分數的計算' },
    'g5-dec-mul': { k: '上 1 多位小數與加減｜下 4 小數的乘法', h: '下 4 小數', n: '下 3 多位小數乘以整數' },
    'g5-percent': { k: '下 8 比率與百分率', h: '下 8 比率與百分率', n: '下 8 比率和百分率' },
    'g5-volume': { k: '上 10 柱體、錐體和球｜下 1 體積', h: '上 5 立體形體｜下 3 長方體與正方體的體積', n: '上 10 正方體和長方體｜下 5 體積' },
    /* 平均數在國小十二冊課本裡都沒有獨立單元。 */
    'g5-average': { k: '', h: '', n: '' },
    'g5-area5': { k: '上 9 面積', h: '上 8 面積', n: '上 8 平行四邊形、三角形和梯形的面積' },
    /* ---- 六年級 ---- */
    'g6-frac-div': { k: '上 2 分數除法', h: '上 2 分數除法', n: '上 2 分數的除法' },
    'g6-ratio': { k: '上 5 比與比值', h: '上 4 比與比值', n: '上 5 比和比值' },
    'g6-propor': { k: '上 3 數量關係｜下 4 基準量與比較量', h: '上 5 兩量關係', n: '上 8 數量關係｜下 3 基準量和比較量' },
    'g6-circle': { k: '上 6 圓周長與扇形周長｜上 7 圓面積與扇形面積', h: '上 6 圓周長與扇形周長｜下 2 圓面積與扇形面積', n: '上 4 圓周長和圓面積｜上 6 扇形的弧長和面積' },
    'g6-prism': { k: '下 3 柱體體積與表面積', h: '下 6 角柱與圓柱', n: '下 2 柱體的體積和表面積' },
    'g6-speed': { k: '上 8 認識速率｜下 2 速率的應用', h: '下 3 速率', n: '上 7 速率' },
    /* 以符號列式、解一元一次式是國一的內容，國小課本沒有對應單元。 */
    'g6-algebra': { k: '', h: '', n: '' },
    'g6-stats': { k: '下 6 圓形圖', h: '下 4 統計圖表', n: '下 6 圓形圖' },
  };

  const TOPIC_INDEX = Object.create(null);
  CURRICULUM.forEach((g) => g.topics.forEach((t) => {
    TOPIC_INDEX[t.id] = Object.assign({}, t, {
      grade: g.grade, gradeName: g.name, code: g.code, book: BOOK_MAP[t.id] || null,
    });
  }));
  CHALLENGES.forEach((c) => { TOPIC_INDEX[c.id] = c; });

  /** 產生一組任務題目（預設 10 題，難度逐步上升） */
  function buildMission(topicId, count = 10) {
    const gen = GENERATORS[topicId];
    if (!gen) throw new Error('未知的主題：' + topicId);
    const out = [];
    const seen = new Set();
    const skelCount = new Map();
    const LIMIT = count * 90;
    let guard = 0;
    while (out.length < count && guard++ < LIMIT) {
      const lv = out.length < count * 0.4 ? 1 : out.length < count * 0.8 ? 2 : 3;
      let q;
      try { q = gen(lv); } catch (e) { continue; }
      if (!q || q.answer === undefined || q.answer === null) continue;
      if (q.type === 'mc' && (q.answer < 0 || !q.choices || q.choices.length < 2)) continue;
      if (seen.has(q.prompt)) continue;

      /* 題幹骨架：抽掉標籤與數字後比對，避免十題只是換數字 */
      const sk = skeleton(q.prompt);
      const used = skelCount.get(sk) || 0;
      /* 先嚴格要求骨架不重複，試不出來才逐步放寬 */
      const cap = guard < LIMIT * 0.45 ? 1 : guard < LIMIT * 0.75 ? 2 : Infinity;
      if (used >= cap) continue;

      seen.add(q.prompt);
      skelCount.set(sk, used + 1);
      q.level = lv;
      q.topicId = topicId;
      out.push(q);
    }

    /* 題幹種類不夠的模組會走到這裡。
     * g1-shape 全部只有 7 種題幹（3 種圖形 × 邊/角，再加一題「誰沒有角」），
     * g2-shape2 只有 18 種。上面那圈堅持題幹不重複，所以派 10 題時
     * 它就只回 7 題 —— 答到第 8 題 questions[7] 是 undefined，當場卡死進不了結算。
     * 星等門檻、進度條分母、作業題數全都綁在 count 上，少回幾題不只是少幾題，
     * 是整頁的分母跟實際題數對不起來。寧可讓題幹重複也要補滿：
     * 數字與選項順序多半仍不同，而且只擋「跟前一題一模一樣」，不會連著出重複題。 */
    let fill = 0;
    while (out.length < count && fill++ < count * 120) {
      const lv = out.length < count * 0.4 ? 1 : out.length < count * 0.8 ? 2 : 3;
      let q;
      try { q = gen(lv); } catch (e) { continue; }
      if (!q || q.answer === undefined || q.answer === null) continue;
      if (q.type === 'mc' && (q.answer < 0 || !q.choices || q.choices.length < 2)) continue;
      const prev = out[out.length - 1];
      /* 最後 1/3 的嘗試連這個都放掉，確保一定補得滿 */
      if (prev && prev.prompt === q.prompt && fill < count * 80) continue;
      q.level = lv;
      q.topicId = topicId;
      out.push(q);
    }
    return out;
  }

  /* ---------- 入艙檢測 ----------
   * 一個模組抽一題，答完就知道這一艙哪幾塊是空的。
   *
   * 難度固定第 2 級。全出基礎題的話多數孩子會全對，檢測不出任何東西；
   * 全出挑戰題又會變成一片全錯，一樣沒有分辨力 —— 中間那一級才分得開。
   *
   * 模組超過 PROBE_MAX 個（菁英艙有 15 個）就等距抽，不是取前 10 個：
   * 照順序取會把後半段整個漏掉，而排在後面的那幾個模組正好最可能不會。
   * 不讓它變成 15 題，是因為這是「還沒開始練」的那一刻 ——
   * 在檢測階段就先累了，真正要練的時候反而不想開始。 */
  const PROBE_MAX = 10;

  /* 混合抽題的模組不進檢測。ex-review（國小重點總複習）、ex-multi（跨單元綜合題）、
   * ex-mock（全真模擬測驗）這三個本身就是從別的模組裡隨機抽題，抽到的那一題
   * 考的是分數還是幾何完全看運氣 —— 答錯了，結果頁只能告訴學生「綜合題要加強」，
   * 指不到任何一個真正要補的能力，而檢測的唯一用途就是定位能力。
   * 它們在模組清單裡照舊，只是不當檢測題目。 */
  const PROBE_SKIP = ['ex-review', 'ex-multi', 'ex-mock'];

  function buildProbe(grade) {
    const pod = CURRICULUM.find((g) => g.grade === Number(grade));
    if (!pod) return [];
    const ts = pod.topics.filter((t) => !PROBE_SKIP.includes(t.id));
    const 取 = ts.length <= PROBE_MAX
      ? ts.slice()
      : Array.from({ length: PROBE_MAX },
        (_, i) => ts[Math.round((i * (ts.length - 1)) / (PROBE_MAX - 1))]);
    return 取.map((t) => {
      const gen = GENERATORS[t.id];
      if (!gen) return null;
      /* 有些生成器抽到不合用的組合會回 null 或自己重抽，多試幾次再放棄。
       * 放棄的那一題就不出，不要拿別的模組頂替 —— 檢測的每一題都要
       * 對得上一個模組，頂替會讓結果指到錯的地方去。 */
      for (let i = 0; i < 10; i++) {
        let q;
        try { q = gen(2); } catch (e) { continue; }
        if (!q || q.answer === undefined || q.answer === null) continue;
        if (q.type === 'mc' && (q.answer < 0 || !q.choices || q.choices.length < 2)) continue;
        q.level = 2;
        q.topicId = t.id;
        return q;
      }
      return null;
    }).filter(Boolean);
  }

  global.MathLab = Object.assign(global.MathLab || {}, {
    CURRICULUM, GRADES, ELITE, EX_AIMS, CHALLENGE, CHALLENGES, challengeFor, TOPIC_INDEX, GENERATORS,
    buildMission, buildProbe, PROBE_MAX, PROBE_SKIP,
    BOOKS, BOOK_MAP,
    util: { R, pick, shuffle, gcd, lcm, round, F, reduce },
  });
})(window);
