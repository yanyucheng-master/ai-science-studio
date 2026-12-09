// 轨道烧瓶品牌动效：开屏、AI 思考图标、生成加载、完成反馈、断网状态。
// 几何取自 assets/brand/orbit-flask-2026-10-04；样式在 styles.css 末尾的“轨道烧瓶动效”区块。
// 本文件在 <body> 最前面建立开屏；首屏初始化和布局完成后才开始动画计时。
(() => {
  "use strict";

  const G = {
    flask: "M524 470V300C524 285 515 278 500 276C485 274 478 263 478 253C478 243 487 235 500 235H752C765 235 774 243 774 253C774 263 767 274 752 276C737 278 728 285 728 300V470C728 490 734 505 740 515L946 870C964 902 970 945 962 975C952 1005 922 1023 872 1023H380C330 1023 300 1005 290 975C282 945 288 902 306 870L512 515C518 505 524 490 524 470Z",
    halfR: "M626 235H752C765 235 774 243 774 253C774 263 767 274 752 276C737 278 728 285 728 300V470C728 490 734 505 740 515L946 870C964 902 970 945 962 975C952 1005 922 1023 872 1023H626",
    halfL: "M626 235H500C487 235 478 243 478 253C478 263 485 274 500 276C515 278 524 285 524 300V470C524 490 518 505 512 515L306 870C288 902 282 945 290 975C300 1005 330 1023 380 1023H626",
    ringFull: "M1092.39 450.23A475.452 135.078 -13.2 1 1 166.61 667.37A475.452 135.078 -13.2 1 1 1092.39 450.23ZM1046.88 456.98A428.922 99.828 -13.32 1 1 212.12 654.62A428.922 99.828 -13.32 1 1 1046.88 456.98Z",
    ringSmall: "M1099.2 448.6A482.5 142.1 -13.2 1 1 159.8 669A482.5 142.1 -13.2 1 1 1099.2 448.6ZM1040.1 458.6A421.9 92.8 -13.32 1 1 218.9 653A421.9 92.8 -13.32 1 1 1040.1 458.6Z",
    orbit: "M1069.6 453.6A452.2 117.5 -13.26 1 1 189.4 661A452.2 117.5 -13.26 1 1 1069.6 453.6Z",
    back: "M-733.5 878.5L1992.5 239.1L1672.8 -1123.9L-1053.2 -484.5Z",
    front: "M-733.5 878.5L1992.5 239.1L2312.2 1602.1L-413.8 2241.5Z",
    liquid: "M153.7 1238L385.8 838L416.6 785C424.1 772 440 755 470 754C520 750 570 742 620 731C670 720 718 706 765 705C782 705 798.9 722 806.4 735L854.6 818L1098.3 1238Z"
  };
  // full = logo.svg（64px 以上）；small = 页首内联加粗版（24–48px）
  const WT = {
    full: { ring: G.ringFull, outline: 46, gap: 106, halo: 78, knock: 20 },
    small: { ring: G.ringSmall, outline: 62, gap: 126, halo: 98, knock: 24 }
  };
  const VB = "137.1 136.6 984.7 984.7";
  // 环中线参数角 0–360° 对应的弧长位置（pathLength = 100），用于让光点“正面快、两端慢”
  const PHI = [0.0,0.1054,0.2112,0.3178,0.4258,0.5355,0.6473,0.7615,0.8785,0.9987,1.1222,1.2493,1.3804,1.5155,1.6549,1.7987,1.9471,2.1002,2.2581,2.4208,2.5886,2.7614,2.9393,3.1223,3.3106,3.504,3.7026,3.9065,4.1156,4.3299,4.5495,4.7742,5.0042,5.2393,5.4796,5.7249,5.9753,6.2308,6.4912,6.7565,7.0267,7.3018,7.5816,7.8661,8.1553,8.4491,8.7473,9.05,9.3571,9.6685,9.9841,10.3038,10.6276,10.9554,11.2871,11.6225,11.9617,12.3046,12.6509,13.0008,13.3539,13.7104,14.07,14.4326,14.7983,15.1668,15.538,15.912,16.2885,16.6674,17.0487,17.4323,17.818,18.2057,18.5953,18.9868,19.3799,19.7747,20.1709,20.5685,20.9673,21.3673,21.7684,22.1703,22.5731,22.9765,23.3805,23.785,24.1898,24.5948,25.0,25.4052,25.8102,26.215,26.6195,27.0235,27.4269,27.8297,28.2316,28.6327,29.0327,29.4315,29.8291,30.2253,30.6201,31.0132,31.4047,31.7943,32.182,32.5677,32.9513,33.3326,33.7115,34.088,34.462,34.8332,35.2017,35.5674,35.93,36.2896,36.6461,36.9992,37.3491,37.6954,38.0383,38.3775,38.7129,39.0446,39.3724,39.6962,40.0159,40.3315,40.6429,40.95,41.2527,41.5509,41.8447,42.1339,42.4184,42.6982,42.9733,43.2435,43.5088,43.7692,44.0247,44.2751,44.5204,44.7607,44.9958,45.2258,45.4505,45.6701,45.8844,46.0935,46.2974,46.496,46.6894,46.8777,47.0607,47.2386,47.4114,47.5792,47.7419,47.8998,48.0529,48.2013,48.3451,48.4845,48.6196,48.7507,48.8778,49.0013,49.1215,49.2385,49.3527,49.4645,49.5742,49.6822,49.7888,49.8946,50.0,50.1054,50.2112,50.3178,50.4258,50.5355,50.6473,50.7615,50.8785,50.9987,51.1222,51.2493,51.3804,51.5155,51.6549,51.7987,51.9471,52.1002,52.2581,52.4208,52.5886,52.7614,52.9393,53.1223,53.3106,53.504,53.7026,53.9065,54.1156,54.3299,54.5495,54.7742,55.0042,55.2393,55.4796,55.7249,55.9753,56.2308,56.4912,56.7565,57.0267,57.3018,57.5816,57.8661,58.1553,58.4491,58.7473,59.05,59.3571,59.6685,59.9841,60.3038,60.6276,60.9554,61.2871,61.6225,61.9617,62.3046,62.6509,63.0008,63.3539,63.7104,64.07,64.4326,64.7983,65.1668,65.538,65.912,66.2885,66.6674,67.0487,67.4323,67.818,68.2057,68.5953,68.9868,69.3799,69.7747,70.1709,70.5685,70.9673,71.3673,71.7684,72.1703,72.5731,72.9765,73.3805,73.785,74.1898,74.5948,75.0,75.4052,75.8102,76.215,76.6195,77.0235,77.4269,77.8297,78.2316,78.6327,79.0327,79.4315,79.8291,80.2253,80.6201,81.0132,81.4047,81.7943,82.182,82.5677,82.9513,83.3326,83.7115,84.088,84.462,84.8332,85.2017,85.5674,85.93,86.2896,86.6461,86.9992,87.3491,87.6954,88.0383,88.3775,88.7129,89.0446,89.3724,89.6962,90.0159,90.3315,90.6429,90.95,91.2527,91.5509,91.8447,92.1339,92.4184,92.6982,92.9733,93.2435,93.5088,93.7692,94.0247,94.2751,94.5204,94.7607,94.9958,95.2258,95.4505,95.6701,95.8844,96.0935,96.2974,96.496,96.6894,96.8777,97.0607,97.2386,97.4114,97.5792,97.7419,97.8998,98.0529,98.2013,98.3451,98.4845,98.6196,98.7507,98.8778,99.0013,99.1215,99.2385,99.3527,99.4645,99.5742,99.6822,99.7888,99.8946,100.0];
  const WAVE_F = "M250 0.0 L260 4.0 L270 7.7 L280 11.0 L290 13.5 L300 15.2 L310 16.0 L320 15.7 L330 14.5 L340 12.3 L350 9.4 L360 5.9 L370 2.0 L380 -2.0 L390 -5.9 L400 -9.4 L410 -12.3 L420 -14.5 L430 -15.7 L440 -16.0 L450 -15.2 L460 -13.5 L470 -11.0 L480 -7.7 L490 -4.0 L500 -0.0 L510 4.0 L520 7.7 L530 11.0 L540 13.5 L550 15.2 L560 16.0 L570 15.7 L580 14.5 L590 12.3 L600 9.4 L610 5.9 L620 2.0 L630 -2.0 L640 -5.9 L650 -9.4 L660 -12.3 L670 -14.5 L680 -15.7 L690 -16.0 L700 -15.2 L710 -13.5 L720 -11.0 L730 -7.7 L740 -4.0 L750 -0.0 L760 4.0 L770 7.7 L780 11.0 L790 13.5 L800 15.2 L810 16.0 L820 15.7 L830 14.5 L840 12.3 L850 9.4 L860 5.9 L870 2.0 L880 -2.0 L890 -5.9 L900 -9.4 L910 -12.3 L920 -14.5 L930 -15.7 L940 -16.0 L950 -15.2 L960 -13.5 L970 -11.0 L980 -7.7 L990 -4.0 L1000 -0.0 L1010 4.0 L1020 7.7 L1030 11.0 L1040 13.5 L1050 15.2 L1060 16.0 L1070 15.7 L1080 14.5 L1090 12.3 L1100 9.4 L1110 5.9 L1120 2.0 L1130 -2.0 L1140 -5.9 L1150 -9.4 L1160 -12.3 L1170 -14.5 L1180 -15.7 L1190 -16.0 L1200 -15.2 L1210 -13.5 L1220 -11.0 L1230 -7.7 L1240 -4.0 L1250 -0.0 L1260 4.0 L1270 7.7 L1270 900 L250 900Z";
  const WAVE_B = "M250 11.4 L260 10.1 L270 8.2 L280 5.8 L290 3.0 L300 0.0 L310 -3.0 L320 -5.8 L330 -8.2 L340 -10.1 L350 -11.4 L360 -12.0 L370 -11.8 L380 -10.9 L390 -9.2 L400 -7.1 L410 -4.4 L420 -1.5 L430 1.5 L440 4.4 L450 7.1 L460 9.2 L470 10.9 L480 11.8 L490 12.0 L500 11.4 L510 10.1 L520 8.2 L530 5.8 L540 3.0 L550 0.0 L560 -3.0 L570 -5.8 L580 -8.2 L590 -10.1 L600 -11.4 L610 -12.0 L620 -11.8 L630 -10.9 L640 -9.2 L650 -7.1 L660 -4.4 L670 -1.5 L680 1.5 L690 4.4 L700 7.1 L710 9.2 L720 10.9 L730 11.8 L740 12.0 L750 11.4 L760 10.1 L770 8.2 L780 5.8 L790 3.0 L800 0.0 L810 -3.0 L820 -5.8 L830 -8.2 L840 -10.1 L850 -11.4 L860 -12.0 L870 -11.8 L880 -10.9 L890 -9.2 L900 -7.1 L910 -4.4 L920 -1.5 L930 1.5 L940 4.4 L950 7.1 L960 9.2 L970 10.9 L980 11.8 L990 12.0 L1000 11.4 L1010 10.1 L1020 8.2 L1030 5.8 L1040 3.0 L1050 0.0 L1060 -3.0 L1070 -5.8 L1080 -8.2 L1090 -10.1 L1100 -11.4 L1110 -12.0 L1120 -11.8 L1130 -10.9 L1140 -9.2 L1150 -7.1 L1160 -4.4 L1170 -1.5 L1180 1.5 L1190 4.4 L1200 7.1 L1210 9.2 L1220 10.9 L1230 11.8 L1240 12.0 L1250 11.4 L1260 10.1 L1270 8.2 L1270 900 L250 900Z";

  let uid = 0;
  function rig(o = {}) {
    const id = "mlfx" + (++uid);
    const w = WT[o.geo || "full"];
    const u = n => id + n;
    // 开屏没有飞出画布的粒子；按实际 viewBox 收紧每层遮罩的边界。
    const M = o.boundedMasks
      ? 'maskUnits="userSpaceOnUse" x="137.1" y="136.6" width="984.7" height="984.7"'
      : 'maskUnits="userSpaceOnUse" x="-900" y="-900" width="3058" height="3058"';
    const R = '<rect x="-900" y="-900" width="3058" height="3058" fill="#fff"/>';
    const orb = c => `<use class="${c}" href="#${u("o")}"/>`;
    const comet = o.comet ? `<g class="fx-comet">${orb("t2")}${orb("t1")}${orb("h")}</g>` : "";
    const sheen = o.sheen ? `<g class="fx-sheen">${orb("s")}</g>` : "";
    const streak = o.burst ? `<g class="fx-streak">${orb("s")}</g>` : "";
    const ringLayer = () => {
      let inner = `<use class="fx-ring" href="#${u("r")}" fill-rule="evenodd"/>${comet}${sheen}${streak}`;
      if (o.brk) inner = `<g mask="url(#${u("brk")})">${inner}</g>`;
      if (o.reveal) inner = `<g clip-path="url(#${u("rv")})">${inner}</g>`;
      return `<g class="fx-ringset">${inner}</g>`;
    };
    const liquid = o.wave
      ? `<g class="fx-wave-lv"><g class="fx-surge"><g class="fx-wave-b"><path class="fx-liquid fx-liquid-back" d="${WAVE_B}"/></g><g class="fx-wave-f"><path class="fx-liquid" d="${WAVE_F}"/></g></g></g>`
      : `<g class="fx-liq-wrap"><g class="fx-liq-drop"><g class="fx-surge"><path class="fx-liquid" d="${G.liquid}"/></g></g></g>`;
    const liquidMasked = o.liquidReveal ? `<g mask="url(#${u("lq")})">${liquid}</g>` : liquid;
    const bubbles = o.wave
      ? '<circle class="fx-mb m1" cx="440" cy="990" r="17"/><circle class="fx-mb m2" cx="566" cy="1000" r="23"/><circle class="fx-mb m3" cx="702" cy="994" r="14"/><circle class="fx-mb m4" cx="828" cy="986" r="19"/>'
      : '<circle class="fx-bub fx-b1" cx="599" cy="902" r="48.7"/><circle class="fx-bub fx-b2" cx="745" cy="926" r="31.5"/>';
    const outline = o.split
      ? `<path class="fx-half" pathLength="1000" stroke-width="${w.outline}" d="${G.halfR}"/><path class="fx-half" pathLength="1000" stroke-width="${w.outline}" d="${G.halfL}"/>`
      : `<use class="fx-outline" href="#${u("f")}" stroke-width="${w.outline}"/>`;
    const glint = o.glint ? `<g mask="url(#${u("gm")})"><rect class="fx-glint" x="-90" y="60" width="120" height="1160" fill="url(#${u("gl")})" opacity="0"/></g>` : "";
    const dots = o.dots ? '<g class="fx-dots"><circle class="fx-dot d1" cx="626" cy="196" r="36" style="--dx:-34px"/><circle class="fx-dot d2" cx="626" cy="196" r="46" style="--dx:44px"/><circle class="fx-dot d3" cx="626" cy="196" r="30" style="--dx:8px"/></g>' : "";
    const B = [[-120, -250, 1.15, 0, 30, "l"], [95, -300, 1, .04, 24, "d"], [-30, -340, 1.25, .08, 34, "l"], [170, -200, .9, .02, 20, "l"], [-185, -165, .8, .1, 18, "d"], [36, -235, 1.05, .12, 26, "l"], [235, -310, .7, .06, 16, "l"]];
    const burst = o.burst ? `<g class="fx-burst">${B.map(([tx, ty, s, d, r, c]) => `<circle class="${c}" cx="626" cy="208" r="${r}" style="--tx:${tx}px;--ty:${ty}px;--s:${s};--d:${d}s"/>`).join("")}</g>` : "";
    const badge = o.badge ? '<g class="fx-badge"><circle cx="936" cy="948" r="112"/><path class="fx-check" pathLength="100" d="M884 950L922 988L992 914"/></g>' : "";
    const sparks = o.brk ? '<g><circle class="fx-joint" cx="974.5" cy="556.7" r="70"/><circle class="fx-spark" cx="974.5" cy="556.7" r="15" style="--tx:70px;--ty:-60px"/><circle class="fx-spark" cx="974.5" cy="556.7" r="11" style="--tx:58px;--ty:52px"/><circle class="fx-spark" cx="974.5" cy="556.7" r="9" style="--tx:-34px;--ty:-70px"/></g>' : "";
    return `<svg class="fx fx-g-${o.geo || "full"} ${o.cls || ""}" viewBox="${VB}" overflow="visible" aria-hidden="true" focusable="false"><defs>`
      + `<path id="${u("f")}" d="${G.flask}"/><path id="${u("r")}" d="${w.ring}"/><path id="${u("o")}" d="${G.orbit}" pathLength="100"/>`
      + `<clipPath id="${u("in")}"><use href="#${u("f")}"/></clipPath><clipPath id="${u("bk")}"><path d="${G.back}"/></clipPath><clipPath id="${u("ft")}"><path d="${G.front}"/></clipPath>`
      + `<mask id="${u("halo")}" ${M}>${R}<g class="fx-halo-shape"><use href="#${u("f")}" fill="#000" stroke="#000" stroke-width="${w.halo}" stroke-linejoin="round"/></g></mask>`
      + `<mask id="${u("gap")}" ${M}>${R}<use href="#${u("f")}" fill="none" stroke="#000" stroke-width="${w.gap}" stroke-linejoin="round"/></mask>`
      + `<mask id="${u("kn")}" ${M}>${R}<g class="fx-orbitT"><g clip-path="url(#${u("ft")})">${o.reveal ? `<g clip-path="url(#${u("rv")})">` : ""}<use href="#${u("r")}" fill="#000" fill-rule="evenodd" stroke="#000" stroke-width="${w.knock}"/>${o.reveal ? "</g>" : ""}</g></g></mask>`
      + (o.reveal ? `<clipPath id="${u("rv")}"><path class="fx-rv" d="M0 0Z"/></clipPath>` : "")
      + (o.liquidReveal ? `<mask id="${u("lq")}" ${M}><path class="fx-lq" fill="#fff" d="M0 0Z"/></mask>` : "")
      + (o.brk ? `<mask id="${u("brk")}" ${M}>${R}<use class="fx-brk" href="#${u("o")}"/></mask>` : "")
      + (o.glint ? `<linearGradient id="${u("gl")}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="${u("gm")}" ${M}><use href="#${u("f")}" fill="#fff" stroke="#fff" stroke-width="${w.outline}" stroke-linejoin="round"/></mask>` : "")
      + `</defs><g class="fx-root"><g class="fx-popwrap"><g class="fx-shake">`
      + (o.burst ? '<circle class="fx-ripple" cx="626" cy="640" r="420"/>' : "")
      + `<g mask="url(#${u("halo")})"><g class="fx-orbitT"><g clip-path="url(#${u("bk")})">${ringLayer()}</g></g></g>`
      + `<g mask="url(#${u("kn")})"><g class="fx-flask"><use class="fx-interior" href="#${u("f")}"/>`
      + `<g mask="url(#${u("gap")})"><g clip-path="url(#${u("in")})">${liquidMasked}</g></g>`
      + `<g clip-path="url(#${u("in")})"><g class="fx-bubbles">${bubbles}</g></g>${outline}${glint}</g></g>`
      + `<g class="fx-orbitT"><g clip-path="url(#${u("ft")})">${ringLayer()}</g></g>`
      + `${dots}${burst}${badge}${sparks}</g></g></g></svg>`;
  }

  /* ---------- 运行时工具 ---------- */
  const reduceQuery = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const reducedMotion = () => Boolean(reduceQuery && reduceQuery.matches);
  const isComet = a => String(a.animationName || "").startsWith("fxComet");
  const loopsOf = el => (el.getAnimations ? el.getAnimations({ subtree: true }) : [])
    .filter(a => a.effect && a.effect.getTiming().iterations === Infinity);
  // 平滑改变循环动画的速度（保留当前位置，不跳帧）。
  // 用短时计时器逐步改速度（约每 32ms 一次，最长 0.7 秒后结束），不另申请动画帧：页面按“同一时刻只有一个待执行的
  // 动画帧”验收，加载器、图标悬停的变速若自己挂 rAF，会与正在播放的实验时钟同时挂起（2026-11-07 动画验收发现）。
  // 只改 playbackRate，不涉及布局；进度按实际经过时间计算，计时器推迟时直接追到对应速度。
  const RAMP_TICK_MS = 32;
  function rampRate(el, to, ms = 420, filter = () => true) {
    if (!el) return;
    const list = loopsOf(el).filter(filter);
    const from = list.map(a => a.playbackRate);
    if (el._mlRamp) clearTimeout(el._mlRamp);
    el._mlRamp = 0;
    if (reducedMotion() || !list.length || ms <= RAMP_TICK_MS) { list.forEach(a => { a.playbackRate = to; }); return; }
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / ms), e = 1 - (1 - p) * (1 - p);
      list.forEach((a, i) => { a.playbackRate = from[i] + (to - from[i]) * e; });
      el._mlRamp = p < 1 ? setTimeout(step, RAMP_TICK_MS) : 0;
    };
    el._mlRamp = setTimeout(step, RAMP_TICK_MS);
  }
  function retrigger(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.getBoundingClientRect();
    el.classList.add(cls);
  }
  function mount(root = document) {
    root.querySelectorAll("[data-brand-rig]").forEach(el => {
      if (el.firstElementChild) return;
      try { el.innerHTML = rig(JSON.parse(el.dataset.brandRig)); } catch { /* 图标缺失不影响页面 */ }
    });
  }
  function hoverBoost(host) {
    host.addEventListener("pointerenter", ev => { if (ev.pointerType !== "touch") rampRate(host.querySelector("svg"), 1.8, 300); });
    host.addEventListener("pointerleave", () => rampRate(host.querySelector("svg"), 1, 500));
  }

  /* ---------- 生成实验：液面 = 进度 ---------- */
  const loaderSvg = root => root &&
    (!root.classList.contains("mobile-generation") || root.classList.contains("svg-fallback")) &&
    root.querySelector(".gen-core-flask:not(.use-video) svg");
  function setLevel(svg, p, instant) {
    if (instant) svg.classList.add("lv-instant");
    svg.style.setProperty("--lv", Math.max(0, Math.min(1, p)).toFixed(3));
    if (instant) { void svg.getBoundingClientRect(); svg.classList.remove("lv-instant"); }
  }
  // 手机版返回“烧瓶视频已开播（或放弃等待）”的 Promise，app.js showGenerationOverlay 等它再开始阶段计时；
  // 电脑版返回 null，计时立即开始。
  function loaderReset(root) {
    if (!root) return null;
    const core = loaderCore(root);
    if (!core) return null;
    const run = ++loaderRun;
    const mobile = mobileLoaderWanted();
    const browserSvgFallback = mobile && !window.masterLabAndroid && !reducedMotion();
    root.classList.toggle("mobile-generation", mobile);
    root.classList.toggle("svg-fallback", browserSvgFallback);
    core.classList.remove("use-video", "is-starting");
    delete core.dataset.flaskMode;
    const svg = loaderSvg(root);
    if (svg) {
      svg.classList.remove("is-done");
      setLevel(svg, 0, true);
      rampRate(svg, 1, 1);
    }
    return mobile ? playLoaderVideo(core, run) : null;
  }
  function loaderStage(root, index, progress) {
    const svg = loaderSvg(root); if (!svg) return;
    setLevel(svg, (Number(progress) || 0) / 100);
    rampRate(svg, [1, 1.35, 1.8][Math.min(2, Math.max(0, index))], 300, isComet);
  }
  function loaderComplete(root) {
    const svg = loaderSvg(root); if (!svg) return;
    setLevel(svg, 1);
    retrigger(svg, "is-done");
    // 完成后彗星和液面波动在 0.6 秒内缓停：随后生成实验页会占用主线程，静止的图标不会出现“卡住”的帧。
    rampRate(svg, 0, 600);
  }

  /* ---------- 生成实验：手机改播预渲染视频 ---------- */
  // 手机录屏中生成卡片曾出现成块空白，烧瓶只剩半圈星环。预渲染的透明视频（VP9 + Alpha）可避开
  // 手机实时绘制带遮罩的 SVG。视频按 app.js GENERATION_TIMING.full 录制：
  // 0 / 640 / 1280ms 三个阶段，1900ms 完成，共 3.4 秒，停在最后一帧。
  // 视频不可用时网页保留动态 SVG。Android 安装包和启用减少动态效果的手机使用静态烧瓶。
  // 阶段计时等视频开播后再开始（最长等 LOADER_START_LIMIT_MS），短暂缓冲时保留视频画面。
  const LOADER_VIDEO = "assets/motion/gen-flask-20261208.webm";
  const LOADER_START_LIMIT_MS = 1000;
  const LOADER_PRELOAD_LIMIT = 2;
  let loaderRun = 0;
  let loaderPreloads = 0;
  const loaderCore = root => root && root.querySelector(".gen-core-flask");
  function mobileLoaderWanted() {
    return Boolean(window.masterLabAndroid || window.matchMedia?.("(hover: none), (max-width: 640px)").matches);
  }
  function loaderVideoWanted() {
    return mobileLoaderWanted() && !reducedMotion() && typeof HTMLVideoElement === "function";
  }
  async function prepareLoaderVideo(root = document) {
    const core = loaderCore(root);
    // 先等烧瓶图标挂载：mount() 只给空容器填图标，提前插入视频会让图标不再挂载。
    if (!core || !core.querySelector("svg") || core.querySelector(".gen-flask-video") ||
        !loaderVideoWanted() || loaderPreloads >= LOADER_PRELOAD_LIMIT) return;
    loaderPreloads++;
    const video = document.createElement("video");
    video.className = "gen-flask-video";
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    ["muted", "playsinline", "disablepictureinpicture", "disableremoteplayback"].forEach(name => video.setAttribute(name, ""));
    video.setAttribute("aria-hidden", "true");
    let objectUrl;
    let settleReady;
    // 预载结果：true = 能透明播放；false = 已放弃（元素已移除）。正在等待开播的那次生成也读这个结果。
    video._mlReady = new Promise(resolve => { settleReady = resolve; });
    const drop = reason => {
      if (!video.isConnected) return;
      const wasPlaying = core.dataset.flaskMode === "video" && core.closest(".generation-overlay.show");
      core.classList.remove("use-video", "is-starting");
      video.remove();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      core.dataset.flaskReason = reason;
      settleReady(false);
      if (wasPlaying) loaderNote(core, "static", reason);
      // 加载或解码偶发失败时重新预载一次；内核不支持透明视频（alpha）时重试也没用。
      if (reason === "alpha") loaderPreloads = LOADER_PRELOAD_LIMIT;
      else if (loaderPreloads < LOADER_PRELOAD_LIMIT) setTimeout(() => prepareLoaderVideo(), 1500);
    };
    video.addEventListener("error", () => drop("error"), { once: true });
    // 播完后（等待层已关）回到开头，下次生成直接从第一帧起播，显示时也不会先闪出上一次的末帧。
    video.addEventListener("ended", () => {
      if (!core.closest(".generation-overlay.show")) video.currentTime = 0;
    });
    video.addEventListener("loadeddata", () => {
      try {
        // 左上角在整段视频里都是透明的；读出不透明（黑底）说明这个内核不支持透明视频。
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth || 276;
        canvas.height = video.videoHeight || 330;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(video, 0, 0);
        if (ctx.getImageData(2, 2, 1, 1).data[3] > 16) { drop("alpha"); return; }
        video.dataset.alphaReady = "true";
        settleReady(true);
      } catch { drop("alpha"); }
    }, { once: true });
    core.append(video);
    try {
      // APK 的本地资源请求返回完整内容。用 Blob 播放，让视频重播直接在内存中定位。
      if (window.masterLabAndroid) {
        const response = await fetch(LOADER_VIDEO);
        if (!response.ok) throw new Error("Could not load the bundled flask video");
        objectUrl = URL.createObjectURL(await response.blob());
      }
      video.src = objectUrl || LOADER_VIDEO;
    } catch { drop("load"); }
  }
  function loaderNote(core, mode, reason = "") {
    const shownMode = mode === "static" && core.closest(".generation-overlay.svg-fallback") ? "svg" : mode;
    core.dataset.flaskMode = shownMode;
    core.dataset.flaskReason = reason;
    window.dispatchEvent(new CustomEvent("masterlab:flask-mode", { detail: { mode: shownMode, reason } }));
  }
  // 返回 Promise：视频开播后（或超过 LOADER_START_LIMIT_MS、视频不可用时）兑现，app.js 这时才开始阶段计时。
  function playLoaderVideo(core, run) {
    const video = core.querySelector(".gen-flask-video");
    if (!video || !video._mlReady || !loaderVideoWanted()) {
      loaderNote(core, "static", !loaderVideoWanted() ? "off" : core.dataset.flaskReason || "missing");
      return null;
    }
    // 视频停在第一帧时直接显示，起播前后画面连贯；否则（仍在预载、或停在别处）先留空，开播后再显示，不先闪静态标志。
    const atStart = video.dataset.alphaReady === "true" && video.readyState >= 2 && !video.seeking && video.currentTime === 0;
    core.classList.add(atStart ? "use-video" : "is-starting");
    return new Promise(resolve => {
      let settled = false;
      let limit = 0;
      const finish = (mode, reason = "") => {
        if (settled) return;
        settled = true;
        clearTimeout(limit);
        video.removeEventListener("playing", onPlaying);
        video.removeEventListener("error", onError);
        if (run === loaderRun) {
          core.classList.remove("is-starting");
          core.classList.toggle("use-video", mode === "video");
          loaderNote(core, mode, reason);
        }
        resolve(mode === "video");
      };
      const started = () => !video.paused && video.currentTime < .3;
      const onPlaying = () => { if (started()) finish("video"); };
      const onError = () => finish("static", "error");
      video.addEventListener("playing", onPlaying);
      video.addEventListener("error", onError, { once: true });
      limit = setTimeout(() => {
        finish("static", "timeout");
        // 本次已按静态烧瓶推进，停下视频省电；下次生成重新起播。
        if (run === loaderRun) video.pause();
      }, LOADER_START_LIMIT_MS);
      video._mlReady.then(async ready => {
        if (settled) return;
        if (run !== loaderRun) { finish("static"); return; }
        if (!ready || !video.isConnected) { finish("static", core.dataset.flaskReason || "unavailable"); return; }
        try {
          if (video.currentTime !== 0) video.currentTime = 0;
          await video.play();
          if (started()) finish("video");
        } catch { finish("static", "play"); }
      });
    });
  }

  /* ---------- 断网 ---------- */
  function offlineMark() {
    const mark = document.createElement("span");
    mark.className = "ai-offline-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.innerHTML = rig({ geo: "small", comet: true, brk: true, cls: "fx-think-a" });
    const svg = mark.firstElementChild;
    if (reducedMotion()) svg.classList.add("is-error");
    // 调用方随即把图标插入消息气泡；约两帧后先确定初始样式再进入断开状态，让断开动画从正常状态开始。
    // 用计时器而不是两次 rAF，原因同 rampRate。
    else setTimeout(() => { if (svg.isConnected) void svg.getBoundingClientRect(); breakLink(svg); }, 34);
    return mark;
  }
  function breakLink(svg) {
    if (!svg) return;
    svg.classList.remove("is-relink");
    svg.classList.add("is-error");
    rampRate(svg, 0, 520);
  }
  function relink(svg) {
    if (!svg || !svg.classList.contains("is-error")) return;
    svg.classList.remove("is-error");
    retrigger(svg, "is-relink");
    rampRate(svg, 1, 650);
    // 气泡里的小图标重连后停在静止的 logo 状态
    setTimeout(() => rampRate(svg, 0, 600), 1500);
  }

  /* ---------- 开屏 A「描线成型」 ---------- */
  const E = {
    clamp: (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    oc: t => 1 - Math.pow(1 - t, 3),
    ioc: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    ios: t => -(Math.cos(Math.PI * t) - 1) / 2,
    ob: (t, s = 1.70158) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2)
  };
  const seg = (t, a, b) => E.clamp((t - a) / (b - a));
  const OC = { cx: 629.5, cy: 557.3, rx: 452.2, ry: 117.5, rot: -13.26 * Math.PI / 180 };
  const OU = [Math.cos(OC.rot), Math.sin(OC.rot)], OV = [-Math.sin(OC.rot), Math.cos(OC.rot)];
  function sAt(deg) {
    const lap = Math.floor(deg / 360), d = deg - lap * 360, i = Math.floor(d), f = d - i;
    return lap * 100 + PHI[i] + (PHI[Math.min(i + 1, 360)] - PHI[i]) * f;
  }
  function alphaAt(deg) {
    const lap = Math.floor(deg / 360), d = (deg - lap * 360) * Math.PI / 180;
    let a = Math.atan2(OC.ry * Math.sin(d), OC.rx * Math.cos(d)) * 180 / Math.PI;
    if (a < 0) a += 360;
    return lap * 360 + a;
  }
  function wedge(a0, a1) {
    if (a1 - a0 >= 359.5) return "M-900 -900H2158V2158H-900Z";
    if (a1 <= a0 + .01) return "M0 0Z";
    let d = `M${OC.cx} ${OC.cy}`;
    for (let a = a0; ; a += 5) {
      const aa = Math.min(a, a1), r = aa * Math.PI / 180, lx = 1700 * Math.cos(r), ly = 1700 * Math.sin(r);
      d += `L${(OC.cx + lx * OU[0] + ly * OV[0]).toFixed(1)} ${(OC.cy + lx * OU[1] + ly * OV[1]).toFixed(1)}`;
      if (aa >= a1) break;
    }
    return d + "Z";
  }
  function lqPath(surf, amp, phase) {
    const f = x => (surf - .09 * (x - 626) + amp * Math.sin(x / 245 * 2 * Math.PI + phase)).toFixed(1);
    let d = `M190 1320L190 ${f(190)}`;
    for (let x = 210; x <= 1070; x += 20) d += `L${x} ${f(x)}`;
    return d + "L1070 1320Z";
  }
  const PIECES = [["h", 1.2, 58, 1], ["t1", 7, 40, .42], ["t2", 16, 26, .18]];
  function setComet(R, phi, op) {
    const s = sAt(phi), sn = Math.sin(phi * Math.PI / 180);
    R.comets.forEach(parts => PIECES.forEach(([, L, w, o], i) => {
      const el = parts[i];
      el.style.strokeDashoffset = (L - s).toFixed(3);
      el.style.strokeWidth = (w * (1 + .16 * sn)).toFixed(1);
      el.style.opacity = (op * o * (1 - .28 * Math.max(0, -sn))).toFixed(3);
    }));
  }
  const REST = 2100, EXIT_AT = 2300, EXIT_DUR = 620, MAX_WAIT = 6000, INTRO_FRAME_MS = 1000 / 60;
  // 退场曲线：与 E.ioc（三次缓入缓出）、E.oc（三次缓出）一致，交给 Web Animations 在合成线程上播放。
  const EASE_IOC = "cubic-bezier(.65, 0, .35, 1)", EASE_OC = "cubic-bezier(.33, 1, .68, 1)";
  // 触屏设备上字标不做模糊渐显：文字模糊每帧都要重新栅格化整行大字，手机上会卡住描线动画。
  const touchOnly = () => Boolean(window.matchMedia && window.matchMedia("(hover: none)").matches);
  function renderIntro(R, t) {
    const g = seg(t, 0, 900);
    R.glowOp = E.oc(g) * .78;
    R.glow.style.transform = `scale(${(.7 + .3 * E.oc(g)).toFixed(3)})`;
    const od = t < 40 ? -1 : E.ioc(seg(t, 60, 800));
    R.halves.forEach(h => { h.style.opacity = od < 0 ? 0 : 1; h.style.strokeDasharray = `${(Math.max(0, od) * 1000).toFixed(1)} 1000`; });
    R.interior.style.opacity = E.oc(seg(t, 360, 820)).toFixed(3);
    const lv = E.oc(seg(t, 430, 1280));
    R.lq.setAttribute("d", lqPath(E.lerp(1075, 628, lv), E.lerp(24, 3, lv), t / 1000 * 2 * Math.PI * .85));
    const st = t - 1120;
    R.liq.style.transform = st > 0 ? `rotate(${(3.2 * Math.exp(-st / 300) * Math.sin(2 * Math.PI * st / 520)).toFixed(3)}deg)` : "";
    [[R.b1, 960, 1400], [R.b2, 1080, 1520]].forEach(([el, a, b]) => {
      const p = seg(t, a, b);
      el.style.opacity = E.clamp(p * 4).toFixed(3);
      el.style.transform = `translateY(${(70 * (1 - E.oc(p))).toFixed(1)}px) scale(${(p <= 0 ? 0 : Math.max(0, E.ob(p, 2.2))).toFixed(3)})`;
    });
    // 光点从瓶颈后面绕出，一圈画出星环，收尾时又转回瓶颈后面
    const rp = seg(t, 860, 1700), phi0 = 285, phi = phi0 + 360 * E.ioc(rp);
    R.rv.setAttribute("d", wedge(alphaAt(phi0), rp >= 1 ? alphaAt(phi0) + 360 : alphaAt(phi)));
    setComet(R, phi, rp <= 0 || rp >= 1 ? 0 : E.clamp(rp * 10) * E.clamp((1 - rp) * 8));
    const w1 = seg(t, 1250, 1780), w2 = seg(t, 1400, 1950);
    R.title.style.opacity = E.oc(w1).toFixed(3);
    R.title.style.transform = `translateY(${(16 * (1 - E.oc(w1))).toFixed(1)}px)`;
    R.title.style.filter = w1 < 1 && !R.noBlur ? `blur(${(6 * (1 - w1)).toFixed(2)}px)` : "";
    R.kick.style.opacity = E.oc(w2).toFixed(3);
    // 字间距会改变居中容器的宽度并触发整页布局；只缩放固定尺寸的字标。
    R.kick.style.transform = `scaleX(${E.lerp(1.4, 1, E.oc(w2)).toFixed(3)})`;
    const gl = seg(t, 1560, 2080);
    R.glint.setAttribute("transform", `translate(${E.lerp(170, 1110, E.ios(gl)).toFixed(1)} 0) rotate(20 -30 630)`);
    R.glint.setAttribute("opacity", (Math.sin(Math.PI * gl) * .7).toFixed(3));
    R.glow.style.opacity = R.glowOp.toFixed(3);
    R.skip.style.opacity = seg(t, 300, 600).toFixed(3);
  }
  function splashWanted() {
    const params = new URLSearchParams(location.search);
    if (location.hash === "#/share" || location.hash.startsWith("#/share/") || params.has("share") || params.has("s")) return false;
    const q = params.get("splash");
    if (q === "0" || reducedMotion()) return false;
    if (q === "1") return true;
    if (navigator.webdriver) return false;
    try { if (sessionStorage.getItem("masterLab.splashSeen.v1")) return false; } catch { /* 存储不可用时照常播放 */ }
    return true;
  }
  function runSplash() {
    if (!document.body || !splashWanted()) return;
    try { sessionStorage.setItem("masterLab.splashSeen.v1", "1"); } catch { /* 忽略 */ }
    // 手机与电脑播放同一段开屏（2026-12-07 起手机不再用 0.3 秒的静态图标代替）
    const root = document.documentElement;
    const el = document.createElement("div");
    el.className = "ml-splash";
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = `<div class="ml-splash-bg"></div><div class="ml-splash-center"><div class="ml-splash-logo"><div class="ml-splash-glow"></div><div class="ml-splash-tile"></div><div class="ml-splash-svg">${rig({ geo: "full", split: true, reveal: true, comet: true, glint: true, liquidReveal: true, boundedMasks: true })}</div></div><div class="ml-splash-word"><b>大师实验室</b><span>AI SCIENCE STUDIO</span></div></div><div class="ml-splash-skip">点击任意处跳过</div>`;
    document.body.prepend(el);
    root.classList.add("ml-splashing");
    const svg = el.querySelector(".ml-splash-svg svg"), q = s => svg.querySelector(s), qa = s => [...svg.querySelectorAll(s)];
    const R = {
      bg: el.querySelector(".ml-splash-bg"), center: el.querySelector(".ml-splash-center"), logo: el.querySelector(".ml-splash-logo"), glow: el.querySelector(".ml-splash-glow"),
      tile: el.querySelector(".ml-splash-tile"), word: el.querySelector(".ml-splash-word"), title: el.querySelector(".ml-splash-word b"),
      kick: el.querySelector(".ml-splash-word span"), skip: el.querySelector(".ml-splash-skip"),
      halves: qa(".fx-half"), interior: q(".fx-interior"), lq: q(".fx-lq"), rv: q(".fx-rv"), liq: q(".fx-liq-wrap"),
      b1: q(".fx-b1"), b2: q(".fx-b2"), comets: qa(".fx-comet").map(gp => PIECES.map(([c]) => gp.querySelector("." + c))), glint: q(".fx-glint"), glowOp: 0,
      noBlur: touchOnly()
    };
    let ready = document.readyState !== "loading";
    let t0 = null, exitAt = null, flip = null, target = null, done = false, lastT = 0, lastPaint = null;
    let resting = false, skipRequested = false, revealAt = null, revealLast = null, revealStable = 0;
    let raf = 0, prepareRaf = 0, fontTimer = 0, waitTimer = 0, safetyTimer = 0, exitTimer = 0, exitAnims = [];
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf); cancelAnimationFrame(prepareRaf);
      clearTimeout(fontTimer); clearTimeout(waitTimer); clearTimeout(safetyTimer); clearTimeout(exitTimer);
      el.remove(); root.classList.remove("ml-splashing", "ml-splash-revealing");
      // 先去掉隐藏页首 Logo 的类，再取消退场动画，页首 Logo 不会闪一下。
      exitAnims.forEach(a => { try { a.cancel(); } catch { /* 忽略 */ } });
      exitAnims = [];
      if (target) target.style.opacity = "";
      document.removeEventListener("DOMContentLoaded", prepare);
      reduceQuery?.removeEventListener?.("change", onReduceChange);
      removeEventListener("pointerdown", skip, true); removeEventListener("keydown", skip, true);
    };
    const startExit = now => {
      if (exitAt !== null) return;
      exitAt = now;
      if (lastT < REST) renderIntro(R, REST);
      el.style.pointerEvents = "none";
      target = document.querySelector(".topbar-logo");
      const tSvg = target && target.querySelector("svg");
      const a = R.logo.getBoundingClientRect(), b = tSvg && tSvg.getBoundingClientRect();
      if (b && b.width > 0 && b.bottom > 0 && b.top < innerHeight) {
        const s = b.width / a.width;
        flip = { dx: b.left + b.width / 2 - a.left - a.width / 2, dy: b.top + b.height / 2 - a.top - a.height / 2, s };
        R.tile.style.borderWidth = (1 / s).toFixed(2) + "px";
        R.tile.style.boxShadow = `0 ${(10 / s).toFixed(1)}px ${(22 / s).toFixed(1)}px rgba(31, 91, 236, .12)`;
      }
      playExit();
    };
    // 退场只动 transform / opacity，全部交给合成线程。原来每帧在主线程里改样式，真机上首页同时在初始化、
    // 栅格化，Logo 会停在半路，最后一下跳到页首（2026-12-08 真机录屏）。
    function playExit() {
      if (!R.logo.animate) { finish(); return; }
      const timing = { duration: EXIT_DUR, fill: "forwards" };
      const play = (node, frames) => { if (node) exitAnims.push(node.animate(frames, timing)); };
      const fade = (from, at, easing = "linear") => [{ opacity: from, offset: 0 }, { opacity: from, offset: at[0], easing }, { opacity: 0, offset: at[1] }, { opacity: 0, offset: 1 }];
      if (flip) {
        play(R.logo, [{ transform: "none", easing: EASE_IOC }, { transform: `translate(${flip.dx.toFixed(2)}px, ${flip.dy.toFixed(2)}px) scale(${flip.s.toFixed(4)})` }]);
        play(R.logo, fade(1, [.86, 1]));
        play(R.tile, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: .3, easing: EASE_OC }, { opacity: 1, offset: .85 }, { opacity: 1, offset: 1 }]);
        if (target) play(target, [{ opacity: 0, offset: 0 }, { opacity: 0, offset: .86 }, { opacity: 1, offset: 1 }]);
      } else {
        play(R.logo, [{ opacity: 1, transform: "none", easing: EASE_OC }, { opacity: 0, transform: "scale(.92)" }]);
      }
      play(R.glow, fade(R.glowOp, [0, .35]));
      play(R.word, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(10px)", offset: .3 }, { opacity: 0, transform: "translateY(10px)" }]);
      play(R.skip, fade(Number(R.skip.style.opacity || 1), [0, .2]));
      play(R.bg, fade(Number(R.bg.style.opacity || 1), [.18, 1], EASE_OC));
      Promise.all(exitAnims.map(a => a.finished)).then(finish, finish);
      exitTimer = setTimeout(finish, EXIT_DUR + 400);
    }
    function scheduleFrame() { if (!done && !raf) raf = requestAnimationFrame(frame); }
    function revealPage(now) {
      if (revealAt !== null) return;
      revealAt = revealLast = now;
      root.classList.add("ml-splash-revealing");
      // 退场要淡出、移动的几层提前单独成层，在 Logo 定格时就栅格化好，退场第一帧不用再等。
      el.classList.add("is-ready");
      // 极小透明度解除合成器的遮挡剔除，让背后的首页真正完成 GPU 预绘。
      R.bg.style.opacity = ".999";
    }
    function pagePaintReady(now) {
      revealStable = now - revealLast <= 34 ? revealStable + 1 : 0;
      revealLast = now;
      // Logo 定格时预绘背后的首页；跨过首次 GPU 栅格化后才开始移动退场。
      const elapsed = now - revealAt;
      return elapsed >= 200 && (revealStable >= 2 || elapsed >= 600);
    }
    function skip() {
      if (done || exitAt !== null || skipRequested) return;
      if (!ready) { finish(); return; }
      skipRequested = true;
      R.center.style.opacity = "";
      renderIntro(R, REST); resting = true;
      revealPage(performance.now()); scheduleFrame();
    }
    function onReduceChange() { if (reducedMotion()) finish(); }
    function prepare() {
      ready = true;
      let prepared = false;
      const afterFonts = () => {
        if (prepared || done || skipRequested) return;
        prepared = true; clearTimeout(fontTimer); fontTimer = 0;
        // 在几乎透明的中间帧预热 SVG 遮罩、字标与模糊效果，避免冷启动时
        // 第一次遇到这些绘制管线就阻塞正在播放的描线动画。
        R.center.style.opacity = ".001";
        renderIntro(R, 1600); R.skip.style.opacity = "0";
        const warmAt = performance.now();
        let warmLast = null, warmStable = 0;
        const warm = now => {
          prepareRaf = 0;
          if (done) return;
          if (skipRequested) { R.center.style.opacity = ""; scheduleFrame(); return; }
          warmStable = warmLast !== null && now - warmLast <= 34 ? warmStable + 1 : 0;
          warmLast = now;
          const elapsed = now - warmAt;
          if ((elapsed >= 100 && warmStable >= 2) || elapsed >= 400) {
            renderIntro(R, 0); R.center.style.opacity = ""; scheduleFrame();
          } else prepareRaf = requestAnimationFrame(warm);
        };
        prepareRaf = requestAnimationFrame(warm);
      };
      if (document.fonts?.status === "loading") {
        // 给已在加载的字体一次短暂准备机会，远程字体慢时仍按时播放。
        fontTimer = setTimeout(afterFonts, 500);
        document.fonts.ready.then(afterFonts, afterFonts);
      } else afterFonts();
    }
    addEventListener("pointerdown", skip, true);
    addEventListener("keydown", skip, true);
    reduceQuery?.addEventListener?.("change", onReduceChange);
    const frame = now => {
      raf = 0;
      if (done) return;
      try {
        if (exitAt === null) {
          // 描线/液体/遮罩按约 60 次/秒更新，避免高刷屏重复栅格化多层 SVG。
          // 退场由 playExit 交给合成线程，之后不再申请动画帧。
          if (t0 === null) t0 = now;
          lastT = now - t0;
          if (!resting) {
            if (lastPaint !== null && now - lastPaint < INTRO_FRAME_MS - .5) { scheduleFrame(); return; }
            lastPaint = now;
            renderIntro(R, Math.min(lastT, REST));
            if (lastT >= REST) { resting = true; revealPage(now); }
          }
          if (resting && pagePaintReady(now) && (skipRequested || lastT >= EXIT_AT)) { startExit(now); return; }
        }
      } catch { finish(); return; }
      scheduleFrame();
    };
    renderIntro(R, 0);
    if (ready) prepare();
    else document.addEventListener("DOMContentLoaded", prepare, { once: true });
    waitTimer = setTimeout(finish, MAX_WAIT);
    safetyTimer = setTimeout(finish, 12000);
  }

  window.MasterLabBrandMotion = {
    rig, mount, rampRate, retrigger, reducedMotion, hoverBoost,
    loaderReset, loaderStage, loaderComplete, offlineMark, breakLink, relink
  };
  try { runSplash(); } catch { document.querySelector(".ml-splash")?.remove(); document.documentElement.classList.remove("ml-splashing", "ml-splash-revealing"); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mount());
  else mount();
  // 页面加载完再预载视频（约 380KB），不和首屏资源抢带宽；在烧瓶图标挂载之后进行。
  // load 事件可能被挂住的外部字体请求拖住，所以首屏解析完 3 秒后无论如何开始预载（重复调用会直接返回）。
  const loadLoaderVideo = () => setTimeout(() => prepareLoaderVideo(), 400);
  if (document.readyState === "complete") loadLoaderVideo();
  else {
    window.addEventListener("load", loadLoaderVideo, { once: true });
    setTimeout(() => prepareLoaderVideo(), 3000);
    // 首屏脚本解析完（安装包里 android-app.js 也已执行）就在开屏期间预载，开屏结束时视频已就绪。
    // 2026-12-09：国内打不开 Google 字体时 load 事件迟迟不来，原来网页要等 3 秒兜底；开屏一结束就点“生成实验”，
    // 视频还没创建，会退回 SVG 动画（华为浏览器等新内核上正是会闪的那种）。
    document.addEventListener("DOMContentLoaded", () => {
      setTimeout(() => prepareLoaderVideo(), window.masterLabAndroid ? 200 : 0);
    }, { once: true });
  }
})();
