(() => {
  "use strict";

  // 人教版生物学必修1《分子与细胞》第62–65页，2019 年审核体系。
  const textbook = [
    {
      book: "人教版 生物学 必修1 分子与细胞",
      edition: "2019 年审核通过",
      chapter: "第4章 细胞的物质输入和输出",
      section: "第1节 被动运输",
      pages: [62, 63, 64, 65],
    },
  ];
  const defaultQuestion =
    "用新鲜紫色洋葱鳞片叶外表皮制成清水临时装片，先用低倍显微镜观察。向盖玻片一侧滴加0.3 g/mL蔗糖溶液，在另一侧用吸水纸引流，重复几次至浸润后观察。再用清水同样引流并观察。比较中央液泡、原生质层位置和细胞大小，并解释质壁分离与复原。";

  const kit = window.MasterLabTemplateKit;
  const { fact, stages } = kit.helpers;
  const questions = {
    compare: "比较中央液泡、原生质层位置和细胞大小，并解释质壁分离与复原。",
    flow: "说明两次引流的目的。",
    layer: "说明原生质层的组成和质壁分离的原因。",
  };
  const failMessage = "请说明洋葱表皮装片、清水基线、蔗糖和清水两次引流观察，以及希望比较或解释的内容。";
  const question = (p1, p2, { ask = "compare" } = {}) => defaultQuestion.replace(questions.compare, questions[ask]);
  const miss = (message) => ({ ok: false, message });
  const patterns = {
    compare:
      /^(?:请)?比较(?:中央)?液泡(?:大小)?[、,，]?原生质层(?:的)?位置和细胞大小[，,]?并(?:解释|说明)质壁分离(?:与|和)复原$/,
    flow: /^(?:请)?(?:说明|解释)?两次引流的目的(?:是什么)?$/,
    layer: /^(?:请)?(?:说明|解释)?原生质层的组成(?:和|与)质壁分离的原因(?:是什么)?$/,
  };
  function splitClauses(text) {
    return text
      .replace(/\s+/g, "")
      .replace(/[，,。；;？?！!：:]+/g, "|")
      .replace(/^\||\|$/g, "")
      .split("|");
  }

  // 所问可以在题首或题尾；中间的所问只用于识别归属，不能据此吞掉后续子问。
  function askAt(parts, start, count) {
    const clause = parts.slice(start, start + count).join("");
    return Object.keys(patterns).find((key) => patterns[key].test(clause));
  }

  function parse(text) {
    const parts = splitClauses(text);
    const source = parts.join("|");
    let ask;
    for (const n of [2, 1]) {
      if (parts.length <= n) continue;
      const end = parts.length - n;
      const tail = askAt(parts, end, n);
      ask = tail || askAt(parts, 0, n);
      if (ask) {
        parts.splice(tail ? end : 0, n);
        break;
      }
    }
    const body = parts.join("");
    if (/临界浓度|失水体积|速率|多长时间|多久/.test(source))
      return miss("只能比较结构变化，不能由示意图计算临界浓度、失水体积、时间或速率。");
    if (!/新鲜紫色洋葱鳞片叶外表皮/.test(body) || /煮|死细胞/.test(body))
      return miss("请选用新鲜紫色洋葱鳞片叶外表皮的活细胞。");
    if (!/(?:0\.30*g\/mL|300(?:\.0+)?g\/L)蔗糖溶液/i.test(body))
      return miss("请明确使用 0.3 g/mL 蔗糖溶液，不能用质量分数直接替代。");
    if (!/清水(?:同样|再次|重复)?引流/.test(body)) return miss("缺少换回清水引流、再观察的操作。");
    if (!ask) return miss("请单独提出结构变化与复原、引流目的或原生质层与分离原因，不附加其他问题。");
    const problem = operationProblem(body);
    return problem ? miss(problem) : { ok: true, p1: 1, p2: 1, fixed: { ask } };
  }

  function operationProblem(rest) {
    const fields = [
      [
        /^(?:(?:先)?用新鲜紫色洋葱鳞片叶外表皮(?:制作|制成)清水临时装片|(?:在)?清水中用新鲜紫色洋葱鳞片叶外表皮(?:制作|制成)临时装片)/,
        "请先制成清水临时装片。",
      ],
      [/^(?:先)?(?:用|在)低倍显微镜(?:下)?观察/, "请先用低倍显微镜观察清水装片。"],
      [
        /^(?:向|在|从)盖玻片(?:的)?一侧(?:滴加|滴入)(?:0\.30*g\/mL|300(?:\.0+)?g\/L)蔗糖溶液/i,
        "核对滴加位置、蔗糖浓度和操作顺序。",
      ],
      [
        /^(?:在)?另一侧(?:用)?吸水纸(?:引流|吸引|吸水)(?:并)?重复几次(?:至|使表皮)浸润后观察/,
        "请在另一侧用吸水纸引流，反复至浸润后观察。",
      ],
      [
        /^(?:再|然后)(?:换回|用|换用)清水(?:同样|再次|重复)?引流(?:并|后)(?:再次)?观察$/,
        "请核对换回清水引流、观察的顺序及是否附加其他条件。",
      ],
    ];
    for (const [re, reason] of fields) {
      if (!re.test(rest)) return reason;
      rest = rest.replace(re, "");
    }
    return "";
  }

  // “观察”“说明”、材料名和现象名都不能单独证明学生在请求这套操作。
  // 先核对具体所问和装片操作的关联，再决定解析失败是否需要留在本地。
  function requestsProtocol(text) {
    const parts = splitClauses(text);
    const source = parts.join("");
    const preparation = /清水(?:临时)?装片|低倍显微镜(?:下)?观察/.test(source);
    const perfusion = /盖玻片(?:的)?一侧滴|吸水纸(?:引流|吸引|吸水)/.test(source);
    const rinse = /(?:换回|换用|再用|改用|然后用)清水(?:同样|再次|重复)?(?:引流|冲洗|滴加)/.test(source);
    const namedTask = parts.some((_, i) => askAt(parts, i, 1) || askAt(parts, i, 2));
    if (namedTask && (preparation || perfusion || rinse)) return true;

    // 即使没有写全操作，明确要求演示分离和复原也要指出缺项。
    const demonstration = parts.some((part) =>
      /^(?:请)?(?:演示|模拟|展示|进行|做)(?:紫色)?(?:洋葱(?:鳞片叶)?(?:外)?表皮(?:细胞)?的?)?质壁分离(?:与|和|及)复原(?:的)?(?:实验|过程)?$/.test(
        part,
      ),
    );
    if (demonstration) return true;

    // 有具体换液操作但漏写所问或仅写了部分结构比较时，保留本地澄清。
    // 同样的操作作为背景、只问其他问题时，仍交由原有路由处理。
    if (!perfusion || !(preparation || rinse)) return false;
    const observation = parts.some((part) =>
      /^(?:请)?(?:比较(?:中央)?液泡(?:大小)?、?原生质层(?:的)?位置和细胞大小|(?:解释|说明)质壁分离(?:与|和)复原)$/.test(
        part,
      ),
    );
    if (observation) return true;
    // 整段文字恰好只有操作，才提示补充所问。额外的独立问题不属于这个分支。
    return rinse && !operationProblem(source);
  }

  function protocolAssessment(text) {
    const parsed = parse(text);
    const requested = parsed.ok || requestsProtocol(text);
    return {
      parsed,
      ownership: parsed.ok ? "complete" : requested ? "confirmed" : "none",
      evidence: { requested, singleExclusiveRequest: !requested, questionSections: [] },
    };
  }

  // 六个步骤名一直显示在预测题旁边，不能写出“失水”“复原”这样的答案。
  const labels = ["制作装片", "清水观察", "蔗糖引流", "蔗糖后观察", "清水引流", "换水后观察"];
  // 图旁给操作，右侧只提示本步要留意的问题。教材解释由学生主动展开。
  const lesson = [
    [
      "选材与铺片",
      "为什么选新鲜外表皮？",
      "用刀片在新鲜紫色洋葱鳞片叶外表皮划一小方框，用镊子撕取表皮。在载玻片上滴一滴清水，将表皮展平，盖上盖玻片。保持细胞活性是观察复原的前提。",
    ],
    [
      "建立自身对照",
      "同一视野中要记住哪些结构？",
      "初始清水基线用于第 4 步比较。紫色主要来自中央液泡中的色素。原生质层包括细胞膜、液泡膜及两者之间的细胞质。",
    ],
    [
      "让溶液流过表皮",
      "怎样让盖玻片下的液体充分更换？",
      "在盖玻片的一侧滴入 0.3 g/mL 蔗糖溶液，另一侧用吸水纸吸引。重复几次，直到表皮浸润在蔗糖溶液中。颜色和流动轨迹仅用于指示换液方向。",
    ],
    [
      "比较三个结构",
      "细胞的内外轮廓变化一样吗？",
      "与初始清水基线比较。原生质层相当于一层半透膜，水分通过渗透作用进出细胞。外液比细胞液浓时，水通过原生质层净流出。原生质层的伸缩性大于细胞壁，二者可逐渐分离。",
    ],
    [
      "更换外液",
      "怎样在不换装片的情况下更换溶液？",
      "改用清水，重复一侧滴加、另一侧用吸水纸引流的操作。让清水充分替换盖玻片下的蔗糖溶液。",
    ],
    [
      "检验能否复原",
      "两次比较的起点有什么不同？",
      "与刚经历蔗糖处理的状态比较。清水中，水通过原生质层净进入液泡。保持活性的细胞逐渐复原，受损或死亡的细胞不一定能复原。",
    ],
  ];
  const instructions = [
    "把新鲜洋葱外表皮在清水中展平，盖上盖玻片。",
    "用低倍镜看清三个结构，记住它们的初始状态。",
    "左侧滴入 0.3 g/mL 蔗糖溶液，右侧用吸水纸引流，重复几次。",
    "用低倍镜观察同一视野，记录蔗糖处理后的变化。",
    "改滴清水，仍从另一侧用吸水纸引流，重复几次。",
    "再次用低倍镜观察，记录换回清水后的变化。",
  ];
  const fields = [
    ["vacuole", "中央液泡", ["变小", "变大", "变化较小"]],
    ["layer", "原生质层", ["始终贴近细胞壁", "与细胞壁分离", "逐渐靠近细胞壁"]],
    ["cell", "细胞大小", ["变化较小", "明显变小", "明显变大"]],
  ];
  const observations = {
    loss: {
      reference: "初始清水中的状态",
      vacuole: ["变小", "水分净流出，液泡中的水减少。"],
      layer: ["与细胞壁分离", "原生质层比细胞壁收缩得多。"],
      cell: ["变化较小", "细胞壁也略有收缩，但伸缩性较小。"],
    },
    recovery: {
      reference: "刚经历蔗糖处理的状态",
      vacuole: ["变大", "水分净进入液泡，液泡逐渐充盈。"],
      layer: ["逐渐靠近细胞壁", "活细胞吸水，原生质层逐渐舒展。"],
      cell: ["变化较小", "细胞壁仅略微舒展，外轮廓改变很小。"],
    },
  };
  function fresh() {
    const blank = () => ({ values: { vacuole: "", layer: "", cell: "" }, mode: "" });
    return { step: -1, focus: "", prediction: "", predicted: false, loss: blank(), recovery: blank() };
  }
  const frame = (progress) => ({ step: Math.min(5, Math.floor(progress * 6)) });
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => {
    const t = clamp01(x);
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  // 这些进度仅编排演示，不代表渗透压、体积、浓度测量或真实速率。
  // 外液前沿先沿装片移动，随后才出现中央液泡与原生质层的变化。
  function phase(step, t) {
    const rinse = step === 4;
    const flow = step === 2 || rinse;
    const pass = 3 * t;
    const turn = Math.min(2, Math.floor(pass));
    const cycle = pass - turn;
    const replaced = (turn + smooth((cycle - 0.27) / 0.73)) / 3;
    const changed = 0.13 * smooth((replaced - 0.62) / 0.38);
    const loss = [0, 0, changed, 0.13 + 0.87 * smooth(t), 1 - changed, 0.87 * (1 - smooth(t))][step];
    return {
      loss,
      sugar: flow ? (rinse ? 1 - replaced : replaced) : Number(step === 3),
      drop: flow && t < 1 ? cycle : -1,
      flow,
      rinse,
      prepare: step === 0 ? t : 1,
      lens: step === 0 ? 0 : step === 1 ? smooth(t) : 1,
    };
  }

  // 细胞壁保持相邻排列。失水时细胞壁较少收缩，内部轮廓从角部逐渐脱离。
  // 同一组细胞各有一条细胞壁、原生质层和液泡轮廓。
  const cells = [
    [-28, 6, 140, 59],
    [114, 4, 165, 60],
    [281, 5, 170, 62],
    [453, 3, 108, 63],
    [-80, 68, 134, 72],
    [56, 67, 149, 72],
    [207, 67, 168, 72],
    [377, 69, 149, 70],
    [-26, 142, 150, 67],
    [126, 141, 167, 66],
    [295, 142, 158, 68],
    [455, 141, 110, 66],
  ];
  function outline(w, h, r, skew) {
    return `M${r} 0 Q${w / 2} ${skew} ${w - r} 0
      Q${w} 0 ${w} ${r} Q${w - skew} ${h / 2} ${w} ${h - r}
      Q${w} ${h} ${w - r} ${h} Q${w / 2} ${h - skew} ${r} ${h}
      Q0 ${h} 0 ${h - r} Q${skew} ${h / 2} 0 ${r} Q0 0 ${r} 0Z`;
  }
  function cellShape(index, loss) {
    const [x, y, w, h] = cells[index];
    const k = clamp01(loss * (1 + (index % 3) * 0.055));
    const wall = 1.1 * k;
    const inside = 2.6 + wall + (13 + (index % 4)) * k;
    const radius = 8 + 12 * k;
    const width = w - 2 * inside,
      height = h - 1.44 * inside;
    const shift = (index % 2 ? 1 : -1) * k * 4;
    return {
      wall: outline(w - wall * 2, h - wall * 2, 9, (index % 3) - 1),
      shell: `translate(${x + wall} ${y + wall})`,
      layer: outline(width, height, radius, ((index % 3) - 1) * 3),
      body: `translate(${inside - wall + shift} ${inside * 0.72 - wall})`,
      vacuole: outline(width - 13, height - 10, Math.min(radius, (height - 10) / 2), index % 2 ? 3 : -2),
      nucleus: `translate(${width - 7} ${height * 0.54})`,
    };
  }
  function microscopy() {
    return cells
      .map(
        (_, i) => `
      <g data-cell="${i}">
        <path class="pl-wall" fill="#fff8fa" stroke="#947386" stroke-width="2.2"/>
        <g data-pl-body>
          <path class="pl-layer" fill="#ffe3ee" stroke="#30767a" stroke-width="2.2"/>
          <g transform="translate(5 5)">
            <path data-vacuole="${i}" class="pl-vacuole" fill="url(#pl-pigment)" stroke="#a23e82" stroke-width="1"/>
            <path data-grain fill="url(#pl-grain)"/>
          </g>
          <g data-nucleus>
            <ellipse rx="4.5" ry="6.5" fill="#974478" stroke="#fff1ee" stroke-width="1.5"/>
            <circle r="1.6" fill="#602852"/>
          </g>
        </g>
      </g>`,
      )
      .join("");
  }
  function diagram() {
    return `
      <svg class="pl-svg" viewBox="0 0 500 334" data-no-formula role="img" aria-label="洋葱表皮临时装片">
        <defs>
          <linearGradient id="pl-glass" x2="0.3" y2="1">
            <stop stop-color="#fff"/><stop offset="1" stop-color="#d2e8f4"/>
          </linearGradient>
          <radialGradient id="pl-pigment" cx="40%" cy="32%" r=".78">
            <stop stop-color="#dd80b3"/><stop offset=".76" stop-color="#c14993"/>
            <stop offset="1" stop-color="#9e3079"/>
          </radialGradient>
          <pattern id="pl-grain" width="25" height="17" patternUnits="userSpaceOnUse">
            <circle cx="4" cy="8" r="1.2" fill="#ffe6fa" opacity=".14"/>
            <circle cx="12" cy="3" r=".9" fill="#7e2657" opacity=".27"/>
            <circle cx="20" cy="14" r="1.4" fill="#6e104f" opacity=".065"/>
          </pattern>
          <pattern id="pl-tissue" width="28" height="16" patternUnits="userSpaceOnUse">
            <rect x=".8" y=".8" width="26.4" height="14.4" rx="3" fill="#cd66a3" stroke="#ac4986"/>
          </pattern>
          <clipPath id="pl-window"><rect x="12" y="135" width="476" height="187" rx="30"/></clipPath>
        </defs>
        <rect width="500" height="334" rx="24" fill="#edf4fc"/>
        <g data-slide>
          <rect x="61" y="50" width="378" height="67" rx="6" fill="#adc4d6" opacity=".4"/>
          <rect x="61" y="45" width="378" height="67" rx="5" fill="url(#pl-glass)" stroke="#799cbf" stroke-width="1.6"/>
          <path d="M75 48H180L128 108H78Z" fill="#fff" opacity=".48"/>
          <ellipse data-puddle cx="250" cy="79" rx="69" ry="24" fill="#96dafa" stroke="#4ba2da"/>
          <g data-specimen>
            <path d="M195 57 L298 58 L305 95 L202 101 Z" fill="url(#pl-tissue)"/>
          </g>
          <g data-cover>
            <rect x="144" y="42" width="212" height="72" rx="2" fill="#68cdf9" fill-opacity=".2"/>
            <rect data-liquid x="144" y="42" height="72" fill="#edb057" opacity=".45"/>
            <rect x="144" y="42" width="212" height="72" rx="2" fill="none" stroke="#5a86ae" stroke-width="2"/>
            <path d="M148 47H351M148 49V108" stroke="#fff" stroke-width="3" fill="none"/>
          </g>
          <g data-flow>
            <g data-pipette>
              <path d="M42 0H101Q109 0 109 10Q109 20 101 20H42Z" fill="url(#pl-glass)" stroke="#5f84ae" stroke-width="1.6"/>
              <path data-dose d="M78 4H104V16H78ZM106 7H135V13H106Z" fill="#5db2ec"/>
              <path d="M109 6L138 9V11L109 14Z" stroke="#5f84ae" stroke-width="1.5" fill="none"/>
              <rect x="4" y="-4" width="52" height="28" rx="14" fill="#3c69a7"/>
              <path d="M14 3H39" stroke="#8eb1e6" stroke-width="3" stroke-linecap="round"/>
            </g>
            <path data-drop d="M0 -11 Q14 7 0 8 Q-14 7 0 -11" stroke="#416492" stroke-width="1"/>
            <g data-paper>
              <path d="M358 54H462L470 61V101H358Z" fill="#fff" stroke="#97acc3" stroke-width="1.6"/>
              <rect data-wick x="359" y="55" height="45" opacity=".64"/>
              <path d="M386 65H450M386 76H450M386 87H450" stroke="#a0b6cb" stroke-dasharray="3 4" stroke-width="2"/>
              <text x="411" y="40" text-anchor="middle">吸水纸</text>
            </g>
            <g data-stream stroke-width="3" fill="none" stroke-linecap="round">
              <path d="M144 73H351 M144 86H351" stroke-dasharray="9 12"/>
              <path d="M324 62L343 79L324 96"/>
            </g>
          </g>
          <text data-fluid x="247" y="28" text-anchor="middle"></text>
          <g data-cover-label text-anchor="middle">
            <text x="109" y="167">载玻片</text>
            <text x="246" y="167">盖玻片</text>
            <text x="391" y="167">洋葱外表皮</text>
            <path d="M109 104V146 M246 113V146 M293 89L391 135V146" fill="none" stroke="#5c789f" stroke-width="1.6"/>
            <g fill="#425d88">
              <circle cx="109" cy="104" r="3"/><circle cx="246" cy="113" r="3"/><circle cx="293" cy="89" r="3"/>
            </g>
          </g>
        </g>
        <g data-lens>
          <path d="M181 115L84 136 M318 115L416 136" stroke="#6888ae" stroke-dasharray="4 4" fill="none"/>
          <g clip-path="url(#pl-window)">
            <rect x="12" y="135" width="476" height="187" fill="#f5dce9"/>
            <g transform="translate(0,126)">${microscopy()}</g>
          </g>
          <rect x="12" y="135" width="476" height="187" rx="30" fill="none" stroke="#fff" stroke-width="5"/>
        </g>
      </svg>`;
  }
  function drawCells(image, loss) {
    image.querySelectorAll("[data-cell]").forEach((node, i) => {
      const shape = cellShape(i, loss);
      node.setAttribute("transform", shape.shell);
      node.querySelector(".pl-wall").setAttribute("d", shape.wall);
      node.querySelector("[data-pl-body]").setAttribute("transform", shape.body);
      node.querySelector(".pl-layer").setAttribute("d", shape.layer);
      node.querySelector("[data-vacuole]").setAttribute("d", shape.vacuole);
      node.querySelector("[data-grain]").setAttribute("d", shape.vacuole);
      node.querySelector("[data-nucleus]").setAttribute("transform", shape.nucleus);
    });
  }
  function paint(image, step, t) {
    const state = phase(step, t);
    const { flow, prepare, drop, rinse, loss, sugar, lens } = state;
    const get = (key) => image.querySelector("[data-" + key + "]");
    const attr = (key, name, value) => get(key).setAttribute(name, value);
    const show = (key, enabled) => attr(key, "visibility", enabled ? "visible" : "hidden");
    const squeeze = flow ? drop : prepare * 3;
    const dripping = (flow && drop >= 0) || (step === 0 && prepare < 0.33);
    const nozzle = flow ? 136 : 250;
    const color = step === 2 ? "#dd9326" : "#399cdf";
    attr("slide", "transform", `translate(0 ${85 * (1 - lens)})`);
    attr("lens", "opacity", lens);
    show("cover-label", step === 0 && prepare > 0.94);
    attr("puddle", "rx", 69 * smooth((prepare - 0.23) / 0.15));
    attr("specimen", "transform", `translate(0 ${-66 * (1 - smooth((prepare - 0.38) / 0.29))})`);
    attr("specimen", "opacity", smooth((prepare - 0.36) / 0.14));
    attr("cover", "opacity", smooth((prepare - 0.65) / 0.14));
    attr("cover", "transform", `rotate(${-16 * (1 - smooth((prepare - 0.68) / 0.32))} 144 114)`);
    attr("liquid", "width", 212 * sugar);
    attr("liquid", "x", rinse ? 356 - 212 * sugar : 144);
    show("flow", flow || dripping);
    show("paper", flow);
    show("stream", flow && (drop > 0.23 || t === 1));
    show("fluid", !dripping || flow);
    show("drop", dripping && squeeze < (flow ? 0.32 : 0.77));
    show("pipette", flow || dripping);
    attr("pipette", "transform", `translate(${nozzle - 138} 21) rotate(${flow ? 6 : 28} 138 10)`);
    attr("dose", "fill", color);
    attr("drop", "fill", color);
    const fall = clamp01(squeeze / (flow ? 0.32 : 0.77));
    attr("drop", "transform", `translate(${nozzle} ${33 + fall * fall * 42}) scale(${0.6 + fall * 0.35})`);
    attr("wick", "width", 95 * (rinse ? 1 - sugar : sugar));
    attr("wick", "fill", rinse ? "#f6c268" : "#84cdff");
    attr("stream", "stroke", rinse ? "#1472bb" : "#a2580a");
    attr("stream", "stroke-dashoffset", -drop * 96);
    const fluid = step === 2 || step === 3 ? "0.3 g/mL 蔗糖溶液" : "清水";
    if (get("fluid").textContent !== fluid) get("fluid").textContent = fluid;
    if (image.loss !== loss) {
      image.loss = loss;
      drawCells(image, loss);
    }
    image.dataset.loss = loss.toFixed(4);
    image.dataset.solution = sugar.toFixed(4);
    image.dataset.progress = t.toFixed(4);
  }
  // 每个视野只持有一个可取消的演示。顺行时从当前帧衔接，回看和跨步直接定位。
  const durations = [2600, 800, 3700, 3000, 3700, 3000];
  function animate(box, step, previous, replay = false) {
    const lock = (pending) => {
      if (![3, 5].includes(step)) return;
      if (pending) detachMenu(box);
      box.querySelectorAll(".pl-actions button,select[data-bio-record]").forEach((control) => {
        control.disabled = pending;
      });
    };
    const image = box.querySelector("[data-pl-image]");
    const win = box.ownerDocument.defaultView;
    const reduced = win.matchMedia("(prefers-reduced-motion: reduce)");
    const interrupted = image.dataset.progress !== undefined && Number(image.dataset.progress) < 1;
    if (image.raf) win.cancelAnimationFrame(image.raf);
    image.raf = 0;
    image.querySelector("svg").setAttribute("aria-label", labels[step] + "，洋葱表皮装片和低倍镜视野示意");
    const reset = previous === -1 && image.dataset.progress !== undefined;
    if (reduced.matches || (!replay && (reset || step !== previous + 1 || interrupted))) {
      paint(image, step, 1);
      lock(false);
      return;
    }
    let last,
      elapsed = 0;
    function tick(now) {
      if (!box.isConnected) return;
      const generating = box.ownerDocument.querySelector("#generationOverlay.show");
      // 手机返回改题后旧装片仍在页面里：离开即停，再进来时直接画好当前步。
      if (!generating && (!state.hasGenerated || activeGenericId() !== "plantPlasmolysis")) {
        image.raf = 0;
        if (box.session) box.session.data.step = -1;
        return;
      }
      // 首次制片从生成遮罩退出后开始。切到后台的时间不记入演示。
      if (!box.ownerDocument.hidden && !generating) {
        if (last !== undefined) elapsed += Math.min(80, now - last);
      }
      last = now;
      const t = reduced.matches ? 1 : clamp01(elapsed / durations[step]);
      paint(image, step, t);
      if (t === 1) lock(false);
      image.raf = t < 1 ? win.requestAnimationFrame(tick) : 0;
    }
    lock(true);
    paint(image, step, 0);
    image.raf = win.requestAnimationFrame(tick);
  }
  function visual() {
    const buttons = labels
      .map(
        (name, i) => `
      <button type="button" class="pl-step" data-experiment-step="${i}">${i + 1} ${name}</button>`,
      )
      .join("");
    return `
      <section class="pl-lab" aria-label="同一装片的六步观察">
        <nav aria-label="观察步骤">${buttons}</nav>
        <p class="pl-instruction" data-pl-instruction></p>
        <div class="pl-pair">
          <figure>
            <div data-pl-image>${diagram()}</div>
            <figcaption>
              <span data-pl-caption></span>
              <button type="button" data-replay>重看本步</button>
              <button type="button" data-experiment-reset>重置</button>
            </figcaption>
          </figure>
          <div class="pl-side">
            <div data-pl-task></div>
            <details data-pl-details>
              <summary>操作与原理 · 教材依据</summary>
              <p data-pl-note></p>
              <p class="pl-source">人教版《分子与细胞》必修 1，第四章第一节，第 64–65 页。图中颜色辅助区分外液，演示时长不表示实测速率。</p>
            </details>
          </div>
        </div>
      </section>`;
  }
  function prediction(s) {
    const options = ["净失水", "净吸水"]
      .map(
        (value) => `
      <label>
        <input type="radio" name="bio-prediction" data-bio-prediction
          value="${value}" ${s.prediction === value ? "checked" : ""}>${value}
      </label>`,
      )
      .join("");
    return `
      <fieldset class="pl-prediction">
        <legend>先预测</legend>
        <p>外液比细胞液浓时，水分怎样进出活细胞？</p>
        <div>${options}</div>
        <button type="button" class="pl-primary" data-check-prediction>核对预测</button>
        <p role="status" data-forecast></p>
      </fieldset>`;
  }
  const structures = [
    ["wall", "细胞壁"],
    ["layer", "原生质层"],
    ["vacuole", "中央液泡"],
  ];
  function legend() {
    return `<div class="pl-legend" aria-label="突出显示结构">${structures
      .map(([id, name]) => `<button type="button" data-bio-focus="${id}"><i></i>${name}</button>`)
      .join("")}</div>`;
  }
  function focusPart(box, s) {
    box.querySelector("[data-pl-image]").dataset.highlight = s.focus;
    box
      .querySelectorAll("[data-bio-focus]")
      .forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.bioFocus === s.focus)));
  }
  function activity(s, phase) {
    if (s.step === 0) return prediction(s);
    if (s.step === 1) return legend();
    if (!phase)
      return `
      <div class="pl-flow-key">
        <span>滴加${s.step === 2 ? "蔗糖溶液" : "清水"}</span>
        <span aria-hidden="true">→</span>
        <span>吸水纸引流</span>
      </div>`;
    return `
      <section aria-label="本步观察记录">
        <p data-record-reference>与${observations[phase].reference}比较</p>
        <div data-pl-fields></div>
        <div class="pl-actions">
          <button type="button" class="pl-primary" data-bio-check>核对本步</button>
          <button type="button" data-reference>参考答案</button>
          <button type="button" data-retry>重试</button>
        </div>
        <p role="status" data-bio-feedback></p>
      </section>`;
  }

  // menu-select 的注册表会保留每个实例。整个模板仅创建三个下拉框，
  // 离开观察步骤时关菜单、清值并移出，下一次挂载从本次作答中恢复。
  let slots;
  function detachMenu(box) {
    if (!slots || !box.contains(slots)) return;
    const open = window.MasterLabMenuSelect?.open;
    if (open && slots.contains(open.select)) open.close();
  }
  function detachFields(box) {
    if (!slots || !box.contains(slots)) return;
    detachMenu(box);
    slots.remove();
    slots.querySelectorAll("select").forEach((el) => {
      el.value = "";
    });
    slots.querySelectorAll("[data-verdict]").forEach((el) => el.replaceChildren());
  }
  function mountFields(box, phase, record) {
    if (!slots) {
      slots = box.ownerDocument.createElement("div");
      slots.className = "pl-records";
      slots.innerHTML = fields
        .map(
          ([key, name, choices]) => `
        <div class="pl-field">
          <div class="pl-record">
            <label for="pl-${key}">${name}</label>
            <select data-menu-select id="pl-${key}" data-bio-record="${key}" aria-describedby="pl-result-${key}">
              <option value="">请选择</option>
              ${choices.map((v) => `<option>${v}</option>`).join("")}
            </select>
          </div>
          <p id="pl-result-${key}" data-verdict="${key}"></p>
        </div>`,
        )
        .join("");
    }
    box.querySelector("[data-pl-fields]").append(slots);
    slots.querySelectorAll("select").forEach((el) => {
      el.dataset.recordPhase = phase;
      el.disabled = false;
      if (!el.dataset.menuSelectReady) window.MasterLabMenuSelect?.enhance(el);
      el.value = record.values[el.dataset.bioRecord];
    });
  }
  function feedback(box, s, phase) {
    if (s.step === 0) {
      const message = !s.prediction
        ? "请先选择水分进出的方向。"
        : (s.prediction === "净失水" ? "预测正确。" : "再想一想。") + "外液更浓，水分通过原生质层净流出，细胞净失水。";
      box.querySelector("[data-forecast]").textContent = s.predicted ? message : "";
      return;
    }
    if (!phase) return;
    const { values, mode } = s[phase];
    const reference = mode === "reference";
    const missing = [];
    let errors = 0;
    for (const [key, label] of fields) {
      const result = box.querySelector('[data-verdict="' + key + '"]');
      const [correct, reason] = observations[phase][key];
      const value = values[key];
      const status = !mode ? "" : reference ? "answer" : !value ? "missing" : value === correct ? "correct" : "wrong";
      const name = { answer: "参考", correct: "正确", wrong: "不正确", missing: "漏填" + label };
      result.dataset.outcome = status;
      result.textContent = mode ? name[status] + " · " + correct + "。" + reason : "";
      if (!value) missing.push(label);
      else if (value !== correct) errors++;
    }
    const summary = box.querySelector("[data-bio-feedback]");
    summary.textContent = !mode
      ? ""
      : reference
        ? "参考答案仅供比较，未更改你的记录。"
        : missing.length
          ? "请填写" + missing.join("、") + "。"
          : errors
            ? "有 " + errors + " 项与教材预期不同。"
            : "本步记录与教材预期一致。";
  }
  function renderFrame(root, m, progress) {
    const box = root.querySelector(".pl-lab");
    if (!box) return;
    const key = state.extraFixed.plantPlasmolysis;
    const step = frame(progress).step;
    if (!box.session) {
      // 由共享框架替换实验卡时，也不能让已打开的菜单或绘制任务留在旧装片上。
      const cleanup = new MutationObserver(() => {
        if (root.contains(box)) return;
        cleanup.disconnect();
        detachFields(box);
        const image = box.querySelector("[data-pl-image]");
        if (image?.raf) box.ownerDocument.defaultView.cancelAnimationFrame(image.raf);
      });
      cleanup.observe(root, { childList: true });
    }
    if (!box.session || box.session.key !== key) box.session = { key, data: fresh() };
    const s = box.session.data;
    if (s.step === step) return;
    const previous = s.step;
    detachFields(box);
    s.step = step;
    const phase = step === 3 ? "loss" : step === 5 ? "recovery" : "";
    box.dataset.stage = step;
    box
      .querySelectorAll("[data-experiment-step]")
      .forEach((btn, i) => btn.setAttribute("aria-current", i === step ? "step" : "false"));
    box.querySelector("[data-pl-instruction]").textContent = instructions[step];
    box.querySelector("[data-pl-caption]").textContent = step === 0 ? "临时装片 · 示意" : "低倍视野 · 示意";
    box.querySelector("[data-pl-note]").textContent = lesson[step][2];
    box.querySelector("[data-pl-details]").open = false;
    box.querySelector("[data-pl-task]").innerHTML = activity(s, phase);
    if (phase) mountFields(box, phase, s[phase]);
    focusPart(box, s);
    feedback(box, s, phase);
    animate(box, step, previous);
    box.onchange = ({ target }) => {
      if (target.hasAttribute("data-bio-prediction")) {
        s.prediction = target.value;
        s.predicted = false;
      } else if (phase && target.dataset.bioRecord) {
        s[phase].values[target.dataset.bioRecord] = target.value;
        s[phase].mode = "";
      } else return;
      feedback(box, s, phase);
    };
    box.onclick = (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-replay")) animate(box, step, step, true);
      if (button.dataset.bioFocus) {
        s.focus = s.focus === button.dataset.bioFocus ? "" : button.dataset.bioFocus;
        focusPart(box, s);
      }
      if (button.hasAttribute("data-check-prediction")) {
        s.predicted = true;
        feedback(box, s, phase);
      }
      if (!phase) return;
      if (button.hasAttribute("data-bio-check")) s[phase].mode = "check";
      else if (button.hasAttribute("data-reference")) s[phase].mode = "reference";
      else if (button.hasAttribute("data-retry")) {
        s[phase] = fresh()[phase];
        slots.querySelectorAll("select").forEach((el) => {
          el.value = "";
        });
        slots
          .querySelector(".menu-select-trigger:not(:disabled), select:not(.menu-select-native)")
          ?.focus({ preventScroll: true });
      } else return;
      feedback(box, s, phase);
    };
  }
  const answers = {
    compare:
      "蔗糖处理后液泡变小，原生质层与细胞壁分离。换回清水后液泡变大，原生质层重新靠近细胞壁。细胞大小变化均较小。",
    flow: "一侧滴加，另一侧用吸水纸吸引，使液体流过表皮。先以蔗糖溶液替换清水，再以清水替换蔗糖溶液，对照失水和吸水。",
    layer: "细胞膜、液泡膜和两者之间的细胞质组成原生质层。细胞失水时，原生质层的收缩程度大于细胞壁，二者分离。",
  };
  function model(p1, p2, { ask = "compare" } = {}) {
    return {
      level: "senior",
      metrics: [1, 2, 6],
      metricUnit: "",
      facts: [
        fact("观察材料", "紫色洋葱鳞片叶外表皮"),
        fact("换液", "清水 → 蔗糖溶液 → 清水"),
        fact("比较", "与上一次观察对照"),
      ],
      formula: "净失水 → 质壁分离　净吸水 → 复原",
      formulaDetail: "蔗糖溶液比细胞液浓时，水分净流出。原生质层比细胞壁伸缩性大。换回清水，保持活性的细胞可重新吸水。",
      conclusion: answers[ask],
      readout: "同一张装片 · 两次换液 · 三次观察",
      badge: "植物细胞的吸水和失水",
      contextParameters: question(p1, p2, { ask }) + "只作定性预测。未提供实测记录，不能推算真实速率。",
    };
  }
  kit.register({
    plantPlasmolysis: {
      id: "plantPlasmolysis",
      subject: "生物",
      level: "senior",
      block: "植物生理",
      stage: "被动运输",
      title: "质壁分离与复原",
      menuTitle: "质壁分离与复原",
      menuMeta: "同一装片 · 六步观察",
      textbook,
      defaults: [1, 1],
      resetToQuestion: true,
      localOnly: true,
      protocolAssessment,
      protocolSteps: 6,
      protocolFrame: frame,
      keywords: /质壁分离|原生质层|两次引流/,
      failMessage,
      params: ["同一装片", "固定流程"].map((label) => ({
        label,
        desc: "同一批活细胞",
        min: 1,
        max: 1,
        value: 1,
        step: 1,
        unit: "",
      })),
      parameter: (p) => ({ ...p, locked: true, lockText: "教材固定设置" }),
      strict: {
        originalText: true,
        sameConditions: true,
        intent: { require: [/质壁分离|原生质层|两次引流/] },
        caps: [
          [1, 1],
          [1, 1],
        ],
        fixedDefaults: { ask: "compare" },
        values: parse,
        checkFixed: (f, p1, p2) => (p1 === 1 && p2 === 1 && Object.hasOwn(answers, f.ask) ? "" : failMessage),
        used: () => [
          { cls: "density", value: 300 },
          { cls: "mass", value: 0.3 },
        ],
        asks: { supported: /比较|解释|位置|大小|复原|变化|引流|目的|组成|原因|分离/ },
      },
      model,
      question,
      visual,
      renderFrame,
      formatMetric: String,
      recognition: (m) => m.readout,
      given: () => "同一张洋葱表皮装片，0.3 g/mL 蔗糖溶液和清水",
      // 只给 AI 导师看，不在页面上显示，所以可以写明是失水还是复原阶段
      stepContext: (p) => {
        const step = frame(p).step;
        return [labels[step], ...lesson[step], { 3: "失水观察", 5: "复原观察" }[step]].filter(Boolean).join("。");
      },
      copy: (m) => ({
        steps: lesson,
        hint: "关注液泡的边缘与细胞壁之间的距离。",
        mentor: "你是用哪一次观察作比较的？",
        challenge: "两次换液后，分别应和哪次观察比较？",
        sceneTip: "低倍镜下观察同一组细胞。",
        generationStages: stages("检查装片与溶液", "核对引流顺序", "准备六步观察"),
      }),
    },
  });
})();
