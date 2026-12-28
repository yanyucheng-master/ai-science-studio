(() => {
  "use strict";
  const C = window.MasterLabJouleCore,
    Q = window.MasterLabJouleQuestions,
    kit = window.MasterLabTemplateKit;
  if (!C || !Q || !kit) return;
  const n = (x) => C.fmt(x).text,
    amt = (x, u) => `${C.fmt(x).approx ? "≈ " : ""}${n(x)} ${u}`,
    esc = (s) =>
      String(s).replace(
        /[&<>"']/g,
        (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
      );
  // level：闭合开关后液柱升到终态的几分之几，由 joule-heating-ui.js 逐帧推进
  const learning = { prediction: "", checked: false, observed: false, level: 1, signature: "" };
  function clear() {
    Object.assign(learning, { prediction: "", checked: false, observed: false, level: 1, signature: "" });
  }
  function model(a, r, f) {
    const m = C.model(a, r, f),
      g = C.pair(m);
    m.pair = g;
    m.holds =
      f.view === "calculation"
        ? `固定${f.constraint}=${n(a)}${f.constraint === "I" ? "A" : "V"}，t=${n(m.seconds)}s`
        : f.view === "resistance"
          ? `同I=${n(m.I)}A，同t=${n(m.seconds)}s`
          : `同R=5Ω，同t=${n(m.seconds)}s`;
    m.changes =
      f.view === "resistance"
        ? "左5Ω，右10Ω"
        : f.view === "current"
          ? `容器内电流左${n(g.I1)}A，右${n(g.I2)}A`
          : `指定电阻R=${n(r)}Ω`;
    const comparisonRule =
      f.view === "resistance"
        ? "同I、t时R越大，热效应越明显。"
        : "同R、t时I越大，热效应越明显。外置电阻发热不计入右容器。";
    m.conclusion =
      f.view === "calculation"
        ? `指定电阻在${n(m.seconds)}s内产生热量${amt(m.Q, "J")}。`
        : `左容器电阻发热${amt(g.Q1, "J")}，右容器电阻发热${amt(g.Q2, "J")}；${comparisonRule}`;
    if (f.view !== "calculation" && (m.I === 0 || m.seconds === 0))
      m.conclusion = "本次电流或通电时间为0，两侧均0J，没有电热差异。";
    m.formula = f.constraint === "I" ? "Q = I²Rt" : "I = U/R；Q = U²t/R";
    const equation = (symbol, value, unit) =>
      symbol + (C.fmt(value).approx ? "≈" : "=") + n(value) + " " + unit;
    m.formulaDetail = `t=${m.time}${m.unit}=${n(m.seconds)}s；${equation("I", m.I, "A")}，${equation("R", r, "Ω")}；${equation("Q", m.Q, "J")}`;
    m.metrics = [a, r, m.Q];
    m.facts =
      f.view === "calculation"
        ? [
            kit.helpers.fact("指定电阻热量", amt(m.Q, "J")),
            kit.helpers.fact("通过该电阻的电流", amt(m.I, "A")),
          ]
        : [
            kit.helpers.fact("左容器电阻热量", amt(g.Q1, "J")),
            kit.helpers.fact("右容器电阻热量", amt(g.Q2, "J")),
          ];
    m.metricUnit = "J";
    m.readout = f.view === "calculation" ? `热量 ${amt(m.Q, "J")}` : "控制变量，比较热效应";
    m.badge = "人教九年级 · 本地确定性计算";
    m.contextParameters = `${m.holds}，${m.changes}。原题是重置基准，当前比较可不同。`;
    if (f.view !== "calculation") {
      m.contextParameters += "相同装置、等量空气和相同初态，液柱只用于定性比较。";
      if (f.view === "current") m.contextParameters += "右侧外并5Ω分流，右容器电流为总电流的一半。";
    }
    m.steps =
      f.view === "calculation"
        ? [
            [
              "核对对象与条件",
              `只计算题给指定电阻。${m.holds}；${m.changes}。`,
              "恒定电流、阻值不变；电动机总电能不能当作绕组发热。",
            ],
            ["统一时间单位", `${m.time}${m.unit} = ${n(m.seconds)}s`, "分钟乘60，不能直接把10分钟当成10秒。"],
            [
              "选择并代入公式",
              m.formulaDetail,
              f.constraint === "I"
                ? "Q=I²Rt；固定I、t时Q与R成正比。"
                : "先I=U/R，再Q=U²t/R；固定U、t时Q与R成反比。",
            ],
            ["回答所问", m.conclusion, "本地程序计算，原题与当前比较分开。"],
          ]
        : [
            [
              "预测与条件",
              `${m.holds}；${m.changes}。先预测哪侧热效应更明显。`,
              "装置和空气量、初温相同；只改变一个量。",
            ],
            [
              "核对控制变量",
              m.holds + "；" + m.changes,
              f.view === "current"
                ? "右侧外置5Ω并联分流，自身发热不计入右容器。"
                : "两容器的电阻丝串联，电流相同。",
            ],
            [
              "观察与比较",
              "闭合开关，比较给定时间后两侧U形管液面高度差。",
              "高度差只定性比较；示意状态不是温度、焦耳或真实时间读数。",
            ],
            ["解释并计算", m.conclusion, "教材在大量实验基础上给出Q=I²Rt；两组定性演示不独自证明平方规律。"],
          ];
    return m;
  }
  const txt = (x, y, value) => `<text x="${x}" y="${y}" text-anchor="middle">${value}</text>`;
  // 液柱只作定性比较：发热多的一侧高度差大，两侧同时开始、按同样的时间升高
  const liquidPath = (u, d) =>
    `M${u} ${214 + d}V268Q${u} 280 ${u + 12} 280Q${u + 24} 280 ${u + 24} 268V${214 - d}`;
  function vessel(x, r, i, high, closed) {
    const rise = closed && i > 0 ? (high ? 24 : 11) : 0,
      d = Number((rise * learning.level).toFixed(2)),
      u = x + 160;
    return `<g>
      <rect x="${x}" y="158" width="135" height="102" rx="7" class="jl-glass"/>
      <path d="M${x} 158H${x + 135}" class="jl-lid"/>
      <path d="M${x + 25} 158V216H${x + 39}l4 -6 8 12 8 -12 8 12 8 -12 8 12 8 -12 4 6H${x + 95}V158" class="jl-wire"/>
      <path d="M${x + 120} 158H${u}V268Q${u} 280 ${u + 12} 280Q${u + 24} 280 ${u + 24} 268V118" class="jl-tube"/>
      <path d="${liquidPath(u, d)}" class="jl-liquid" data-joule-liquid="${u}" data-rise="${rise}"/>
      ${txt(x + 66, 245, `R=${r}Ω`)}
      ${txt(x + 66, 145, `I=${n(i)}A`)}
      ${txt(u + 12, 307, "U形管")}</g>`;
  }
  // 只改两段液柱，不重画整张图
  function pour(root) {
    for (const path of root.querySelectorAll("[data-joule-liquid]")) {
      path.setAttribute(
        "d",
        liquidPath(Number(path.dataset.jouleLiquid), Number((path.dataset.rise * learning.level).toFixed(2))),
      );
    }
  }
  // 第 4 步讲的是闭合以后的结果，没有观察过就直接点到这一步时，图也画成闭合后的样子
  function diagram(m, step = 0) {
    if (m.view === "calculation")
      return `<svg viewBox="0 0 550 200" role="img" aria-label="指定纯电阻的课堂理想电路">
      <path d="M70 65H245M305 65H480V150H282M268 150H70V65" class="jl-wire"/>
      <path d="M268 133V166M282 139V160" class="jl-wire"/>
      <path data-demo="route" d="M268 150H70V65H480V150H282" fill="none"/><g data-demo="flow"></g>
      <rect x="245" y="55" width="60" height="20" class="jl-glass"/>
      ${txt(275, 36, `指定电阻R=${n(m.R)}Ω`)}
      <text data-demo="count" x="275" y="110" text-anchor="middle">${m.holds}</text>
      ${txt(275, 190, "纯电阻、阻值不变；不模拟温升")}</svg>`;
    const g = m.pair,
      o = (learning.observed || step === 3) && m.seconds > 0,
      high = g.Q2 > g.Q1;
    return `<svg viewBox="0 0 550 330" role="img" aria-label="${m.view === "resistance" ? "同电流同时间5Ω与10Ω串联对照" : "容器内均5Ω，右侧外并5Ω分流"}">
      <path d="M55 158V60H155M190 60H229M241 60H410V158M125 158V85H340V158" class="jl-wire"/>
      <path d="${o ? "M155 60H190" : "M155 60L184 42"}" class="jl-wire"/>
      <path d="M229 44V76M241 50V70" class="jl-wire"/>
      ${txt(234, 28, "电源（按给定总电流调节）")}
      ${vessel(30, 5, g.I1, !high, o)}
      ${vessel(315, g.R2, g.I2, high, o)}
      ${
        g.external
          ? `<path d="M340 158V110H356M399 110H410V158" class="jl-wire"/>
      <rect data-joule-external x="356" y="103" width="43" height="14" class="jl-glass"/>
      ${txt(452, 92, "外置5Ω")}`
          : txt(260, 111, "同一串联回路")
      }</svg>`;
  }
  // 通电发热的演示（只用于指定电阻的计算题）：把通电时间压缩到 3 秒，热量随时间均匀增加
  const FILM = 3,
    DOTS = 8;
  const heatAt = (m, time) => m.I * m.I * m.R * Math.min(time, m.seconds);
  const demo = {
    label: "通电",
    again: "再通电一次",
    total: (m) => m.seconds,
    rate: (m) => m.seconds / FILM || 1,
    note: (m) => `把 ${n(m.seconds)} s 压缩到 ${FILM} 秒演示`,
    position: heatAt,
    draw(svg, m, time) {
      const route = svg.querySelector('[data-demo="route"]'),
        flow = svg.querySelector('[data-demo="flow"]'),
        count = svg.querySelector('[data-demo="count"]');
      if (!route || !flow || !count) return;
      const done = time >= m.seconds,
        length = route.getTotalLength(),
        heat = heatAt(m, time);
      // 光点只表示电流方向和相对快慢，与其他电路实验同一算法
      const ran = m.seconds ? (time / m.seconds) * FILM * window.ScienceMotion.currentSpeed(m.I) : 0;
      if (flow.childElementCount !== DOTS)
        flow.innerHTML = '<circle r="4" class="jl-flow"/>'.repeat(DOTS);
      [...flow.children].forEach((dot, i) => {
        const p = route.getPointAtLength((ran + (i * length) / DOTS) % length);
        dot.setAttribute("cx", p.x.toFixed(1));
        dot.setAttribute("cy", p.y.toFixed(1));
        dot.style.display = m.I > 0 && !done ? "" : "none";
      });
      const part = (value) => (value < 10 ? value.toFixed(1) : String(Math.round(value)));
      count.textContent = done
        ? `t = ${n(m.seconds)} s，Q ${C.fmt(m.Q).approx ? "≈" : "="} ${n(m.Q)} J`
        : `t = ${part(time)} s，Q ≈ ${part(heat)} J`;
    },
  };

  function visual(m) {
    const sig = JSON.stringify([m.drive, m.R, m.constraint, m.time, m.unit, m.view]);
    if (learning.signature !== sig) {
      learning.signature = sig;
      learning.checked = false;
      learning.observed = false;
      learning.level = 1;
    }
    const stepButtons = m.steps
      .map(
        ([title], index) =>
          `<button type="button" data-experiment-step="${index}">${index + 1} ${title}</button>`,
      )
      .join("");
    const note =
      m.view === "calculation"
        ? "通电时间相同时，固定电流，电阻越大发热越多。固定电压，电阻越大发热越少。"
        : "两侧装置相同，空气等量、初态相同。液柱只比较高度差，外置支路不计入容器。";
    return `<section class="joule-lab" data-joule-view="${m.view}">
      <div class="jl-tools">
        <button type="button" data-joule-case="resistance">同I、t换R</button>
        <button type="button" data-joule-case="current">同R、t换I</button>
        <button type="button" data-joule-case="calculation">独立计算</button>
        <button type="button" data-joule-case="stove">电炉原题</button>
      </div>
      <div class="jl-conditions"><b>保持：</b>${esc(m.holds)}<br><b>比较：</b>${esc(m.changes)}</div>
      <div data-joule-diagram>${diagram(m)}</div>${
        m.view === "calculation" && m.seconds > 0
          ? `<div class="diagram-demo"><button type="button" data-demo-play>${demo.label}</button><span data-demo-note role="status"></span></div>`
          : ""
      }
      <p class="jl-note">${note}</p>${
        m.view !== "calculation"
          ? `<fieldset class="jl-prediction"><legend>我的预测</legend>${[
              ["left", "左侧更明显"],
              ["right", "右侧更明显"],
              ["same", "两侧相同"],
            ]
              .map(
                ([v, label]) => `<label>
      <input type="radio" name="joule-prediction" value="${v}" ${learning.prediction === v ? "checked" : ""}>${label}</label>`,
              )
              .join(
                "",
              )}<button type="button" data-joule-observe>闭合开关，观察${n(m.seconds)}s后的示意</button>
      <button type="button" data-joule-check>核对预测与理由</button>
      <p data-joule-feedback role="status">
      </p>
      </fieldset>`
          : ""
      }<details class="jl-compare">
      <summary>修改比较条件（重置回原题）</summary>
      <form data-joule-form novalidate>
      <label>固定约束<select name="constraint" ${m.view === "calculation" ? "" : "disabled"}>
      <option value="I" ${m.constraint === "I" ? "selected" : ""}>固定电流I（A）</option>
      <option value="U" ${m.constraint === "U" ? "selected" : ""}>固定电压U（V）</option>
      </select>
      </label>
      <label>电流 / A 或电压 / V<input name="drive" type="number" step="0.001" value="${m.drive}">
      </label>
      <label>指定电阻 / Ω<input name="resistance" type="number" step="0.01" value="${m.R}" ${m.view === "calculation" ? "" : "readonly"}>
      </label>
      <label>通电时间<input name="time" type="number" step="0.01" value="${m.time}">
      </label>
      <label>时间单位<select name="unit">
      <option value="s" ${m.unit === "s" ? "selected" : ""}>秒 s</option>
      <option value="min" ${m.unit === "min" ? "selected" : ""}>分钟 min</option>
      </select>
      </label>
      <button type="submit">应用比较条件</button>
      <p data-joule-form-feedback role="status">
      </p>
      </form>
      </details>
      <p data-joule-step aria-live="polite">
      </p>
      <div class="jl-steps">${stepButtons}
        <button type="button" data-experiment-reset>重置原题</button>
      </div>
      <p data-joule-explanation>
      </p>
      </section>`;
  }
  function renderFrame(root, m, p) {
    const el = root.querySelector(".joule-lab");
    if (!el) return;
    const { step } = frame(p);
    el.dataset.lessonStep = String(step);
    el.querySelector("[data-joule-step]").textContent = `第${step + 1}步 / 共4步`;
    el.querySelectorAll("[data-experiment-step]").forEach((b, i) =>
      b.setAttribute("aria-current", i === step ? "step" : "false"),
    );
    el.querySelector("[data-joule-explanation]").textContent = m.steps[step][1] + " " + m.steps[step][2];
    el.querySelector("[data-joule-diagram]").innerHTML = diagram(m, step);
    const feedback = el.querySelector("[data-joule-feedback]");
    if (feedback) feedback.textContent = predictionFeedback(m);
  }

  function predictionFeedback(m) {
    if (!learning.checked) return "";
    if (!learning.prediction) return "请先填写自己的预测。";
    if (!learning.observed) return "请先闭合开关观察。";
    const { Q1, Q2 } = m.pair;
    const expected = Q1 === Q2 ? "same" : Q1 > Q2 ? "left" : "right";
    const verdict =
      learning.prediction === expected ? "预测与教材定性预期一致。" : "请重新核对保持量与变化量。";
    return verdict + m.holds + "，" + m.changes + "。焦耳数是按题给条件计算的。";
  }
  const frame = (p) => ({ step: Math.min(3, Math.floor(Math.max(0, Math.min(1, p)) * 4)) });
  const t = {
    demo,
    id: "jouleHeating",
    subject: "物理",
    level: "junior",
    block: "电学",
    stage: "电流的热效应",
    title: "焦耳定律：控制变量与热量",
    menuTitle: "焦耳定律",
    menuMeta: "同I换R · 同R换I · 指定电阻热量",
    defaults: [2, 5],
    resetToQuestion: true,
    manualSteps: 4,
    protocolFrame: frame,
    failMessage: "请给出恒定电流或纯电阻两端电压、阻值和通电时间，例如电流2A，电阻5Ω，通电60s，求热量。",
    textbook: [
      {
        book: "人教版 物理 九年级全一册",
        edition: "2024 年审核通过",
        chapter: "第十八章 电功率",
        section: "第4节 焦耳定律",
        pages: [120, 121, 122, 123, 124],
        locator: "电流的热效应、两组控制变量实验、焦耳定律与纯电阻发热",
      },
    ],
    keywords: /焦耳|热量|发热|电炉/,
    params: [
      { label: "电流I", unit: "A", min: 0, max: 10, step: 0.001, value: 2 },
      { label: "指定电阻R", unit: "Ω", min: 0.1, max: 2000, step: 0.01, value: 5 },
    ],
    strict: {
      intent: { require: [/热量|焦耳/] },
      sameConditions: true,
      originalText: true,
      fixedDefaults: Q.defaults(),
      preciseParams: true,
      caps: [
        [0, 500],
        [0.1, 2000],
      ],
      values: Q.parse,
      used(a, r, fixed) {
        const given = [
          { cls: fixed.constraint === "I" ? "current" : "voltage", value: a },
          { cls: "resistance", value: r },
          { cls: "time", value: fixed.time * (fixed.unit === "min" ? 60 : 1) },
        ];
        if (fixed.view === "resistance") given.push({ cls: "resistance", value: 10 });
        return given;
      },
      // 工具包会把省略前导零的 .5A 同时抽成 5A。只有完整题面已由 values
      // 严格核对、且该片段确实从小数点后开始时，才排除这个重复的整数片段。
      ignore: [
        (token, source) => {
          const prefix = source.slice(0, token.index);
          return /(?:^|[^\d.])\.$/.test(prefix) && /^\d+/.test(token.text);
        },
      ],
      // values 已逐字验证所问。公共守卫还会拆出问句后紧跟的已知量。
      asks: { supported: /热量|焦耳|电流|电阻|阻值|电压|时间|通电|保持量|变化量|发热/ },
      checkFixed: (f, a, r) => C.issue(a, r, f),
    },
    parameter: (p, i, f) =>
      i === 0
        ? {
            ...p,
            label: f.constraint === "I" ? "电流I" : "纯电阻端电压U",
            unit: f.constraint === "I" ? "A" : "V",
            max: f.constraint === "I" ? 10 : 500,
          }
        : f.view === "calculation"
          ? p
          : { ...p, locked: true, lockText: "教材对照固定5Ω" },
    // 预检只指出属于本模板的无效输入，成功题仍经工具包的完整解析和路由。
    inputProblem(text) {
      const check = Q.plan(text);
      return check.owned && !check.ok ? check.parse.message : "";
    },
    question: Q.question,
    model,
    visual,
    renderFrame,
    formatMetric: n,
    recognition: (m) => m.conclusion,
    stepContext: (p) =>
      `第${frame(p).step + 1}步；${["核对条件与预测", "比较保持量和变化量", "统一单位与公式", "回答所问"][frame(p).step]}`,
    copy: (m) => ({
      steps: m.steps,
      mentor: `${m.holds}；${m.changes}。解释为什么改变R时必须说明保持I还是U。`,
      hint: "先明确发热对象、控制条件，再把分钟换成秒。",
      challenge: "只改变一个量，对比同I与同U时电阻变化的结果。",
      sceneTip: "液柱仅定性，焦耳数由题给条件计算。",
      generationStages: kit.helpers.stages(
        "核对电流或电压、电阻、时间与所问",
        "本地确定性计算Q，区分保持I和保持U",
        "保留原题，显示比较与四步解释",
      ),
    }),
  };
  kit.register({ jouleHeating: t });
  window.MasterLabJoule = Object.freeze({ clear, model, learning, pour, comparison: Q.comparison });
})();
