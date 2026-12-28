/* 探究水在沸腾前后温度变化的特点（2026-12-22）。
   教材依据：人教版八年级上册第三章第3节 71、72 页：水温接近 90℃ 时开始计时，每隔 0.5min 读一次数，直到沸腾 4～5min 后；
   画温度—时间图像；沸腾前温度不断升高，沸腾后温度保持不变，沸腾过程中不断吸热。温度数据是模拟的，画面里写明。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  const Explore = window.MasterLabExplore;
  if (!kit || !Explore) return;
  const { n2 } = kit.helpers;
  const { part, button } = Reading.ui;
  const STEP = 0.5, AFTER = 4.5; // 每 0.5min 记一次；沸腾后再记 4.5min
  const LOW = 86, SPAN = 18, TOP = 26, UNIT = 18; // 放大的温度计：86～104℃
  // 烧杯里的温度计按 −10～110℃ 画，液柱和放大图读同一个温度
  const range = count => Array.from({ length: count }, (_, index) => index);

  function setup(p1, p2) {
    const boilAt = p1 === 1 ? 3 : 5, point = p2 === 1 ? 100 : 98;
    // 越接近沸点升得越慢一点，读到整摄氏度
    const at = time => time >= boilAt ? point : Math.min(point - 1, Math.round(90 + (point - 90) * (1.2 * (time / boilAt) - 0.2 * (time / boilAt) ** 2)));
    return { boilAt, point, at, count: Math.round((boilAt + AFTER) / STEP) + 1 };
  }
  const timeOf = index => index * STEP;

  function graph({ s, setup: { boilAt } }) {
    const x = time => 48 + time * 40, y = value => 190 - (value - 88) * 12;
    const points = s.data.map((value, index) => [x(timeOf(index)), y(value)]);
    const grid = range(11).map(time => `<path class="rl-grid" d="M${x(time)} 34V190"/><text class="rl-axis-text" x="${x(time)}" y="207" text-anchor="middle">${time}</text>`).join("")
      + range(7).map(index => 88 + index * 2).map(value => `<path class="rl-grid" d="M48 ${y(value)}H448"/><text class="rl-axis-text" x="42" y="${y(value) + 5}" text-anchor="end">${value}</text>`).join("");
    const dots = points.map(([px, py]) => `<path class="rl-plot-dot" d="M${n2(px - 4)} ${n2(py - 4)}l8 8m0 -8l-8 8"/>`).join("");
    const line = s.done ? `<path class="rl-plot" d="M${points.map(([px, py]) => `${n2(px)} ${n2(py)}`).join("L")}"/>` : "";
    const boil = s.solved ? `<path class="rl-plot-mark" d="M${x(boilAt)} 34V190"/><text class="rl-axis-text rl-axis-mark" x="${x(boilAt) + 5}" y="180">开始沸腾</text>` : "";
    return `<svg class="rl-circuit" viewBox="0 0 470 226" role="img" aria-label="水的温度随时间变化的图像，已记录 ${s.data.length} 个点">${grid}<path class="rl-axis" d="M48 24V190H458"/><text class="rl-axis-text" x="8" y="20">温度/℃</text><text class="rl-axis-text" x="462" y="224" text-anchor="end">时间/min</text>${line}${dots}${boil}</svg>`;
  }

  function stage(c) {
    const { s, p1, setup: { point, boilAt } } = c;
    const now = s.data.length ? s.data[s.data.length - 1] : 88;
    const time = timeOf(Math.max(0, s.data.length - 1));
    const burning = s.data.length > 0 && !s.off;
    const boiling = burning && s.data.length > 0 && time >= boilAt;
    const level = p1 === 1 ? 196 : 168;
    const bubbles = !burning ? "" : boiling
      ? [[108, 0], [126, .5], [146, .2], [164, .75], [184, .35], [118, .9], [174, 1.05], [138, .65]].map(([x, delay], index) => `<circle class="rl-bubble is-big" cx="${x}" cy="258" r="5" style="--rise: ${level - 262}px; --at: ${n2(index * 0.37 % 1)}; --size: ${n2(0.6 + 1.5 * (index * 0.37 % 1))}; animation-delay: ${delay}s"/>`).join("")
      : [[116, 0], [140, .8], [168, .4], [186, 1.2]].map(([x, delay], index) => `<circle class="rl-bubble is-small" cx="${x}" cy="258" r="5" style="--rise: ${Math.round((level - 262) * 0.62)}px; --at: ${n2(index * 0.27)}; --size: ${n2(1 - index * 0.22)}; animation-delay: ${delay}s"/>`).join("");
    const scale = range(SPAN + 1).map(index => {
      const value = LOW + index, y = n2(TOP + (SPAN - index) * UNIT), main = value % 10 === 0;
      return `<path class="${main ? "rl-major" : "rl-minor"}" d="M452 ${y}H${main ? 480 : value % 5 === 0 ? 474 : 468}"/>${value % 5 === 0 ? `<text class="rl-scale-text" x="488" y="${n2(y + 7)}">${value}</text>` : ""}`;
    }).join("");
    const bottom = TOP + SPAN * UNIT;
    return `<svg class="rl-meter" viewBox="0 0 560 400" role="img" aria-label="酒精灯加热烧杯里的水，温度计的玻璃泡浸在水中。${s.data.length ? `第 ${time} 分钟，水温 ${now} 摄氏度，${boiling ? "大量气泡上升、变大，到水面破裂" : burning ? "气泡少，上升时变小" : "已停止加热，气泡消失"}` : "还没有加热"}">
        <path class="rl-stand-rod" d="M42 40V384M20 384H262M42 70H152M42 292H232"/>
        <path class="rl-gauze" d="M78 284H222"/>
        ${part("flame", burning ? '<path class="rl-flame" d="M150 292C132 312 132 330 150 332C168 330 168 312 150 292Z"/><path class="rl-flame-core" d="M150 308C143 318 143 328 150 329C157 328 157 318 150 308Z"/>' : "", "g")}
        <path class="rl-burner" d="M144 332H156V342H144ZM126 346Q126 342 132 342H168Q174 342 174 346L182 376Q182 384 174 384H126Q118 384 118 376Z"/>
        <path class="rl-water" d="M92 ${level}H208V270a6 6 0 0 1-6 6H98a6 6 0 0 1-6-6Z"/>
        ${part("bubbles", bubbles, "g")}
        <path class="rl-water-line" d="M92 ${level}H208"/><path class="rl-beaker" d="M82 134H92V270a8 8 0 0 0 8 8H200a8 8 0 0 0 8-8V134H218"/>
        ${part("steam", boiling ? '<path class="rl-steam" d="M112 122q-9-13 0-26t0-26M188 122q-9-13 0-26t0-26"/>' : "", "g")}
        <rect class="rl-tube" x="145" y="52" width="10" height="196" rx="5"/>${part("thread", '<path class="rl-column" d="M150 240V66"/>', "g", `class="rl-rise" data-live-style style="transform-origin: 150px 240px; transform: scaleY(${n2((now + 10) / 120 * 1000) / 1000}); transition-duration: .5s"`)}<circle class="rl-bulb" cx="150" cy="244" r="8"/>
        ${part("clock", `<text class="rl-scale-text" x="250" y="44">${s.data.length ? `${time} min` : "未计时"}</text>`, "g")}
        <text class="rl-caption" x="250" y="70">模拟数据</text>
        <text class="rl-caption" x="396" y="24" text-anchor="end">放大</text>
        <rect class="rl-tube" x="404" y="8" width="50" height="384" rx="16"/><rect class="rl-bore" x="419" y="${TOP}" width="20" height="${SPAN * UNIT}"/>
        ${part("column", `<rect class="rl-red" x="419" y="${TOP}" width="20" height="${SPAN * UNIT}"/>`, "g", `class="rl-rise" data-live-style style="transform-origin: 429px ${bottom}px; transform: scaleY(${n2((now - LOW) / SPAN * 1000) / 1000}); transition-duration: .5s"`)}
        ${scale}<text class="rl-scale-text" x="530" y="20">℃</text>
      </svg>`;
  }

  const lab = {
    id: "waterBoiling", menuTitle: "探究水沸腾前后温度变化", menuMeta: "看气泡 · 记温度 · 画图像", title: "探究水在沸腾前后温度变化的特点", block: "热学",
    textbook: [{ book: "人教版 物理 八年级上册", chapter: "第三章 物态变化", section: "第3节 汽化和液化", pages: [71, 72] }],
    keywords: /沸腾|沸点/,
    require: [/水/, /沸腾|沸点/, /探究|实验|观察|研究|测量/],
    forbid: /如图|为什么|怎样|如何|怎么|什么|哪些|哪个|能否|是否|错误|原因|判断|酒精(?!灯)|食用油|盐水|水银|纸锅|高压锅|蒸发|液化|热量|比热|热值|效率|燃料|吸热本领|吸热能力|熔化|凝固|海波|\d+\s*(?:℃|°C|min|分钟|g|kg|mL|L)/,
    supported: /沸腾|沸点|温度|变化|特点|规律/,
    params: [
      { label: "水的多少", desc: "换水量，比较沸点和加热时间", options: ["水少一些", "水多一些"] },
      { label: "当地大气压", desc: "大气压低，沸点也低", options: ["标准大气压", "比标准大气压低"] }
    ],
    example: "条件，例如“探究水沸腾前后温度变化的特点，水多一些”",
    of: source => [/水(?:量)?(?:较|更)?多|多一些/.test(source) ? 2 : 1, /低于标准大气压|(?:大气压|气压)(?:较|更)?低|比标准大气压低|高原|高山/.test(source) ? 2 : 1],
    ask: (p1, p2) => `探究水在沸腾前后温度变化的特点：${lab.params[0].options[p1 - 1]}，大气压${p2 === 1 ? "为标准大气压" : "比标准大气压低"}，记录温度并画出图像`,
    setup,
    initial: () => ({ data: [], running: false, done: false, mark: null, off: false, cooled: false }),
    act({ s, setup: { boilAt, at, count } }, action) {
      const next = { later: "tick", delay: 850 };
      if (action === "start" && !s.data.length) { s.running = true; s.data = [at(0)]; s.note = { text: "水温到 90℃，开始计时，每隔 0.5min 记一次。看到水沸腾就点“水沸腾了”。" }; return next; }
      if (action === "tick" && s.running) {
        s.data = [...s.data, at(timeOf(s.data.length))];
        if (s.data.length < count) return next;
        s.running = false; s.done = true;
        s.note = s.mark === null ? { tone: "bad", text: "已经沸腾 4.5min，停止记录。你还没有标出从什么时候开始沸腾。" } : { tone: "good", text: "已经沸腾 4.5min，停止记录。图像画好了。" };
        return;
      }
      if (action === "boil") {
        const time = timeOf(s.data.length - 1), again = s.running ? next : undefined;
        if (!s.data.length || s.mark !== null) return again;
        if (time < boilAt) { s.note = { tone: "bad", text: "还没有沸腾：现在气泡少，上升时变小，没有到水面就消失了。" }; return again; }
        s.mark = time;
        s.note = { tone: "good", text: `${time - boilAt > 0.5 ? `第 ${boilAt} min 就开始沸腾了。` : `第 ${time} min，水沸腾了。`}大量气泡上升、变大，到水面破裂。` };
        return again;
      }
      if (action === "lamp" && s.done) {
        s.off = !s.off; s.cooled = true;
        s.note = s.off ? { text: "撤去酒精灯，水很快停止沸腾。" } : { text: "继续加热，水又沸腾了。" };
      }
    },
    leave(s) { if (s.running) Object.assign(s, { data: [], running: false, mark: null, note: null }); },
    waiting: ({ s }) => !s.data.length ? "先点燃酒精灯，记录温度。" : s.running ? "正在记录，看清气泡和温度的变化。" : s.mark === null ? "先点“水沸腾了”，标出沸腾的时刻。" : !s.cooled ? "再撤去酒精灯，看水还会不会继续沸腾。" : "",
    questionTitle: "3. 得出结论：水温怎样变化",
    questions: ({ setup: { boilAt } }) => [
      { key: "before", label: "沸腾前", options: [["up", "不断升高"], ["same", "保持不变"]], answer: "up", hint: `看图像 0～${boilAt} min 这一段，温度怎样变化。` },
      { key: "after", label: "沸腾后", options: [["up", "不断升高"], ["same", "保持不变"]], answer: "same", hint: `看图像第 ${boilAt} min 以后，各点的温度是不是一样。` },
      { key: "heat", label: "沸腾时", options: [["yes", "要继续吸热"], ["no", "不用吸热"]], answer: "yes", hint: "想一想撤去酒精灯以后，水还沸腾吗？" }
    ],
    stage,
    panel(c) {
      const { s } = c, half = Math.ceil(c.setup.count / 2);
      const cells = (from, to) => `<tr><th>时间/min</th>${range(to - from).map(index => `<td>${timeOf(from + index)}</td>`).join("")}</tr><tr><th>温度/℃</th>${range(to - from).map(index => `<td>${s.data[from + index] ?? ""}</td>`).join("")}</tr>`;
      return `${part("heat", `<h4>1. 加热，每隔 0.5min 记录水温</h4><div class="rl-actions">${button("start", s.data.length ? (s.running ? "正在记录…" : "记录完毕") : "点燃酒精灯，开始记录", { primary: !s.data.length, disabled: s.data.length > 0 })}${button("boil", "水沸腾了", { primary: s.running && s.mark === null, disabled: !s.data.length || s.mark !== null })}</div>`)}
        ${Explore.noteBox(s)}
        ${part("record", Explore.step("2. 看记录和图像", s.data.length > 0, `${graph(c)}<div class="rl-table-wrap"><table class="rl-record rl-record-wide">${cells(0, half)}${cells(half, c.setup.count)}</table></div>${s.done ? `<div class="rl-actions rl-submit">${button("lamp", s.off ? "继续加热" : "撤去酒精灯", { primary: !s.cooled })}</div>` : ""}`, "点燃酒精灯以后，这里画出温度图像。"))}`;
    },
    solution: ({ p2, setup: { point } }) => `水在沸腾前，温度不断升高；沸腾后，温度保持不变，这时的温度就是沸点，这次是 ${point}℃。沸腾过程中要不断吸热，撤去酒精灯，沸腾就停止。${p2 === 2 ? "当地大气压比标准大气压低，所以沸点低于 100℃。" : ""}`,
    facts: ({ setup: { point, boilAt } }) => [["沸点", `${point} ℃`], ["开始沸腾", `第 ${boilAt} min`]],
    law: "沸腾后温度保持不变",
    intro: "先加热并记录水温，看清沸腾前后的气泡和温度。",
    how: "每隔 0.5min 读一次水温，再画出图像", howDetail: "从水温接近 90℃ 开始，记到水沸腾 4～5min 后",
    readout: "沸腾前升温，沸腾后不变",
    context: ({ s, p1, p2 }) => `学生在做“探究水在沸腾前后温度变化的特点”，${lab.params[0].options[p1 - 1]}，${lab.params[1].options[p2 - 1]}，温度是模拟数据，已记录 ${s.data.length} 个。`,
    copy: model => ({
      steps: [
        ["装好器材", "酒精灯在石棉网下加热，温度计的玻璃泡浸在水中", "玻璃泡不要碰到容器底和容器壁。注意避免烫伤。"],
        ["记录温度", "水温接近 90℃ 时开始计时，每隔 0.5min 读一次数", "一直记到水沸腾 4～5min 后。"],
        ["画出图像", "横轴是时间，纵轴是温度，描点后连线", "看哪一段在上升，哪一段是水平的。"],
        ["得出结论", model.s.solved ? model.conclusion : "比较沸腾前后温度的变化", "撤去酒精灯试一试，看沸腾要不要继续吸热。"]
      ],
      mentor: "水烧开后换成<strong>更大的火</strong>，水温会超过沸点吗？",
      hint: "小提示：看图像里沸腾以后的那一段是不是<strong>水平</strong>的。",
      challenge: "试试看：换成<strong>水多一些</strong>，沸点变不变？"
    })
  };

  kit.register({ [lab.id]: Explore.define(lab) });
  window.MasterLabBoiling = Object.freeze({ lab });
})();
