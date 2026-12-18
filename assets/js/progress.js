/* 逗點 AI 數學實驗室 — 進度與精熟度 */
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

  const blank = () => ({
    name: '研究員',
    grade: null,
    createdAt: today(),
    xp: 0,
    chips: 0,
    topics: {},
    wrong: [],
    streak: { last: null, days: 0 },
    daily: { date: null, grade: null, topics: [], done: [], paid: 0 },
    log: [],
  });

  let state = null;

  const num = (v, d) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : d);
  const arr = (v) => (Array.isArray(v) ? v : []);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

  /** 把讀進來的資料修回正確的形狀。
   *  舊版只做 Object.assign，storage 被塞髒資料（例如 topics 變成字串）
   *  就會在第一次 Object.values() 炸掉，整頁白屏而且學生沒辦法自救。 */
  function sane(raw) {
    const b = blank();
    const o = obj(raw);
    const s = Object.assign(b, o);
    s.name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 12) : b.name;
    s.grade = Number(o.grade) >= 1 && Number(o.grade) <= 6 ? Number(o.grade) : null;
    s.xp = num(o.xp, 0);
    s.chips = num(o.chips, 0);
    s.log = arr(o.log).filter((x) => x && typeof x === 'object');
    s.wrong = arr(o.wrong).filter((x) => x && typeof x === 'object' && typeof x.prompt === 'string');
    s.topics = {};
    Object.entries(obj(o.topics)).forEach(([id, t]) => {
      const v = obj(t);
      s.topics[id] = {
        attempts: num(v.attempts, 0), correct: num(v.correct, 0),
        stars: Math.min(3, num(v.stars, 0)), best: num(v.best, 0),
        mastery: Math.min(100, num(v.mastery, 0)), runs: num(v.runs, 0),
        perfect: !!v.perfect, last: typeof v.last === 'string' ? v.last : null,
      };
      /* 答對數不可能大於作答數 */
      s.topics[id].correct = Math.min(s.topics[id].correct, s.topics[id].attempts);
    });
    const st = obj(o.streak);
    s.streak = { last: typeof st.last === 'string' ? st.last : null, days: num(st.days, 0) };
    const dl = obj(o.daily);
    /* 形狀對不代表內容對：主題 id 必須真的存在於 TOPIC_INDEX。
     * 只檢查「是字串、長度 3」的話，舊版改名或被塞進假 id 的任務會原封不動回傳，
     * 畫面端 TOPIC_INDEX[id].name 就直接炸掉整頁。
     * 認不得的 id 一律丟掉，湊不滿 3 題 dailyMission() 會自己重抽。 */
    const 已知 = (x) => typeof x === 'string' && !!ML.TOPIC_INDEX[x];
    s.daily = {
      date: typeof dl.date === 'string' ? dl.date : null,
      grade: Number(dl.grade) >= 1 && Number(dl.grade) <= 6 ? Number(dl.grade) : null,
      topics: arr(dl.topics).filter(已知),
      done: arr(dl.done).filter(已知),
      paid: Math.min(3, num(dl.paid, 0)),
    };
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
    return s.topics[id] || { attempts: 0, correct: 0, stars: 0, best: 0, mastery: 0, runs: 0, last: null };
  }

  /** 精熟度：以近期表現加權（EWMA），需至少作答 5 題才有意義 */
  function updateMastery(t, correct) {
    const w = 0.22;
    t.mastery = Math.round(((1 - w) * (t.mastery / 100) + w * (correct ? 1 : 0)) * 100);
  }

  function recordAnswer(topicId, correct, q, yours) {
    const s = load();
    const t = s.topics[topicId] || (s.topics[topicId] = topicStat(topicId));
    t.attempts += 1;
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

  function finishMission(topicId, correct, total) {
    const s = load();
    const t = s.topics[topicId] || (s.topics[topicId] = topicStat(topicId));
    const rate = correct / total;
    const stars = rate === 1 ? 3 : rate >= 0.8 ? 2 : rate >= 0.6 ? 1 : 0;
    const prevStars = t.stars || 0;
    t.runs = (t.runs || 0) + 1;
    t.best = Math.max(t.best || 0, correct);
    t.stars = Math.max(prevStars, stars);
    /* 整場結算：答對題數 × 10，中途離開或重整就領不到 */
    let bonus = correct * 10;
    s.chips += correct;
    /* 全對獎勵只給第一次，否則同一個模組可以重複刷 */
    if (rate === 1 && !t.perfect) { bonus += 60; t.perfect = true; }
    if (stars > prevStars) bonus += 40 * (stars - prevStars);
    s.xp += bonus;

    // 連續天數
    const d = today();
    if (s.streak.last !== d) {
      const y = ymd(new Date(Date.now() - 864e5));
      s.streak.days = s.streak.last === y ? s.streak.days + 1 : 1;
      s.streak.last = d;
    }

    // 今日任務：一天最多領三次，避免切換年級重新指派後重複領獎
    if (s.daily.date === d && s.daily.topics.includes(topicId) && !s.daily.done.includes(topicId)) {
      s.daily.done.push(topicId);
      if ((s.daily.paid || 0) < 3) {
        s.daily.paid = (s.daily.paid || 0) + 1;
        s.xp += 30;
        bonus += 30;
      }
    }

    s.log.unshift({ topicId, correct, total, stars, ts: Date.now() });
    s.log = s.log.slice(0, 80);
    save();
    return { stars, prevStars, bonus, rate };
  }

  function gradeStat(grade) {
    const g = ML.CURRICULUM.find((x) => x.grade === grade);
    const stats = g.topics.map((t) => topicStat(t.id));
    const stars = stats.reduce((a, b) => a + (b.stars || 0), 0);
    const maxStars = g.topics.length * 3;
    const attempted = stats.filter((s) => s.attempts > 0).length;
    const mastery = stats.length
      ? Math.round(stats.reduce((a, b) => a + (b.attempts >= 5 ? b.mastery : b.attempts ? b.mastery * 0.6 : 0), 0) / stats.length)
      : 0;
    return { stars, maxStars, attempted, total: g.topics.length, mastery, progress: maxStars ? stars / maxStars : 0 };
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
      accuracy: attempts ? Math.round((correct / attempts) * 100) : 0,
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
    const scored = all.map((id) => {
      const t = topicStat(id);
      const grade = ML.TOPIC_INDEX[id].grade;
      const unseen = t.attempts === 0 ? 50 : 0;
      const weak = 100 - (t.mastery || 0);
      const stale = t.last ? Math.min(40, (Date.now() - new Date(t.last).getTime()) / 864e5 * 8) : 40;
      // 尚無任何紀錄時，優先指派低年級，避免新手一開始就撞到六年級內容
      const bias = t.attempts === 0 ? -grade * 7 : 0;
      return { id, grade, score: unseen + weak * 0.6 + stale + bias + Math.random() * 20 };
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
    return g >= 1 && g <= 6 ? g : null;
  }

  function setGrade(g) {
    const s = load();
    s.grade = Number(g) >= 1 && Number(g) <= 6 ? Number(g) : null;
    save();
  }

  function removeWrong(ts) {
    const s = load();
    s.wrong = s.wrong.filter((w) => w.ts !== ts);
    save();
  }

  global.MathLab = Object.assign(global.MathLab || {}, {
    progress: {
      load, save, topicStat, gradeStat, overall, recordAnswer, finishMission,
      dailyMission, setName, resetAll, removeWrong, formatAnswer, RANKS, streakDays,
      getGrade, setGrade,
      get wrong() { return load().wrong; },
      get log() { return load().log; },
    },
  });
})(window);
