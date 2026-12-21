/* ===== 錯誤原因分析 =====
 * 錯題本原本只回答「哪一題錯了」，可是家長與老師真正要問的下一句是「為什麼錯」。
 * 「215 寫成 225」跟「215 寫成 60」是完全不同的兩件事：前者直式再寫一次就好，
 * 後者得回去把觀念重講 —— 但在清單上它們長得一模一樣，都只是一行紅字。
 *
 * 這支檔案就是把這兩種分開。判斷材料只用「已經存在錯題本裡的欄位」
 * （prompt / answer / yours / sec / level / type），刻意不另外存一個 cause 欄位：
 * 分類規則之後一定會改，存下來的話舊紀錄會永遠帶著舊版的判斷，
 * 而且今天之前累積的幾十題錯題也分析不到。現算就沒有這兩個問題。
 *
 * 只敢講有把握的。數字對得上特定型態（差 10、多一個 0、數字顛倒）才說是那個原因；
 * 對不上就回到秒數與落差，再不行就老實說「這一塊可能還沒學會」。
 * 寧可少講一句，也不要告訴一個其實是觀念不懂的孩子「你只是算錯一步」——
 * 那句話會讓他繼續用錯的方法多算十題。 */
(function (global) {
  'use strict';
  const ML = global.MathLab || (global.MathLab = {});

  /* hard: true 代表「從數字型態直接看出來的」，可以當場講給孩子聽。
   * false 的三個（rush／stuck／gap）是推測，適合放在成績圖做統計，
   * 不適合在答錯當下印出來 —— 在那個時間點它們只會變成在怪他。 */
  const CAUSES = {
    place: {
      en: 'PLACE VALUE', name: '位值差一位', hard: true,
      desc: '數字本身是對的，只是多寫或少寫了一個 0。',
      fix: '把你寫的答案念出來一次：是「三百二十」還是「三千二百」？念出聲最容易抓到這種錯。',
    },
    swap: {
      en: 'DIGIT SWAP', name: '數字順序顛倒', hard: true,
      desc: '用到的數字全部正確，只是前後寫反了（像 48 寫成 84）。',
      fix: '算完先從個位開始核一次，一位一位比，不要整個數字用看的。',
    },
    carry: {
      en: 'CARRY', name: '進位或借位', hard: true,
      desc: '跟正確答案剛好差 {d}，通常是某一欄的進位或借位漏掉了。',
      fix: '重寫一次直式。進位的 1 要寫在上面那一行，借位要把被借的那一位先改掉再減。',
    },
    flip: {
      en: 'FRACTION FLIP', name: '分子分母寫反', hard: true,
      desc: '分子和分母對調了。',
      fix: '先問自己「被平分成幾份」，那個數字寫在下面；「拿了幾份」才寫在上面。',
    },
    near: {
      en: 'SLIP', name: '算錯一小步', hard: true,
      desc: '只差 {d}，方法是對的，卡在其中一步的計算。',
      fix: '把答案代回題目驗一次 —— 加回去、乘回去，看能不能變回原本的數字。',
    },
    rush: {
      en: 'RUSH', name: '題目沒讀完', hard: false,
      desc: '這一題只花了 {s} 秒就送出，而答案離正解很遠。',
      fix: '題目讀兩次，第二次把「問的是什麼」那一句圈起來，再開始算。',
    },
    stuck: {
      en: 'STUCK', name: '卡在讀題', hard: false,
      desc: '想了 {s} 秒才送出。卡這麼久通常不是不會算，是不確定題目在問什麼。',
      fix: '先用自己的話把題目講一次。講得出來就算得出來；講不出來就是要問的地方。',
    },
    gap: {
      en: 'CONCEPT', name: '觀念還沒建立', hard: false,
      desc: '答案和正解差距很大，不像是算錯，比較像這一塊還沒真的學會。',
      fix: '回去看一次解法，再用同觀念的題目連練 3 題確認。',
    },
  };

  /** 把存起來的答案字串拆回數字。
   *  正確答案那一欄可能帶單位（formatAnswer 會接「 元」「 公分」），學生填的不會，
   *  所以一律只取開頭那一段數字。純文字（選擇題的選項）回 null，交給上層走軟判斷。 */
  function parse(s) {
    const t = String(s == null ? '' : s).trim().replace(/\s+/g, '');
    if (!t) return null;
    const f = /^(-?\d+)\/(\d+)$/.exec(t);
    if (f && Number(f[2]) !== 0) return { frac: true, n: Number(f[1]), d: Number(f[2]), v: Number(f[1]) / Number(f[2]) };
    const n = /^(-?\d+(?:\.\d+)?)/.exec(t);
    /* 「3公分以上」這種前面是數字、後面還有字的，不當成數字題處理 —— 那是選項。 */
    if (n && n[0].length === t.length) return { frac: false, v: Number(n[1]) };
    if (n) return { frac: false, v: Number(n[1]), tail: true };
    return null;
  }

  /** 差距是不是「某幾欄的進位漏掉」的樣子。
   *  一次進位失誤差 10，十位那一欄差 100，兩欄都漏就是 110 ——
   *  也就是十進位寫出來只有 0 跟 1、而且個位是 0。
   *  差 11、差 36 這種不符合，就不會被誤判成進位問題。 */
  const 像進位差 = (d) => d >= 10 && /^[01]+0$/.test(String(d));

  /** 兩個數用到的數字是不是同一組（只是順序不同）。 */
  function 同一組數字(a, b) {
    if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
    const A = String(Math.abs(a)), B = String(Math.abs(b));
    if (A.length < 2 || A.length !== B.length) return false;
    return A.split('').sort().join('') === B.split('').sort().join('');
  }

  /** 這一筆錯題最可能的原因。
   *  w 需要的欄位：answer（正解字串）、yours（學生填的）、sec、type（沒有就用字串推）。
   *  一定會回一個東西 —— 分不出來時回 gap，不回 null。畫面上「沒有原因」這一格
   *  要嘛是空白要嘛要寫判斷不出來，兩種都比直接講「觀念還沒建立」難用。 */
  function of(w) {
    if (!w) return null;
    const sec = Number(w.sec) || 0;
    const 軟判斷 = () => {
      if (sec > 0 && sec < 8) return out('rush', { s: sec });
      if (sec >= 75) return out('stuck', { s: sec });
      return out('gap', {});
    };

    /* 選擇題不做數字分析：他是「挑」不是「算」，兩個選項差 10 不代表進位漏掉。
     * （全站 233 種選擇題裡有 46 種的選項本身就是數字，不靠 type 分不出來。） */
    if (w.type === 'mc') return 軟判斷();

    const A = parse(w.answer);
    const Y = parse(w.yours);
    /* 學生填的那一格不是乾淨的數字就不做數字分析 —— 填充題只收得進數字，
     * 填了「小逗」「3公分以上」就代表這題其實是選擇題。
     * 舊存檔沒有 type（2026-12 之前的紀錄）也是靠這一條分流：
     * 選項是純數字的那種舊紀錄會被當成填充題分析，有機會講錯原因，
     * 但另一條路是把每一筆舊錯題都標成「觀念還沒建立」—— 那句話錯得更重。 */
    if (!A || !Y || Y.tail) return 軟判斷();

    if (A.frac || Y.frac) {
      const a = A.frac ? A : { n: A.v, d: 1 };
      const y = Y.frac ? Y : { n: Y.v, d: 1 };
      if (a.n !== a.d && y.n === a.d && y.d === a.n) return out('flip', {});
      /* 分母對、只有分子差一點 → 同分母相加減那一步算錯，是最典型的「差一小步」。
       * 這一條要擺在值比較前面：3/4 寫成 2/4 的值差 0.25 看起來很大，
       * 但它其實只是 3 − 1 寫成 2，跟「不知道分數是什麼」差很遠。 */
      if (y.d === a.d && Math.abs(y.n - a.n) <= Math.max(1, Math.abs(a.n) * 0.2)) return out('near', { d: '一點點' });
      const dv = Math.abs(y.v - a.v);
      if (dv > 0 && dv <= Math.max(0.1, Math.abs(a.v) * 0.2)) return out('near', { d: '一點點' });
      return 軟判斷();
    }

    const a = A.v, y = Y.v, d = Math.abs(y - a);
    if (!d) return 軟判斷();
    /* 位值先判。10 倍／100 倍這種差距也符合某些進位型態，
     * 但「多寫一個 0」是更具體、也更好改的說法。 */
    if (a !== 0 && (y === a * 10 || y === a * 100 || y === a / 10 || y === a / 100)) return out('place', {});
    if (同一組數字(a, y)) return out('swap', {});
    /* 加上「差距不超過答案本身」的門檻：正解 5 卻填 105 的差距也是 100，
     * 但那顯然不是漏了一個進位。 */
    if (像進位差(d) && d <= Math.max(10, Math.abs(a))) return out('carry', { d });
    /* 「差一小步」用相對誤差（5%），但再夾一個 20 的絕對上限：
     * 正解 10000 的 5% 是 500，差 500 不是手滑，是算出了另一個答案。 */
    if (d <= Math.max(2, Math.min(20, Math.abs(a) * 0.05))) return out('near', { d: String(Math.round(d * 100) / 100) });
    return 軟判斷();
  }

  function out(code, vars) {
    const c = CAUSES[code];
    const 填 = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k]));
    return { code, en: c.en, name: c.name, hard: c.hard, desc: 填(c.desc), fix: 填(c.fix) };
  }

  /** 一疊錯題的原因統計，多的排前面。回 [{ code, name, en, hard, n, fix }]。 */
  function tally(list) {
    const bag = {};
    (list || []).forEach((w) => {
      const r = of(w);
      if (!r) return;
      if (!bag[r.code]) bag[r.code] = { code: r.code, en: r.en, name: r.name, hard: r.hard, fix: CAUSES[r.code].fix, n: 0 };
      bag[r.code].n += 1;
    });
    return Object.values(bag).sort((x, y) => y.n - x.n);
  }

  ML.diagnose = { CAUSES, of, tally, parse };
}(window));
