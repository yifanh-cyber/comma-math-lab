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
      /* 時刻要比「比」早處理。3:30 是三點三十分，不是「三比三十」；
       * 題目裡的比一律寫成「3 : 4」（兩邊有空白），用這個分得開。 */
      .replace(/(\d{1,2}):(\d{2})(?::(\d{2}))?/g,
        (m, h, mi, se) => `${Number(h)} 點 ${Number(mi) === 0 ? '整' : `${Number(mi)} 分`}${se ? ` ${Number(se)} 秒` : ''}`)
      /* 分數要先換，不然 3/4 的斜線會被當成別的東西 */
      .replace(/(\d+)\s*\/\s*(\d+)/g, '$2分之$1')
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
      .replace(/\s[−–—-]\s/g, ' 減 ')
      .replace(/\s*[×✕*]\s*/g, ' 乘以 ')
      .replace(/\s*[÷]\s*/g, ' 除以 ')
      .replace(/\s*=\s*/g, ' 等於 ')
      .replace(/\s*≠\s*/g, ' 不等於 ')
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
