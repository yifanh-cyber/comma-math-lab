/* 標本艙 — 晶片的出口：收藏品與補簽卡 */
(function () {
  'use strict';
  const P = MathLab.progress;
  const U = MathLab.ui;

  U.renderConsole('collect');
  U.renderFoot();

  /* 每件標本一張小圖，一律上色。
   * 本來沒換到的會被 CSS 轉成灰階，整面看過去是八塊灰疙瘩，
   * 看不出哪個值得換；現在靠卡片邊框和按鈕區分有沒有收到，圖維持彩色。
   *
   * 漸層 id 是整份文件共用的，八張圖同時在畫面上，
   * 所以每個 id 都得帶自己的前綴，不然後面的圖會吃到前面的漸層。 */
  const 影 = (cx, rx, o = 0.38) =>
    `<ellipse cx="${cx}" cy="57" rx="${rx}" ry="3.4" fill="#000" opacity="${o}"/>`;

  const ART = {
    'c-comet': `<defs>
        <radialGradient id="cm-core" cx="36%" cy="30%" r="72%">
          <stop offset="0" stop-color="#ffffff"/><stop offset="38%" stop-color="#b6f3ff"/>
          <stop offset="100%" stop-color="#2d7fc4"/></radialGradient>
        <linearGradient id="cm-tail" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#9ff0ff" stop-opacity=".95"/>
          <stop offset="100%" stop-color="#5a7ae0" stop-opacity="0"/></linearGradient>
      </defs>
      <path d="M40 25 L5 57" stroke="url(#cm-tail)" stroke-width="10" stroke-linecap="round" opacity=".5"/>
      <path d="M44 29 L19 59" stroke="url(#cm-tail)" stroke-width="5.5" stroke-linecap="round" opacity=".55"/>
      <path d="M34 19 L3 42" stroke="url(#cm-tail)" stroke-width="4" stroke-linecap="round" opacity=".45"/>
      <circle cx="43" cy="21" r="13" fill="#9ff0ff" opacity=".16"/>
      <circle cx="43" cy="21" r="9" fill="url(#cm-core)"/>
      <circle cx="39.6" cy="17.6" r="2.8" fill="#fff" opacity=".92"/>`,

    'c-rover': `<defs>
        <linearGradient id="rv-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f7f9fc"/><stop offset="52%" stop-color="#c6ccd8"/>
          <stop offset="100%" stop-color="#848d9f"/></linearGradient>
        <linearGradient id="rv-panel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ff7b84"/><stop offset="100%" stop-color="#b9212e"/></linearGradient>
        <radialGradient id="rv-wheel" cx="34%" cy="28%" r="82%">
          <stop offset="0" stop-color="#737d91"/><stop offset="100%" stop-color="#252b3a"/></radialGradient>
      </defs>
      ${影(32, 23)}
      <circle cx="32" cy="5" r="6" fill="#9ff0ff" opacity=".22"/>
      <path d="M32 13 L32 6" stroke="#9ff0ff" stroke-width="2" stroke-linecap="round"/>
      <circle cx="32" cy="5" r="2.6" fill="#dffaff"/>
      <rect x="24" y="13" width="16" height="11" rx="2.5" fill="url(#rv-panel)"/>
      <path d="M24 18.5 h16" stroke="#fff" stroke-width="1" opacity=".4"/>
      <rect x="11" y="25" width="42" height="16" rx="4.5" fill="url(#rv-body)"/>
      <rect x="13.5" y="26.5" width="37" height="4.5" rx="2.2" fill="#fff" opacity=".4"/>
      ${[17, 32, 47].map((x) => `<circle cx="${x}" cy="45" r="7" fill="url(#rv-wheel)"/>
        <circle cx="${x}" cy="45" r="2.6" fill="#c6ccd8"/>
        <circle cx="${x - 2}" cy="43" r="1.4" fill="#fff" opacity=".5"/>`).join('')}`,

    'c-moon': `<defs>
        <radialGradient id="mn-rock" cx="33%" cy="26%" r="80%">
          <stop offset="0" stop-color="#f4f6fa"/><stop offset="52%" stop-color="#c3c9d6"/>
          <stop offset="100%" stop-color="#6f7789"/></radialGradient>
      </defs>
      ${影(33, 19, 0.32)}
      <path d="M12 40 Q20 16 34 14 Q50 12 54 28 Q56 42 40 48 Q22 52 12 40Z" fill="url(#mn-rock)"/>
      <path d="M12 40 Q20 16 34 14 Q42 13.4 47 17 Q33 18 24 27 Q15 36 12 40Z" fill="#fff" opacity=".3"/>
      <circle cx="26" cy="31" r="5" fill="#8d95a6"/><circle cx="25" cy="30" r="3.6" fill="#a9b1c0"/>
      <circle cx="41" cy="36" r="3.2" fill="#8d95a6"/><circle cx="40.4" cy="35.4" r="2.3" fill="#a9b1c0"/>
      <circle cx="43" cy="23" r="2.3" fill="#8d95a6"/>`,

    'c-ring': `<defs>
        <radialGradient id="rg-ball" cx="32%" cy="28%" r="82%">
          <stop offset="0" stop-color="#ffe3ab"/><stop offset="46%" stop-color="#ef9442"/>
          <stop offset="100%" stop-color="#8f3f1c"/></radialGradient>
        <linearGradient id="rg-band" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#9ff0ff" stop-opacity=".15"/>
          <stop offset="28%" stop-color="#dff4ff"/><stop offset="72%" stop-color="#b9e6ff"/>
          <stop offset="100%" stop-color="#9ff0ff" stop-opacity=".15"/></linearGradient>
      </defs>
      <g transform="rotate(-18 32 32)">
        <ellipse cx="32" cy="32" rx="27" ry="9.5" fill="none" stroke="url(#rg-band)" stroke-width="4"/>
        <ellipse cx="32" cy="32" rx="20" ry="6.6" fill="none" stroke="#fff" stroke-width="1.4" opacity=".45"/>
      </g>
      <circle cx="32" cy="32" r="12" fill="url(#rg-ball)"/>
      <ellipse cx="27.5" cy="27" rx="4.4" ry="3" fill="#fff" opacity=".4" transform="rotate(-28 27.5 27)"/>
      <path d="M8.6 39.4 A27 9.5 0 0 0 55.4 24.6" fill="none" stroke="url(#rg-band)" stroke-width="4"
        transform="rotate(0 32 32)" opacity=".95"/>`,

    'c-seed': `<defs>
        <linearGradient id="sd-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#c6f8d6"/><stop offset="100%" stop-color="#43b47a"/></linearGradient>
        <linearGradient id="sd-b" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#5ec98e"/><stop offset="100%" stop-color="#1f7d4f"/></linearGradient>
        <linearGradient id="sd-stem" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fe0ae"/><stop offset="100%" stop-color="#2f8a5c"/></linearGradient>
      </defs>
      ${影(32, 13, 0.3)}
      <path d="M32 52 L32 32" stroke="url(#sd-stem)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M32 50 Q17 38 19 23 Q32 19 38 30 Q43 40 32 50Z" fill="url(#sd-a)"/>
      <path d="M32 50 Q47 40 47 25 Q34 25 32 38Z" fill="url(#sd-b)"/>
      <path d="M31 47 Q24 38 24 28" stroke="#fff" stroke-width="1.2" fill="none" opacity=".5" stroke-linecap="round"/>`,

    'c-suit': `<defs>
        <linearGradient id="st-shell" x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stop-color="#ffffff"/><stop offset="60%" stop-color="#dfe4ec"/>
          <stop offset="100%" stop-color="#9ea7b8"/></linearGradient>
        <linearGradient id="st-visor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff0b8"/><stop offset="42%" stop-color="#f2b529"/>
          <stop offset="100%" stop-color="#8f5405"/></linearGradient>
      </defs>
      ${影(32, 16, 0.3)}
      <path d="M13 32 a19 19 0 0 1 38 0 v6 a19 15 0 0 1 -38 0Z" fill="url(#st-shell)"/>
      <path d="M18.5 31 a13.5 13.5 0 0 1 27 0 v5 a13.5 10.5 0 0 1 -27 0Z" fill="url(#st-visor)"/>
      <path d="M22 27 q6.5 -5.5 15 -4.5" stroke="#fff" stroke-width="2.6" fill="none"
        stroke-linecap="round" opacity=".75"/>
      <path d="M24 36 q7 3 15 1" stroke="#fff" stroke-width="1.4" fill="none"
        stroke-linecap="round" opacity=".3"/>
      <rect x="22" y="46" width="20" height="5.5" rx="2.6" fill="#b4bcca"/>
      <rect x="22" y="46" width="20" height="2.2" rx="1.1" fill="#fff" opacity=".55"/>`,

    'c-tele': `<defs>
        <linearGradient id="tl-tube" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f2f5fa"/><stop offset="48%" stop-color="#c9cfdb"/>
          <stop offset="100%" stop-color="#7d8698"/></linearGradient>
        <linearGradient id="tl-lens" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ff7b84"/><stop offset="100%" stop-color="#b9212e"/></linearGradient>
      </defs>
      ${影(30, 17, 0.3)}
      <g transform="rotate(-20 28 31)">
        <rect x="9" y="25" width="37" height="12" rx="5" fill="url(#tl-tube)"/>
        <rect x="11.5" y="26.5" width="32" height="3.4" rx="1.7" fill="#fff" opacity=".45"/>
        <rect x="44" y="22.5" width="10" height="17" rx="2.6" fill="url(#tl-lens)"/>
        <ellipse cx="54" cy="31" rx="2" ry="8.5" fill="#9ff0ff" opacity=".65"/>
      </g>
      <path d="M22 40 L30 53 M38 34 L30 53" stroke="#9aa3b4" stroke-width="3" stroke-linecap="round"/>
      <path d="M21 54 h18" stroke="#c9cfdb" stroke-width="3" stroke-linecap="round"/>`,

    'c-core': `<defs>
        <radialGradient id="cr-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="#9ff0ff" stop-opacity=".55"/>
          <stop offset="100%" stop-color="#9ff0ff" stop-opacity="0"/></radialGradient>
        <linearGradient id="cr-shell" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#dffaff"/><stop offset="100%" stop-color="#3aa6d0"/></linearGradient>
        <radialGradient id="cr-heart" cx="38%" cy="32%" r="78%">
          <stop offset="0" stop-color="#ffffff"/><stop offset="34%" stop-color="#ff8d95"/>
          <stop offset="100%" stop-color="#c01b29"/></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#cr-glow)"/>
      <polygon points="32,7 51,19 51,45 32,57 13,45 13,19" fill="none"
        stroke="url(#cr-shell)" stroke-width="2.6" stroke-linejoin="round"/>
      <polygon points="32,17 43,23.5 43,40.5 32,47 21,40.5 21,23.5" fill="url(#cr-heart)"/>
      <polygon points="32,17 43,23.5 32,30 21,23.5" fill="#fff" opacity=".22"/>
      <circle cx="32" cy="32" r="4.6" fill="#fff" opacity=".95"/>
      <path d="M32 7 L32 17 M51 19 L43 23.5 M51 45 L43 40.5 M32 57 L32 47 M13 45 L21 40.5 M13 19 L21 23.5"
        stroke="#9ff0ff" stroke-width="1.6" opacity=".55"/>`,

    'c-jelly': `<defs>
        <radialGradient id="jl-bell" cx="42%" cy="26%" r="78%">
          <stop offset="0" stop-color="#ffffff"/><stop offset="34%" stop-color="#cfb6ff"/>
          <stop offset="100%" stop-color="#5b3fb8"/></radialGradient>
        <linearGradient id="jl-arm" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#cfb6ff"/><stop offset="100%" stop-color="#7ae6ff" stop-opacity="0"/></linearGradient>
      </defs>
      <circle cx="32" cy="24" r="20" fill="#b58dff" opacity=".16"/>
      <path d="M22 34 q-1 14 -6 22 M28 36 q-2 13 -4 21 M36 36 q2 13 4 21 M42 34 q1 14 6 22"
        stroke="url(#jl-arm)" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M12 32 a20 18 0 0 1 40 0 q-7 6 -20 6 q-13 0 -20 -6Z" fill="url(#jl-bell)"/>
      <path d="M18 26 q6 -9 16 -9" stroke="#fff" stroke-width="2.6" fill="none"
        stroke-linecap="round" opacity=".6"/>
      <circle cx="24" cy="33" r="2" fill="#fff" opacity=".6"/><circle cx="40" cy="33" r="2" fill="#fff" opacity=".45"/>`,

    'c-geode': `<defs>
        <linearGradient id="gd-a" x1="0" y1="1" x2="0.4" y2="0">
          <stop offset="0" stop-color="#3f5bd8"/><stop offset="55%" stop-color="#9fd8ff"/>
          <stop offset="100%" stop-color="#ffffff"/></linearGradient>
        <linearGradient id="gd-b" x1="0" y1="1" x2="0.5" y2="0">
          <stop offset="0" stop-color="#6b32b8"/><stop offset="60%" stop-color="#c79bff"/>
          <stop offset="100%" stop-color="#f3e6ff"/></linearGradient>
        <linearGradient id="gd-c" x1="0" y1="1" x2="0.3" y2="0">
          <stop offset="0" stop-color="#1d7fa8"/><stop offset="100%" stop-color="#8ff0ff"/></linearGradient>
      </defs>
      ${影(32, 19, 0.34)}
      <polygon points="18,54 13,30 21,21 28,33 25,54" fill="url(#gd-c)"/>
      <polygon points="44,54 51,33 44,22 36,34 39,54" fill="url(#gd-b)"/>
      <polygon points="30,55 26,22 33,8 41,24 36,55" fill="url(#gd-a)"/>
      <polygon points="33,8 41,24 36,30" fill="#fff" opacity=".4"/>
      <polygon points="21,21 28,33 24,36" fill="#fff" opacity=".3"/>
      <path d="M16 54 h34" stroke="#2b3450" stroke-width="3" stroke-linecap="round"/>`,

    'c-flower': `<defs>
        <linearGradient id="fl-pet" x1="0" y1="1" x2="0.3" y2="0">
          <stop offset="0" stop-color="#7a53d8"/><stop offset="55%" stop-color="#d8b4ff"/>
          <stop offset="100%" stop-color="#ffffff"/></linearGradient>
        <linearGradient id="fl-stem" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#8fe0ae"/><stop offset="100%" stop-color="#2f8a5c"/></linearGradient>
      </defs>
      ${影(32, 14, 0.3)}
      <circle cx="32" cy="24" r="19" fill="#c79bff" opacity=".14"/>
      <path d="M32 54 V30" stroke="url(#fl-stem)" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M32 44 q-8 -2 -10 -9 q8 0 10 9Z" fill="#43b47a"/>
      <g fill="url(#fl-pet)">
        <ellipse cx="32" cy="14" rx="5" ry="11"/>
        <ellipse cx="32" cy="14" rx="5" ry="11" transform="rotate(50 32 26)"/>
        <ellipse cx="32" cy="14" rx="5" ry="11" transform="rotate(-50 32 26)"/>
        <ellipse cx="32" cy="18" rx="4.4" ry="9.5" transform="rotate(95 32 26)"/>
        <ellipse cx="32" cy="18" rx="4.4" ry="9.5" transform="rotate(-95 32 26)"/>
      </g>
      <circle cx="32" cy="26" r="4.4" fill="#ffe9a3"/>
      <circle cx="32" cy="26" r="8" fill="#ffe9a3" opacity=".3"/>`,

    'c-probe': `<defs>
        <radialGradient id="pb-ball" cx="33%" cy="28%" r="80%">
          <stop offset="0" stop-color="#ffffff"/><stop offset="48%" stop-color="#c9d2e0"/>
          <stop offset="100%" stop-color="#5b6578"/></radialGradient>
        <linearGradient id="pb-ring" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#9ff0ff" stop-opacity=".2"/>
          <stop offset="50%" stop-color="#dff6ff"/>
          <stop offset="100%" stop-color="#9ff0ff" stop-opacity=".2"/></linearGradient>
      </defs>
      ${影(32, 15, 0.32)}
      <circle cx="32" cy="29" r="19" fill="url(#pb-ball)"/>
      <ellipse cx="32" cy="29" rx="23" ry="7" fill="none" stroke="url(#pb-ring)" stroke-width="2.6"
        transform="rotate(-14 32 29)"/>
      <circle cx="32" cy="27" r="7" fill="#12304f"/>
      <circle cx="32" cy="27" r="4.4" fill="#6fd0ff"/>
      <circle cx="30.4" cy="25.4" r="1.6" fill="#fff"/>
      <ellipse cx="25" cy="19" rx="5" ry="3.4" fill="#fff" opacity=".45" transform="rotate(-30 25 19)"/>
      <circle cx="32" cy="27" r="11" fill="#6fd0ff" opacity=".16"/>`,

    'c-gecko': `<defs>
        <linearGradient id="gk-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffe9c9"/><stop offset="50%" stop-color="#e3a8ff"/>
          <stop offset="100%" stop-color="#6b4ad0"/></linearGradient>
      </defs>
      ${影(32, 17, 0.3)}
      <path d="M50 46 q-7 1 -11 -3 q-5 -5 -12 -4 q-8 1 -11 -4 q-3 -6 3 -9 q5 -2 9 2 q4 4 9 3
        q7 -1 10 -6 q3 -5 8 -3 q4 2 3 7 q-1 6 -8 7Z" fill="url(#gk-body)"/>
      <path d="M12 26 q-6 -5 -2 -10 q3 -4 8 -1" stroke="#b78bff" stroke-width="3"
        fill="none" stroke-linecap="round"/>
      <path d="M20 42 l-4 7 M30 45 l1 7 M42 42 l4 7 M50 38 l5 5" stroke="#8f66e0"
        stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="49" cy="33" r="2.4" fill="#1b1030"/><circle cx="48.3" cy="32.3" r="0.9" fill="#fff"/>
      <circle cx="26" cy="36" r="1.6" fill="#fff" opacity=".55"/>
      <circle cx="36" cy="40" r="1.3" fill="#fff" opacity=".45"/>`,

    'c-gring': `<defs>
        <linearGradient id="gr-out" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffe9a3"/><stop offset="45%" stop-color="#e0a93c"/>
          <stop offset="100%" stop-color="#8a5a10"/></linearGradient>
        <linearGradient id="gr-in" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#9ff0ff" stop-opacity=".2"/>
          <stop offset="50%" stop-color="#dff6ff"/>
          <stop offset="100%" stop-color="#9ff0ff" stop-opacity=".2"/></linearGradient>
      </defs>
      ${影(32, 20, 0.3)}
      <ellipse cx="32" cy="34" rx="25" ry="11" fill="none" stroke="url(#gr-out)" stroke-width="6"/>
      <ellipse cx="32" cy="34" rx="25" ry="11" fill="none" stroke="#fff" stroke-width="1.4" opacity=".4"/>
      <ellipse cx="32" cy="34" rx="17" ry="7" fill="none" stroke="url(#gr-in)" stroke-width="2.4"/>
      <ellipse cx="32" cy="34" rx="30" ry="14" fill="none" stroke="#9ff0ff" stroke-width="1" opacity=".3"/>
      <circle cx="32" cy="34" r="3" fill="#dff6ff" opacity=".8"/>`,

    'c-iron': `<defs>
        <linearGradient id="ir-rock" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stop-color="#8d94a6"/><stop offset="45%" stop-color="#4b5266"/>
          <stop offset="100%" stop-color="#1e2433"/></linearGradient>
      </defs>
      ${影(32, 18, 0.36)}
      <path d="M14 36 L20 18 L38 12 L52 24 L50 42 L34 52 L18 48Z" fill="url(#ir-rock)"/>
      <path d="M20 18 L38 12 L40 26 L24 30Z" fill="#fff" opacity=".16"/>
      <path d="M24 30 L40 26 L50 42 L34 52Z" fill="#000" opacity=".18"/>
      <path d="M22 28 L32 32 L29 42 M32 32 L44 28 M32 32 L36 44"
        stroke="#ff8a3c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path d="M22 28 L32 32 L29 42 M32 32 L44 28" stroke="#ffd98a" stroke-width="0.9" fill="none"/>
      <circle cx="32" cy="32" r="11" fill="#ff8a3c" opacity=".16"/>`,

    'c-terra': `<defs>
        <linearGradient id="tr-jar" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".5"/>
          <stop offset="45%" stop-color="#9fd8ff" stop-opacity=".18"/>
          <stop offset="100%" stop-color="#5b7fd8" stop-opacity=".3"/></linearGradient>
        <linearGradient id="tr-cap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e6ebf4"/><stop offset="100%" stop-color="#7d8698"/></linearGradient>
      </defs>
      ${影(32, 15, 0.3)}
      <path d="M18 24 a14 14 0 0 1 28 0 v16 a14 11 0 0 1 -28 0Z" fill="url(#tr-jar)"
        stroke="#bcd9f0" stroke-width="1.4"/>
      <path d="M20 44 q12 5 24 0 v-2 a14 11 0 0 1 -24 0Z" fill="#3a2a1c"/>
      <path d="M26 42 v-7 M26 35 a4 4 0 0 1 8 0" stroke="#7ae6ff" stroke-width="2.2"
        fill="none" stroke-linecap="round"/>
      <path d="M38 42 v-5 M38 37 a3 3 0 0 1 6 0" stroke="#c79bff" stroke-width="2"
        fill="none" stroke-linecap="round"/>
      <circle cx="30" cy="26" r="1.6" fill="#9ff0ff" opacity=".85"/>
      <circle cx="40" cy="30" r="1.2" fill="#c79bff" opacity=".8"/>
      <circle cx="34" cy="21" r="1" fill="#fff" opacity=".7"/>
      <rect x="22" y="9" width="20" height="7" rx="2.6" fill="url(#tr-cap)"/>
      <path d="M24 11 h16" stroke="#fff" stroke-width="1.2" opacity=".5"/>`,
  };

  const icon = (id) => `<svg class="col-svg" viewBox="0 0 64 64" width="96" height="96" aria-hidden="true">${ART[id] || ''}</svg>`;

  /* 右上角那枚線稿小徽章。和主圖同一個造型但只留輪廓，
   * 剪影狀態下主圖是全黑的，至少這裡看得出是什麼東西。 */
  const GLYPH = {
    'c-comet': '<circle cx="17" cy="7" r="3.4"/><path d="M14 10 L4 19 M16.5 12 L9 19.5 M11.5 8 L3 13"/>',
    'c-rover': '<rect x="4" y="8" width="16" height="6" rx="1.6"/><path d="M12 8 V4"/><rect x="9" y="2" width="6" height="3" rx="1"/><circle cx="7" cy="17" r="2.4"/><circle cx="12" cy="17" r="2.4"/><circle cx="17" cy="17" r="2.4"/>',
    'c-moon': '<path d="M15 3 a9 9 0 1 0 6 6 A7 7 0 0 1 15 3Z"/><circle cx="9" cy="13" r="1.8"/><circle cx="14" cy="17" r="1.2"/>',
    'c-ring': '<circle cx="12" cy="12" r="5.4"/><ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-20 12 12)"/>',
    'c-seed': '<path d="M12 21 V11"/><path d="M12 12 C5 12 4 5 4 4 C5 4 12 4 12 12Z"/><path d="M12 14 C19 14 20 7 20 6 C19 6 12 6 12 14Z"/>',
    'c-suit': '<path d="M3 12 a9 9 0 0 1 18 0 v3 a9 7 0 0 1 -18 0Z"/><path d="M6.5 11.5 a5.5 5.5 0 0 1 11 0 v2 a5.5 4.5 0 0 1 -11 0Z"/>',
    'c-tele': '<rect x="2" y="9" width="15" height="5" rx="2" transform="rotate(-22 9 11)"/><path d="M8 15 L12 21 M15 12 L12 21 M8 21 h8"/>',
    'c-core': '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/><polygon points="12,7 17,9.6 17,14.4 12,17 7,14.4 7,9.6"/>',
    'c-jelly': '<path d="M3 12 a9 8 0 0 1 18 0 q-3 3 -9 3 q-6 0 -9 -3Z"/><path d="M7 15 q-1 5 -3 7 M11 15.6 q-1 5 -2 6.4 M13 15.6 q1 5 2 6.4 M17 15 q1 5 3 7"/>',
    'c-geode': '<path d="M4 21 h16"/><polygon points="12,2 16,9 14,21 9,21 8,9"/><polygon points="5,21 3,11 7,7 9,13"/><polygon points="19,21 21,12 17,8 15,13"/>',
    'c-flower': '<path d="M12 22 V12"/><ellipse cx="12" cy="6" rx="2.6" ry="5"/><ellipse cx="12" cy="6" rx="2.6" ry="5" transform="rotate(60 12 11)"/><ellipse cx="12" cy="6" rx="2.6" ry="5" transform="rotate(-60 12 11)"/><circle cx="12" cy="11" r="2"/>',
    'c-probe': '<circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="11" ry="3.4" transform="rotate(-14 12 12)"/><circle cx="12" cy="11" r="2.6"/>',
    'c-gecko': '<path d="M21 17 q-4 1 -6 -1.6 q-3 -3 -6.6 -2 q-4 1 -5.4 -2 q-1.4 -3 1.6 -4.4 q3 -1 5 1 q2 2 4.6 1.4 q4 -1 5.4 -3.4"/><path d="M8 15 l-2 4 M13 16 l0.6 4 M18 15.6 l2 3.6"/><circle cx="20" cy="7.4" r="1"/>',
    'c-gring': '<ellipse cx="12" cy="12" rx="10" ry="4.6"/><ellipse cx="12" cy="12" rx="6" ry="2.6"/>',
    'c-iron': '<polygon points="4,13 7,5 15,3 21,8 20,16 13,21 6,19"/><path d="M8 10 l4 2 l-1.4 5 M12 12 l5.6 -2"/>',
    'c-terra': '<rect x="8" y="2" width="8" height="3" rx="1"/><path d="M5 10 a7 7 0 0 1 14 0 v6 a7 5.4 0 0 1 -14 0Z"/><path d="M10 18 v-3.4 M10 14.6 a2 2 0 0 1 4 0"/>',
  };
  const glyph = (id) => `<svg class="col-glyph" viewBox="0 0 24 24" width="22" height="22" fill="none"
    stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"
    aria-hidden="true">${GLYPH[id] || ''}</svg>`;

  /* 膠囊上那顆晶片。畫成有切面的結晶，和「運算晶片」這個名字對得起來。
   * 這個圖一張卡出現一次、八張卡就八份，所以刻意不用 <defs> 漸層 ——
   * id 會整頁重複，變成不合法的 HTML。切面改用兩塊半透明色塊疊出來。 */
  const chipIcon = `<svg class="col-chip" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
      <polygon points="8,1 14,6 11,15 5,15 2,6" fill="#6fd0ff"/>
      <polygon points="8,1 11,15 14,6" fill="#fff" opacity=".45"/>
      <polygon points="8,1 5,15 2,6" fill="#eafbff" opacity=".22"/>
      <polygon points="8,1 11,15 5,15" fill="#1f5bbf" opacity=".28"/></svg>`;

  /* 卡片右下角的狀態記號：換到了打勾，還沒換到就掛一把鎖。
   * 跟顏色、發光一起看才不會只靠顏色辨認狀態（色弱也看得出來）。 */
  const markGot = `<span class="col-mark is-got" title="已收藏">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
        stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 12.5 l5.5 5.5 L20 6"/></svg></span>`;
  const markLock = `<span class="col-mark" title="尚未解鎖">
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="4.5" y="10.5" width="15" height="10" rx="2"/>
        <path d="M8 10.5 V7.5 a4 4 0 0 1 8 0 v3"/></svg></span>`;

  /* 稀有等級照晶片門檻分四級。數字本來就是遞增的，
   * 等級只是把「這件很遠」講得更具體一點，不影響任何機制。 */
  const RARITY = [
    { max: 120, key: 'common', zh: '常見', star: 2 },
    { max: 340, key: 'rare', zh: '稀有', star: 3 },
    { max: 520, key: 'epic', zh: '史詩', star: 4 },
    { max: Infinity, key: 'legend', zh: '傳說', star: 5 },
  ];
  const rarityOf = (cost) => RARITY.find((r) => cost <= r.max);

  /* 科學知識：每件一句真的查得到的事實，讓孩子不是只在湊數字。 */
  const FACT = {
    'c-comet': '彗星的尾巴永遠背對太陽，不是朝著飛行的反方向。',
    'c-rover': '火星車六個輪子各有馬達，壞掉一個還是能走。',
    'c-moon': '月球岩石裡沒有水，所以不會生鏽，也幾乎不會風化。',
    'c-ring': '土星環最厚的地方不到 1 公里，幾乎都是冰塊。',
    'c-seed': '種子上過太空會被宇宙射線打到，基因可能因此變異。',
    'c-suit': '面罩上那層金只有頭髮的千分之一厚，用來擋紫外線。',
    'c-tele': '折射鏡用透鏡把光聚起來，反射鏡用的則是鏡子。',
    'c-core': '光速是宇宙速限，目前任何已知物體都追不上它。',
    'c-jelly': '地球上的水母沒有心臟也沒有腦，身體有九成以上是水。',
    'c-geode': '晶體的形狀是原子排列決定的，長得慢的反而更漂亮。',
    'c-flower': '植物靠重力決定根往哪裡長，在無重力下會長得亂七八糟。',
    'c-probe': '太空探測器靠太陽能板發電，離太陽越遠能用的電越少。',
    'c-gecko': '守宮腳底有幾百萬根細毛，靠分子間的吸引力貼在牆上。',
    'c-gring': '重力其實不是力，而是質量把周圍的空間壓彎的結果。',
    'c-iron': '隕鐵裡的紋路要幾百萬年才長得出來，實驗室做不出來。',
    'c-terra': '密封的生態瓶只要有光就能自己循環，不用再加水。',
  };

  function render() {
    const ov = P.overall();
    const owned = ov.owned;
    const 全部 = P.COLLECT;

    U.qs('#colStats').innerHTML = [
      ['CHIPS', String(ov.chips), '手上的晶片'],
      ['SPECIMENS', `${owned.length}<small> / ${全部.length}</small>`, '已收藏'],
      ['MAKEUP', `${ov.makeup}<small> / ${P.MAKEUP.max}</small>`, '補簽卡'],
      ['STREAK', `${ov.streak}<small> 天</small>`, '連續練習'],
    ].map(([k, v, zh]) => `<div class="stat-cell"><div class="k">${k}</div><div class="v num">${v}</div>
      <div class="k" style="letter-spacing:0;text-transform:none">${zh}</div></div>`).join('');

    /* ---- 補簽卡 ---- */
    const fix = P.repairable();
    U.qs('#streakCard').innerHTML = `
      <p class="eyebrow">STREAK SHIELD / 補簽卡</p>
      <p class="col-say">連續練習斷掉就要從 1 重新算。<b>補簽卡只能補「昨天漏掉的那一天」</b>。</p>
      <div class="col-shield">
        <div>
          <div class="cs-num num">${ov.makeup}<small> / ${P.MAKEUP.max} 張</small></div>
          <div class="mono cs-k">手上的補簽卡</div>
        </div>
        <button class="btn btn-ghost" id="buyMakeup" type="button">用 ${P.MAKEUP.cost} 片晶片換一張</button>
        ${fix
          ? `<button class="btn btn-primary" id="useMakeup" type="button">把 ${fix.days} 天的紀錄接回來</button>`
          : '<span class="mono cs-k">目前沒有可以補的斷點</span>'}
      </div>
      ${fix ? `<p class="col-say" style="color:var(--red)">
        偵測到昨天沒有練習，${fix.days} 天的紀錄正在斷點上。補完之後<b>今天還是要練一次</b>才會接上去。</p>` : ''}`;

    const bm = U.qs('#buyMakeup');
    bm.disabled = ov.makeup >= P.MAKEUP.max || ov.chips < P.MAKEUP.cost;
    bm.addEventListener('click', () => {
      const r = P.buyMakeup();
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('star');
      U.toast(`換到補簽卡，現在有 ${r.left} 張`);
      render();
    });
    const um = U.qs('#useMakeup');
    if (um) um.addEventListener('click', () => {
      const r = P.useMakeup();
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('done');
      U.toast(`已接回 ${r.days} 天，今天再練一次就會繼續往上加`);
      render();
    });

    /* ---- 標本清單 ---- */
    U.qs('#colCount').innerHTML = `${owned.length}<i> / ${全部.length}</i>`;
    U.qs('#colGrid').innerHTML = 全部.map((c, i) => {
      const 有 = owned.includes(c.id);
      const 買得起 = ov.chips >= c.cost;
      /* 三段狀態。門檻訂一半是因為再低就等於一開始全部都在發亮，
       * 「快換到了」這件事要留到真的快換到才說。 */
      const 比例 = Math.min(1, ov.chips / c.cost);
      const 狀態 = 有 ? 'owned' : (比例 >= 0.5 ? 'near' : 'locked');
      const r = rarityOf(c.cost);
      return `<article class="col-card is-${狀態} r-${r.key}" data-id="${c.id}">
        <div class="col-top">
          <span class="col-no mono">No.${String(i + 1).padStart(3, '0')}</span>
          <span class="col-rare">${'<i></i>'.repeat(r.star)}<b>${r.zh}</b></span>
          ${glyph(c.id)}
        </div>
        <div class="col-stage">
          <div class="col-art">${icon(c.id)}</div>
          <div class="col-base"></div>
        </div>
        <h3 class="col-name">${U.esc(c.name)}</h3>
        <p class="col-desc">${U.esc(c.zh)}</p>
        ${有 ? `<p class="col-fact">${U.esc(FACT[c.id] || '')}</p>` : ''}
        <div class="col-foot">
          <span class="col-gauge">${chipIcon}<span class="cg-k">解鎖進度</span>
            <b class="num">${Math.min(ov.chips, c.cost)}<i> / ${c.cost}</i></b></span>
          ${有 ? markGot : markLock}
        </div>
        <div class="col-track"><i style="width:${(比例 * 100).toFixed(1)}%"></i></div>
        ${有 ? '' : `<button class="col-pill${買得起 ? ' can' : ''}" data-buy="${c.id}" type="button"
              ${買得起 ? '' : 'disabled'}>${買得起 ? `兌換　${c.cost} 片` : `還差 ${c.cost - ov.chips} 片`}</button>`}
      </article>`;
    }).join('');

    U.qsa('[data-buy]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.buy;
      const r = P.buy(id);
      if (!r.ok) { U.toast(r.why); return; }
      MathLab.sfx.play('star');
      U.toast(`${r.item.name} 已放進標本艙`);
      render();
      /* 解鎖動畫只在剛換到的那一張上跑一次。重畫之後 DOM 全換了，
       * 所以要重新抓一次節點，不能沿用上面那個 b。 */
      剛解鎖(id);
    }));
  }

  /** 讓剛換到的那張卡播一次解鎖動畫，播完把 class 拿掉，
   *  不然之後任何一次重畫都會再閃一遍。 */
  function 剛解鎖(id) {
    const card = U.qs(`.col-card.is-owned[data-id="${id}"]`);
    if (!card) return;
    card.classList.add('just');
    card.addEventListener('animationend', () => card.classList.remove('just'), { once: true });
  }

  render();
})();
