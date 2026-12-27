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

  const labels = ["制作装片", "清水观察", "蔗糖引流", "失水观察", "清水引流", "复原观察"];
  const fresh = () => ({
    step: 0,
    focus: "layer",
    prediction: "",
    checked: false,
    records: { loss: { vacuole: "", layer: "", cell: "" }, recovery: { vacuole: "", layer: "", cell: "" } },
  });
  const lesson = [
    [
      "用同一张装片作前后对照",
      "选新鲜紫色洋葱鳞片叶外表皮，在清水中展平，盖上盖玻片制成临时装片。先预测，再沿同一操作顺序观察。",
      "材料：紫色洋葱鳞片叶、显微镜、刀片、镊子、滴管、载玻片、盖玻片、吸水纸、0.3 g/mL蔗糖溶液和清水。",
    ],
    [
      "先看清水中的基线",
      "用低倍显微镜观察中央液泡的大小、原生质层的位置和细胞大小。蔗糖处理后的变化与这一次初始清水观察比较；换回清水的复原记录则与刚经历蔗糖处理的状态比较。",
      "原生质层包括细胞膜、液泡膜及其间的细胞质，不等于单独的细胞膜。",
    ],
    [
      "在两侧配合完成引流",
      "从盖玻片的一侧滴入0.3 g/mL蔗糖溶液，在另一侧用吸水纸引流，重复几次，使表皮浸润在蔗糖溶液中。",
      "画面代表重复引流的操作方向，不给“一滴就完成换液”的定量结论。",
    ],
    [
      "观察失水后的三个方面",
      "与清水基线比较：中央液泡是否变小？原生质层与细胞壁的位置关系怎样？细胞大小变化是否同样明显？先填写练习记录。",
      "细胞壁也可有一定程度的收缩，但原生质层的伸缩性更大。绘图比例不代表真实测量值。",
    ],
    [
      "换成清水，再次引流",
      "在盖玻片一侧滴入清水，在另一侧用吸水纸引流，重复几次，使同一张装片的表皮重新浸润在清水中。",
      "复原以活细胞仍具有正常结构和功能为条件；若细胞已经死亡，不能据此预言会复原。",
    ],
    [
      "比较并解释复原",
      "再次用低倍显微镜观察，与刚经历蔗糖处理的状态比较：液泡变大，原生质层逐渐靠近细胞壁。图示可恢复到初始清水附近，但本组记录的比较对象是复原之前。完成第二组练习记录，再核对教材预期。",
      "水经原生质层进出液泡；外液比细胞液浓时净失水，换回清水后可净吸水。没有指定细胞液浓度，不反推临界浓度或真实速率。",
    ],
  ];
  function view(s) {
    function cell(x, y, step, i) {
      const lost = step === 3 || step === 4,
        wall = lost ? 1.2 : 0,
        inset = lost ? 25 + (i % 2) * 2 : 6;
      const w = 180,
        h = 98,
        highlight = s.focus === "layer" ? "#74519c" : "#9675b0",
        vw = w - 2 * inset - 13,
        vh = h - 2 * inset - 8;
      return `
        <g data-cell="${i}" data-condition="${lost ? "separated" : "near-wall"}">
          <rect x="${x + wall}" y="${y + wall}"
            width="${w - 2 * wall}" height="${h - 2 * wall}" rx="23"
            fill="#ece3f2" stroke="${s.focus === "wall" ? "#77568c" : "#c3b1d1"}"
            stroke-width="${s.focus === "wall" ? 2.8 : 1.8}"/>
          <rect data-layer="${i}" x="${x + inset}" y="${y + inset}"
            width="${w - 2 * inset}" height="${h - 2 * inset}" rx="${lost ? 19 : 20}"
            fill="#c9abd8" stroke="${highlight}"
            stroke-width="${s.focus === "layer" ? 2.3 : 1.3}"/>
          <rect data-vacuole="${i}" x="${x + inset + 7}" y="${y + inset + 4}"
            width="${vw}" height="${vh}" rx="16"
            fill="${s.focus === "vacuole" ? "#934da5" : "#a669b3"}"/>
          <ellipse cx="${x + inset + 12}" cy="${y + h - inset - 11}" rx="6" ry="4"
            fill="#e5d8eb" stroke="#9876ad"
            stroke-width="1"/>
        </g>`;
    }

    function treatment(drip) {
      if (!drip) {
        return `
          <text x="200" y="106" text-anchor="middle"
            style="font-size:14px;fill:#7f7395" class="pl-label">低倍显微镜观察 · 结构示意</text>`;
      }
      return `
        <path d="M70 0 C65 8 59 13 59 18 A11 11 0 0 0 81 18 C81 12 74 6 70 0Z"
          fill="${s.step === 2 ? "#967bba" : "#80bfea"}"/>
        <path d="M94 52 L122 52 M276 52 L306 52" stroke="#6d99c6"
          stroke-width="2"
          marker-end="url(#water-arrow)"/>
        <path d="M313 10 L330 10 L355 77 L338 77Z"
          fill="#f4ebd8" stroke="#cbbb98"/>
        <text x="78" y="104" text-anchor="middle"
          style="font-size:14px" class="pl-label">${s.step === 2 ? "蔗糖溶液" : "清水"}</text>
        <text x="335" y="104" text-anchor="middle"
          style="font-size:14px" class="pl-label">吸水纸</text>`;
    }

    function svg() {
      const drip = s.step === 2 || s.step === 4;
      const lost = s.step === 3 || s.step === 4;
      const solution = s.step === 2 || s.step === 3 ? "0.3 g/mL蔗糖溶液" : "清水";
      const cells = [
        [13, 120],
        [207, 120],
        [13, 224],
        [207, 224],
      ]
        .map(([x, y], i) => cell(x, y, s.step, i))
        .join("");
      const controls = [
        ["wall", "细胞壁"],
        ["layer", "原生质层"],
        ["vacuole", "中央液泡"],
      ]
        .map(
          ([key, text]) =>
            `<button type="button" data-bio-focus="${key}" aria-pressed="${s.focus === key}">${text}</button>`,
        )
        .join("");
      return `
        <div class="pl-legend">
          <span><i style="background:#baa7c9"></i>细胞壁</span>
          <span><i style="background:#c9abd8"></i>原生质层</span>
          <span><i style="background:#9d60ae"></i>中央液泡</span>
        </div>
        <div class="pl-bio-view">
          <svg class="pl-svg" viewBox="0 0 400 330" role="img"
            aria-label="洋葱外表皮细胞${lost ? "质壁分离" : "贴近细胞壁"}的教学示意">
            <defs>
              <marker id="water-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                <path d="M0,0 L6,3 L0,6" fill="#4287c9" />
              </marker>
            </defs>
            <rect x="65" y="24" width="270" height="57" rx="5"
              fill="#eaf3fc" stroke="#b7cce3"/>
            <rect x="135" y="31" width="130" height="40"
              fill="#e3d7f1" stroke="#a3b7d4"/>
            <text x="200" y="57" text-anchor="middle"
              style="font-size:14px" class="pl-label">同一张临时装片</text>
            ${treatment(drip)}
            ${cells}
          </svg>
        </div>
        <div class="pl-status">
          <span>当前处理：<strong>${solution}</strong></span>
          <span>细胞状态为教学示意</span>
        </div>
        <div class="pl-bio-toolbar" aria-label="查看结构">${controls}</div>`;
    }

    const options = {
      vacuole: ["变小", "变大", "变化较小"],
      layer: ["贴近细胞壁", "与细胞壁分离", "逐渐靠近细胞壁"],
      cell: ["变化较小", "明显变小", "明显变大"],
    };
    function activity() {
      const phase = s.step >= 5 ? "recovery" : "loss",
        enabled = s.step === 3 || s.step === 5;
      const fields = [
        ["vacuole", "中央液泡"],
        ["layer", "原生质层位置"],
        ["cell", "细胞大小"],
      ]
        .map(([key, label]) => {
          const choices = options[key]
            .map((v) => `<option ${s.records[phase][key] === v ? "selected" : ""}>${v}</option>`)
            .join("");
          return `
          <label class="pl-record">${label}
            <select data-bio-record="${key}" data-record-phase="${phase}" ${enabled ? "" : "disabled"}
              aria-label="${phase === "loss" ? "蔗糖" : "清水"}处理后的${label}">
              <option value="">${enabled ? "请选择" : "到观察步骤填写"}</option>
              ${choices}
            </select>
          </label>`;
        })
        .join("");
      const predictions = ["净失水", "净吸水"]
        .map(
          (v) => `
        <label>
          <input type="radio" name="bio-prediction" data-bio-prediction
            value="${v}" ${s.prediction === v ? "checked" : ""}>${v}
        </label>`,
        )
        .join("");
      const check =
        s.step === 5
          ? `
        <button type="button" data-bio-check style="margin-top:13px">比较练习记录与教材预期</button>
        <div data-bio-feedback role="status">${s.checked ? feedback() : ""}</div>`
          : "";
      const reference = phase === "loss" ? "初始清水中的状态" : "刚经历蔗糖处理、尚未复原的状态";
      return `
        <div class="pl-prediction">
          <h3>先预测</h3>
          <p>外界溶液比细胞液相对浓时，活细胞主要会：</p>
          ${predictions}
        </div>
        <div class="pl-observation">
          <h3>${phase === "loss" ? "蔗糖处理后" : "换回清水后"} · 我的练习记录</h3>
          <p class="pl-small" data-record-reference>比较对象：${reference}。</p>
          <p class="pl-small">根据上方示意自主填写，不是实测数据。切步保留，重置或刷新清空。</p>
          <div class="pl-records">${fields}</div>
        </div>
        ${check}`;
    }
    function feedback() {
      const complete = Object.values(s.records).every((r) => Object.values(r).every(Boolean));
      if (!complete)
        return '<p class="pl-feedback">请在第4步和第6步分别填写三个观察项，再比较。当前不会替你填入结果。</p>';
      const expected = {
        loss: { vacuole: "变小", layer: "与细胞壁分离", cell: "变化较小" },
        recovery: { vacuole: "变大", layer: "逐渐靠近细胞壁", cell: "变化较小" },
      };
      const ok = Object.entries(expected).every(([p, r]) => Object.entries(r).every(([k, v]) => s.records[p][k] === v));
      const prediction =
        s.prediction === "净失水"
          ? "原先的“净失水”预测得到解释。"
          : s.prediction
            ? "请重新比较外液与细胞液的相对浓度。"
            : "还可补做前面的预测。";
      return `
        <div class="pl-feedback">
          ${ok ? "你的练习记录与教材预期一致。" : "部分记录与教材预期不同，请回看同一张装片。"}<br>
          教材预期：相对初始清水状态，蔗糖处理后液泡变小、原生质层与细胞壁分离；相对刚经历蔗糖处理的状态，换回清水后液泡变大、原生质层逐渐靠近细胞壁。
          细胞大小变化相对较小。${prediction}
        </div>`;
    }

    return { svg, activity, feedback };
  }
  const frame = (progress) => ({ step: Math.min(5, Math.floor(progress * 6)) });
  function visual() {
    const buttons = labels
      .map((name, i) => `<button type="button" data-experiment-step="${i}">${i + 1} ${name}</button>`)
      .join("");
    return `
      <section class="pl-lab" aria-label="同一装片的六步观察">
        <nav aria-label="观察步骤">${buttons}</nav>
        <button type="button" data-experiment-reset>重置观察与记录</button>
        <div class="pl-pair">
          <div data-pl-image></div>
          <div>
            <strong data-pl-title></strong>
            <p data-pl-instruction></p>
            <div data-pl-task></div>
          </div>
        </div>
      </section>`;
  }
  // 练习仅属于当前装片 DOM。重置或重新出题时框架替换固定条件，清空旧记录。
  function renderFrame(root, m, progress) {
    const box = root.querySelector(".pl-lab");
    if (!box) return;
    const key = state.extraFixed.plantPlasmolysis;
    const step = frame(progress).step;
    if (!box.session || box.session.key !== key) box.session = { key, data: { ...fresh(), step: -1 } };
    const s = box.session.data;
    if (step === s.step) return;
    s.step = step;
    const { activity, feedback, svg } = view(s);
    box
      .querySelectorAll("[data-experiment-step]")
      .forEach((b, i) => b.setAttribute("aria-current", i === step ? "step" : "false"));
    box.querySelector("[data-pl-title]").textContent = lesson[step][0];
    box.querySelector("[data-pl-instruction]").textContent = lesson[step][1];
    const image = box.querySelector("[data-pl-image]");
    const task = box.querySelector("[data-pl-task]");
    function draw() {
      const nodes = [...image.querySelectorAll("[data-cell]")];
      const template = image.ownerDocument.createElement("template");
      template.innerHTML = svg();
      // 沿用同一组细胞，结构尺寸由两个观察状态决定，过渡不表示真实速率。
      const prev = image.querySelector("svg");
      if (!prev) {
        image.replaceChildren(template.content);
        return;
      }
      const next = template.content.querySelector("svg");
      prev.setAttribute("aria-label", next.getAttribute("aria-label"));
      for (const child of [...prev.children]) if (!child.hasAttribute("data-cell")) child.remove();
      prev.prepend(...[...next.children].filter((el) => !el.hasAttribute("data-cell")));
      next.querySelectorAll("[data-cell]").forEach((cell, i) => {
        const old = nodes[i];
        old.dataset.condition = cell.dataset.condition;
        [...cell.children].forEach((part, j) => {
          for (const a of part.attributes) old.children[j].setAttribute(a.name, a.value);
        });
      });
      image.querySelector(".pl-status").replaceWith(template.content.querySelector(".pl-status"));
      image
        .querySelectorAll("[data-bio-focus]")
        .forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.bioFocus === s.focus)));
    }
    draw();
    task.innerHTML = activity();
    box.onchange = (event) => {
      const input = event.target;
      if (input.hasAttribute("data-bio-prediction")) s.prediction = input.value;
      else if (input.dataset.bioRecord) s.records[input.dataset.recordPhase][input.dataset.bioRecord] = input.value;
      else return;
      s.checked = false;
      task.querySelector("[data-bio-feedback]")?.replaceChildren();
    };
    box.onclick = (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.bioFocus) {
        s.focus = button.dataset.bioFocus;
        draw();
      }
      if (button.hasAttribute("data-bio-check")) {
        s.checked = true;
        task.querySelector("[data-bio-feedback]").innerHTML = feedback();
      }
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
      stepContext: (p) => lesson[frame(p).step].join("。"),
      copy: (m) => ({
        steps: lesson,
        hint: "关注液泡的边缘与细胞壁之间的距离。",
        mentor: "为什么细胞壁和原生质层没有同时收缩到相同程度？",
        challenge: "两次换液后，分别应和哪次观察比较？",
        sceneTip: "选择步骤观察同一张装片，切换结构查看轮廓。",
        generationStages: stages("检查装片与溶液", "核对引流顺序", "准备六步观察"),
      }),
    },
  });
})();
