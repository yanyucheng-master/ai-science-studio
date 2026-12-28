/* 教材图示的演示按钮（2026-12-28）：该动的实验（小车下滑、匀速拉木块、提升重物、声音传播、通电发热）点一下就动。
   模板写 demo：{ label, again, note(model), total(model), rate(model), loop, draw(svg, model, 秒) }。
     total：过程的实际时长（秒）；rate：放映 1 秒对应过程里的几秒，慢放小于 1；loop：一直循环，按钮变成“暂停”；
     draw：把图画成过程进行到那一刻的样子，数值只能来自 model，不能另写一套。
   参数一改图会重画，演示随之停下。图示外框和按钮由 app-scene.js 放好，这里只管播放。 */
(() => {
  "use strict";
  let running = null; // { svg, frame }

  const template = () => state.hasGenerated ? activeGenericTemplate() : null;
  const label = text => { const button = document.querySelector("[data-demo-play]"); if (button) button.textContent = text; };
  const tell = text => { const note = document.querySelector("[data-demo-note]"); if (note) note.textContent = text; };
  function stop(text) {
    if (!running) return;
    cancelAnimationFrame(running.frame);
    running = null;
    label(text);
  }
  function play(demo, svg, model) {
    const total = demo.loop ? Infinity : demo.total(model), rate = demo.rate?.(model) ?? 1, id = activeGenericId();
    let last = performance.now(), time = demo.loop ? Number(svg.dataset.demoTime) || 0 : 0;
    const turn = running = { svg, frame: 0 };
    label(demo.loop ? "暂停" : demo.again);
    tell(demo.note?.(model) || "");
    const step = () => {
      if (running !== turn) return;
      // 换了题或改了参数：图已经重画成新的静止画面，按钮要写现在这个实验的名称
      if (!svg.isConnected || template()?.id !== id) { stop(template()?.demo?.label || ""); tell(""); return; }
      const now = performance.now();
      time = Math.min(total, time + Math.min(now - last, 100) / 1000 * rate);
      last = now;
      demo.draw(svg, model, time);
      svg.dataset.demoTime = String(time);
      if (time >= total) { stop(demo.again); return; }
      turn.frame = requestAnimationFrame(step);
    };
    step();
  }

  document.addEventListener("click", event => {
    if (!event.target.closest?.("[data-demo-play]")) return;
    const demo = template()?.demo, svg = elements.genericPhysicsVisual?.querySelector("svg.edu-diagram, .joule-lab svg");
    if (!demo || !svg) return;
    const same = running?.svg === svg;
    if (same && demo.loop) { stop(demo.label); return; }
    stop(demo.label);
    play(demo, svg, buildGenericContent().model);
  });
})();
