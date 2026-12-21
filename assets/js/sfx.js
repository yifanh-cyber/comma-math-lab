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
    /* iPhone 預設把 Web Audio 當成「鈴聲」類別，手機側邊的靜音鍵一撥就整個靜掉，
     * 使用者會以為網站壞了。宣告成 playback 之後才會走媒體音量，跟看影片一樣。 */
    try {
      if (global.navigator && navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* 舊版 Safari 沒有這個 API */ }
    ctx = new AC();
    /* 手機上 new AudioContext() 一定是 suspended，要在使用者動作的當下 resume */
    if (ctx.state === 'suspended') ctx.resume().catch(() => { /* 還沒有使用者動作 */ });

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

  /** 音源播完就把它這條鏈從圖上拔掉。
   *  不拔也不會立刻聽出問題（引擎最後會回收），但一首背景音樂每小節會生出
   *  四十幾顆節點，長時間掛著就是靠 GC 在追進度。明確拔掉比較可控。 */
  function 收尾(src, ...nodes) {
    src.onended = () => {
      src.onended = null;
      nodes.forEach((x) => { try { x.disconnect(); } catch (e) { /* 已拔掉 */ } });
      try { src.disconnect(); } catch (e) { /* 已拔掉 */ }
    };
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
    const 鏈 = [g];
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(verb); 鏈.push(s); }
    o.start(t); o.stop(t + dur + 0.05);
    收尾(o, ...鏈);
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
    收尾(n, bp, g, s);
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

    /* ---------- 收藏系統：七段獎勵音 ----------
     * 長度刻意拉開（0.5 / 0.8 / 1.5 / 3 / 5 / 5 / 10 秒），因為「這件值不值得」
     * 小孩是用耳朵判斷的 —— 常見標本跟傳說標本如果都響一聲就沒了，
     * 收集的動機就只剩下進度條。越難的東西要讓他聽得出來比較久、比較大。 */

    /* 獲得晶片 · 0.5 秒。全站出現最頻繁的獎勵聲，所以要短、要亮、
     * 尾巴不能黏在一起 —— 一次結算可能連續得到十片。 */
    chip: (t) => {
      crystal(t, 2093, 0.46, 0.12);
      blip(t + 0.06, 'sine', 3136, null, 0.3, 0.03, 0.8);
    },

    /* 點擊標本 · 0.8 秒。全息掃描，讀取中的聲音。 */
    scan: (t) => {
      blip(t, 'sine', 880, 1320, 0.14, 0.035, 0.3);
      scanTone(t + 0.02, 0.76, 0.045);
    },

    /* 解鎖普通標本 · 1.5 秒。科技提示音：嗶—嗶—登，第三聲才是水晶。 */
    unlock: (t) => {
      blip(t, 'square', 784, null, 0.09, 0.038, 0.3);
      blip(t + 0.13, 'square', 1046.5, null, 0.09, 0.038, 0.3);
      sweep(t + 0.26, 1200, 5000, 0.5, 0.03, 2.2);
      crystal(t + 0.28, 1567.98, 1.18, 0.1);
    },

    /* 解鎖稀有標本 · 3 秒。水晶共鳴＋能量聲：
     * 水晶音沿著 C-G-C-E 往上爬，底下墊 Cmaj 的能量嗡鳴，最後留一顆長尾的鐘。 */
    unlockRare: (t) => {
      sweep(t, 200, 3000, 0.7, 0.042, 1.2);
      [1046.5, 1567.98, 2093, 2637.02].forEach((f, i) =>
        crystal(t + 0.1 + i * 0.13, f, 2.2 - i * 0.2, 0.1));
      padVoice(t + 0.1, hz(-9), 2.6, 0.08, master);
      padVoice(t + 0.14, hz(3), 2.6, 0.05, master);
      padVoice(t + 0.18, hz(10), 2.6, 0.035, master);
      bellVoice(t + 1.1, 3135.96, 0.05, master);
    },

    /* 解鎖傳說標本 · 5 秒。電影式漸強＋管弦樂：
     * 前 2.1 秒只有上升音和低頻在堆（什麼都不解決，就是吊著），
     * 2.1 秒太鼓落下、銅管進來，C → F 往上走，剩下交給殘響收尾。 */
    unlockLegend: (t) => {
      riser(t, 2.1, 0.09, master);
      rumble(t + 0.3, 2.2, 0.05, master);
      taiko(t + 2.1, 1, master);
      [-9, -2, 3, 7, 12].forEach((st) => brass(t + 2.1, hz(st), 1.5, 0.05, master));
      [-4, 0, 3, 8, 12].forEach((st) => brass(t + 3.5, hz(st), 1.5, 0.038, master));
      [2093, 2637.02, 3135.96].forEach((f, i) => crystal(t + 2.2 + i * 0.16, f, 2.6, 0.085));
      bellVoice(t + 2.1, 1046.5, 0.07, master);
      bellVoice(t + 3.6, 1567.98, 0.055, master);
    },

    /* 解鎖新星球 · 5 秒。低頻震動＋太空躍遷：
     * 先抖 4.6 秒，第 1.6 秒那道掃頻就是躍遷本身，
     * 第 3 秒落回低音再往上開成 G 大三和弦（＝到站了）。 */
    planet: (t) => {
      rumble(t, 4.6, 0.09, master);
      sweep(t + 0.2, 60, 180, 1.6, 0.05, 0.8);
      sweep(t + 1.6, 140, 5200, 1.5, 0.075, 0.9);
      blip(t + 3, 'sine', 220, 55, 1.6, 0.1, 0.6);
      [196, 293.66, 392].forEach((f, i) => blip(t + 3.1 + i * 0.14, 'triangle', f, null, 1.9, 0.055, 0.9));
      bellVoice(t + 3.2, 783.99, 0.06, master);
    },

    /* 完成全部收藏 · 約 10 秒。史詩交響樂：
     * 四個 2.2 秒的小節（≈109 BPM）走 Am → F → C → G，每小節都比前一小節多一層，
     * 第 8.8 秒落在 Am 的主和弦上收掉。全站只會響這一次，不必客氣，
     * 但也正因為長，DUCK 要把配樂壓到最低，不然兩首歌會打架。 */
    epic: (t) => {
      const B = 0.55;
      const M = B * 4;
      const prog = [
        [0, 3, 7, 12, 19],      // Am
        [-4, 0, 3, 8, 12],      // Fmaj7
        [-9, -2, 3, 7, 10],     // C
        [-2, 2, 5, 10, 14],     // G
      ];
      riser(t, M * 0.9, 0.075, master);
      prog.forEach((ch, bar) => {
        const t0 = t + bar * M;
        taiko(t0, bar === 0 ? 0.7 : 1, master);
        if (bar > 0) { kick(t0 + 2 * B, 0.7, master); kick(t0 + 3.5 * B, 0.5, master); }
        bassVoice(t0, hz(ch[0] - 24), B * 3.4, 0.3, master);
        ch.forEach((st, i) => padVoice(t0 + i * 0.06, hz(st), M * 1.05, 0.04, master));
        /* 第一小節只有墊子和鼓，銅管從第二小節才疊上來，層次才堆得起來 */
        if (bar > 0) ch.slice(0, 4).forEach((st) => {
          brass(t0, hz(st), B * 2.2, 0.048, master);
          brass(t0 + 2 * B, hz(st + 12), B * 1.8, 0.028, master);
        });
        for (let i = 0; i < 8; i++) tick(t0 + (i + 0.5) * B / 2, i % 2 ? 0.02 : 0.032, master);
        crystal(t0 + B * 0.5, hz(ch[ch.length - 1] + 24), 1.8, 0.07);
      });
      /* 收尾的主和弦。這一拍之後只剩 1.3 秒的衰減，全長約 10.1 秒。 */
      const 收 = t + 4 * M;
      taiko(收, 1, master);
      [0, 7, 12, 19].forEach((st, i) => brass(收, hz(st), 1.3, 0.055 - i * 0.004, master));
      crystal(收 + 0.1, hz(36), 1.3, 0.085);
    },
  };

  /* 長音效播放期間配樂要讓開多少：[秒數, 剩餘音量倍率]。
   * 1.5 秒以下的不列進來 —— 壓下去再回來本身就要 0.8 秒，短音會聽成音樂在抽動。 */
  const DUCK = {
    unlockRare: [3, 0.45],
    unlockLegend: [5, 0.25],
    planet: [5, 0.3],
    epic: [10.5, 0.12],
  };

  function play(name) {
    if (!on || !VOICE[name] || !boot()) return;
    /* 還沒有使用者動作就排程的話，音訊時鐘是停住的，這些音會卡在佇列裡，
     * 等第一次點擊 resume() 之後一次全部爆出來
     * （進站動畫的 warp 音最明顯：動畫早播完了，過十秒點一下才突然響）。
     * 沒機會發聲的一次性音效直接丟掉，不要留到以後。
     * 時鐘確實在跑（瀏覽器允許自動播放）就照常發聲，不要連能響的也一起砍掉。 */
    if (!booted && ctx.state !== 'running') return;
    if (ctx.state === 'suspended') ctx.resume();
    if (DUCK[name]) duck(DUCK[name][0], DUCK[name][1]);
    VOICE[name](ctx.currentTime + 0.01);
  }

  /* ---------- 背景音樂：即時生成的太空任務配樂 ----------
   * 六種風格各自有自己的速度、拍號、和弦與編曲（定義在下面的 MUSIC）。
   * 六種都有鼓與律動 —— 純長音墊子聽起來會像誦經，不是配樂。
   * 音高數字都是相對 A3(220Hz) 的半音：A=0、C=3、D=5、E=7、F=-4、G=10。 */
  /* 配樂這一層的標準音量。duck() 壓完要回到這個值，所以抽成常數，
   * 不然兩邊各寫一次 0.62，改了一邊就會讓音樂再也回不到原來的大小。 */
  const AMB_VOL = 0.62;
  /* 旋律只走小調五聲音階，隨便挑都不會跟和弦打架 */
  const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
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
    [[f, 'sine', 1], [f * 1.005, 'triangle', 0.4], [f * 0.5, 'sine', 0.3]].forEach(([fr, ty, lv], i) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = ty; o.frequency.value = fr; og.gain.value = lv;
      o.connect(og); og.connect(lp);
      o.start(t); o.stop(t + dur + 0.1);
      /* 三顆振盪器共用 lp/g，交給最後一顆負責拔掉共用的部分 */
      收尾(o, ...(i === 0 ? [og, lp, g] : [og]));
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
    收尾(o, g, s);
    收尾(h, hg);
  }

  /** 大鼓：一顆從 150Hz 墜到 42Hz 的正弦，加一點點雜訊當敲擊的質感 */
  function kick(t, gain, out) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.45);
    收尾(o, g);

    const n = ctx.createBufferSource();
    const ng = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    n.buffer = noise;
    lp.type = 'lowpass'; lp.frequency.value = 900;
    ng.gain.setValueAtTime(gain * 0.5, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(lp); lp.connect(ng); ng.connect(out);
    n.start(t, Math.random()); n.stop(t + 0.1);
    收尾(n, lp, ng);
  }

  /** 太鼓：低音鼓加殘響，段落開頭砸一下用的 */
  function taiko(t, gain, out) {
    kick(t, gain, out);
    const s = ctx.createGain();
    s.gain.value = 0.55;
    s.connect(verb);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(96, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.3);
    g.gain.setValueAtTime(gain * 0.8, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
    o.connect(g); g.connect(out); g.connect(s);
    o.start(t); o.stop(t + 0.85);
    收尾(o, g, s);
  }

  /** 沙鈴／碎星：很短的高頻雜訊，負責讓節奏有細碎的顆粒 */
  function tick(t, gain, out) {
    const n = ctx.createBufferSource();
    const hp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    n.buffer = noise;
    hp.type = 'highpass'; hp.frequency.value = 6000;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp); hp.connect(g); g.connect(out);
    const s = ctx.createGain(); s.gain.value = 0.3; g.connect(s); s.connect(verb);
    n.start(t, Math.random()); n.stop(t + 0.08);
    收尾(n, hp, g, s);
  }

  /** 固定音型用的撥奏：鋸齒波過低通，短促有彈性，是律動的主力 */
  function pluck(t, f, gain, out) {
    const o = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = f;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(f * 6 + 800, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.5, 300), t + 0.22);
    lp.Q.value = 6;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(lp); lp.connect(g); g.connect(out);
    const s = ctx.createGain(); s.gain.value = 0.35; g.connect(s); s.connect(verb);
    o.start(t); o.stop(t + 0.32);
    收尾(o, lp, g, s);
  }

  /** 低音：方波加正弦補底，每拍推一下，整首的重心 */
  function bassVoice(t, f, dur, gain, out) {
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t);
    lp.frequency.linearRampToValueAtTime(140, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.02);
    g.gain.setValueAtTime(gain, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(out);
    [['square', f, 0.5], ['sine', f / 2, 1]].forEach(([ty, fr, lv], i) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = ty; o.frequency.value = fr; og.gain.value = lv;
      o.connect(og); og.connect(lp);
      o.start(t); o.stop(t + dur + 0.05);
      收尾(o, ...(i === 0 ? [og, lp, g] : [og]));
    });
  }

  /** 銅管齊奏：三顆失諧鋸齒 + 開起來的濾波器，大段落的重音靠它撐場 */
  function brass(t, f, dur, gain, out) {
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.linearRampToValueAtTime(f * 5 + 1200, t + 0.18);
    lp.frequency.linearRampToValueAtTime(f * 2 + 400, t + dur);
    lp.Q.value = 2;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.09);
    g.gain.setValueAtTime(gain, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    lp.connect(g); g.connect(out);
    const s = ctx.createGain(); s.gain.value = 0.45; g.connect(s); s.connect(verb);
    [0.994, 1, 1.006].forEach((d, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f * d;
      o.connect(lp);
      o.start(t); o.stop(t + dur + 0.05);
      if (i === 0) 收尾(o, lp, g, s);
      else 收尾(o);
    });
  }

  /** 推進用的白噪上升音：接在段落交界，製造「要起飛了」的期待 */
  function riser(t, dur, gain, out) {
    const n = ctx.createBufferSource();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    n.buffer = noise; n.loop = true;
    bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(7000, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.85);
    g.gain.linearRampToValueAtTime(0, t + dur);
    n.connect(bp); bp.connect(g); g.connect(out);
    const s = ctx.createGain(); s.gain.value = 0.6; g.connect(s); s.connect(verb);
    n.start(t, Math.random()); n.stop(t + dur + 0.05);
    收尾(n, bp, g, s);
  }

  /* ---------- 收藏系統專用的三顆音色 ----------
   * 這三顆跟上面那批不一樣的地方：上面是「配樂的零件」，這三顆是「事件的聲音」，
   * 所以預設直接接 master，不走配樂那一層的音量。 */

  /** 水晶：鐘類的非整數泛音（1 / 2.76 / 5.4 / 8.93），起音 4ms、尾巴乾淨。
   *  用整數倍泛音會變成風琴，用這組非整數比例才聽得出是敲在玻璃或結晶上。
   *  高次泛音衰減得比基音快，不然會留下刺耳的金屬嗡鳴。 */
  function crystal(t, f, dur, gain, out) {
    [[1, 1], [2.76, 0.42], [5.4, 0.2], [8.93, 0.1]].forEach(([r, lv], i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f * r;
      const d = dur * (i === 0 ? 1 : 0.55 / i);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * lv, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(out || master);
      const s = ctx.createGain(); s.gain.value = 0.7; g.connect(s); s.connect(verb);
      o.start(t); o.stop(t + d + 0.05);
      收尾(o, g, s);
    });
  }

  /** 低頻震動：38Hz 的正弦加一層過低通的雜訊，像艙體被推了一把。
   *  另外疊一顆 79Hz —— 手機喇叭根本放不出 38Hz，但有了第二泛音，
   *  耳朵會自己把缺掉的基音補回來（missing fundamental），小喇叭上才聽得到。 */
  function rumble(t, dur, gain, out) {
    const dst = out || master;
    [[38, 1], [79, 0.55]].forEach(([fr, lv]) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(fr * 1.25, t);
      o.frequency.exponentialRampToValueAtTime(fr, t + dur * 0.5);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * lv, t + dur * 0.25);
      g.gain.setValueAtTime(gain * lv, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dst);
      o.start(t); o.stop(t + dur + 0.05);
      收尾(o, g);
    });
    const n = ctx.createBufferSource();
    const lp = ctx.createBiquadFilter();
    const ng = ctx.createGain();
    n.buffer = noise; n.loop = true;
    lp.type = 'lowpass'; lp.frequency.value = 160; lp.Q.value = 3;
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(gain * 0.8, t + dur * 0.3);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(lp); lp.connect(ng); ng.connect(dst);
    n.start(t, Math.random()); n.stop(t + dur + 0.05);
    收尾(n, lp, ng);
  }

  /** 全息掃描：一道往上爬的窄帶音，外加 24Hz 方波 LFO 乘在音量上，
   *  切出掃描頭來回掠過的顆粒感。這是「讀取中」的聲音，
   *  所以結尾不給解決音，就這樣淡掉 —— 點一下標本又沒換到東西，
   *  給了解決音反而會讓人以為已經解鎖了。 */
  function scanTone(t, dur, gain, out) {
    const o = ctx.createOscillator();
    const trem = ctx.createGain();
    const g = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(1400, t);
    o.frequency.exponentialRampToValueAtTime(2600, t + dur);
    lfo.type = 'square'; lfo.frequency.value = 24;
    lg.gain.value = 0.45;
    trem.gain.value = 0.55;
    lfo.connect(lg); lg.connect(trem.gain);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.03);
    g.gain.setValueAtTime(gain, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(trem); trem.connect(g); g.connect(out || master);
    const s = ctx.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(verb);
    o.start(t); o.stop(t + dur + 0.05);
    lfo.start(t); lfo.stop(t + dur + 0.05);
    收尾(o, trem, g, s);
    收尾(lfo, lg);
  }

  /* =========================================================
   *  六種背景音樂風格
   *
   *  每一種都自己決定速度、拍號、和弦進行與編曲，不是同一首歌換個音色 ——
   *  換了風格要在三秒內聽得出是不同的曲子，不然這個選單沒有意義。
   *  六種的共同底線是都要有鼓與律動：只有長音墊子的那種會被聽成誦經。
   *
   *  render(t0, n, g, M) 畫一個小節：
   *    t0 這一小節的起點（AudioContext 時間）、n 第幾小節（從 0 開始一直累加）、
   *    g 這一層的輸出、M 風格本身（M.beatSec 一拍幾秒、M.barSec 一小節幾秒）。
   *  段落用 Math.floor(n / prog.length) % 4 算，四個段落輪一次，
   *  讓整首有起伏 —— 從頭到尾一樣重的曲子聽十分鐘就會想關掉。
   *
   *  dust 是底下那層雜訊的個性：[中心頻率, 掃動範圍, 掃動速度, 音量]。
   *  同樣一組鼓，雜訊擺在 600Hz 跟 2800Hz 聽起來是兩個不同的空間。
   * ========================================================= */
  const MUSIC = [
    {
      key: 'mission', name: '任務進行曲', en: 'MISSION',
      zh: 'A 小調 84 BPM。鼓、十六分音符固定音型與銅管齊奏，正在執行任務的那種推力。',
      bpm: 84, beats: 4, dust: [1800, 1000, 0.047, 0.045],
      /* 八小節：Am - Am - F - F - C - C - Em - E（最後一格用大三和弦，回到 Am 更有推力） */
      prog: [
        { bass: -24, pad: [0, 7, 12, 15, 19], arp: [0, 7, 12, 15] },      // Am add9
        { bass: -24, pad: [0, 7, 12, 15, 19], arp: [0, 7, 12, 19] },      // Am
        { bass: -29, pad: [-4, 3, 8, 12, 17], arp: [-5, 0, 3, 12] },      // Fmaj7
        { bass: -29, pad: [-4, 3, 8, 12, 17], arp: [-5, 3, 8, 12] },      // F
        { bass: -33, pad: [-9, -2, 3, 7, 12], arp: [-9, -2, 3, 7] },      // Cmaj7
        { bass: -33, pad: [-9, -2, 3, 7, 12], arp: [-9, 3, 7, 12] },      // C
        { bass: -26, pad: [-5, 2, 7, 11, 14], arp: [-5, 2, 7, 11] },      // Em7
        { bass: -17, pad: [-5, 4, 7, 11, 16], arp: [-5, 4, 7, 11] },      // E（導回 Am）
      ],
      render(t0, n, g, M) {
        const c = M.prog[n % 8];
        const B = M.beatSec;
        /* 四段循環：0 只有墊子（呼吸）、1 進律動、2 全員、3 收起來再推上去。 */
        const sec = Math.floor(n / 8) % 4;
        const full = sec === 2;
        const groove = sec >= 1;

        /* 墊子：全程都在，但在有鼓的段落退到背景去 */
        padVoice(t0, hz(c.bass + 12), M.barSec * 1.1, groove ? 0.05 : 0.1, g);
        c.pad.forEach((st, i) => padVoice(t0 + i * 0.12, hz(st), M.barSec * 1.05, groove ? 0.025 : 0.045, g));

        /* 低音：第 1、2+、4 拍，切分讓它往前推 */
        [0, 1.5, 3].forEach((b, i) => bassVoice(t0 + b * B, hz(c.bass), B * (i === 1 ? 1.4 : 1.2), 0.3, g));

        if (groove) {
          /* 大鼓：第 1 拍與第 3 拍後半，backbeat 的推力來源 */
          kick(t0, 0.75, g);
          kick(t0 + 2.5 * B, 0.6, g);
          if (n % 2 === 1) kick(t0 + 3.5 * B, 0.45, g);
          /* 十六分音符的固定音型：音型固定、起點隨機跳，聽起來才有人在彈 */
          for (let i = 0; i < 16; i++) {
            if (i % 2 === 1 && Math.random() < 0.45) continue;
            const st = c.arp[(i + n) % c.arp.length] + 12 * (i % 8 < 4 ? 1 : 2);
            pluck(t0 + i * B / 4, hz(st), (i % 4 === 0 ? 0.075 : 0.045) * (full ? 1.2 : 1), g);
          }
          /* 碎星：八分音符的反拍 */
          for (let i = 0; i < 8; i++) tick(t0 + (i + 0.5) * B / 2, i % 2 ? 0.02 : 0.035, g);
        }

        /* 段落開頭砸一下太鼓，讓人知道「換段了」 */
        if (n % 8 === 0) taiko(t0, 0.95, g);

        /* 銅管：全員段落的第 1、3 拍齊奏，這是「震撼」的來源 */
        if (full && n % 2 === 0) {
          c.pad.slice(0, 3).forEach((st) => {
            brass(t0, hz(st - 12), B * 1.6, 0.05, g);
            brass(t0 + 2 * B, hz(st - 12), B * 1.4, 0.038, g);
          });
        }

        /* 每段最後一小節掃一道上升音接下一段 */
        if (n % 8 === 7) riser(t0 + M.barSec * 0.35, M.barSec * 0.65, 0.07, g);

        /* 鐘聲：安靜段落當主旋律，熱鬧段落只剩點綴 */
        const bells = sec === 0 ? 2 + Math.floor(Math.random() * 2) : (Math.random() < 0.4 ? 1 : 0);
        for (let i = 0; i < bells; i++) {
          bellVoice(t0 + Math.floor(Math.random() * 4) * B,
            hz(c.bass + 24 + PENTA[Math.floor(Math.random() * PENTA.length)]),
            0.05 + Math.random() * 0.035, g);
        }
      },
    },
    {
      key: 'drift', name: '深空巡航', en: 'DEEP DRIFT',
      zh: 'D 小調 66 BPM。鼓打在一、三拍的半速律動，水晶音與遠方的鐘當旋律，適合長時間寫題。',
      bpm: 66, beats: 4, dust: [820, 420, 0.031, 0.055],
      /* Dm - Dm - B♭ - B♭ - F - F - C - C：四個和弦各佔兩小節，慢慢地轉 */
      prog: [
        { bass: -19, pad: [5, 12, 17, 20, 24], arp: [5, 12, 17, 24] },    // Dm
        { bass: -19, pad: [5, 12, 17, 20, 24], arp: [5, 17, 20, 24] },    // Dm
        { bass: -23, pad: [1, 8, 13, 17, 20], arp: [1, 8, 13, 20] },      // B♭
        { bass: -23, pad: [1, 8, 13, 17, 20], arp: [1, 13, 17, 20] },     // B♭
        { bass: -28, pad: [-4, 3, 8, 12, 15], arp: [-4, 3, 8, 15] },      // F
        { bass: -28, pad: [-4, 3, 8, 12, 15], arp: [-4, 8, 12, 15] },     // F
        { bass: -21, pad: [3, 10, 15, 19, 22], arp: [3, 10, 15, 22] },    // C
        { bass: -21, pad: [3, 10, 15, 19, 22], arp: [3, 15, 19, 22] },    // C
      ],
      render(t0, n, g, M) {
        const c = M.prog[n % 8];
        const B = M.beatSec;
        const sec = Math.floor(n / 8) % 4;
        const groove = sec !== 0;

        /* 這一首的墊子是主角，所以就算有鼓也不退到背景 */
        padVoice(t0, hz(c.bass + 12), M.barSec * 1.15, 0.085, g);
        c.pad.forEach((st, i) => padVoice(t0 + i * 0.22, hz(st), M.barSec * 1.1, 0.04, g));

        /* 低音只踩第 1 拍跟第 3 拍半，長一點，讓小節聽起來是飄的不是走的 */
        bassVoice(t0, hz(c.bass), B * 2.2, 0.26, g);
        bassVoice(t0 + 2.5 * B, hz(c.bass + 7), B * 1.3, 0.16, g);

        if (groove) {
          /* 半速律動：一小節只有兩下鼓。66 BPM 再打四分音符會變成催眠節拍器。 */
          kick(t0, 0.6, g);
          kick(t0 + 2 * B, 0.42, g);
          /* 反拍的碎星只有兩顆，留白比填滿重要 */
          tick(t0 + 1.5 * B, 0.03, g);
          tick(t0 + 3.5 * B, 0.022, g);
        }

        if (n % 8 === 0) taiko(t0, 0.7, g);

        /* 水晶琶音：慢速上行，一小節四顆，是這一首的辨識度來源 */
        if (sec >= 2) {
          c.arp.forEach((st, i) => crystal(t0 + i * B * 0.9, hz(st + 12), B * 1.6, 0.045, g));
        }

        /* 鐘聲全程都有，而且比任務進行曲多 —— 這一首的旋律就是鐘 */
        const bells = sec === 0 ? 3 : 2;
        for (let i = 0; i < bells; i++) {
          bellVoice(t0 + Math.random() * M.barSec * 0.85,
            hz(c.bass + 24 + PENTA[Math.floor(Math.random() * PENTA.length)]),
            0.05 + Math.random() * 0.03, g);
        }

        if (n % 8 === 7) riser(t0 + M.barSec * 0.5, M.barSec * 0.5, 0.05, g);
      },
    },
    {
      key: 'pulse', name: '脈衝加速', en: 'PULSE DRIVE',
      zh: 'A 小調 126 BPM。大鼓每一拍都踩，八分音符的電子音型，限時挑戰時用這首。',
      bpm: 126, beats: 4, dust: [3200, 900, 0.09, 0.03],
      /* Am - F - C - G：四小節一輪，轉得快，速度感才出得來 */
      prog: [
        { bass: -24, pad: [0, 7, 12, 15, 19], arp: [0, 7, 12, 15, 19, 15, 12, 7] },   // Am
        { bass: -28, pad: [-4, 3, 8, 12, 15], arp: [-4, 3, 8, 12, 15, 12, 8, 3] },    // F
        { bass: -21, pad: [3, 10, 15, 19, 22], arp: [3, 10, 15, 19, 22, 19, 15, 10] },// C
        { bass: -26, pad: [-2, 5, 10, 14, 17], arp: [-2, 5, 10, 14, 17, 14, 10, 5] }, // G
      ],
      render(t0, n, g, M) {
        const c = M.prog[n % 4];
        const B = M.beatSec;
        const sec = Math.floor(n / 4) % 4;
        const full = sec >= 2;

        /* 墊子壓得很低：這一首的空間感來自殘響與律動，不是和弦牆 */
        c.pad.slice(0, 3).forEach((st) => padVoice(t0, hz(st), M.barSec * 1.05, 0.018, g));

        /* 四分音符的大鼓，每一拍都踩 —— 這就是「加速」的全部來源 */
        for (let i = 0; i < 4; i++) kick(t0 + i * B, i === 0 ? 0.8 : 0.62, g);
        /* 低音跟著大鼓走八分音符，第 2、4 拍的後半抬高五度 */
        for (let i = 0; i < 8; i++) {
          bassVoice(t0 + i * B / 2, hz(c.bass + (i % 4 === 3 ? 7 : 0)), B * 0.42, 0.26, g);
        }
        /* 反拍碎星：每個八分音符的後半，這是 off-beat 的 hi-hat */
        for (let i = 0; i < 8; i++) tick(t0 + (i + 0.5) * B / 2, i % 2 ? 0.028 : 0.042, g);

        /* 電子音型：八個音走完一小節，sec 越後面彈得越滿 */
        c.arp.forEach((st, i) => {
          if (!full && i % 2 === 1) return;
          pluck(t0 + i * B / 2, hz(st + 12), i % 4 === 0 ? 0.08 : 0.055, g);
        });

        if (n % 4 === 0) taiko(t0, 0.85, g);
        /* 銅管短促地戳在第 1 拍，像警示燈 */
        if (full && n % 2 === 0) {
          c.pad.slice(0, 2).forEach((st) => brass(t0, hz(st - 12), B * 0.8, 0.045, g));
        }
        if (n % 4 === 3 && sec === 3) riser(t0 + M.barSec * 0.4, M.barSec * 0.6, 0.075, g);
      },
    },
    {
      key: 'nebula', name: '星雲圓舞', en: 'NEBULA WALTZ',
      zh: '3/4 拍 96 BPM。一小節三拍的圓舞曲，鼓在第一拍、碎星在二三拍，整首會搖。',
      bpm: 96, beats: 3, dust: [1400, 700, 0.055, 0.04],
      /* 六個和弦走一輪，3/4 拍：Am - Dm - G - C - F - E */
      prog: [
        { bass: -24, pad: [0, 7, 12, 15, 19], arp: [12, 19, 24] },        // Am
        { bass: -19, pad: [5, 12, 17, 20, 24], arp: [17, 24, 29] },       // Dm
        { bass: -26, pad: [-2, 5, 10, 14, 17], arp: [10, 17, 22] },       // G
        { bass: -21, pad: [3, 10, 15, 19, 22], arp: [15, 22, 27] },       // C
        { bass: -28, pad: [-4, 3, 8, 12, 15], arp: [8, 15, 20] },         // F
        { bass: -17, pad: [-5, 4, 7, 11, 16], arp: [7, 16, 19] },         // E（導回 Am）
      ],
      render(t0, n, g, M) {
        const c = M.prog[n % 6];
        const B = M.beatSec;
        const sec = Math.floor(n / 6) % 4;
        const groove = sec !== 0;

        padVoice(t0, hz(c.bass + 12), M.barSec * 1.2, 0.07, g);
        c.pad.forEach((st, i) => padVoice(t0 + i * 0.15, hz(st), M.barSec * 1.1, 0.035, g));

        /* 蓬、恰、恰：低音踩第 1 拍，和弦音點在第 2、3 拍，圓舞曲就是這個形狀 */
        bassVoice(t0, hz(c.bass), B * 1.1, 0.3, g);
        if (groove) {
          kick(t0, 0.68, g);
          [1, 2].forEach((b) => {
            tick(t0 + b * B, 0.03, g);
            c.pad.slice(1, 3).forEach((st) => pluck(t0 + b * B, hz(st), 0.04, g));
          });
        }

        /* 三連音的水晶琶音，一拍一顆，跟著三拍一起轉 */
        if (sec >= 2) c.arp.forEach((st, i) => crystal(t0 + i * B, hz(st), B * 1.2, 0.05, g));

        if (n % 6 === 0) taiko(t0, 0.8, g);
        const bells = sec === 0 ? 2 : 1;
        for (let i = 0; i < bells; i++) {
          bellVoice(t0 + Math.floor(Math.random() * 3) * B,
            hz(c.bass + 24 + PENTA[Math.floor(Math.random() * PENTA.length)]),
            0.045 + Math.random() * 0.03, g);
        }
        if (n % 6 === 5) riser(t0 + M.barSec * 0.45, M.barSec * 0.55, 0.055, g);
      },
    },
    {
      key: 'core', name: '反應爐', en: 'REACTOR CORE',
      zh: 'A 小調 72 BPM，低音半音下行。太鼓、低頻轟鳴與長銅管，像站在引擎室裡。',
      bpm: 72, beats: 4, dust: [420, 240, 0.023, 0.07],
      /* 低音半音往下走 A - A♭ - G - F♯，上面維持小調 —— 經典的「壓迫感」寫法 */
      prog: [
        { bass: -24, pad: [0, 7, 12, 15, 19], arp: [0, 12, 15] },         // Am
        { bass: -25, pad: [0, 7, 11, 15, 19], arp: [0, 11, 15] },         // Am/A♭
        { bass: -26, pad: [-2, 7, 10, 15, 19], arp: [-2, 10, 15] },       // Am/G
        { bass: -27, pad: [-3, 6, 9, 15, 18], arp: [-3, 9, 15] },         // Am/F♯
      ],
      render(t0, n, g, M) {
        const c = M.prog[n % 4];
        const B = M.beatSec;
        const sec = Math.floor(n / 4) % 4;
        const full = sec >= 2;

        /* 墊子開很低、很厚：這一首的重量在下半部 */
        padVoice(t0, hz(c.bass + 12), M.barSec * 1.15, 0.1, g);
        c.pad.forEach((st, i) => padVoice(t0 + i * 0.1, hz(st - 12), M.barSec * 1.05, 0.04, g));

        /* 低頻轟鳴鋪滿整小節，是引擎室的底噪 */
        rumble(t0, M.barSec * 1.1, full ? 0.075 : 0.05, g);

        bassVoice(t0, hz(c.bass), B * 1.8, 0.34, g);
        bassVoice(t0 + 2 * B, hz(c.bass), B * 1.6, 0.28, g);

        if (sec !== 0) {
          /* 太鼓打一、三拍，大鼓補在二拍半與四拍半，重拍很清楚 */
          taiko(t0, 0.9, g);
          taiko(t0 + 2 * B, 0.7, g);
          kick(t0 + 1.5 * B, 0.5, g);
          if (n % 2 === 1) kick(t0 + 3.5 * B, 0.55, g);
        }

        /* 銅管長音：和弦整個撐住兩拍，這是「引擎在出力」的聲音 */
        if (full) {
          c.pad.slice(0, 3).forEach((st, i) => {
            brass(t0 + i * 0.05, hz(st - 12), B * 2.4, 0.055, g);
            brass(t0 + 2 * B + i * 0.05, hz(st - 12), B * 1.8, 0.04, g);
          });
        }

        /* 音型很稀疏：只有三顆，而且在高八度，讓低頻有空間 */
        if (sec >= 1) c.arp.forEach((st, i) => pluck(t0 + (i * 1.5 + 0.5) * B, hz(st + 24), 0.05, g));

        if (n % 4 === 3 && sec === 3) riser(t0 + M.barSec * 0.3, M.barSec * 0.7, 0.085, g);
      },
    },
    {
      key: 'lab', name: '實驗室日常', en: 'LAB ROUTINE',
      zh: 'C 大調 104 BPM。輕快的大調，木質音色與八分音符搖擺，低年級的學習艙適合這首。',
      bpm: 104, beats: 4, dust: [2400, 600, 0.07, 0.028],
      /* C - Am - F - G：最好聽也最安全的四個和弦，大調，不要小調的沉 */
      prog: [
        { bass: -21, pad: [3, 10, 15, 19, 22], arp: [3, 10, 15, 19] },    // C
        { bass: -24, pad: [0, 7, 12, 15, 19], arp: [0, 7, 12, 15] },      // Am
        { bass: -28, pad: [-4, 3, 8, 12, 15], arp: [-4, 3, 8, 12] },      // F
        { bass: -26, pad: [-2, 5, 10, 14, 17], arp: [-2, 5, 10, 14] },    // G
      ],
      render(t0, n, g, M) {
        const c = M.prog[n % 4];
        const B = M.beatSec;
        const sec = Math.floor(n / 4) % 4;
        const groove = sec !== 0;

        padVoice(t0, hz(c.bass + 12), M.barSec * 1.05, groove ? 0.045 : 0.075, g);
        c.pad.forEach((st, i) => padVoice(t0 + i * 0.1, hz(st), M.barSec, groove ? 0.022 : 0.038, g));

        /* 低音走根音、五度、根音、六度，像兒歌的伴奏 */
        [0, 7, 0, 9].forEach((off, i) => bassVoice(t0 + i * B, hz(c.bass + off), B * 0.85, 0.24, g));

        if (groove) {
          /* 鼓很輕：一、三拍，重點在搖擺不在力度 */
          kick(t0, 0.55, g);
          kick(t0 + 2 * B, 0.45, g);
          /* 八分音符的碎星鋪滿，像搖鈴 —— 這是「輕快」的來源 */
          for (let i = 0; i < 8; i++) tick(t0 + i * B / 2, i % 2 ? 0.032 : 0.018, g);
        }

        /* 木質音型：八分音符，上行再下行，sec 2 之後加高八度的回聲 */
        c.arp.forEach((st, i) => {
          pluck(t0 + i * B, hz(st + 12), i === 0 ? 0.075 : 0.05, g);
          if (sec >= 2) pluck(t0 + (i + 0.5) * B, hz(st + 24), 0.03, g);
        });

        if (n % 4 === 0) taiko(t0, 0.6, g);
        if (sec === 0 || Math.random() < 0.3) {
          bellVoice(t0 + Math.floor(Math.random() * 4) * B,
            hz(c.bass + 24 + PENTA[Math.floor(Math.random() * PENTA.length)]),
            0.04 + Math.random() * 0.025, g);
        }
      },
    },
  ];
  MUSIC.forEach((m) => { m.beatSec = 60 / m.bpm; m.barSec = m.beatSec * m.beats; });

  /* 選了哪一首存在這裡。跟音效開關分開存：關掉音效不應該忘記選過的風格，
   * 不然每次重開都要再選一次。 */
  const MUSIC_KEY = 'commaMathLab.music';
  let musicKey = MUSIC[0].key;
  try {
    const saved = localStorage.getItem(MUSIC_KEY);
    if (MUSIC.some((m) => m.key === saved)) musicKey = saved;
  } catch (e) { /* 無痕模式讀不到就用預設 */ }
  const curMusic = () => MUSIC.find((m) => m.key === musicKey) || MUSIC[0];

  /** 換背景音樂。正在播就重啟 —— 中途換拍號會錯拍，整首重來比較乾淨。 */
  function setMusic(key) {
    if (!MUSIC.some((m) => m.key === key) || key === musicKey) return;
    musicKey = key;
    try { localStorage.setItem(MUSIC_KEY, key); } catch (e) { /* 無痕模式略過 */ }
    if (amb) { ambient(false); setTimeout(() => ambient(true), 1300); }
  }

  /** 長音效播放期間把背景音樂讓開（混音台上的 sidechain，只是手動排程）。
   *  解鎖傳說標本那 5 秒如果跟配樂的銅管正面對撞，兩邊都聽不清楚。
   *  回程刻意拉長到 0.6 秒，音樂慢慢浮回來比較像電影，切回去會很突兀。 */
  function duck(dur, depth) {
    if (!amb) return;
    const g = amb.g.gain;
    const t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(AMB_VOL * depth, t + 0.18);
    g.setValueAtTime(AMB_VOL * depth, t + dur * 0.75);
    /* 一律回到 AMB_VOL，不要回到「按下去當時的值」：
     * 剛進站的兩秒半音樂還在淡入，那時候的值很小，回到那裡就等於音樂從此靜音。 */
    g.linearRampToValueAtTime(AMB_VOL, t + dur + 0.6);
  }

  /** 背景音樂：照目前選的風格一小節一小節排程，另加一層緩慢掃過的星塵雜訊 */
  function ambient(start) {
    if (!boot()) return;
    if (!start || !on) {
      if (amb) {
        const a = amb; amb = null;
        clearInterval(a.timer);
        a.g.gain.cancelScheduledValues(ctx.currentTime);
        a.g.gain.setValueAtTime(a.g.gain.value, ctx.currentTime);
        a.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
        /* 停掉音源之後把這層 gain 從 master 拔掉。
         * 不拔的話每次開關音樂就留一顆接在 master 上的節點，開關幾十次就是幾十顆。 */
        setTimeout(() => { a.stop(); try { a.g.disconnect(); } catch (e) { /* 已拔掉 */ } }, 1500);
      }
      return;
    }
    if (amb) return;
    if (ctx.state === 'suspended') ctx.resume();

    /* 整首期間都用同一個 M。中途不會變 —— setMusic() 是整首重啟，
     * 不是換到一半就改拍號，不然同一小節裡會有兩種拍長。 */
    const M = curMusic();
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    g.gain.linearRampToValueAtTime(AMB_VOL, ctx.currentTime + 2.5);
    const nodes = [];

    /* 星塵：窄帶雜訊慢慢來回掃，像艙外的太陽風。
     * 四個數字由風格決定（M.dust = [中心頻率, 掃動範圍, 掃動速度, 音量]），
     * 反應爐在 420Hz 低鳴、脈衝加速在 3200Hz 嘶聲 —— 連「房間的聲音」都換掉，
     * 六種風格才真的像六個地方，而不是同一首換鼓點。 */
    const [dFreq, dSweep, dRate, dVol] = M.dust;
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = dFreq;
    bp.Q.value = 1.1;
    const sw = ctx.createOscillator();
    sw.frequency.value = dRate;
    const sg = ctx.createGain();
    sg.gain.value = dSweep;
    sw.connect(sg); sg.connect(bp.frequency);
    const ng = ctx.createGain();
    ng.gain.value = dVol;
    n.connect(bp); bp.connect(ng); ng.connect(g);
    n.start(); sw.start();
    nodes.push(n, sw);

    /* 從第二段開始，一進站就有律動；從第一段起頭會空好幾秒像當掉 */
    let bar = 8;
    let nextT = ctx.currentTime + 0.3;
    /* 提前兩秒排程，瀏覽器分頁切回來時才不會斷拍 */
    const pump = () => {
      /* 分頁切到背景時 setInterval 會被節流成每分鐘一次，但音訊時鐘照跑。
       * 切回來時 nextT 已經落後幾十秒，原本的 while 會一口氣補排二十幾個小節，
       * 而且起始時間全在過去 → 幾百顆振盪器同一瞬間發聲，就是那聲爆音。
       * 落後超過一小節就不要補了，直接跳到現在重新對齊。 */
      if (nextT < ctx.currentTime) {
        const 落後小節 = Math.ceil((ctx.currentTime - nextT) / M.barSec);
        nextT += 落後小節 * M.barSec;
        bar += 落後小節;
      }
      /* 再加一道上限：就算對齊邏輯有疏漏，一次也只排四小節，不會卡住主執行緒 */
      let 本輪 = 0;
      while (nextT < ctx.currentTime + 2 && 本輪++ < 4) {
        M.render(nextT, bar, g, M);
        nextT += M.barSec;
        bar++;
      }
    };
    pump();
    const timer = setInterval(pump, 1000);

    amb = {
      g,
      timer,
      stop: () => nodes.forEach((x) => {
        try { x.stop(); } catch (e) { /* 已停掉 */ }
        try { x.disconnect(); } catch (e) { /* 已拔掉 */ }
      }),
    };
  }

  function setOn(v) {
    on = !!v;
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* 無痕模式略過 */ }
    /* 按下靜音時，前兩秒的音符早就排進排程了，只停排程還會繼續響兩秒，
     * 使用者會以為按鈕沒作用。總輸出同步切掉才是真的靜音；
     * 這裡用 20ms 的斜坡而不是直接設 0，不然會有「喀」一聲。 */
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(on ? 0.85 : 0, ctx.currentTime + 0.02);
    }
    ambient(on);
    if (on) play('tap');
  }

  /** 第一次點擊或按鍵才真正開音訊，之後全站共用。
   *  手機上每次換頁都是新的 AudioContext，所以這支要能被重複呼叫。 */
  function arm() {
    if (booted) {
      /* 已經開過但被系統掛起（接電話、切到別的 App、鎖畫面）就叫醒它 */
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => { /* 等下一次點擊 */ });
      if (on && !amb) ambient(true);
      return;
    }
    booted = true;
    boot();
    if (on) ambient(true);
  }

  /* 按鈕音：用委派，之後新增的按鈕不必各自掛 listener */
  document.addEventListener('pointerdown', (e) => {
    arm();
    /* e.target 不一定有 closest（文字節點、document 本身都可能是 target），
     * 這裡是 capture 階段的全域監聽，丟出例外會連帶讓同頁其他 listener 收不到事件 */
    const el = e.target && e.target.closest
      && e.target.closest('button, a.btn, .console-nav a, .topic-row a, #gradeSwitch a');
    /* 選項和送出有自己的聲音，別疊兩層 */
    if (el && !el.classList.contains('choice') && el.id !== 'submitBtn') play('tap');
  }, true);
  /* iOS 上 pointerdown 不一定算「使用者操作」，touchend 與 click 一定算，補兩道保險 */
  document.addEventListener('touchend', arm, true);
  document.addEventListener('click', arm, true);
  document.addEventListener('keydown', arm, true);

  /* 從背景切回來時 iOS 會讓音訊停在 suspended，不叫醒就一路安靜到關頁 */
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) arm();
  });

  global.MathLab = Object.assign(global.MathLab || {}, {
    sfx: {
      play, ambient, setOn, setMusic, MUSIC,
      get on() { return on; },
      get music() { return musicKey; },
    },
  });
})(window);
