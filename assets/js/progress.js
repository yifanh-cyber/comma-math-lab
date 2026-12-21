/* 逗點 AI 數學未來實驗室 — 進度與精熟度 */
(function (global) {
  'use strict';
  const KEY = 'commaMathLab.v1';
  const ML = global.MathLab;

  const RANKS = [
    { min: 0, name: '見習研究員', en: 'INTERN' },
    { min: 600, name: '初階工程師', en: 'ENGINEER I' },
    { min: 1800, name: '數據分析師', en: 'ANALYST' },
    { min: 4000, name: '演算法設計師', en: 'ALGO DESIGNER' },
    { min: 7500, name: '系統架構師', en: 'ARCHITECT' },
    { min: 12000, name: '首席科學家', en: 'CHIEF SCIENTIST' },
  ];

  /* 運算晶片的用途。答對一題給一片，所以價格就是「大約要答對幾題」。
   * 一場任務 10 題，所以價格除以 10 就是「大概要打幾場」。
   *
   * 門檻調降過四次，每次都是整條線往下搬：
   * 60／700／全套 5790（第一件要練快一週，撐不到）
   * → 2026-12-18：20／300／2435
   * → 2026-12-19：10／190／1456
   * → 同日尾端兩件 175→170、190→180／1441
   * → 現在：5／129／全套 932。
   *
   * 這次重訂的理由是「要讓孩子願意」，所以基準改成最保守的那個：
   * 一學期 20 週 × 一週只練 2 天 × 一天 3 場 × 一場對 8 題 ＝ 960 片。
   * 全套 932 壓在 960 底下，代表一個一週只來兩天的孩子，
   * 整學期照常練就收得完 —— 練得勤的人是提早收完，不是只有他們收得完。
   * 之前的 1441 是按「一週 3 天」算的，少來一天就永遠差最後三四件。
   *
   * 第一件 5 片：半場就換得到，第一天就有東西進圖鑑。
   * 間距 5,5,6,6,7,7,8,8,9,9,10,10,11,11,12 —— 每兩件才加 1，
   * 從頭到尾都是「再半場就到」，不會有某一件突然變成一道牆。
   * （稀有度級距在 page-collect.js 的 RARITY，跟著改成 21／49／85，
   * 四個等級仍然各 4 件。改價不改那裡的話會變成常見 6 件、傳說 2 件。）
   *
   * 補簽卡維持 35 片，沒有跟著降。它是用來擋「天天補一張、連續天數用買的」，
   * 價格要貴到不值得天天買 —— 它不是獎勵，跟收藏品不同線。
   *
   * 收藏品純粹是圖鑑，不給任何數值加成 —— 一旦能用晶片換實力，
   * 練得多的人會越滾越強，落後的更追不上。 */
  const COLLECT = [
    { id: 'c-comet', name: '彗星標本', cost: 5, zh: '從柯伊伯帶撈回來的冰核碎片。' },
    { id: 'c-rover', name: '探測車模型', cost: 10, zh: '六輪獨立懸吊，輪子真的會轉。' },
    { id: 'c-moon', name: '月岩切片', cost: 15, zh: '切得很薄，對著燈看得到斜長石。' },
    { id: 'c-ring', name: '環帶礦石', cost: 21, zh: '來自氣態巨行星的環，主要成分是冰。' },
    { id: 'c-seed', name: '太空種子', cost: 27, zh: '上過軌道再帶回來種，長得比較高。' },
    { id: 'c-suit', name: '艙外服頭盔', cost: 34, zh: '鍍金面罩，擋得住紫外線。' },
    { id: 'c-tele', name: '折射望遠鏡', cost: 41, zh: '口徑不大，但看土星環剛好。' },
    { id: 'c-core', name: '曲速核心', cost: 49, zh: '會自己發光的動力核心，摸起來是溫的。' },
    /* 第二批。門檻接在第一批後面繼續往上，
     * 收滿前八件的人還有下一個目標可以追。 */
    { id: 'c-jelly', name: '星海水母', cost: 57, zh: '漂浮在星際間的生物，自己會散出柔光。' },
    { id: 'c-geode', name: '極光晶簇', cost: 66, zh: '在低溫中長出來的礦物，會折射出彩光。' },
    { id: 'c-flower', name: '星語花', cost: 75, zh: '只在特定星球綻放的外星植物。' },
    { id: 'c-probe', name: '探測浮球', cost: 85, zh: '用來掃描未知環境的自動探測器。' },
    { id: 'c-gecko', name: '星砂守宮', cost: 95, zh: '能適應極端環境的迷你生物。' },
    { id: 'c-gring', name: '重力環', cost: 106, zh: '可以改變局部重力的神秘裝置。' },
    { id: 'c-iron', name: '星核隕鐵', cost: 117, zh: '來自古老星體的高密度礦石。' },
    { id: 'c-terra', name: '微光生態瓶', cost: 129, zh: '封存外星微型生態的觀察裝置。' },
  ];

  /* ---------- 系列徽章 ----------
   * 十六件標本照價錢排成一條直線，所以「下一件」永遠只有一件 ——
   * 換到第 5 件之後剩下的十一件長得像一條還要走很久的路。
   * 分成三個系列之後，同一批標本就有了三條比較短的路：
   * 一個只換得起便宜標本的孩子，也可能先把礦物系列裡的兩三件湊齊。
   *
   * 分組照的是「這是什麼東西」，不是價錢 —— 礦物／生命／裝備各自成一館，
   * 跟真的博物館一樣。所以每個系列裡一定同時有便宜和貴的，
   * 不會出現「某個系列全是傳說，根本沒人收得完」。
   *
   * 獎勵只給 XP 不給晶片：晶片是拿來換標本的，收完一系列再退晶片
   * 等於打折，後面的標本會越換越快，最後一件反而最不值錢。
   * XP 只影響研究員階級，發多少都不會動到收藏的節奏。 */
  const SERIES = [
    {
      key: 'mineral', name: '礦物系列', en: 'MINERALS', xp: 150,
      zh: '冰、岩、晶、鐵 —— 宇宙裡最老的那些東西',
      ids: ['c-comet', 'c-moon', 'c-ring', 'c-geode', 'c-iron'],
    },
    {
      key: 'life', name: '生命系列', en: 'LIFE', xp: 150,
      zh: '會長大、會發光、會自己活下去的',
      ids: ['c-seed', 'c-jelly', 'c-flower', 'c-gecko', 'c-terra'],
    },
    {
      key: 'gear', name: '裝備系列', en: 'EQUIPMENT', xp: 180,
      zh: '人造的那些：載具、護具、觀測與動力',
      ids: ['c-rover', 'c-suit', 'c-tele', 'c-probe', 'c-core', 'c-gring'],
    },
  ];
  /* 全收齊那一枚單獨放，不混在 SERIES 裡 —— 它的條件是「上面三枚都拿到」，
   * 跟系列不是同一層；混在一起的話進度條會算成 16/16 而不是 3/3。 */
  const CURATOR = { key: 'curator', name: '館長徽章', en: 'CURATOR', xp: 400, zh: '十六件標本全部收齊' };
  /** 某一件屬於哪個系列。十六件都在三個系列裡，查不到代表 SERIES 漏了。 */
  const seriesOf = (id) => SERIES.find((s) => s.ids.includes(id)) || null;

  const blank = () => ({
    name: '研究員',
    grade: null,
    createdAt: today(),
    xp: 0,
    chips: 0,
    /* 收藏品 id、補簽卡張數。晶片本來只會累積沒有用途，這兩個是它的出口。 */
    owned: [],
    /* id → 收藏那天的日期字串。標本卡上要寫「2026-12-19 收藏」——
     * 博物館的標籤都有採集日期，少了這行那排標本就只是一堆圖。
     * 舊存檔沒有這個欄位，查不到就不印日期，不要補一個假的。 */
    ownedAt: {},
    /* id → 換到那一刻的環境：當時正在練哪個模組、累計答對幾題、是什麼階級。
     * 博物館標籤上的「採集地點」就是這一欄 —— 它讓每一件標本是「我在練分數
     * 加減的那一天換到的」，而不是「我花了 34 片」。舊存檔沒有就不印。 */
    ownedMeta: {},
    /* id → 孩子自己寫的探索紀錄。上限 200 字，只有換到的那幾件能寫。 */
    notes: {},
    /* 展示櫃：最多 3 件，自己挑的。順序就是擺放順序。 */
    showcase: [],
    /* 已經拿到的系列徽章 key。發過就不再發 XP。 */
    badges: [],
    makeup: 0,
    topics: {},
    wrong: [],
    /* fixed：最後一次用補簽卡的日期。用掉之後必須真的練一場才會清掉，
     * 沒清掉就不准再補 —— 否則天天補一張，連續天數就只是晶片買來的數字。 */
    streak: { last: null, days: 0, fixed: null },
    daily: { date: null, grade: null, topics: [], done: [], paid: 0 },
    /* 每日啟航：四件小事的當日完成狀態。跟 daily 分開存 ——
     * daily 是「今天指派哪三個模組」，換年級會整組重抽；
     * 啟航記的是「今天做了什麼」，換年級不該把已經做完的事清掉。
     * medals 是累計的錯題修復獎章數，跨日累加，不歸零。 */
    launch: { date: null, warm: false, weak: false, timed: false, fix: false },
    medals: 0,
    /* 入艙檢測的結果，一個年級存一筆：{ [grade]: { date, result: { topicId: 0|1 } } }。
     * 跟 topics 分開存，不寫進精熟度 —— 一個模組只問了一題，
     * 寫進去的話答對會變成「精熟度 22%」（比「未開啟」還難看），
     * 答錯會變成 0%，兩種都是在用一題的資訊冒充十題的結論。 */
    probe: {},
    log: [],
  });

  let state = null;

  /* 單題作答秒數的硬上限。超過兩分鐘的那一題，記下來的已經不是「他想了多久」，
   * 而是「這個分頁被丟在那裡多久」—— 去吃個飯、切去看 YouTube，
   * 一筆就能把模組平均從 18 秒拉到 400 秒，成績圖就會開始胡說八道。 */
  const SEC_CAP = 120;

  /* 一場任務最多幾題 —— 跟 page-play 的 ?n 上限是同一個數字。
   * 每日獎勵額度與限時挑戰的個人最佳題數都夾在這裡：以前個人最佳寫死
   * Math.min(10, …)，老師派 20 題的限時挑戰打到 15 題，重整一次就被截成 10 題。 */
  const MAX_QS = 20;

  const num = (v, d) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : d);
  const arr = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  /* 上限是 7 不是 6：7 代表菁英艙（EX），它不是七年級，
   * 只是沿用同一套 grade 欄位，才不用為了一個艙再開一組儲存格。 */
  const 年級 = (v) => (Number.isInteger(Number(v)) && Number(v) >= 1 && Number(v) <= 7 ? Number(v) : null);
  /* 主題 id 必須真的存在於 TOPIC_INDEX。只檢查「是字串」的話，
   * 舊版改名或被塞進來的假 id 會一路帶到畫面端，TOPIC_INDEX[id].name 直接炸掉整頁；
   * 存進 topics 的話還會把假模組的作答數算進全站正確率。
   * TOPIC_INDEX 是 null 原型，所以 __proto__ 這類名字在這裡也是 undefined。 */
  const 已知主題 = (x) => typeof x === 'string' && !!ML.TOPIC_INDEX[x];

  /** 把讀進來的資料修回正確的形狀。
   *  舊版只做 Object.assign，storage 被塞髒資料（例如 topics 變成字串）
   *  就會在第一次 Object.values() 炸掉，整頁白屏而且學生沒辦法自救。 */
  function sane(raw) {
    const b = blank();
    const o = obj(raw);
    const s = Object.assign(b, o);
    s.name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 12) : b.name;
    /* 年級必須是 1–6 的整數。只比大小的話 grade=3.5 會通過，
     * 之後每一處 CURRICULUM.find(c => c.grade === 3.5) 都找不到，
     * 今日任務永遠抽出 0 題，而且學生怎麼重練都修不回來。 */
    s.grade = 年級(o.grade);
    s.xp = num(o.xp, 0);
    s.chips = num(o.chips, 0);
    s.makeup = Math.min(5, num(o.makeup, 0));
    /* 收藏品只收認得的 id，舊版改名或被塞假 id 的話，收藏頁會畫出空白格子 */
    s.owned = [...new Set(arr(o.owned).filter((x) => typeof x === 'string' && COLLECT.some((c) => c.id === x)))];
    /* 收藏日期只留「真的收藏了的那幾件」，而且必須是 YYYY-MM-DD。
     * 不檢查格式的話，存檔被塞一段字串就會直接印在標本卡的標籤上。 */
    s.ownedAt = {};
    Object.entries(obj(o.ownedAt)).forEach(([k, v]) => {
      if (s.owned.includes(k) && typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) s.ownedAt[k] = v;
    });
    /* 解鎖當下的環境。topicId 一律過 已知主題()：模組改名之後那一欄會印成
     * 「解鎖時正在練 undefined」，不如直接不印。 */
    s.ownedMeta = {};
    Object.entries(obj(o.ownedMeta)).forEach(([k, v]) => {
      if (!s.owned.includes(k)) return;
      const m = obj(v);
      s.ownedMeta[k] = {
        topicId: 已知主題(m.topicId) ? m.topicId : null,
        correct: num(m.correct, 0),
        rank: typeof m.rank === 'string' ? m.rank.slice(0, 12) : null,
      };
    });
    /* 探索紀錄是孩子自己打的字，一定要夾長度並且只留已收藏的那幾件 ——
     * 不夾的話存檔可以被塞進幾 MB 的字串，localStorage 一滿整個存檔就寫不回去。 */
    s.notes = {};
    Object.entries(obj(o.notes)).forEach(([k, v]) => {
      if (s.owned.includes(k) && typeof v === 'string' && v.trim()) s.notes[k] = v.trim().slice(0, 200);
    });
    /* 展示櫃只能擺已收藏的，最多 3 件，不能重複 */
    s.showcase = [...new Set(arr(o.showcase).filter((x) => s.owned.includes(x)))].slice(0, 3);
    s.badges = [...new Set(arr(o.badges)
      .filter((x) => x === CURATOR.key || SERIES.some((g) => g.key === x)))];
    /* 紀錄只檢查「是物件」還不夠：能力分析頁拿 stars 去畫星星、拿 correct/total 畫長條，
     * 存檔裡被塞 stars=99 或 total=0 的話，後半頁的圖表就整片畫不出來。
     * 在這裡夾好範圍，畫面端就不必每一處都再防一次。 */
    s.log = arr(o.log).filter((x) => x && typeof x === 'object' && 已知主題(x.topicId)).map((x) => {
      const total = Math.max(1, num(x.total, 1));
      return {
        topicId: x.topicId,
        total,
        correct: Math.min(total, num(x.correct, 0)),
        stars: Math.min(3, num(x.stars, 0)),
        ts: num(x.ts, 0),
      };
    });
    /* 錯題本。level、sec 與 type 都是後來才加的，舊存檔一定沒有 ——
     * 在這裡一律補成合法值，成績圖那邊就不用每次都再防一次 undefined。
     * type 補 ''（不是 'num'）：舊紀錄到底是不是選擇題無從得知，補成 'num'
     * 等於替它做了一個沒有根據的宣告。空字串讓 diagnose 自己從答案字串推，
     * 推不出來就走軟判斷 —— 判斷邏輯留在 diagnose，存檔這邊不要替它決定。 */
    s.wrong = arr(o.wrong).filter((x) => x && typeof x === 'object' && typeof x.prompt === 'string')
      .map((x) => Object.assign({}, x, {
        level: Math.min(3, num(x.level, 0)),
        sec: Math.min(SEC_CAP, num(x.sec, 0)),
        type: ['num', 'frac', 'mc'].includes(x.type) ? x.type : '',
      }));
    s.topics = {};
    Object.entries(obj(o.topics)).filter(([id]) => 已知主題(id)).forEach(([id, t]) => {
      const v = obj(t);
      s.topics[id] = {
        attempts: num(v.attempts, 0), correct: num(v.correct, 0),
        stars: Math.min(3, num(v.stars, 0)), best: num(v.best, 0),
        mastery: Math.min(100, num(v.mastery, 0)), runs: num(v.runs, 0),
        perfect: !!v.perfect, last: typeof v.last === 'string' ? v.last : null,
        /* 限時挑戰的個人最佳（毫秒）。0 代表還沒跑過，不要寫成 null
         * 否則 Math.min 會把它當 0 一直贏。 */
        bestMs: num(v.bestMs, 0), bestHit: Math.min(MAX_QS, num(v.bestHit, 0)),
        /* 作答秒數的累計（答對／答錯各一本）。舊存檔沒有這幾個欄位，
         * 補 0 進來就好，筆數是 0 的話後面一律當「資料不足」不給建議。 */
        okSec: num(v.okSec, 0), okN: num(v.okN, 0),
        ngSec: num(v.ngSec, 0), ngN: num(v.ngN, 0),
        /* 今天這個模組已經結算過幾題獎勵（見 finishMission 的 PAY_QS）。
         * payDate 不是今天的話，payQs 多少都不算數，所以這裡不用夾上限。 */
        payDate: typeof v.payDate === 'string' ? v.payDate : null,
        payQs: num(v.payQs, 0),
      };
      /* 題數和時間是同一筆紀錄，只剩一半就不算紀錄。
       * 留著半筆（有題數沒時間）的話，recordTimed 會把它當成「首次」
       * 直接覆蓋，學生原本的最佳題數就這樣被一次爛成績洗掉。 */
      if (!s.topics[id].bestMs) s.topics[id].bestHit = 0;
      /* 答對數不可能大於作答數 */
      s.topics[id].correct = Math.min(s.topics[id].correct, s.topics[id].attempts);
      /* 秒數帳本的兩道夾擠。
       * 一是筆數不可能超過作答數 —— 超過就是壞檔，比例會整個歪掉。
       * 二是總秒數不可能超過「筆數 × 單題上限」。舊版沒有上限，
       * 在這之前存下來的紀錄裡就有一題 3000 秒的，不在這裡夾，
       * 那些舊檔會一直被當成「這孩子每題想五十分鐘」。 */
      const t2 = s.topics[id];
      t2.okN = Math.min(t2.okN, t2.attempts);
      t2.ngN = Math.min(t2.ngN, t2.attempts);
      t2.okSec = Math.min(t2.okSec, t2.okN * SEC_CAP);
      t2.ngSec = Math.min(t2.ngSec, t2.ngN * SEC_CAP);
    });
    const st = obj(o.streak);
    s.streak = {
      last: typeof st.last === 'string' ? st.last : null,
      days: num(st.days, 0),
      fixed: typeof st.fixed === 'string' ? st.fixed : null,
    };
    const dl = obj(o.daily);
    /* 認不得的 id 一律丟掉，湊不滿 3 題 dailyMission() 會自己重抽 */
    s.daily = {
      date: typeof dl.date === 'string' ? dl.date : null,
      grade: 年級(dl.grade),
      topics: arr(dl.topics).filter(已知主題),
      done: arr(dl.done).filter(已知主題),
      paid: Math.min(3, num(dl.paid, 0)),
    };
    const lc = obj(o.launch);
    s.launch = {
      date: typeof lc.date === 'string' ? lc.date : null,
      warm: !!lc.warm, weak: !!lc.weak, timed: !!lc.timed, fix: !!lc.fix,
    };
    s.medals = num(o.medals, 0);
    /* 檢測結果。鍵一定要是 1–7 的年級、值一定要是 0 或 1 ——
     * 不夾的話存檔被塞一個不存在的模組，檢測報告會印出一行空白的「待補」。 */
    s.probe = {};
    Object.entries(obj(o.probe)).forEach(([g, v]) => {
      const gr = 年級(g);
      if (!gr) return;
      const p = obj(v);
      const result = {};
      Object.entries(obj(p.result)).forEach(([id, ok]) => {
        if (已知主題(id)) result[id] = ok ? 1 : 0;
      });
      if (!Object.keys(result).length) return;
      s.probe[gr] = {
        date: typeof p.date === 'string' ? p.date : null,
        result,
      };
    });
    return s;
  }

  function load() {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      state = sane(raw ? JSON.parse(raw) : null);
    } catch (e) {
      state = blank();
    }
    return state;
  }

  /* 另一個分頁存檔時丟掉快取。
   * 不然兩個分頁各自抱著一份舊 state，誰後存誰就把對方的進度整碗蓋掉。 */
  global.addEventListener('storage', (e) => { if (e.key === KEY) state = null; });

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 無痕模式略過 */ }
  }

  /** 本地日期（不可用 toISOString，那是 UTC：台灣要到早上 8 點才換日） */
  function ymd(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function today() { return ymd(new Date()); }

  /** 連續天數要現算：前天以前就沒練了，紀錄已經斷掉，
   *  不能一直把舊的天數掛在那裡當成還在連續。 */
  function streakDays() {
    const s = load();
    if (!s.streak.last) return 0;
    const y = ymd(new Date(Date.now() - 864e5));
    return (s.streak.last === today() || s.streak.last === y) ? s.streak.days : 0;
  }

  function topicStat(id) {
    const s = load();
    return s.topics[id] || {
      attempts: 0, correct: 0, stars: 0, best: 0, mastery: 0, runs: 0, last: null,
      okSec: 0, okN: 0, ngSec: 0, ngN: 0, payDate: null, payQs: 0,
    };
  }

  /** 精熟度：以近期表現加權（EWMA），需至少作答 5 題才有意義 */
  function updateMastery(t, correct) {
    const w = 0.22;
    t.mastery = Math.round(((1 - w) * (t.mastery / 100) + w * (correct ? 1 : 0)) * 100);
  }

  function recordAnswer(topicId, correct, q, yours, sec) {
    const s = load();
    const t = s.topics[topicId] || (s.topics[topicId] = topicStat(topicId));
    t.attempts += 1;
    /* 秒數分成答對、答錯兩本帳。合在一起算平均會把兩種相反的狀況算成同一個數字：
     * 「對的很快、錯的也很快」是在亂按，「對的很快、錯的拖很久」是遇到不會的題目
     * 真的在想。成績圖的建議要靠這個差別才講得出有用的話。
     * 秒數沒傳就不記，舊存檔與限時挑戰都走這條，不會汙染平均。 */
    /* 再夾一次上限。頁面那邊已經夾過，但這是唯一的寫入口，
     * 舊版存檔、老師派的連結、之後別的頁面要呼叫，都只會經過這裡 ——
     * 一筆 9999 秒就能把整個模組的平均拉爛，防在源頭比較省事。 */
    const 秒 = Math.min(SEC_CAP, Math.max(0, num(sec, 0)));
    if (秒 > 0) {
      const k = correct ? 'okSec' : 'ngSec';
      const n = correct ? 'okN' : 'ngN';
      t[k] = (t[k] || 0) + 秒;
      t[n] = (t[n] || 0) + 1;
    }
    if (correct) {
      t.correct += 1;
      /* XP 不在這裡入帳：答一題就加分的話，只做第 1 題再重整就能無限刷 XP。
       * 統一等 finishMission 整場結算。 */
    } else if (q) {
      s.wrong.unshift({
        topicId,
        prompt: q.prompt,
        answer: formatAnswer(q),
        /* 連學生當時填了什麼一起存：只看正確答案看不出是哪裡想錯 */
        yours: yours == null ? '' : String(yours),
        solution: q.solution || '',
        /* 題目難度（1 基礎／2 進階／3 挑戰）。錯在基礎題和錯在挑戰題
         * 是兩件事，建議要分得出來。 */
        level: num(q.level, 0),
        /* 題型。錯誤原因分析要靠它分流：選擇題是「挑」不是「算」，
         * 兩個選項差 10 不代表進位漏掉，不能跟填充題用同一套數字規則。
         * 存下來而不是從答案字串猜，是因為「5 公分」可能是選項也可能是填充題帶單位。 */
        type: q.type === 'mc' || q.type === 'frac' ? q.type : 'num',
        sec: 秒,
        ts: Date.now(),
      });
      s.wrong = s.wrong.slice(0, 60);
    }
    updateMastery(t, correct);
    t.last = today();
    save();
  }

  function formatAnswer(q) {
    /* 約分後分母是 1 就是整數，寫成「4/1」會讓學生以為自己答錯 */
    if (q.type === 'frac') return q.answer.d === 1 ? String(q.answer.n) : `${q.answer.n}/${q.answer.d}`;
    if (q.type === 'mc') return q.choices[q.answer];
    return String(q.answer) + (q.unit ? ` ${q.unit}` : '');
  }

  /* chipBase：這一場要發幾片晶片。預設等於答對題數，但答錯補救上線之後
   * 兩者會分開 —— 第一次就答對給 1 片，看了提示第二次才對的只算「對」不給片，
   * 補救後的變化題再答對才補回 1 片。所以晶片數可能比 correct 少。
   * 做成參數而不是在這裡重算，是因為「第幾次才對」只有答題頁知道。 */
  function finishMission(topicId, correct, total, chipBase) {
    const s = load();
    const t = s.topics[topicId] || (s.topics[topicId] = topicStat(topicId));
    const rate = correct / total;
    const stars = rate === 1 ? 3 : rate >= 0.8 ? 2 : rate >= 0.6 ? 1 : 0;
    const prevStars = t.stars || 0;
    t.runs = (t.runs || 0) + 1;
    t.best = Math.max(t.best || 0, correct);
    t.stars = Math.max(prevStars, stars);
    const d = today();

    /* 整場結算：答對題數 × 10，中途離開或重整就領不到。
     *
     * 但這一段必須有每日上限，否則整套經濟是破的：一年級加法十題全對
     * 不用一分鐘，一輪就是 10 片晶片加 100 XP，重開同一個模組可以一直領。
     * 老師派的作業（?n=20）一輪 20 題更快翻倍，限時挑戰則是本來就為了
     * 「一直重跑」設計的模式 —— 三條路通通繞過了「要練新東西才有進展」。
     * 結果是最高階級與整櫃標本都可以靠刷同一題拿到，星數和精熟度卻原地不動，
     * 家長看到的那張成績卡也就不再代表任何東西。
     *
     * 上限以「題」計，不是以「場」計。原本訂每個模組每天兩場，但一場可以是
     * 5 題也可以是 20 題（老師派作業的 ?n=20）—— 同樣兩場，派作業那個模組
     * 一天領 40 片，是練 10 題那組的兩倍，而上限本來要擋的正是這件事。
     * 額度就訂 20 題，等於原本「兩場 10 題」的量：第一次考差了想再練一次
     * 仍然領得到（那是正常的補救行為，罰它等於在懲罰補救），再往下才斷。
     * 只要還有額度就整場照發、發完才扣，所以 20 題那一場不會領到半場獎勵。
     * 全站 67 個模組，認真練每天仍有 1,340 題的額度，碰不到天花板。 */
    const PAY_QS = MAX_QS;
    if (t.payDate !== d) { t.payDate = d; t.payQs = 0; }
    const 給獎 = t.payQs < PAY_QS;
    if (給獎) t.payQs += total;

    /* 沒傳就照舊等於答對題數；夾在 0～correct 之間，呼叫端算錯也不會發出
     * 比答對題數還多的晶片。 */
    const 片 = Math.max(0, Math.min(correct, num(chipBase, correct)));
    let bonus = 給獎 ? correct * 10 : 0;
    if (給獎) s.chips += 片;
    /* 全對獎勵只給第一次，否則同一個模組可以重複刷 */
    if (rate === 1 && !t.perfect) { bonus += 60; t.perfect = true; }
    /* 升星獎勵不受每日上限管。它本來就封頂（一個模組最多三顆星、拿過不再給），
     * 而且那是「這次真的比以前好」才拿得到 —— 刷不出來的。 */
    if (stars > prevStars) bonus += 40 * (stars - prevStars);
    s.xp += bonus;

    // 連續天數
    if (s.streak.last !== d) {
      const y = ymd(new Date(Date.now() - 864e5));
      s.streak.days = s.streak.last === y ? s.streak.days + 1 : 1;
      s.streak.last = d;
      /* 今天真的練了，補簽卡的鎖就解開。沒有這一行，用過卡之後
       * 只要擺著不練，隔天又會出現一個「可以補的斷點」，
       * 連續天數就變成拿晶片換來的，而不是練出來的。 */
      s.streak.fixed = null;
    }

    // 今日任務：一天最多領三次，避免切換年級重新指派後重複領獎
    if (s.daily.date === d && s.daily.topics.includes(topicId) && !s.daily.done.includes(topicId)) {
      s.daily.done.push(topicId);
      markLaunch('weak');
      if ((s.daily.paid || 0) < 3) {
        s.daily.paid = (s.daily.paid || 0) + 1;
        s.xp += 30;
        bonus += 30;
      }
    }

    /* 每日啟航的暖身那一項。認的是剛好 5 題，不是「5 題以下」：
     * 錯題修復是 3 題，放寬的話一趟修復會同時勾掉修復和暖身兩格，
     * 那張清單就變成做一件事勾兩格，四項的意思就沒了。
     * 10 題也不算 —— 那是「補一個弱項」在記的事。 */
    if (total === 5) markLaunch('warm');

    s.log.unshift({ topicId, correct, total, stars, ts: Date.now() });
    s.log = s.log.slice(0, 80);
    save();
    /* paid / payLeft 是給任務報告用的。被上限擋掉卻不講，學生只會以為
     * 晶片數字壞掉了；講清楚「今天這個模組的獎勵領完了，換一個模組還有」，
     * 他下一步才會走對地方。 */
    /* 一次性獎勵（首次全對 +60、升星 +40）不受每日上限管，所以第三場起
     * bonus 仍然可能大於 0。任務報告那段文案得分得出這兩筆，不然畫面會
     * 一邊寫「已超過每日結算上限」一邊寫「本次獲得 XP 100」。 */
    return {
      stars, prevStars, bonus, rate, paid: 給獎, chips: 給獎 ? 片 : 0,
      once: 給獎 ? 0 : bonus, payLeft: Math.max(0, PAY_QS - t.payQs),
    };
  }

  /** 平均精熟。全站只有這一個算法 —— 學習艙頁、儀表板單艙、儀表板全部、
   * 分享卡以前各算各的，同一個孩子會在三個畫面看到三個數字。
   *
   * 一、分母只算練過的模組。原本除以全部模組數，於是一艙九個模組只練了一個，
   *     另外八個以 0 分攤進來，那一題題練到 90% 的畫面上還是寫 10%。
   *     「開了幾個模組」本來就有 attempted / total 跟星數在報，
   *     這個數字要回答的是「練過的這些，練得怎麼樣」。
   * 二、未滿 5 題的打六折。精熟度是 EWMA（權重 0.22），題數還是個位數時
   *     幾乎只反映最後一兩題的手氣，不折價會讓剛點進去答對一題的模組
   *     看起來跟練了三十題的一樣可信。
   * 三、一題都沒作答回 null，不是 0。0% 會被家長讀成「全錯」，
   *     而實際狀況是「還沒開始」—— 兩者的下一步完全相反。 */
  function masteryOf(ids) {
    const stats = ids.map((id) => topicStat(id)).filter((s) => s.attempts > 0);
    if (!stats.length) return null;
    const sum = stats.reduce((a, s) => a + (s.attempts >= 5 ? s.mastery : s.mastery * 0.6), 0);
    return Math.round(sum / stats.length);
  }

  function gradeStat(grade) {
    const g = ML.CURRICULUM.find((x) => x.grade === grade);
    const stats = g.topics.map((t) => topicStat(t.id));
    const stars = stats.reduce((a, b) => a + (b.stars || 0), 0);
    const maxStars = g.topics.length * 3;
    const attempted = stats.filter((s) => s.attempts > 0).length;
    return {
      stars, maxStars, attempted, total: g.topics.length,
      mastery: masteryOf(g.topics.map((t) => t.id)),
      progress: maxStars ? stars / maxStars : 0,
    };
  }

  function overall() {
    const s = load();
    const grades = ML.CURRICULUM.map((g) => gradeStat(g.grade));
    const stars = grades.reduce((a, b) => a + b.stars, 0);
    const maxStars = grades.reduce((a, b) => a + b.maxStars, 0);
    const attempts = Object.values(s.topics).reduce((a, b) => a + b.attempts, 0);
    const correct = Object.values(s.topics).reduce((a, b) => a + b.correct, 0);
    let rank = RANKS[0], next = null;
    RANKS.forEach((r, i) => { if (s.xp >= r.min) { rank = r; next = RANKS[i + 1] || null; } });
    return {
      xp: s.xp, chips: s.chips, stars, maxStars, attempts, correct,
      owned: s.owned.slice(), ownedAt: Object.assign({}, s.ownedAt), makeup: s.makeup,
      /* 補過還沒練 —— 標本艙要靠它分辨「真的沒斷點」跟「補過了，先去練一場」 */
      justFixed: !!s.streak.fixed,
      accuracy: attempts ? Math.round((correct / attempts) * 100) : 0,
      /* 全站平均精熟跟單艙走同一條 masteryOf()：攤平成模組清單再平均，
       * 一個模組一票。照七艙的 mastery 直接平均的話，EX 的 9 個模組
       * 會被當成跟 L1 的 7 個一樣重，只練 EX 的人數字灌水約 1.3 倍。 */
      mastery: masteryOf(ML.CURRICULUM.reduce((a, g) => a.concat(g.topics.map((t) => t.id)), [])),
      streak: streakDays(), rank, next,
      rankProgress: next ? (s.xp - rank.min) / (next.min - rank.min) : 1,
      name: s.name,
    };
  }

  /** 今日任務：每天固定三個主題，優先挑選精熟度低或久未練習的。
   *  選了太空人年級後，只從該年級的模組裡指派。 */
  function dailyMission() {
    const s = load();
    const d = today();
    const my = getGrade();
    if (s.daily.date === d && s.daily.grade === my && s.daily.topics.length === 3) return s.daily;
    const all = Object.keys(ML.TOPIC_INDEX)
      .filter((id) => !my || ML.TOPIC_INDEX[id].grade === my);
    /* 檢測結果只在「這個模組還沒練過」時參與排序。練過之後精熟度是十幾題
     * 累積出來的，檢測那一題只是一題，拿一題去推翻十題沒有道理。 */
    const pb = probeOf(my);
    const scored = all.map((id) => {
      const t = topicStat(id);
      const grade = ML.TOPIC_INDEX[id].grade;
      const unseen = t.attempts === 0 ? 50 : 0;
      const weak = 100 - (t.mastery || 0);
      const stale = t.last ? Math.min(40, (Date.now() - new Date(t.last).getTime()) / 864e5 * 8) : 40;
      // 尚無任何紀錄時，優先指派低年級，避免新手一開始就撞到六年級內容
      const bias = t.attempts === 0 ? -grade * 7 : 0;
      /* 檢測錯的往前推、檢測對的往後壓。+45 不是隨便填的：
       * 它要大到足以在一堆同樣「未開啟」的模組之間分出先後（那些模組的
       * unseen、stale、bias 全都一樣，否則就只剩 Math.random 在決定），
       * 又不能大到蓋過 weak —— 真的練過又很弱的模組仍然該排在前面。 */
      const probe = !pb || t.attempts > 0 || pb.result[id] === undefined
        ? 0 : (pb.result[id] ? -30 : 45);
      return { id, grade, score: unseen + weak * 0.6 + stale + bias + probe + Math.random() * 20 };
    }).sort((a, b) => b.score - a.score);

    const picked = [];
    const usedGrades = new Set();
    for (const x of scored) {
      if (picked.length >= 3) break;
      if (usedGrades.has(x.grade)) continue;
      picked.push(x); usedGrades.add(x.grade);
    }
    for (const x of scored) {
      if (picked.length >= 3) break;
      if (!picked.includes(x)) picked.push(x);
    }
    /* 換年級會重新指派，但 paid 要留著，否則獎勵可以循環領 */
    s.daily = {
      date: d, grade: my,
      topics: picked.sort((a, b) => a.grade - b.grade).map((x) => x.id),
      done: [],
      paid: s.daily.date === d ? (s.daily.paid || 0) : 0,
    };
    save();
    return s.daily;
  }

  /* ---------- 每日啟航 ----------
   * 今日任務是三個模組、一個模組十題 —— 認真做完要三十題。對高年級還好，
   * 對一個剛上一年級、每天只肯坐五分鐘的孩子來說，那是一道他每天都達不到的門檻，
   * 而達不到的任務跟沒有任務一樣，看久了就不看了。
   *
   * 所以在上面再鋪一層更小的：四件事，每一件都是「坐下來就做得完」的量。
   * 目的不是讓他多練，是讓他每天都有一次「今天我有完成一件事」。
   *
   *   暖身 5 題   任何模組做 5 題 —— 進得去就出得來
   *   補一個弱項  今日任務三選一，這一項才是真正的練習量
   *   限時挑戰    一次就好，拿任務寶箱
   *   修復一道錯題 從錯題本點進去，同觀念 3 題全對才算修好
   *
   * 四項分開記而不是算一個百分比：checkbox 勾掉的那一下才是回饋，
   * 「今日進度 75%」沒有任何一刻會讓人覺得完成了什麼。 */
  const LAUNCH = [
    { key: 'warm', name: '暖身 5 題', desc: '任選一個模組做 5 題', prize: '運算晶片照常入帳', chips: 0, xp: 0 },
    { key: 'weak', name: '補一個弱項', desc: '完成今日任務裡的任一個模組', prize: '額外 30 XP', chips: 0, xp: 0 },
    { key: 'timed', name: '完成一次限時挑戰', desc: '任一模組的「⏱ 限時」', prize: '任務寶箱 +8 晶片', chips: 8, xp: 0 },
    { key: 'fix', name: '修復一道錯題', desc: '從錯題本點「修復」，同觀念 3 題全對', prize: '錯題修復獎章 +25 XP', chips: 0, xp: 25 },
  ];
  /* 暖身與弱項的獎勵寫 0 不是忘了填：那兩件事本來就會透過 finishMission
   * 發晶片和每日任務的 30 XP。在這裡再發一次等於同一件事付兩次錢，
   * 孩子會發現「做 5 題拿的比做 10 題多」。prize 欄只是把本來就有的講出來。 */

  /** 取得今天的啟航狀態，跨日自動歸零。 */
  function launchToday() {
    const s = load();
    const d = today();
    if (s.launch.date !== d) {
      s.launch = { date: d, warm: false, weak: false, timed: false, fix: false };
      save();
    }
    return s.launch;
  }

  /** 勾掉一項。已經勾過回 null —— 一天只付一次，不然限時挑戰可以連刷十次寶箱。 */
  function markLaunch(key) {
    const l = launchToday();
    if (!LAUNCH.some((x) => x.key === key) || l[key]) return null;
    const s = load();
    const item = LAUNCH.find((x) => x.key === key);
    l[key] = true;
    s.chips += item.chips;
    s.xp += item.xp;
    save();
    return item;
  }

  /* ---------- 入艙檢測 ----------
   * 原本的適性循環是從第二場才開始運作的：第一次進來的孩子，每個模組都是
   * 「未開啟」，今日任務只能照年級順序隨便指三個，AI 推薦也只是在猜。
   * 要等他自己練過七八個模組，系統才第一次知道他哪裡弱 —— 而多數人撐不到那時候。
   *
   * 檢測把這段空白補掉：一艙 8～10 題、一個模組一題，十分鐘內就讓推薦有依據。
   *
   * 完成就給 XP，答對幾題不影響獎勵。這一點是刻意的 ——
   * 只要分數會換到東西，孩子就會想辦法考好（猜、翻課本、叫家長幫），
   * 而檢測一旦失真，後面整條推薦鏈都會指錯方向。這裡要的是誠實的答案，
   * 不是漂亮的分數，所以獎勵掛在「你做完了」而不是「你做對了」。 */
  const PROBE_XP = 60;

  /** 這個年級的檢測結果；沒檢測過回 null。 */
  function probeOf(grade) {
    const g = 年級(grade);
    const s = load();
    const p = g && s.probe[g];
    if (!p) return null;
    const ids = Object.keys(p.result);
    const weak = ids.filter((id) => !p.result[id]);
    return {
      grade: g, date: p.date, result: p.result,
      ids, weak, ok: ids.filter((id) => p.result[id]),
      total: ids.length, hit: ids.length - weak.length,
    };
  }

  /** 存一次檢測結果。result 是 { topicId: true/false }。重測會覆蓋舊的一筆，
   *  但 XP 只在第一次給 —— 否則重測一次領一次，等於開了一條刷分的路。 */
  function recordProbe(grade, result) {
    const g = 年級(grade);
    if (!g) return null;
    const s = load();
    const 首次 = !s.probe[g];
    const clean = {};
    Object.entries(obj(result)).forEach(([id, ok]) => {
      if (已知主題(id)) clean[id] = ok ? 1 : 0;
    });
    if (!Object.keys(clean).length) return null;
    s.probe[g] = { date: today(), result: clean };
    if (首次) s.xp += PROBE_XP;
    save();
    return Object.assign(probeOf(g), { 首次, xp: 首次 ? PROBE_XP : 0 });
  }

  /** 錯題修復：同觀念重練全對之後，把那一題從錯題本拿掉並記一枚獎章。 */
  function fixWrong(ts) {
    const s = load();
    const hit = s.wrong.some((w) => w.ts === ts);
    if (!hit) return null;
    s.wrong = s.wrong.filter((w) => w.ts !== ts);
    s.medals += 1;
    save();
    /* 獎章先記，啟航那一項才勾 —— 勾過了就不再付 XP，但獎章每修一題都算一枚。 */
    return { medals: s.medals, launch: markLaunch('fix') };
  }

  /* ---- 晶片用途：收藏品與補簽卡 ---- */
  /* 補簽卡跟著標本一起降，這是第三次（150 → 60 → 35）。
   * 它得比中段標本貴一點，否則補一天比換一件標本還便宜，
   * 大家會養成「斷了再補」的習慣；但也不能貴到救不回來 ——
   * 150 片要打 15 場，60 片在新價位下已經貴過第 4 件標本。
   * 35 片＝約 3.5 場，剛好卡在常見與稀有的分界上。 */
  const MAKEUP = { cost: 35, max: 5 };

  function buy(id) {
    const s = load();
    const item = COLLECT.find((c) => c.id === id);
    if (!item) return { ok: false, why: '沒有這個收藏品' };
    if (s.owned.includes(id)) return { ok: false, why: '已經收藏了' };
    if (s.chips < item.cost) return { ok: false, why: `還差 ${item.cost - s.chips} 片晶片` };
    s.chips -= item.cost;
    s.owned.push(id);
    s.ownedAt[id] = today();
    /* 記下換到的那一刻。「最後一筆練習紀錄」就是他換到這件時正在練的東西 ——
     * 不另外去猜，log 裡最後一筆是什麼就寫什麼；完全沒練過就留 null。 */
    const 最後 = s.log[s.log.length - 1] || null;
    const 答對 = Object.values(s.topics).reduce((a, b) => a + b.correct, 0);
    let 階 = RANKS[0];
    RANKS.forEach((r) => { if (s.xp >= r.min) 階 = r; });
    s.ownedMeta[id] = { topicId: 最後 ? 最後.topicId : null, correct: 答對, rank: 階.name };
    save();
    return { ok: true, item, badges: checkBadges() };
  }

  /** 把剛剛集滿的系列徽章發出去，回傳這一次新拿到的那幾枚。
   *  每次 buy 之後叫一遍就好 —— 標本只增不減，沒有「掉徽章」這回事。 */
  function checkBadges() {
    const s = load();
    const 新 = [];
    SERIES.forEach((g) => {
      if (s.badges.includes(g.key)) return;
      if (!g.ids.every((x) => s.owned.includes(x))) return;
      s.badges.push(g.key);
      s.xp += g.xp;
      新.push(g);
    });
    /* 館長那一枚要等三枚系列都在手上。直接看 owned.length === 16 也會成立，
     * 但那樣在「系列定義有漏件」的時候會發出一枚沒有來由的徽章。 */
    if (!s.badges.includes(CURATOR.key) && SERIES.every((g) => s.badges.includes(g.key))) {
      s.badges.push(CURATOR.key);
      s.xp += CURATOR.xp;
      新.push(CURATOR);
    }
    if (新.length) save();
    return 新;
  }

  /** 每個系列的收集狀況，給標本艙畫徽章列用。 */
  function seriesStat() {
    const s = load();
    return SERIES.map((g) => {
      const have = g.ids.filter((x) => s.owned.includes(x));
      return { ...g, have: have.length, total: g.ids.length, got: s.badges.includes(g.key) };
    });
  }

  /** 寫一則探索紀錄。空字串＝刪掉那一則，不要留一筆空白在存檔裡。 */
  function setNote(id, text) {
    const s = load();
    if (!s.owned.includes(id)) return false;
    const t = String(text || '').trim().slice(0, 200);
    if (t) s.notes[id] = t; else delete s.notes[id];
    save();
    return true;
  }

  /** 展示櫃的開關。已經在櫃上就拿下來，不在就放上去。
   *  滿 3 件還要放的話回 full —— 預設擠掉最舊那一件會讓人以為沒生效。 */
  function toggleShowcase(id) {
    const s = load();
    if (!s.owned.includes(id)) return { ok: false, why: '還沒收藏這一件' };
    if (s.showcase.includes(id)) {
      s.showcase = s.showcase.filter((x) => x !== id);
      save();
      return { ok: true, on: false };
    }
    if (s.showcase.length >= 3) return { ok: false, why: '展示櫃只有三格，先把其中一件拿下來', full: true };
    s.showcase.push(id);
    save();
    return { ok: true, on: true };
  }

  function buyMakeup() {
    const s = load();
    /* 上限 5 張。不設上限的話，晶片多的人可以囤到連續天數永遠不會斷，
     * 這個數字就失去意義了。 */
    if (s.makeup >= MAKEUP.max) return { ok: false, why: `補簽卡最多帶 ${MAKEUP.max} 張` };
    if (s.chips < MAKEUP.cost) return { ok: false, why: `還差 ${MAKEUP.cost - s.chips} 片晶片` };
    s.chips -= MAKEUP.cost;
    s.makeup += 1;
    save();
    return { ok: true, left: s.makeup };
  }

  /** 斷掉的連續天數還補不補得回來。
   *  只認「昨天斷一天」：前天就沒練的話中間空太多，補一張也接不起來。 */
  function repairable() {
    const s = load();
    if (!s.streak.last || !s.streak.days) return null;
    /* 上一張補簽卡用掉之後還沒練過，就不准再補。
     *
     * 少了這道鎖，整個機制會被一個很短的循環吃掉：用掉一張卡會把
     * 最後練習日推到昨天，於是只要今天不練，明天那一天又正好是
     * 「最後練習日＝前天」—— 系統再次判定「昨天漏掉一天，補得回來」。
     * 一天一張，連續天數可以完全不靠練習長出來，而晶片是買得到卡的。
     * 補簽卡要能救忘記的那一天，但不能變成連續天數的替代品。 */
    if (s.streak.fixed) return null;
    const d2 = ymd(new Date(Date.now() - 864e5 * 2));
    /* 最後一次是前天 → 昨天剛好漏掉一天，補得回來 */
    return s.streak.last === d2 ? { days: s.streak.days, cards: s.makeup } : null;
  }

  function useMakeup() {
    const s = load();
    const r = repairable();
    if (!r) return { ok: false, why: '目前沒有可以補的斷點' };
    if (s.makeup < 1) return { ok: false, why: '沒有補簽卡了' };
    s.makeup -= 1;
    /* 把最後練習日推到昨天，今天再練就會接上去而不是從 1 重來。
     * 不直接寫今天 —— 沒練就給天數等於送一天。 */
    s.streak.last = ymd(new Date(Date.now() - 864e5));
    /* 上鎖。要等到 finishMission 真的記下一個練習日才會解開。 */
    s.streak.fixed = today();
    save();
    return { ok: true, days: s.streak.days };
  }

  /** 限時挑戰成績。先比答對題數，同分再比時間。 */
  function recordTimed(topicId, hit, ms) {
    const s = load();
    const t = s.topics[topicId] || (s.topics[topicId] = topicStat(topicId));
    const 破紀錄 = hit > (t.bestHit || 0) || (hit === (t.bestHit || 0) && t.bestMs && ms < t.bestMs);
    const prev = { hit: t.bestHit || 0, ms: t.bestMs || 0 };
    if (破紀錄 || !t.bestMs) { t.bestHit = hit; t.bestMs = ms; }
    /* 跑完就算，不看成績。限時挑戰的門檻已經夠高了，再要求答對幾題才給寶箱，
     * 等於把這一項變成只有強的孩子拿得到。 */
    const 寶箱 = markLaunch('timed');
    save();
    return { 破紀錄: 破紀錄 && !!prev.ms, 首次: !prev.ms, prev, 寶箱 };
  }

  function setName(name) {
    const s = load();
    s.name = (name || '').trim().slice(0, 12) || '研究員';
    save();
  }

  function resetAll() {
    state = blank();
    save();
  }

  /** 太空人年級：選了之後整站預設顯示這個年級的任務 */
  function getGrade() {
    const g = Number(load().grade);
    return g >= 1 && g <= 7 ? g : null;
  }

  function setGrade(g) {
    const s = load();
    s.grade = 年級(g);
    save();
  }

  function removeWrong(ts) {
    const s = load();
    s.wrong = s.wrong.filter((w) => w.ts !== ts);
    save();
  }

  global.MathLab = Object.assign(global.MathLab || {}, {
    progress: {
      load, save, topicStat, gradeStat, masteryOf, overall, recordAnswer, finishMission,
      dailyMission, setName, resetAll, removeWrong, formatAnswer, RANKS, streakDays, MAX_QS,
      getGrade, setGrade,
      COLLECT, MAKEUP, buy, buyMakeup, repairable, useMakeup, recordTimed,
      LAUNCH, launchToday, markLaunch, fixWrong,
      PROBE_XP, probeOf, recordProbe,
      SERIES, CURATOR, seriesOf, seriesStat, setNote, toggleShowcase,
      get wrong() { return load().wrong; },
      get log() { return load().log; },
      get medals() { return load().medals; },
      get notes() { return load().notes; },
      get showcase() { return load().showcase.slice(); },
      get badges() { return load().badges.slice(); },
      get ownedMeta() { return load().ownedMeta; },
    },
  });
})(window);
