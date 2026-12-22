/* 仪器读数练习的共用部分（2026-12-22）：题号出题、作答记录、判断对错和错因、界面零件。
   题目用“第 n 题”表示，示数由题号固定算出：题目文字、收藏和分享链接里都没有示数，同一题号人人相同。
   学生读对或看过解析之前，页面和 AI 导师都不给出示数。
   判断按新版教材：只要求看清测量范围和分度值、写单位，不要求估读。
   具体仪器（如 physics-meters.js）用 labs 登记自己的操作；页面事件在 reading-lab-ui.js。 */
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

  function submit(record, result) {
    record.feedback = result.ok ? { kind: "ok" } : { kind: result.counted ? "wrong" : "ask", text: result.message };
    if (!result.counted || record.solved) return false;
    record.tries += 1;
    if (!result.ok) return false;
    record.solved = true;
    if (!record.revealed) {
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
  const answerForm = ({ label, units, ready, record }) => record.solved ? "" : `<form data-reading-form novalidate>
      <label class="rl-field"><span>${label}</span><input name="reading" type="text" inputmode="decimal" autocomplete="off" maxlength="12"${ready ? "" : " disabled"}></label>
      <fieldset class="rl-units"${ready ? "" : " disabled"}><legend>单位</legend>${Object.keys(units).map(name => `<label><input type="radio" name="unit" value="${name}"><span>${name}</span></label>`).join("")}</fieldset>
      <button type="submit" class="rl-primary"${ready ? "" : " disabled"}>核对</button>
    </form>`;
  function feedback(record, { solution, hint }) {
    const result = record.feedback;
    if (!result) return "";
    if (result.kind === "ok") return `<p class="rl-note" data-tone="good"><strong>读对了。</strong>${solution}</p>`;
    if (result.kind === "revealed") return `<p class="rl-note" data-tone="info"><strong>解析：</strong>${solution}</p>`;
    if (result.kind === "ask") return `<p class="rl-note" data-tone="info">${result.text}</p>`;
    return `<p class="rl-note" data-tone="bad"><strong>再看一看。</strong>${result.text}${record.tries >= 2 && hint ? `<br>${hint}` : ""}</p>${record.tries >= 2 ? button("reveal", "看解析") : ""}`;
  }
  const footer = record => `${button("next", "换一题", { primary: record.solved })}<span class="rl-tally">${tally.solved ? `本次读对 ${tally.solved} 题，其中 ${tally.first} 题一次读对` : "示数由题号决定，同一题号示数相同"}</span>`;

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
      const source = fresh.outerHTML;
      if ((old.__source ?? old.outerHTML) === source && (sameQuestion || fresh.dataset.part !== "form")) continue;
      // 按钮更新后把焦点还给同一个按钮，键盘操作不会掉回页首
      const focused = old.contains(document.activeElement) ? document.activeElement : null;
      const selector = focused?.dataset?.readingAction ? `[data-reading-action="${focused.dataset.readingAction}"]${focused.dataset.value === undefined ? "" : `[data-value="${CSS.escape(focused.dataset.value)}"]`}` : "";
      fresh.__source = source;
      old.replaceWith(fresh);
      if (selector) fresh.querySelector(selector)?.focus({ preventScroll: true });
    }
    return true;
  }

  window.MasterLabReading = Object.freeze({
    COUNT, labs: {}, tally, series, between, session, peek, clear, readNumber, check, submit, reveal, patch, same,
    ui: Object.freeze({ part, choice, button, note, answerForm, feedback, footer })
  });
})();
