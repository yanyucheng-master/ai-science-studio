/* 仪器读数练习的共用部分（2026-12-22）：题号出题、作答记录、判断对错和错因、界面零件。
   题目用“第 n 题”表示，示数由题号固定算出：题目文字、收藏和分享链接里都没有示数，同一题号人人相同。
   学生读对或看过解析之前，页面和 AI 导师都不给出示数。
   判断按新版教材：只要求看清测量范围和分度值、写单位，不要求估读。
   具体仪器用 define 登记（physics-meters.js 电表，physics-measure-*.js 其余五种）；页面事件在 reading-lab-ui.js。 */
(() => {
  "use strict";
  const COUNT = 40; // 每种仪器的题数
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

  // 由“仪器 + 题号”得到固定的随机数列（mulberry32），换设备、换浏览器结果都一样
  function series(id, number) {
    let seed = 2166136261;
    for (const char of `${id}#${number}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
    seed >>>= 0;
    return () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const between = (random, from, to) => from + Math.floor(random() * (to - from + 1));

  // 每道题（仪器、题号、第二个选项）一份作答记录，只保存在当前页面里
  const sessions = new Map();
  const tally = { solved: 0, first: 0 };
  const keyOf = (id, p1, p2) => `${id}:${p1}:${p2}`;
  const blank = () => ({ tries: 0, solved: false, revealed: false, feedback: null, note: null });
  function session(id, p1, p2, initial) {
    const key = keyOf(id, p1, p2);
    if (!sessions.has(key)) sessions.set(key, { ...blank(), ...(initial?.() || {}) });
    return sessions.get(key);
  }
  const peek = (id, p1, p2) => sessions.get(keyOf(id, p1, p2)) || null;
  const clear = (id, p1, p2) => sessions.delete(keyOf(id, p1, p2));

  // 学生填的数：允许全角数字、小数点和负号；不接受带单位或算式的写法，单位在旁边单独选
  function readNumber(text) {
    const plain = String(text ?? "").replace(/[０-９]/g, digit => String.fromCharCode(digit.charCodeAt(0) - 65248)).replace(/[．。]/g, ".").replace(/[－−–—]/g, "-").replace(/\s+/g, "");
    return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(plain) ? Number(plain) : null;
  }

  // units：{ 单位: 换算成基准单位的倍数 }；mistakes(value)：仪器自己的常见错误，返回提示文字或 ""
  // compound：分几格填的示数（如秒表的“分、秒”），每格一个单位，合起来换算成基准单位
  function checkCompound({ values, truth, units, mistakes }) {
    const names = Object.keys(units);
    const typed = names.map(name => String(values?.[name] ?? "").trim());
    if (typed.some(text => !text)) return { counted: false, message: `${names.join("、")} 都要填；没有就填 0。` };
    const numbers = typed.map(readNumber);
    if (numbers.some(number => number === null || number < 0)) return { counted: false, message: "每格只填数字，例如 1.4。" };
    const value = names.reduce((sum, name, index) => sum + numbers[index] * units[name], 0);
    return same(value, truth) ? { counted: true, ok: true, message: "" } : { counted: true, ok: false, message: mistakes(value) };
  }
  function check({ text, unit, truth, units, mistakes }) {
    if (!String(text ?? "").trim()) return { counted: false, message: "先把读到的示数填上。" };
    const number = readNumber(text);
    if (number === null) return { counted: false, message: "只填数字，例如 1.4；单位在旁边点选。" };
    if (!Object.hasOwn(units, unit || "")) return { counted: false, message: "还没有选单位。没有单位的记录是没有意义的。" };
    const value = number * units[unit];
    if (same(value, truth)) return { counted: true, ok: true, message: "" };
    if (Object.entries(units).some(([name, scale]) => name !== unit && same(number * scale, truth))) return { counted: true, ok: false, message: "数值对，单位不对。" };
    return { counted: true, ok: false, message: mistakes(value) };
  }

  // 刻度类仪器共有的读数错误。major：指针前一个大刻度的值；minor：过了几小格；per：两个大刻度之间的小格数
  function tickMistake(read, { truth, major, minor, per, division, order = "从左边的大刻度往右数" }) {
    const near = (a, b) => Math.abs(a - b) < 1e-6;
    if ([10, 100, 0.1, 0.01].some(scale => near(read, truth * scale))) return "数字对，小数点的位置不对。看看两边的大刻度各是多少。";
    if (Math.abs(read - truth) < division / 2 - 1e-6) return "小格数对了，不用再往下估读。记下离得最近的刻度线就可以。";
    if (near(Math.abs(read - truth), division)) return "只差一个小格。视线正对刻度线，从大刻度起重新数一遍小格。";
    if (minor && [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5].some(size => !near(size, division) && near(read, major + minor * size))) return "大刻度读对了，一个小格代表多少看错了。用两个大刻度的差除以中间的小格数，算出分度值。";
    if (minor && near(read, major + (per - minor) * division)) return `数小格的方向反了：${order}。`;
    if (minor && (near(read, major) || near(read, major + per * division))) return "不是正好在大刻度上，还要加上小格代表的数。";
    return "";
  }

  function submit(record, result) {
    record.feedback = result.ok ? { kind: "ok" } : { kind: result.counted ? "wrong" : "ask", text: result.message };
    if (!result.counted || record.solved) return false;
    record.tries += 1;
    if (!result.ok) return false;
    record.solved = true;
    if (!record.revealed && !record.again) { // 重做的题不重复计数
      tally.solved += 1;
      if (record.tries === 1) tally.first += 1;
    }
    return true;
  }
  function reveal(record) {
    record.revealed = true;
    record.solved = true;
    record.feedback = { kind: "revealed" };
  }

  /* ---------- 界面零件 ---------- */
  // 带 data-part 的零件各自更新：只换有变化的那一块，输入框里的字和焦点、指针的转动都不会被打断
  const part = (name, html, tag = "div", attributes = "") => `<${tag} data-part="${name}"${attributes ? ` ${attributes}` : ""}>${html}</${tag}>`;
  const choice = (action, value, label, picked, disabled = false) => `<button type="button" data-reading-action="${action}" data-value="${escapeHtml(value)}" aria-pressed="${picked}"${disabled ? " disabled" : ""}>${label}</button>`;
  const button = (action, label, { primary = false, disabled = false } = {}) => `<button type="button" class="${primary ? "rl-primary" : ""}" data-reading-action="${action}"${disabled ? " disabled" : ""}>${label}</button>`;
  const note = message => message ? `<p class="rl-note" data-tone="${message.tone || "info"}">${message.text}</p>` : "";
  // signed：示数可能是负数时换成全键盘（手机的数字键盘常常没有负号）
  const answerForm = ({ label, units, ready, record, compound = false, signed = false }) => {
    if (record.solved) return "";
    const off = ready ? "" : " disabled";
    const names = Object.keys(units);
    const field = (name, before, after = "") => `<label class="rl-field"><span>${before}</span><input name="${name}" type="text" inputmode="${signed ? "text" : "decimal"}" autocomplete="off" maxlength="12"${off}>${after ? `<span>${after}</span>` : ""}</label>`;
    const body = compound
      ? names.map((name, index) => field(`reading-${name}`, index ? "" : label, name)).join("")
      : `${field("reading", label)}<fieldset class="rl-units"${off}><legend>单位</legend>${names.map(name => `<label><input type="radio" name="unit" value="${name}"${names.length === 1 ? " checked" : ""}><span>${name}</span></label>`).join("")}</fieldset>`;
    return `<form data-reading-form novalidate>${body}<button type="submit" class="rl-primary"${off}>核对</button></form>`;
  };
  // 一行选项：左边说明，右边几个按钮；current 是已选的值
  const row = (action, label, options, current, disabled = false) => `<div class="rl-row"><span>${label}</span><div class="rl-choices" role="group" aria-label="${escapeHtml(label)}">${options.map(([value, text]) => choice(action, value, text, current === value, disabled)).join("")}</div></div>`;
  const slider = (action, label, { min, max, step = 1, value, disabled = false }) => `<label class="rl-slide"><span>${label}</span><input type="range" data-reading-range="${action}" min="${min}" max="${max}" step="${step}" value="${value}"${disabled ? " disabled" : ""}></label>`;
  function feedback(record, { solution, hint, praise = "读对了。" }) {
    const result = record.feedback;
    if (!result) return "";
    if (result.kind === "ok") return `<p class="rl-note" data-tone="good"><strong>${praise}</strong>${solution}</p>`;
    if (result.kind === "revealed") return `<p class="rl-note" data-tone="info"><strong>解析：</strong>${solution}</p>`;
    if (result.kind === "ask") return `<p class="rl-note" data-tone="info">${result.text}</p>`;
    return `<p class="rl-note" data-tone="bad"><strong>再看一看。</strong>${result.text}${record.tries >= 2 && hint ? `<br>${hint}` : ""}</p>${record.tries >= 2 ? button("reveal", "看解析") : ""}`;
  }
  const footer = (record, about = "示数由题号决定，同一题号示数相同", done = "读对") => `${button("next", "换一题", { primary: record.solved })}${record.solved ? button("redo", "重做本题") : ""}<span class="rl-tally">${tally.solved ? `已${done} ${tally.solved} 题，一次${done} ${tally.first} 题` : about}</span>`;

  // 用新的 HTML 更新已有画面；仪器没换时保留外框。返回 true 表示已处理，主程序不再整块重写
  function patch(container, html) {
    const current = container.querySelector(".reading-lab");
    if (!current) return false;
    const holder = document.createElement("template");
    holder.innerHTML = html;
    const next = holder.content.querySelector(".reading-lab");
    if (!next || next.dataset.lab !== current.dataset.lab) return false;
    const sameQuestion = next.dataset.key === current.dataset.key;
    current.dataset.key = next.dataset.key;
    current.dataset.solved = next.dataset.solved;
    for (const fresh of next.querySelectorAll("[data-part]")) {
      const old = current.querySelector(`[data-part="${fresh.dataset.part}"]`);
      if (!old) return false;
      if (fresh.hasAttribute("data-live-style")) { old.setAttribute("style", fresh.getAttribute("style")); continue; }
      // 滑杆只同步数值，不重建，拖动才不会中断
      const plainSource = node => node.outerHTML.replace(/(<input type="range"[^>]*?) value="[^"]*"/g, "$1");
      const source = plainSource(fresh);
      if ((old.__source ?? plainSource(old)) === source && (sameQuestion || fresh.dataset.part !== "form")) {
        const now = fresh.querySelectorAll('input[type="range"]');
        old.querySelectorAll('input[type="range"]').forEach((input, index) => { if (input.value !== now[index].value) input.value = now[index].value; });
        continue;
      }
      // 按钮更新后把焦点还给同一个按钮，键盘操作不会掉回页首
      const focused = old.contains(document.activeElement) ? document.activeElement : null;
      const selector = focused?.dataset?.readingAction ? `[data-reading-action="${focused.dataset.readingAction}"]${focused.dataset.value === undefined ? "" : `[data-value="${CSS.escape(focused.dataset.value)}"]`}` : "";
      fresh.__source = source;
      old.replaceWith(fresh);
      if (selector) fresh.querySelector(selector)?.focus({ preventScroll: true });
    }
    return true;
  }

  /* ---------- 由仪器说明生成通用模板 ----------
     lab：
       id、name、menuTitle、menuMeta、title、block、textbook、keywords、require、forbid、supported
       level、stageName、edition：高中仪器写 "senior"、学段标签和 "2019 版"，默认是初中
       variants：第二项不同、量和单位也不同时写 [{ symbol, units }…]，代替 symbol 和 units
       slack(题, 状态)：要估读的仪器允许差多少（基准单位）；差在这个范围内算对
       second：{ label, desc, options: [文字…], of(题目) → 第几项, phrase(第几项) → 写进题目的话 }
       doing：题目最后一句；symbol、units（第一个是基准单位）、compound（分几格填）、signed(第几项)
       puzzle(题号, 第几项) → 这道题的固定条件（至少有 truth）
       initial(题, 题号, 第几项) → 操作的初始状态；act(状态, 操作, 值, 题) → { later, delay, animate }
       ready(状态, 题) → 操作都做对了，可以填示数；truth(状态, 题)：示数由学生操作决定时才写
       mistake(状态, 题, 填的数) → 错因；describe(状态, 题) → { value, solution, facts, detail }，只在读对后使用
       stage(状态, 题, 第几项)、panel(状态, 题, 第几项) → 画面和操作区；readStep：读数是第几步
       intro、how、howDetail、teach、after、hint、same、copy；footnote(第几项)：示数不由题号决定时换掉底部说明；readStep 可以是函数(第几项) */
  function define(lab) {
    const { miss, fact } = window.MasterLabTemplateKit.helpers;
    const { second } = lab;
    const count = second.options.length;
    const place = value => Math.min(count, Math.max(1, Math.round(value) || 1));
    const numberOf = value => Math.min(COUNT, Math.max(1, Math.round(value) || 1));
    const kindOf = choice => lab.variants?.[place(choice) - 1] || { symbol: lab.symbol, units: lab.units };
    const truthOf = (s, question) => lab.truth ? lab.truth(s, question) : question.truth;
    const open = (p1, p2) => {
      const number = numberOf(p1), choiceIndex = place(p2);
      const question = lab.puzzle(number, choiceIndex);
      return { number, choiceIndex, question, s: session(lab.id, number, choiceIndex, () => lab.initial(question, number, choiceIndex)) };
    };
    const need = `${lab.menuTitle}：可以直接写“${lab.menuTitle}”，也可以指定题号（1～${COUNT}），例如“${/^练习/.test(lab.menuTitle) ? "" : "练习"}${lab.menuTitle}，第 5 题”。`;

    labs[lab.id] = Object.freeze({
      act(action, value, p1, p2) {
        const { s, question, number, choiceIndex } = open(p1, p2);
        if (action === "reveal") {
          if (s.solved || s.tries < 2) return {};
          reveal(s);
          return { full: true };
        }
        if (action === "redo") {
          if (!s.solved) return {};
          clear(lab.id, number, choiceIndex);
          open(p1, p2).s.again = true;
          return { full: true };
        }
        if (action === "answer") {
          if (s.solved || !lab.ready(s, question)) return {};
          const { units } = kindOf(choiceIndex), truth = truthOf(s, question), typed = lab.slack ? readNumber(value.text) * units[value.unit] : NaN;
          const close = lab.slack && Math.abs(typed - truth) <= lab.slack(question, s) + 1e-9;
          const spec = { ...value, truth: close ? typed : truth, units, mistakes: read => lab.mistake(s, question, read) };
          return { full: submit(s, lab.compound ? checkCompound(spec) : check(spec)) };
        }
        return lab.act(s, action, value, question) || {};
      },
      // 动画中的零件样式：{ 零件名: style }；返回 null 表示已停下
      frame: (p1, p2) => { const { s, question } = open(p1, p2); return lab.frame?.(s, question) ?? null; },
      leave: (p1, p2) => { const { s } = open(p1, p2); lab.leave?.(s); }
    });

    function visual(model) {
      const { s, question, p1, p2 } = model;
      const about = s.solved ? lab.describe(s, question) : null, kind = kindOf(p2);
      return `<section class="reading-lab" data-lab="${lab.id}" data-key="${p1}:${p2}" data-solved="${s.solved}" aria-label="${lab.menuTitle}">
      <div class="rl-stage">${lab.stage(s, question, p2)}</div>
      <div class="rl-panel">
        ${lab.panel(s, question, p2)}
        <div role="status">${part("note", note(s.note))}</div>
        <div class="rl-answer"><h4>${typeof lab.readStep === "function" ? lab.readStep(p2) : lab.readStep}. 读数</h4>${part("form", answerForm({ label: `${kind.symbol} =`, units: kind.units, ready: lab.ready(s, question), record: s, compound: lab.compound, signed: lab.signed?.(p2) }))}</div>
        <div role="status">${part("feedback", feedback(s, { solution: about ? `${about.solution}${lab.after || ""}` : "", hint: lab.hint }))}</div>
        ${part("footer", footer(s, lab.footnote?.(p2)), "div", `class="rl-footer"`)}
      </div>
    </section>`;
    }

    return {
      id: lab.id,
      subject: "物理",
      level: lab.level || "junior",
      menuTitle: lab.menuTitle,
      menuMeta: lab.menuMeta,
      stage: lab.stageName || "初中核心",
      block: lab.block,
      title: lab.title,
      textbook: lab.textbook.map(item => ({ edition: lab.edition || "2024 年审核通过", ...item })),
      defaults: [1, 1],
      keywords: lab.keywords,
      params: [
        { label: "题号", desc: "每题示数不同，同一题号示数相同", unit: "", min: 1, max: COUNT, step: 1, value: 1 },
        { label: second.label, desc: second.desc, unit: "", min: 1, max: count, step: 1, value: 1, valueText: value => second.options[place(value) - 1], control: "select", options: second.options.map((label, index) => ({ value: index + 1, label })) }
      ],
      strict: {
        intent: { require: lab.require, forbid: [lab.forbid] },
        sameConditions: true,
        values(source, tokens) {
          if (tokens.length) return miss(need);
          const numbers = [...source.matchAll(/第\s*(\d+)\s*题/g)].map(match => Number(match[1]));
          if (numbers.length > 1 || numbers.some(number => number < 1 || number > COUNT)) return miss(need);
          return { ok: true, p1: numbers[0] ?? 1, p2: second.of(source) };
        },
        used: () => [],
        asks: { supported: lab.supported }
      },
      failMessage: need,
      question: (number, value) => `${/^练习/.test(lab.menuTitle) ? "" : "练习"}${lab.menuTitle}（第 ${number} 题）：${second.phrase(place(value))}，${lab.doing}`,
      given: (number, value) => `第 ${number} 题；${second.phrase(place(value))}`,
      model(p1, p2) {
        const { number, choiceIndex, question, s } = open(p1, p2);
        const about = s.solved ? lab.describe(s, question) : null, kind = kindOf(choiceIndex), unitNames = Object.keys(kind.units);
        const all = about && lab.same && second.options.every((_, index) => peek(lab.id, number, index + 1)?.solved);
        return {
          p1: number, p2: choiceIndex, question, s,
          visual: "visual-reading",
          metrics: [number, second.options[choiceIndex - 1], about ? truthOf(s, question) : 0],
          metricUnit: about ? unitNames[lab.compound ? unitNames.length - 1 : 0] : "",
          facts: about ? [fact("示数", about.value), ...about.facts.map(([label, value]) => fact(label, value))] : [fact("示数", "待读出")],
          conclusion: about ? `${about.solution}${all ? lab.same : ""}` : lab.intro,
          formula: lab.how,
          formulaDetail: about ? about.detail : lab.howDetail,
          readout: about ? `${kind.symbol} = ${about.value}` : "示数待读出",
          badge: "读数练习",
          contextParameters: about ? `${lab.name}读数练习第${number}题，学生已完成。` : `${lab.name}读数练习第${number}题，学生还没有读出示数。程序不提供示数，不要猜测或代答，只讲${lab.teach}和读数方法。`
        };
      },
      visual,
      updateVisual: patch,
      formatMetric: (value, index) => index === 2 ? (value ? String(value) : "待读出") : String(value),
      recognition: model => `${lab.menuTitle}｜第 ${model.p1} 题`,
      copy: lab.copy
    };
  }

  const labs = {};
  window.MasterLabReading = Object.freeze({
    COUNT, labs, tally, series, between, session, peek, clear, readNumber, check, checkCompound, tickMistake, submit, reveal, patch, same, define,
    ui: Object.freeze({ part, choice, button, note, row, slider, answerForm, feedback, footer })
  });
})();
