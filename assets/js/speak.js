/* 逗點 AI 數學未來實驗室 — 題目朗讀
 * 小一小二還在學認字，字不會唸就等於這題不會寫，可是數學觀念明明有。
 * 注音標示解決一半（會拼才唸得出來），剩下一半是直接唸給他聽。
 *
 * 用瀏覽器內建的 speechSynthesis，不接任何雲端 TTS：
 * 教室網路常常斷，而且把學生的題目送到第三方伺服器也不妥。 */
(function (global) {
  'use strict';

  const 可用 = () => typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined';

  let voice = null;
  let 找過 = false;

  /** 挑中文語音。優先台灣國語，其次粵語系（也是繁體），最後任何中文。
   *  都沒有就留 null，只設 utterance.lang 讓系統自己配 —— 設錯語音會變成
   *  英文腔逐字唸「ㄑㄧ ㄐㄧㄚ ㄨˇ」那種聽不懂的東西。 */
  function pick() {
    if (!可用()) return null;
    const vs = speechSynthesis.getVoices() || [];
    if (!vs.length) return null;
    找過 = true;
    voice = vs.find((v) => /^zh[-_]TW/i.test(v.lang))
      || vs.find((v) => /^zh[-_](HK|MO)/i.test(v.lang))
      || vs.find((v) => /^zh/i.test(v.lang))
      || null;
    return voice;
  }
  if (可用()) {
    pick();
    /* Chrome 第一次 getVoices() 會回空陣列，要等這個事件才有清單 */
    speechSynthesis.addEventListener('voiceschanged', pick);
  }

  /** 瀏覽器有沒有中文語音可用。沒有就不要把朗讀鈕畫出來，
   *  畫了按下去沒聲音，學生只會以為是自己手機壞了。 */
  function ready() {
    if (!可用()) return false;
    if (!找過) pick();
    /* 清單還沒載好時先當作可用：voiceschanged 之後才會知道，
     * 這時候把按鈕藏起來，它就再也不會自己出現了。 */
    return !找過 || !!voice;
  }

  const 實體 = (s) => {
    const d = document.createElement('textarea');
    d.innerHTML = s;
    return d.value;
  };

  /** 把題目的 HTML 變成唸得出來的句子。
   *  直接丟原字串的話，「7 + 5 = ?」會被唸成「七 五」，運算符號整個消失。 */
  function plain(html) {
    let s = String(html == null ? '' : html)
      /* 分數是排版出來的，不是寫成 2/6：
       *   <b class="mix">1</b><span class="frac"><i>2</i><i>6</i></span>
       * 剝完標籤只剩「1 2 6」，唸出來是「一二六」，整句話就毀了。
       * 所以要在剝標籤之前先把它翻成「六分之二」「一又六分之二」。
       * 帶分數的整數部分一定緊貼在分數前面，一起比對才不會唸成兩個數。 */
      .replace(/<b class="mix">\s*(-?\d+)\s*<\/b>\s*<span class="frac">\s*<i>\s*(-?\d+)\s*<\/i>\s*<i>\s*(\d+)\s*<\/i>\s*<\/span>/gi,
        (m, w, n, d) => ` ${w} 又 ${d} 分之 ${n} `)
      .replace(/<span class="frac">\s*<i>\s*(-?\d+)\s*<\/i>\s*<i>\s*(\d+)\s*<\/i>\s*<\/span>/gi,
        (m, n, d) => ` ${d} 分之 ${n} `)
      .replace(/<br\s*\/?>/gi, '，')
      .replace(/<\/(p|div|li)>/gi, '，')
      .replace(/<[^>]*>/g, ' ');
    s = 實體(s);
    return s
      /* 絕對值的兩條直線唸不出來，而且不是「唸漏一個符號」這麼輕 ——
       * |30 − 12| − |−5| 唸成「三十減十二減五」，聽的人算出來是 13，
       * 正確答案是 13 … 這題剛好一樣，但 |12 − 30| 就會差到 36。
       * 中文的講法是把括號內容先唸完再補「的絕對值」。 */
      .replace(/\|([^|]+)\|/g, ' $1 的絕對值 ')
      /* 時刻要比「比」早處理。3:30 是三點三十分，不是「三比三十」；
       * 題目裡的比一律寫成「3 : 4」（兩邊有空白），用這個分得開。 */
      .replace(/(\d{1,2}):(\d{2})(?::(\d{2}))?/g,
        (m, h, mi, se) => `${Number(h)} 點 ${Number(mi) === 0 ? '整' : `${Number(mi)} 分`}${se ? ` ${Number(se)} 秒` : ''}`)
      /* 分數要先換，不然 3/4 的斜線會被當成別的東西。
       * 分子是一整個括號的要先接住：同分母相加的詳解寫成「(5+3)/8」，
       * 照下面那條規則走的話只有 3/8 會被換掉，變成「括號五加八分之三」。
       * 中文是先講分母再講分子，所以括號整串要搬到後面。 */
      .replace(/\(([^()]+)\)\s*\/\s*\(([^()]+)\)/g, ' （$2） 分之 （$1） ')
      .replace(/\(([^()]+)\)\s*\/\s*(\d+)/g, ' $2 分之（$1） ')
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$2分之$1')
      /* 單位的斜線不是分數，是「每」：11 個/公斤、20 公里/小時。
       * 照分數規則唸會變成「公斤分之個」，照原樣唸則是整個跳過斜線、
       * 變成「十一個公斤」。中文得把分母搬到最前面講。 */
      .replace(/(\d+(?:\.\d+)?)\s*([\u4e00-\u9fff]{1,2})\s*\/\s*([\u4e00-\u9fff]{1,3})/g, ' 每$3 $1 $2 ')
      .replace(/(\d+(?:\.\d+)?)\s*%/g, '百分之$1')
      /* 「？」有兩種身分，不能一視同仁換成「多少」：
       * 算式裡的「7 + 5 = ?」那個問號是要填的空格，得唸出「多少」；
       * 句尾的「誰的比較多？」那個只是標點，照換的話會唸成
       * 「誰的比較多多少」，低年級聽了只會更糊塗。
       * 判準是前面緊貼著運算符號（或在開頭）才算空格。 */
      .replace(/(^|[=＝+＋−–—×✕÷*><(（:：])\s*[?？]/g, '$1 多少 ')
      .replace(/[?？]/g, '')
      .replace(/[_＿]{2,}/g, '空格')
      .replace(/\s*\+\s*/g, ' 加 ')
      /* 負號一定要比減號早處理，而且兩者不能用同一條規則。
       * 「−5」的那個符號唸「負」，「8 − 5」的那個唸「減」，判準是前面
       * 有沒有一個算得出來的東西：開頭、左括號、另一個運算符號後面，
       * 都代表它是在描述一個負數。
       * 不處理的話合成器會整個跳過這個符號，(−8) ÷ (−2) 被唸成
       * 「八除以二」，聽起來完全合理，所以學生不會發現自己聽錯了。
       * 後面允許接數字或左括號：−(30 − 12) 這種整串取相反數也要算。 */
      .replace(/(^|[(（[=＝+＋×✕÷*,，、;；。:：<>−–—])\s*[−–—-]\s*(?=[\d(（])/g, '$1 負 ')
      .replace(/\s[−–—-]\s/g, ' 減 ')
      /* 兩邊都貼著數字、中間沒有空白的減號。詳解裡的「(5−3)/8」就長這樣，
       * 上面那條要求前後有空白的規則接不到，符號會被合成器整個吃掉，
       * 唸出來是「五三」。只收真正的減號字元，不收 ASCII 的連字號，
       * 免得哪天題目裡出現日期或編號被誤判成算式。 */
      .replace(/(\d)[−–—](?=\d)/g, '$1 減 ')
      .replace(/\s*[×✕*]\s*/g, ' 乘以 ')
      .replace(/\s*[÷]\s*/g, ' 除以 ')
      .replace(/\s*=\s*/g, ' 等於 ')
      .replace(/\s*≠\s*/g, ' 不等於 ')
      .replace(/\s*≈\s*/g, ' 大約等於 ')
      /* π 合成器會唸成英文的 pi，或者乾脆跳過。國中課本唸「派」。 */
      .replace(/π/g, ' 派 ')
      .replace(/\s*>\s*/g, ' 大於 ')
      .replace(/\s*<\s*/g, ' 小於 ')
      .replace(/²/g, '平方').replace(/³/g, '立方').replace(/°/g, '度')
      .replace(/\s*:\s*/g, ' 比 ')
      .replace(/[，,]\s*[，,]/g, '，')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /** 唸一段字。重複按就重念，不會兩個聲音疊在一起。 */
  function say(html, opt) {
    if (!可用()) return false;
    const text = plain(html);
    if (!text) return false;
    stop();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = (voice && voice.lang) || 'zh-TW';
    if (voice) u.voice = voice;
    /* 小朋友跟不上預設速度，慢一點但不要慢到變機器人 */
    u.rate = (opt && opt.rate) || 0.86;
    u.pitch = 1.05;
    if (opt && opt.onend) u.addEventListener('end', opt.onend);
    speechSynthesis.speak(u);
    return true;
  }

  function stop() {
    if (!可用()) return;
    try { speechSynthesis.cancel(); } catch (e) { /* 有些瀏覽器背景分頁會丟錯 */ }
  }

  /* 換頁時一定要停。不停的話，離開答題頁之後它還會在背景把剩下的題目唸完。 */
  global.addEventListener('pagehide', stop);

  global.MathLab = Object.assign(global.MathLab || {}, { speak: { say, stop, plain, ready } });
})(window);
