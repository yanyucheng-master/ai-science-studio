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

  const labels = ["制作装片", "清水观察", "蔗糖引流", "蔗糖处理后观察", "清水引流", "换水后观察"];
  const fresh = () => ({
    step: 0,
    focus: "layer",
    prediction: "",
    loss: 0,
    records: { loss: { vacuole: "", layer: "", cell: "" }, recovery: { vacuole: "", layer: "", cell: "" } },
  });
  const lesson = [
    ["制作装片", "在清水中展平新鲜紫色洋葱鳞片叶外表皮，盖上盖玻片。", "同一装片作自身对照。"],
    ["清水基线", "低倍镜下观察液泡、原生质层和细胞壁。", "记住这一组细胞的位置。"],
    ["蔗糖引流", "一侧滴入 0.3 g/mL 蔗糖溶液，另一侧用吸水纸引流，重复几次。", "让新液流过表皮。"],
    ["蔗糖处理后观察", "低倍观察，与初始清水基线比较。", "逐项记录后核对。"],
    ["清水引流", "换清水，同样从一侧滴入，另一侧吸引，重复几次。", "保持视野不变。"],
    ["换水后观察", "低倍观察，与刚经历蔗糖处理的状态比较。", "只讨论仍有活性的细胞。"],
  ];
  function view(s) {
    function cell(x, y, step, i) {
      const lost = step === 3 || step === 4,
        wall = s.loss * 1.2,
        inset = 6 + s.loss * (19 + (i % 2) * 2);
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
            style="font-size:14px;fill:#7f7395" class="pl-label">${s.step ? "低倍显微镜观察" : "清水中展平表皮，盖片"}</text>`;
      }
      return `
        <rect data-flow x="66" y="61" height="9" width="265" fill="${s.step === 2 ? "#9565ad" : "#58aadb"}" opacity=".7"/>
        <path data-drop d="M70 0 C65 8 59 13 59 18 A11 11 0 0 0 81 18 C81 12 74 6 70 0Z"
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
            <rect data-slide x="65" y="24" width="270" height="57" rx="5"
              fill="#eaf3fc" stroke="#b7cce3"/>
            <rect data-cover x="135" y="31" width="130" height="40"
              fill="${s.step === 2 || s.step === 3 ? "#dbc9ec" : "#cbe6f9"}" stroke="#a3b7d4"/>
            <text x="200" y="57" text-anchor="middle"
              style="font-size:14px" class="pl-label">同一张临时装片</text>
            <g data-treatment>${treatment(drip)}</g>
            ${cells}
          </svg>
        </div>
        <div class="pl-status">
          <span>当前处理：<strong>${solution}</strong></span>
          <span>示意动画，非实测速率</span>
        </div>
        <div class="pl-bio-toolbar" aria-label="查看结构">${controls}</div>`;
    }

    const options = {
      vacuole: ["变小", "变大", "变化较小"],
      layer: ["贴近细胞壁", "与细胞壁分离", "逐渐靠近细胞壁"],
      cell: ["变化较小", "明显变小", "明显变大"],
    };
    function activity() {
      if (!s.step) return `
        <div class="pl-prediction">
          <p>预测：外液比细胞液浓时，细胞会怎样？</p>
          ${["净失水", "净吸水"].map(v => `
            <label><input type="radio" name="bio-prediction" data-bio-prediction
              value="${v}" ${s.prediction === v ? "checked" : ""}>${v}</label>`).join("")}
          <p role="status" data-prediction-result></p>
        </div>`;
      if (![3, 5].includes(s.step)) return "";
      const phase = s.step === 3 ? "loss" : "recovery";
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
            <select data-bio-record="${key}" data-record-phase="${phase}" data-menu-select
              aria-label="${phase === "loss" ? "蔗糖" : "清水"}处理后的${label}">
              <option value="">请选择</option>
              ${choices}
            </select>
          </label><div class="pl-small" data-result="${key}" role="status"></div>`;
        })
        .join("");
      return `
        <div class="pl-observation">
          <div class="pl-records">${fields}</div>
          <button type="button" data-bio-check>核对本步</button>
          <button type="button" data-reference>查看本步答案</button>
          <button type="button" data-retry>重试</button>
          <div data-bio-feedback role="status"></div>
        </div>`;
    }

    function feedback(task, reveal) {
      const loss = s.step === 3;
      const record = s.records[loss ? "loss" : "recovery"];
      const items = [
        ["vacuole", "中央液泡", loss ? "变小" : "变大", loss ? "水分净流出液泡。" : "水分重新进入液泡。"],
        ["layer", "原生质层位置", loss ? "与细胞壁分离" : "逐渐靠近细胞壁",
          loss ? "原生质层比细胞壁收缩明显。" : "活细胞吸水，原生质层舒展。"],
        ["cell", "细胞大小", "变化较小", "细胞壁的伸缩性较小。"],
      ];
      const missing = [];
      let wrong = false;
      for (const [key, name, answer, why] of items) {
        const value = record[key];
        if (!value) missing.push(name);
        else if (value !== answer) wrong = true;
        const verdict = !value ? "未填写" : value === answer ? "正确" : "错误";
        task.querySelector(`[data-result="${key}"]`).textContent =
          !value && !reveal ? `请填写${name}` : `${verdict} · ${answer}。${why}`;
      }
      task.querySelector("[data-bio-feedback]").textContent = missing.length
        ? "尚未填写：" + missing.join("、") : wrong ? "有记录与教材预期不同。" : "本步与教材预期一致。";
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
        <details><summary>原理与教材依据</summary>
          <p>${answers.compare}</p><p>${answers.layer}</p><p>${answers.flow}</p>
          <p>人教版必修 1《分子与细胞》第 4 章第 1 节，第 64–65 页。</p>
        </details>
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
    const forward = step === s.step + 1;
    cancelAnimationFrame(box.motion);
    box.motion = null;
    s.step = step;
    s.loss = step === 3 || step === 4 ? 1 : 0;
    const { activity, feedback, svg } = view(s);
    box
      .querySelectorAll("[data-experiment-step]")
      .forEach((b, i) => b.setAttribute("aria-current", i === step ? "step" : "false"));
    box.querySelector("[data-pl-title]").textContent = lesson[step][0];
    box.querySelector("[data-pl-instruction]").textContent = lesson[step][1];
    const image = box.querySelector("[data-pl-image]");
    const task = box.querySelector("[data-pl-task]");
    box.querySelector("[data-pl-instruction]").toggleAttribute("data-record-reference", step === 3 || step === 5);
    function draw(updateSlide = false) {
      const nodes = [...image.querySelectorAll("[data-cell]")];
      const template = image.ownerDocument.createElement("template");
      template.innerHTML = svg();
      // 只替换处理器具，保留装片、盖玻片和各个细胞的节点。
      const prev = image.querySelector("svg");
      if (!prev) {
        image.replaceChildren(template.content);
        return;
      }
      const next = template.content.querySelector("svg");
      if (updateSlide) {
        prev.setAttribute("aria-label", next.getAttribute("aria-label"));
        const cover = prev.querySelector("[data-cover]");
        cover.removeAttribute("style");
        cover.removeAttribute("transform");
        cover.setAttribute("fill", next.querySelector("[data-cover]").getAttribute("fill"));
        prev.querySelector("[data-treatment]").replaceWith(next.querySelector("[data-treatment]"));
        image.querySelector(".pl-status").replaceWith(template.content.querySelector(".pl-status"));
      }
      next.querySelectorAll("[data-cell]").forEach((cell, i) => {
        const old = nodes[i];
        old.dataset.condition = cell.dataset.condition;
        [...cell.children].forEach((part, j) => {
          for (const a of part.attributes) old.children[j].setAttribute(a.name, a.value);
        });
      });
      image
        .querySelectorAll("[data-bio-focus]")
        .forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.bioFocus === s.focus)));
    }
    draw(true);
    // 仅相邻前进时演示连续变化。跳步和回退直接落在对应观察状态。
    if (forward && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const start = performance.now();
      const drip = image.querySelector("[data-drop]");
      const flow = image.querySelector("[data-flow]");
      const cover = image.querySelector("[data-cover]");
      const duration = drip ? 2700 : step === 0 ? 750 : 2000;
      function animate(now) {
        if (!box.isConnected || box.session.data !== s || s.step !== step) return;
        box.motion = null;
        // 手机返回改题后旧装片仍在 DOM 中。离场即停，重进时重绘当前步。
        if (!state.hasGenerated || activeGenericId() !== "plantPlasmolysis") {
          s.step = -1;
          return;
        }
        const t = Math.max(0, Math.min(1, (now - start) / duration));
        if (drip) {
          const cycle = Math.min(2, Math.floor(t * 3));
          const u = t * 3 - cycle;
          drip.setAttribute("transform", `translate(0 ${Math.min(1, u * 3) * 34})`);
          drip.style.opacity = String(Math.max(0, 1 - (u - 0.3) * 4));
          flow.setAttribute("width", 265 * Math.max(0, (u - 0.3) / 0.7));
          const fraction = step === 2 ? t : 1 - t;
          cover.style.fill = `rgb(${203 + 16 * fraction}, ${230 - 29 * fraction}, ${249 - 13 * fraction})`;
        } else if (!step) {
          cover.setAttribute("transform", `rotate(${(t - 1) * 12} 135 71)`);
        } else {
          const change = t * t * (3 - 2 * t);
          s.loss = step === 3 ? change : 1 - change;
          draw();
        }
        if (t < 1) box.motion = requestAnimationFrame(animate);
      }
      if (step !== 1) animate(start);
    }
    task.innerHTML = activity();
    task.querySelectorAll("select").forEach(el => window.MasterLabMenuSelect?.enhance(el));
    function prediction() {
      const result = task.querySelector("[data-prediction-result]");
      if (result && s.prediction) result.textContent =
        (s.prediction === "净失水" ? "正确。" : "再想想。") + "外液较浓时，水通过原生质层净流出细胞。";
    }
    prediction();
    box.onchange = ({ target }) => {
      if (target.hasAttribute("data-bio-prediction")) {
        s.prediction = target.value;
        prediction();
      } else if (target.dataset.bioRecord) {
        s.records[target.dataset.recordPhase][target.dataset.bioRecord] = target.value;
        task.querySelectorAll("[data-result], [data-bio-feedback]").forEach(el => el.replaceChildren());
      }
    };
    box.onclick = (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.dataset.bioFocus) {
        s.focus = button.dataset.bioFocus;
        draw();
      }
      if (button.matches("[data-bio-check], [data-reference]")) feedback(task, button.matches("[data-reference]"));
      if (button.matches("[data-retry]")) {
        for (const el of task.querySelectorAll("select")) {
          el.value = "";
          el.dispatchEvent(new Event("change", { bubbles: true }));
        }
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
      formula: "清水 → 蔗糖溶液 → 清水",
      formulaDetail: "蔗糖溶液比细胞液浓时，水分净流出。原生质层比细胞壁伸缩性大。换回清水，保持活性的细胞可重新吸水。",
      conclusion: ask === "compare" ? "分别在两次换液后核对观察记录。" : answers[ask],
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
      stepContext: (p) => {
        const i = frame(p).step;
        const topic = i === 3 ? "失水观察" : i === 5 ? "复原观察" : "";
        return [...lesson[i], topic].filter(Boolean).join("。");
      },
      copy: (m) => ({
        description: "观察同一组活细胞在换液前后的变化。",
        formulaHtml: "先记录，再核对本步。详见装片下方的原理。",
        steps: lesson,
        hint: "关注液泡的边缘与细胞壁之间的距离。",
        mentor: "怎样判断两种结构的变化程度？",
        challenge: "两次换液后，分别应和哪次观察比较？",
        sceneTip: "选择步骤观察同一张装片，切换结构查看轮廓。",
        generationStages: stages("检查装片与溶液", "核对引流顺序", "准备六步观察"),
      }),
    },
  });
})();
