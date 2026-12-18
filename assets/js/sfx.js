/* 宇宙音效 — 全部用 Web Audio 即時合成，不載入任何音檔 */
(function (global) {
  'use strict';
  const KEY = 'commaMathLab.sfx';

  let ctx = null, master = null, verb = null, noise = null, amb = null, booted = false;
  let on = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } })();

  /** 建立音訊環境。瀏覽器規定要等使用者動作過才允許發聲，所以這裡是延遲初始化。 */
  function boot() {
    if (ctx) return ctx;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);

    /* 太空殘響：回授延遲 + 低通，比載入 impulse 檔輕量，聽起來一樣空曠 */
    verb = ctx.createGain();
    verb.gain.value = 0.5;
    const dl = ctx.createDelay(1);
    dl.delayTime.value = 0.19;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    verb.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(master);

    const len = ctx.sampleRate * 2;
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  /** 一顆音：起音極短、尾巴拉長，像訊號脈衝 */
  function blip(t, type, f0, f1, dur, gain, send) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(verb); }
    o.start(t); o.stop(t + dur + 0.05);
  }

  /** 一道雜訊掃頻：關門、推進器、曲速都靠它 */
  function sweep(t, f0, f1, dur, gain, q) {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q || 1.4;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(master);
    const s = ctx.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(verb);
    n.start(t); n.stop(t + dur + 0.05);
  }

  const VOICE = {
    /* 介面：輕、短、不搶戲 */
    tap: (t) => blip(t, 'sine', 1240, 920, 0.07, 0.055, 0.25),
    pick: (t) => { blip(t, 'triangle', 660, 990, 0.1, 0.075, 0.4); },
    hint: (t) => { blip(t, 'sine', 520, 780, 0.22, 0.06, 0.6); blip(t + 0.09, 'sine', 1040, null, 0.3, 0.035, 0.7); },

    /* 答對：大三和弦往上疊，最後補一顆高音星點 */
    right: (t) => {
      [784, 987.77, 1174.66].forEach((f, i) => blip(t + i * 0.07, 'triangle', f, null, 0.5, 0.085, 0.55));
      blip(t + 0.24, 'sine', 2349.32, null, 0.7, 0.045, 0.8);
    },
    /* 答錯：往下的悶聲，不帶刺耳的高頻，不要嚇到小孩 */
    wrong: (t) => {
      blip(t, 'sine', 320, 150, 0.4, 0.09, 0.4);
      blip(t + 0.06, 'sine', 240, 120, 0.42, 0.055, 0.4);
    },
    /* 送出答案：資料上傳的短促掃頻 */
    send: (t) => sweep(t, 600, 4200, 0.22, 0.05, 2.4),

    /* 任務完成：掛載成功的和弦 */
    done: (t) => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        blip(t + i * 0.1, 'triangle', f, null, 1.5, 0.08, 0.75));
      sweep(t, 300, 5200, 0.9, 0.035, 1.1);
    },
    /* 得星 */
    star: (t) => {
      blip(t, 'sine', 1567.98, null, 0.45, 0.07, 0.8);
      blip(t + 0.08, 'sine', 2093, null, 0.6, 0.05, 0.85);
    },

    /* 進站動畫：由遠而近的曲速 */
    warp: (t) => {
      sweep(t, 90, 3400, 1.5, 0.08, 0.9);
      blip(t + 1.25, 'sine', 180, 60, 1.1, 0.1, 0.6);
      [392, 587.33].forEach((f, i) => blip(t + 1.3 + i * 0.12, 'triangle', f, null, 1.6, 0.05, 0.9));
    },
    /* 艙門／提示訊息 */
    toast: (t) => { blip(t, 'triangle', 880, null, 0.16, 0.05, 0.5); blip(t + 0.07, 'triangle', 1174.66, null, 0.2, 0.04, 0.6); },
  };

  function play(name) {
    if (!on || !VOICE[name] || !boot()) return;
    if (ctx.state === 'suspended') ctx.resume();
    VOICE[name](ctx.currentTime + 0.01);
  }

  /* ---------- 背景音樂：即時生成的太空環境曲 ----------
   * A 小調，一格 8 秒（Am9 → Fmaj7 → Cmaj7 → Em7），四格一輪。
   * 鐘聲的位置每次都重擲，所以不會聽出循環接縫。數字是相對 A3(220Hz) 的半音。 */
  const BAR = 8;
  const PROG = [
    { bass: -24, pad: [0, 7, 12, 14, 19] },     // Am add9
    { bass: -29, pad: [-4, 3, 8, 12, 17] },     // Fmaj7
    { bass: -33, pad: [-9, -2, 3, 7, 12] },     // Cmaj7
    { bass: -26, pad: [-5, 2, 7, 10, 14] },     // Em7
  ];
  /* 鐘聲只走五聲音階，隨便挑都不會跟和弦打架 */
  const PENTA = [0, 3, 5, 7, 10, 12, 15, 19, 22, 24];
  const hz = (st) => 220 * Math.pow(2, st / 12);

  /** 一層慢起慢落的墊音 */
  function padVoice(t, f, dur, gain, out) {
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(1500, t + dur * 0.4);
    lp.frequency.linearRampToValueAtTime(600, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.setValueAtTime(gain, t + dur * 0.6);
    g.gain.linearRampToValueAtTime(0, t + dur);
    lp.connect(g); g.connect(out);
    /* 兩顆稍微失諧，才會有寬的空間感 */
    [[f, 'sine', 1], [f * 1.005, 'triangle', 0.4], [f * 0.5, 'sine', 0.3]].forEach(([fr, ty, lv]) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = ty; o.frequency.value = fr; og.gain.value = lv;
      o.connect(og); og.connect(lp);
      o.start(t); o.stop(t + dur + 0.1);
    });
  }

  /** 遠方的鐘：短起音、長尾巴，送大量殘響 */
  function bellVoice(t, f, gain, out) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    /* 一顆高八度的泛音讓它有金屬味 */
    const h = ctx.createOscillator();
    const hg = ctx.createGain();
    h.type = 'sine'; h.frequency.value = f * 2.76; hg.gain.value = 0.18;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    o.connect(g); h.connect(hg); hg.connect(g);
    g.connect(out);
    const s = ctx.createGain(); s.gain.value = 0.9; g.connect(s); s.connect(verb);
    o.start(t); o.stop(t + 3.4);
    h.start(t); h.stop(t + 3.4);
  }

  /** 背景音樂：和弦墊 + 低頻 + 隨機鐘聲，另加一層緩慢掃過的星塵雜訊 */
  function ambient(start) {
    if (!boot()) return;
    if (!start || !on) {
      if (amb) {
        const a = amb; amb = null;
        clearInterval(a.timer);
        a.g.gain.cancelScheduledValues(ctx.currentTime);
        a.g.gain.setValueAtTime(a.g.gain.value, ctx.currentTime);
        a.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
        setTimeout(a.stop, 1500);
      }
      return;
    }
    if (amb) return;
    if (ctx.state === 'suspended') ctx.resume();

    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    g.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 6);
    const nodes = [];

    /* 星塵：窄帶雜訊慢慢在高頻來回掃，像艙外的太陽風 */
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 1.1;
    const sw = ctx.createOscillator();
    sw.frequency.value = 0.047;
    const sg = ctx.createGain();
    sg.gain.value = 1000;
    sw.connect(sg); sg.connect(bp.frequency);
    const ng = ctx.createGain();
    ng.gain.value = 0.045;
    n.connect(bp); bp.connect(ng); ng.connect(g);
    n.start(); sw.start();
    nodes.push(n, sw);

    let bar = 0;
    let nextT = ctx.currentTime + 0.3;
    /* 提前兩秒排程，瀏覽器分頁切回來時才不會斷拍 */
    const pump = () => {
      while (nextT < ctx.currentTime + 2) {
        const c = PROG[bar % PROG.length];
        padVoice(nextT, hz(c.bass), BAR * 1.2, 0.12, g);
        c.pad.forEach((st, i) => padVoice(nextT + i * 0.5, hz(st), BAR * 1.1 - i * 0.5, 0.05, g));
        const bells = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < bells; i++) {
          const at = nextT + Math.random() * BAR;
          bellVoice(at, hz(c.bass + 24 + PENTA[Math.floor(Math.random() * PENTA.length)]),
            0.05 + Math.random() * 0.04, g);
        }
        nextT += BAR;
        bar++;
      }
    };
    pump();
    const timer = setInterval(pump, 1000);

    amb = { g, timer, stop: () => nodes.forEach((x) => { try { x.stop(); } catch (e) { /* 已停掉 */ } }) };
  }

  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* 無痕模式略過 */ }
    ambient(on);
    if (on) play('tap');
  }

  /** 第一次點擊或按鍵才真正開音訊，之後全站共用 */
  function arm() {
    if (booted) return;
    booted = true;
    boot();
    if (on) ambient(true);
  }

  /* 按鈕音：用委派，之後新增的按鈕不必各自掛 listener */
  document.addEventListener('pointerdown', (e) => {
    arm();
    const el = e.target.closest('button, a.btn, .console-nav a, .topic-row a, #gradeSwitch a');
    /* 選項和送出有自己的聲音，別疊兩層 */
    if (el && !el.classList.contains('choice') && el.id !== 'submitBtn') play('tap');
  }, true);
  document.addEventListener('keydown', arm, { once: true, capture: true });

  global.MathLab = Object.assign(global.MathLab || {}, {
    sfx: { play, ambient, setOn, get on() { return on; } },
  });
})(window);
