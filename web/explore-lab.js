/* 探究类实验的共用流程（2026-12-22）：操作装置、记录现象，看够了再回答结论，页面判断对错。
   作答记录、按钮和局部更新沿用 reading-lab.js，页面事件沿用 reading-lab-ui.js。
   具体实验用 MasterLabExplore.define 生成模板：初中 physics-wiring.js、physics-boiling.js、physics-magnetism.js、
   physics-balance-labs.js、physics-resistance-labs.js；高中 physics-tape-labs.js、physics-force-labs.js。
   要描点画线的实验另用 explore-graph.js 的坐标纸。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  const Reading = window.MasterLabReading;
  if (!kit || !Reading) return;
  const { miss, fact } = kit.helpers;
  const { part, button, row, note, feedback, footer } = Reading.ui;

  // 记录表：head 表头，rows 每行几格；空表时显示 empty
  const table = (head, rows, empty = "") => rows.length
    ? `<div class="rl-table-wrap"><table class="rl-record"><thead><tr>${head.map(cell => `<th data-no-formula>${cell}</th>`).join("")}</tr></thead><tbody>${rows.map(cells => `<tr>${cells.map(cell => `<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : empty ? `<p class="rl-help">${empty}</p>` : "";
  // 做到哪一步展开哪一步：前面没做完时，后面的步骤只留标题和一句说明
  const step = (title, ready, body, hint = "") => ready ? `<h4>${title}</h4>${body}` : `<h4 class="rl-later">${title}</h4>${hint ? `<p class="rl-help">${hint}</p>` : ""}`;
  // 提示放在哪一处：默认 "note"；操作区很长时，lab.noteAt 写明 { 操作: 位置 或 s => 位置 }，提示就出现在那一步旁边
  const noteBox = (s, place = "note") => `<div role="status">${part(place, (s.noteAt || "note") === place ? note(s.note) : "")}</div>`;
  // 一加一减的计数按钮，值是 "less" 或 "more"
  const counter = (action, label, text, { less = true, more = true } = {}) => `<div class="rl-row"><span>${label}</span><div class="rl-choices rl-counter" role="group" aria-label="${label}">${[["less", "−", less, "减少"], ["more", "＋", more, "增加"]].map(([value, sign, on, name]) => `<button type="button" data-reading-action="${action}" data-value="${value}" aria-label="${label}${name}"${on ? "" : " disabled"}>${sign}</button>`).join(`<output>${text}</output>`)}</div></div>`;

  /* 实验中途的计算：自己一个表单，算对了才接着做；算错在提示里说明错因，不计入作答次数。
     act 收到的操作名就是 name，值是 { text }；用 checkCalc 判断。 */
  const calcForm = (name, { label, unit, disabled = false }) => {
    const off = disabled ? " disabled" : "";
    return `<form data-reading-form="${name}" novalidate><label class="rl-field"><span>${label} =</span><input name="reading" type="text" inputmode="decimal" autocomplete="off" maxlength="12"${off}><span>${unit}</span></label><button type="submit" class="rl-primary"${off}>核对</button></form>`;
  };
  // gap：允许的误差；mistakes(填的数, near)：返回错因；near(值) 判断填的数是不是约等于它
  function checkCalc(value, { truth, gap, mistakes }) {
    const text = String(value?.text ?? "").trim(), read = Reading.readNumber(text);
    if (!text) return { ok: false, message: "先把算出的数填上。" };
    if (read === null) return { ok: false, message: "只填数字，例如 0.42。" };
    if (Math.abs(read - truth) <= gap + 1e-9) return { ok: true, message: "" };
    return { ok: false, message: mistakes(read, other => Math.abs(read - other) <= Math.max(Math.abs(other) * gap / Math.abs(truth), 1e-9)) };
  }

  /* lab：
       id、menuTitle、menuMeta、title、block、textbook、keywords、require、forbid、supported
       level：默认 "junior"；高中实验写 "senior"，再写 stageName（学段标签，如“高中必修1”）
       params：两个 { label, desc, options: [文字…] }；of(题目) → [第几项, 第几项]；ask(p1, p2) → 题目；example：写题的例子
       tokens、used：题目里允许出现的量（类别，见 physics-extra.js 的 tokensOf），默认一个都不允许
       setup(p1, p2) → 这道题的固定条件；initial(c) → 操作的初始状态
       act(c, 操作, 值) → { later, delay, motion, keep }；c = { p1, p2, s, setup }
         motion：开始一段运动，每帧由 frame 给出零件的位置，delay 到了执行 later；keep：装置正在动，这次点按不打断它
       frame(c, 毫秒) → { 零件名: 样式文字 或 { 属性: 值 } }，由物理量按时间算出，停下时返回 null。
         运动的快慢必须来自这道题的数据，不能写成固定时长的 CSS 过渡；结果（读数、结论）放在 later 里给出
       waiting(c) → 还差哪些观察（文字，"" 表示看够了）；leave(s)：中途换题时停下还在进行的过程
       questions(c) → [{ key, label, options: [[值, 文字]…], answer, hint, wrap }]；或者自己写 form(c, 锁住) 和 judge(c, 填的值)
       stage(c)、panel(c) → 画面和操作区；panel 里可以自己放 noteBox（放几处时配 noteAt），
         后面的步骤用 step(标题, 能不能做, 内容, 说明) 写，没轮到时只显示标题；questionTitle：结论这一步的标题
       solution(c)、intro、how、howDetail、after、readout、facts(c)、context(c)、copy(model)、next(p1, p2) */
  function define(lab) {
    const sizes = lab.params.map(param => param.options.length);
    const clamp = (value, max) => Math.min(max, Math.max(1, Math.round(value) || 1));
    const open = (first, second) => {
      const p1 = clamp(first, sizes[0]), p2 = clamp(second, sizes[1]);
      const c = { p1, p2, setup: lab.setup?.(p1, p2) };
      c.s = Reading.session(lab.id, p1, p2, () => ({ picks: {}, ...lab.initial(c) }));
      return c;
    };
    const judge = (c, value) => {
      if (lab.judge) return lab.judge(c, value);
      const asked = lab.questions(c);
      if (asked.some(item => !c.s.picks[item.key])) return { counted: false, message: "每一项都要选。" };
      const wrong = asked.find(item => c.s.picks[item.key] !== item.answer);
      return wrong ? { counted: true, ok: false, message: wrong.hint } : { counted: true, ok: true, message: "" };
    };
    Reading.labs[lab.id] = Object.freeze({
      act(action, value, p1, p2) {
        const c = open(p1, p2), { s } = c;
        if (action === "redo") {
          if (!s.solved) return {};
          Reading.clear(lab.id, c.p1, c.p2);
          open(p1, p2).s.again = true;
          return { full: true };
        }
        if (action === "reveal") {
          if (s.solved || s.tries < 2) return {};
          Reading.reveal(s);
          return { full: true };
        }
        if (action === "answer") {
          if (s.solved || lab.waiting(c)) return {};
          return { full: Reading.submit(s, judge(c, value)) };
        }
        if (action.startsWith("say-")) {
          if (!s.solved) { s.picks = { ...s.picks, [action.slice(4)]: value }; s.feedback = null; }
          return { keep: true };
        }
        const before = s.note, outcome = lab.act(c, action, value) || {};
        const spot = lab.noteAt?.[action];
        if (s.note !== before) s.noteAt = (typeof spot === "function" ? spot(s) : spot) || "note";
        return outcome;
      },
      frame: (p1, p2, elapsed) => { const c = open(p1, p2); return lab.frame?.(c, elapsed) ?? null; },
      leave: (p1, p2) => lab.leave?.(open(p1, p2).s),
      // “换一题”：先换第一项，再换第二项
      next: (p1, p2) => lab.next?.(p1, p2) || (p1 < sizes[0] ? [p1 + 1, p2] : [1, p2 < sizes[1] ? p2 + 1 : 1])
    });

    const need = `${lab.menuTitle}：可以直接写“${lab.menuTitle}”，也可以写明${lab.example}。`;
    function conclusionForm(c) {
      const { s } = c, left = s.solved ? "" : lab.waiting(c), locked = Boolean(left);
      const body = locked ? "" : lab.form ? lab.form(c, locked) : `${lab.questions(c).map(item => row(`say-${item.key}`, item.label, item.options, s.solved ? item.answer : s.picks[item.key], locked || s.solved).replace('class="rl-row"', `class="rl-row${item.wrap ? " rl-row-wrap" : ""}"`)).join("")}${s.solved ? "" : `<div class="rl-actions rl-submit">${button("answer", "核对", { primary: true, disabled: locked })}</div>`}`;
      return step(lab.questionTitle, !locked, body, left);
    }
    function visual(c) {
      const { s, p1, p2 } = c, panel = lab.panel(c);
      return `<section class="reading-lab" data-lab="${lab.id}" data-key="${p1}:${p2}" data-solved="${s.solved}" aria-label="${lab.menuTitle}">
      <div class="rl-stage">${lab.stage(c)}</div>
      <div class="rl-panel">
        ${panel}${panel.includes('data-part="note"') ? "" : noteBox(s)}
        <div class="rl-answer">${part("form", conclusionForm(c))}</div>
        <div role="status">${part("feedback", feedback(s, { solution: s.solved ? `${lab.solution(c)}${lab.after || ""}` : "", hint: "", praise: "答对了。" }))}</div>
        ${part("footer", footer(s, lab.footnote || "换一题：换一组条件再做", "做对"), "div", 'class="rl-footer"')}
      </div>
    </section>`;
    }

    return {
      id: lab.id, subject: "物理", level: lab.level || "junior", menuTitle: lab.menuTitle, menuMeta: lab.menuMeta, stage: lab.stageName || "初中核心", block: lab.block, title: lab.title || lab.menuTitle,
      textbook: lab.textbook.map(item => ({ edition: lab.level === "senior" ? "2019 版" : "2024 年审核通过", ...item })),
      defaults: [1, 1],
      keywords: lab.keywords,
      params: lab.params.map(({ label, desc, options }) => ({ label, desc, unit: "", min: 1, max: options.length, step: 1, value: 1, valueText: value => options[clamp(value, options.length) - 1], control: "select", options: options.map((text, index) => ({ value: index + 1, label: text })) })),
      strict: {
        intent: { require: lab.require, forbid: [lab.forbid] },
        sameConditions: true,
        values(source, tokens) {
          if (tokens.some(token => !lab.tokens?.includes(token.cls))) return miss(need);
          const found = lab.of(source);
          return found && found.every((value, index) => value >= 1 && value <= sizes[index]) ? { ok: true, p1: found[0], p2: found[1] } : miss(need);
        },
        used: (p1, p2) => lab.used?.(p1, p2) || [],
        asks: { supported: lab.supported }
      },
      failMessage: need,
      question: (p1, p2) => `${lab.ask(clamp(p1, sizes[0]), clamp(p2, sizes[1]))}。`,
      given: (p1, p2) => `${lab.params[0].options[clamp(p1, sizes[0]) - 1]}；${lab.params[1].options[clamp(p2, sizes[1]) - 1]}`,
      model(p1, p2) {
        const c = open(p1, p2), { s } = c;
        return {
          ...c,
          visual: "visual-reading",
          metrics: [c.p1, c.p2, s.solved ? 1 : 0],
          metricUnit: "",
          facts: [fact("结论", s.solved ? "已得出" : "待得出"), ...(s.solved && lab.facts ? lab.facts(c).map(([label, value]) => fact(label, value)) : [])],
          conclusion: s.solved ? lab.solution(c) : lab.intro,
          formula: s.solved && lab.law ? lab.law : lab.how,
          formulaDetail: lab.howDetail,
          readout: s.solved ? lab.readout : "先做实验，再得出结论",
          badge: lab.badge || "探究实验",
          contextParameters: `${lab.context(c)}${s.solved ? "学生已经得出结论。" : "学生还没有得出结论，不要直接告诉他，只引导他操作和观察。"}`
        };
      },
      visual,
      updateVisual: Reading.patch,
      formatMetric: (value, index) => index === 2 ? (value ? "已得出" : "待得出") : String(value),
      recognition: model => `${lab.menuTitle}｜${lab.params[0].options[model.p1 - 1]}`,
      copy: lab.copy
    };
  }

  window.MasterLabExplore = Object.freeze({ define, table, step, noteBox, counter, calcForm, checkCalc });
})();
