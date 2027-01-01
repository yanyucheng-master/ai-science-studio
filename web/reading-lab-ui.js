/* 仪器读数练习的页面操作（2026-12-22）。模板登记和计算不需要 DOM，这里在主程序之后加载。 */
(() => {
  "use strict";
  const Reading = window.MasterLabReading;
  if (!Reading) return;
  let timer = 0;
  let playing = 0;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const active = () => state.hasGenerated ? Reading.labs[activeGenericId()] : null;
  const isHere = element => Boolean(element.closest?.(".reading-lab"));

  // 读对或看过解析以后，标题下的结论、步骤和 AI 导师的上下文才换成带示数的版本
  function refresh(full) {
    if (!full) { updateScene(); return; }
    syncGenericContent(activeGenericId());
    refreshGeneratedSubjectSurface("物理");
    updateScene();
    saveCurrentSubjectSnapshot();
    dispatchAIContextChanged("parameters");
  }
  function run(lab, action, value) {
    const p1 = state.p1, p2 = state.p2;
    const outcome = lab.act(action, value, p1, p2) || {};
    // keep：装置还在动，这次点按不影响它，也不能打断它的计时
    if (!outcome.keep) clearTimeout(timer);
    refresh(Boolean(outcome.full));
    // motion：运动过程只作演示；系统设为减少动态效果时直接到结果
    const skip = Boolean(outcome.motion && calm?.matches);
    if (outcome.animate || (outcome.motion && !skip)) animate(lab);
    if (outcome.later) {
      timer = setTimeout(() => {
        if (active() !== lab || state.p1 !== p1 || state.p2 !== p2) { lab.leave(p1, p2); return; }
        run(lab, outcome.later, "");
      }, skip ? 60 : outcome.delay || 900);
    }
  }
  // 需要实时走动的零件（秒表的指针、小车、纸带）：每帧只改它们的样式或属性；离开这道题就停下。
  // lab.frame 收到开始以来的毫秒数，返回 { 零件名: 样式文字 或 { 属性: 值 } }，属性写 text 时换掉文字；返回 null 就停
  function animate(lab) {
    const p1 = state.p1, p2 = state.p2, ticket = ++playing, from = performance.now();
    const step = () => {
      if (ticket !== playing) return;
      if (active() !== lab || state.p1 !== p1 || state.p2 !== p2) { lab.leave(p1, p2); return; }
      const changes = lab.frame(p1, p2, performance.now() - from);
      if (!changes) return;
      for (const [name, change] of Object.entries(changes)) {
        const element = document.querySelector(`.reading-lab [data-part="${name}"]`);
        for (const [key, value] of Object.entries(typeof change === "string" ? { style: change } : change)) {
          if (!element) continue;
          if (key === "text") element.textContent = value; else element.setAttribute(key, value);
        }
      }
      requestAnimationFrame(step);
    };
    step();
  }
  function nextQuestion(lab) {
    const targets = lab.next?.(state.p1, state.p2) || [state.p1 >= Reading.COUNT ? 1 : state.p1 + 1];
    targets.forEach((value, index) => {
      const range = elements.ranges[index];
      if (Number(range.value) === value) return;
      range.value = String(value);
      range.dispatchEvent(new Event("input", { bubbles: true }));
      range.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-reading-action]");
    const lab = button && isHere(button) && !button.disabled ? active() : null;
    if (!lab) return;
    if (button.dataset.readingAction === "next") nextQuestion(lab);
    else run(lab, button.dataset.readingAction, button.dataset.value ?? "");
  });
  // 图里的接线柱和导线是 SVG 图形，不会自己响应键盘
  document.addEventListener("keydown", event => {
    const target = event.key === "Enter" || event.key === " " ? event.target.closest?.('g[role="button"][data-reading-action]') : null;
    if (!target || !isHere(target)) return;
    event.preventDefault();
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  document.addEventListener("submit", event => {
    if (!event.target.matches?.("[data-reading-form]")) return;
    event.preventDefault();
    const lab = active();
    if (!lab) return;
    const form = event.target;
    const values = Object.fromEntries([...form.querySelectorAll('input[name^="reading-"]')].map(input => [input.name.slice(8), input.value]));
    // 中途的计算题有自己的名字，见 explore-lab.js 的 calcForm
    run(lab, form.dataset.readingForm || "answer", { text: form.elements.reading?.value, unit: form.elements.unit?.value, values });
  });
  document.addEventListener("input", event => {
    const range = event.target.closest?.("[data-reading-range]");
    const lab = range && isHere(range) ? active() : null;
    if (lab) run(lab, range.dataset.readingRange, Number(range.value));
  });
  // 直接拖动画面里的刻度尺、游码；数值和操作区的滑杆是同一个
  document.addEventListener("pointerdown", event => {
    const handle = event.target.closest?.("[data-reading-drag]");
    const lab = handle && isHere(handle) && event.isPrimary && event.button === 0 ? active() : null;
    const range = lab && document.querySelector(`.reading-lab [data-reading-range="${handle.dataset.readingDrag}"]`);
    if (!range || range.disabled) return;
    const svg = handle.ownerSVGElement;
    const unit = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width / Number(handle.dataset.dragStep);
    const from = event.clientX, start = Number(range.value), step = Number(range.step) || 1;
    svg.setPointerCapture?.(event.pointerId);
    const move = next => {
      const raw = start + (next.clientX - from) * unit * step;
      const value = Math.min(Number(range.max), Math.max(Number(range.min), Math.round(raw / step) * step));
      if (value === Number(range.value)) return;
      range.value = String(value);
      run(lab, handle.dataset.readingDrag, value);
    };
    const end = () => { svg.removeEventListener("pointermove", move); svg.removeEventListener("pointerup", end); svg.removeEventListener("pointercancel", end); };
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerup", end);
    svg.addEventListener("pointercancel", end);
  });
  // 主程序的“重置”同时清掉这道题的作答
  document.querySelector("#resetButton")?.addEventListener("click", () => {
    if (!active()) return;
    clearTimeout(timer);
    Reading.clear(activeGenericId(), state.p1, state.p2);
    refresh(true);
  }, true);
})();
