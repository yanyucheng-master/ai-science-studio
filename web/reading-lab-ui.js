/* 仪器读数练习的页面操作（2026-12-22）。模板登记和计算不需要 DOM，这里在主程序之后加载。 */
(() => {
  "use strict";
  const Reading = window.MasterLabReading;
  if (!Reading) return;
  let timer = 0;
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
    clearTimeout(timer);
    const outcome = lab.act(action, value, p1, p2) || {};
    refresh(Boolean(outcome.full));
    if (outcome.later) {
      timer = setTimeout(() => {
        if (active() !== lab || state.p1 !== p1 || state.p2 !== p2) return;
        run(lab, outcome.later, "");
      }, outcome.delay || 900);
    }
  }
  function nextQuestion() {
    const range = elements.ranges[0];
    const next = Number(range.value) >= Reading.COUNT ? 1 : Number(range.value) + 1;
    range.value = String(next);
    range.dispatchEvent(new Event("input", { bubbles: true }));
    range.dispatchEvent(new Event("change", { bubbles: true }));
  }

  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-reading-action]");
    const lab = button && isHere(button) && !button.disabled ? active() : null;
    if (!lab) return;
    if (button.dataset.readingAction === "next") nextQuestion();
    else run(lab, button.dataset.readingAction, button.dataset.value ?? "");
  });
  document.addEventListener("submit", event => {
    if (!event.target.matches?.("[data-reading-form]")) return;
    event.preventDefault();
    const lab = active();
    if (!lab) return;
    const form = event.target;
    run(lab, "answer", { text: form.elements.reading.value, unit: form.elements.unit.value });
  });
  // 主程序的“重置”同时清掉这道题的作答
  document.querySelector("#resetButton")?.addEventListener("click", () => {
    if (!active()) return;
    clearTimeout(timer);
    Reading.clear(activeGenericId(), state.p1, state.p2);
    refresh(true);
  }, true);
})();
