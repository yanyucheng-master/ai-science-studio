/* 大师实验室 · 播放与解题步骤（2026-12-14 从 app.js 拆出，代码逐字未改）。
   动画时钟 animationClock 及动画状态变量（motionPreference、circuitMotion、solenoidMotionTime、cellSweepDirection），
   时间轴文字与播放速度、播放 / 暂停 / 重置、按步骤跳转（seekExperimentStep），
   解题思维链的步骤显示与自动推进、演示模式的自动播放。
   播放按钮、时间轴、步骤按钮的事件绑定，以及切回页面时重新对齐时钟的监听仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

function seekExperimentStep(index) {
  const template = activeGenericTemplate();
  const count = template?.protocolSteps || template?.manualSteps;
  if (!state.hasGenerated || !count || !Number.isInteger(index) || index < 0 || index >= count) return false;
  clearDemoTimers();
  clearReasoningTimers();
  pauseExperiment();
  state.time = (index + 0.5) / count * duration();
  updateScene();
  return true;
}

function formatTimelineTime(seconds) {
  const template = activeGenericTemplate();
  if (template?.protocolSteps) {
    const step = template.protocolFrame(clamp(Number(seconds) / duration(), 0, 1)).step + 1;
    return `第 ${step} 步`;
  }
  if (activeGenericTemplate()?.motion) return `${Math.round(Math.max(0, Number(seconds) || 0) / duration() * 100)}%`;
  if (
    state.subject === "物理" &&
    ["brake", "boardSlider", "projectile"].includes(state.physicsTemplate)
  ) {
    return `${Math.max(0, Number(seconds) || 0).toFixed(2)}s`;
  }
  return formatTime(seconds);
}

function experimentPlaybackTimeScale() {
  if (state.subject !== "物理") return 1;
  const physicalDuration = Math.max(0.01, duration());
  let presentationDuration = physicalDuration;
  if (state.physicsTemplate === "boardSlider") {
    presentationDuration = clamp(physicalDuration * 2 + 1, 2.8, 4.5);
  } else if (state.physicsTemplate === "projectile") {
    presentationDuration = clamp(physicalDuration * 1.25 + 2.2, 3.2, 5.5);
  } else if (state.physicsTemplate === "brake") {
    presentationDuration = state.brakeMode === "linear_drag"
      ? clamp(physicalDuration * 0.7 + 2, 4, 8)
      : clamp(physicalDuration, 3.2, 8);
  }
  return physicalDuration / presentationDuration;
}

// One clock owns all ongoing scene motion. Pending callbacks never outlive their scene.
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let solenoidMotionTime = 0;
let cellSweepDirection = 1;
let circuitMotion = null;
const circuitPhases = new Map();
function activeSolenoid() { return state.hasGenerated && state.subject === "物理" && state.physicsTemplate === "solenoid"; }
const animationClock = ScienceMotion.createClock({
  request: callback => requestAnimationFrame(callback),
  cancel: id => cancelAnimationFrame(id),
  active: () => !document.hidden && !location.hash.startsWith("#/ai-tutor") && state.hasGenerated && (state.playing || (!motionPreference.matches && (
    (activeSolenoid() && !state.solenoidPaused) ||
    (state.subject === "生物" && !activeGenericTemplate() && (state.cellAutoRotate || (cell3dActive() && cell3d.viewer.busy()))) ||
    (state.subject === "物理" && circuitMotion?.current > 0 && circuitMotion.closed)
  ))),
  render: (dt, timestamp) => {
    if (state.playing) {
      state.time = Math.min(duration(), state.time + dt * state.playbackRate * experimentPlaybackTimeScale());
      updateScene();
    }
    if (motionPreference.matches) return;
    if (activeSolenoid() && !state.solenoidPaused) {
      solenoidMotionTime += dt * 1000;
      drawSolenoidCanvas();
    }
    if (state.subject === "物理" && circuitMotion) {
      circuitMotion.render(dt);
      circuitPhases.set(state.physicsTemplate, circuitMotion.phase);
    }
    if (cell3dActive()) {
      cell3d.viewer.step(dt, state.cellAutoRotate, timestamp);
    } else if (state.subject === "生物" && !activeGenericTemplate() && state.cellAutoRotate) {
      const next = state.cellRotateY + cellSweepDirection * dt * 12;
      if (Math.abs(next) >= 45) cellSweepDirection *= -1;
      setCellRotation(state.cellRotateX, next);
      syncBiologyRotationUi();
    }
  }
});

function renderReasoning() {
  if (!state.hasGenerated) {
    renderWaitingReasoning();
    return;
  }
  const steps = config().steps;
  const protocol = activeGenericTemplate()?.protocolFrame;
  if (protocol) state.reasonStep = protocol(clamp(state.time / duration(), 0, 1)).step + 1;
  $(".reasoning-steps").innerHTML = steps.map((step, index) => {
    const number = index + 1;
    const status = number < state.reasonStep ? "done" : number === state.reasonStep ? "active" : "";
    const statusText = number < state.reasonStep ? "已完成" : number === state.reasonStep ? "当前步骤" : "待探索";
    const icon = number < state.reasonStep ? '<path d="m5 12 4 4L19 6"/>' : '<path d="m9 18 6-6-6-6"/>';
    const formulaClass = index === 1 || /[=≈<>]|<sub>|vfrac/.test(String(step[1])) ? "formula" : "";
    return `<button type="button" class="reason-step ${status}" data-step="${number}">
      <span class="step-index">${number}</span>
      <div><small>${statusText}</small><strong>${step[0]}</strong><p class="${formulaClass}">${verticalizeFormulaHtml(step[1])}</p></div>
      <i><svg viewBox="0 0 24 24">${icon}</svg></i>
    </button>`;
  }).join("");
  setReasonProgress(state.reasonStep, steps.length);
  if (protocol) $(".reason-step.active")?.setAttribute("aria-current", "step");
}

function syncTextbookReasoning(progress) {
  const template = state.hasGenerated && activeGenericTemplate();
  if (!template?.protocolFrame) return;
  const next = template.protocolFrame(progress).step + 1;
  if (state.reasonStep === next) return;
  state.reasonStep = next;
  $$(".reasoning-steps .reason-step").forEach(button => {
    const step = Number(button.dataset.step);
    const active = step === next, done = step < next;
    button.classList.toggle("active", active);
    button.classList.toggle("done", done);
    if (active) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
    $("small", button).textContent = done ? "已完成" : active ? "当前步骤" : "待探索";
    $("svg path", button).setAttribute("d", done ? "m5 12 4 4L19 6" : "m9 18 6-6-6-6");
  });
  setReasonProgress(next, template.protocolSteps);
  $(".reasoning-steps").dispatchEvent(new Event("textbookstepchange"));
}

function setReasonProgress(step, total = 4) {
  const progress = Math.max(0, Math.min(total, Number(step) || 0));
  const progressEl = $("#reasonProgress");
  if (!progressEl) return;
  progressEl.textContent = String(progress);
  $("#reasonTotal").textContent = String(total);
  progressEl.parentElement.style.setProperty("--reason-progress", `${(progress / Math.max(1, total)) * 100}%`);
}

function setDemoStep(step, text) {
  if (!elements.demoStepIndicator) return;
  const numberEl = $(".demo-step-number", elements.demoStepIndicator);
  const textEl = $("strong", elements.demoStepIndicator);
  if (numberEl) numberEl.textContent = `Step ${step}`;
  if (textEl) textEl.textContent = text;
}

function scheduleAutoDemo() {
  if (!document.body.classList.contains("demo-mode")) return;
  state.autoDemoTimer = setTimeout(() => {
    if (state.userGeneratedOnce) return;
    state.autoDemoStarted = true;
    $("#generateButton")?.click();
  }, 3000);
}

function renderWaitingReasoning() {
  $(".side-card-header .section-kicker").textContent = "生成实验后展开";
  $(".side-card-header h2").textContent = "解题思维链";
  setReasonProgress(0);
  const spotlight = $(".formula-spotlight");
  if (spotlight) {
    $("span", spotlight).textContent = "等待生成";
    $("strong", spotlight).textContent = "公式将在这里呈现";
    $("p", spotlight).textContent = "AI 会根据题干条件选择公式，并展示代入与验证过程。";
  }
  $(".reasoning-steps").innerHTML = ["识别题干条件", "选择适用公式", "代入数据求解", "检验学习结论"]
    .map((title, index) => `<button type="button" class="reason-step pending-placeholder" data-step="${index + 1}" disabled aria-disabled="true">
      <span class="step-index">${index + 1}</span>
      <div><strong>${title}</strong></div>
    </button>`).join("");
  elements.mentorMessage.innerHTML = "我会根据题目给出追问、提示和变式迁移。";
  hideMentorFeedback();
}

function playExperiment() {
  const template = activeGenericTemplate();
  if (template?.protocolSteps || template?.manualSteps) {
    showToast("点击步骤按钮即可查看对应操作和现象");
    return;
  }
  if (activeGenericTemplate() && !activeGenericTemplate().motion) {
    showToast("该题型为参数即时探究：调整上方参数即可同步公式和结论");
    return;
  }
  if (state.subject === "物理" && state.physicsTemplate === "solenoid") {
    showToast("螺线管为交互观察：请使用反转电流、铁芯和滑块探究变化");
    return;
  }
  if (state.subject === "物理" && state.physicsTemplate === "circuit") {
    showToast("欧姆定律为稳态变量探究：拖动电压或电阻即可同步电流");
    return;
  }
  if (state.subject === "数学" && !activeGenericTemplate()?.motion) {
    showToast("数学题型为静态参数观察：拖动 x 滑块即可同步斜率");
    return;
  }
  if (state.subject === "生物" && !activeGenericTemplate()?.motion) {
    showToast("生物模型支持拖动旋转和点击识别，无需播放进度");
    return;
  }
  if (!state.hasGenerated || state.playing) return;
  if (state.time >= duration()) state.time = 0;
  state.playing = true;
  animationClock.reconcile();
  elements.playButton.classList.add("playing");
  elements.playButton.setAttribute("aria-label", "暂停实验");
  elements.playButton.setAttribute("aria-pressed", "true");
  if (document.body.classList.contains("demo-mode")) setDemoStep(4, "看见速度如何归零");
  animationClock.reconcile();
}

function pauseExperiment() {
  state.playing = false;
  elements.playButton.classList.remove("playing");
  elements.playButton.setAttribute("aria-label", "播放实验");
  elements.playButton.setAttribute("aria-pressed", "false");
  elements.car.classList.remove("moving");
  animationClock.reconcile();
}

function resetExperiment({ restoreQuestion = true } = {}) {
  pauseExperiment();
  if (activeGenericId() === "jouleHeating") window.MasterLabJoule?.clear();
  window.MasterLabGeneticsUI?.clear(elements.genericPhysicsVisual);
  state.time = 0;
  const resetTemplate = activeGenericTemplate();
  const baseline = state.genericQuestionBaseline;
  if (restoreQuestion && resetTemplate?.resetToQuestion && baseline?.id === resetTemplate.id) {
    const parsed = resetTemplate.parseQuestion(baseline.question, { gradeLevel: state.gradeLevel });
    if (parsed.ok) {
      [state.p1, state.p2] = [parsed.p1, parsed.p2];
      state.extraFixed = { ...state.extraFixed, [resetTemplate.id]: parsed.fixed };
      state.generatedQuestion = baseline.question;
      $("#questionInput").value = baseline.question;
      $("#problemText").textContent = baseline.question;
      syncGenericContent(resetTemplate.id);
      syncPhysicsControlsFromState();
      updateParameters(false);
      saveCurrentSubjectSnapshot();
    }
  }
  // 只生成当前实验的提示：通用模板取模板结论，专用实验按学科
  const tips = {
    "物理": () => state.physicsTemplate === "boardSlider"
      ? buildPhysicsBoardSliderContent().sceneTip
      : state.physicsTemplate === "solenoid"
      ? buildPhysicsSolenoidContent().sceneTip
      : state.physicsTemplate === "projectile"
        ? buildPhysicsProjectileContent().sceneTip
        : state.physicsTemplate === "circuit"
          ? buildPhysicsCircuitContent().sceneTip
          : buildPhysicsBrakeContent().sceneTip,
    "化学": () => buildChemistryFeCuSO4Content().sceneTip,
    "数学": () => `观察函数 y = ${currentMathModel().expression} 在 x = ${formatMathNumber(state.p1)} 时，导数 y′ = ${currentMathModel().derivativeText} 如何给出切线斜率。`,
    "生物": () => `点击模型中的${selectedOrganelle().name}，查看结构类型、主要功能和记忆点。`
  };
  const tipLabel = state.subject === "化学" ? "实验现象" : "观察提示";
  const generic = activeGenericTemplate();
  elements.sceneTip.innerHTML = `<span>${tipLabel}</span>${generic ? buildGenericContent(generic.id).sceneTip : tips[state.subject]()}`;
  updateScene();
}

function clearDemoTimers() {
  state.demoTimers.forEach(timer => clearTimeout(timer));
  state.demoTimers = [];
}

function setReasoningStep(step, message) {
  if (!state.hasGenerated) return;
  state.reasonStep = step;
  renderReasoning();
  if (message) elements.sceneTip.innerHTML = message;
}

function clearReasoningTimers() {
  state.reasoningTimers.forEach(timer => clearTimeout(timer));
  state.reasoningTimers = [];
  state.reasoningAutoRun += 1;
}

function reasoningStepMessage(step) {
  const item = config().steps[step - 1];
  if (!item) return "";
  return `<span>${item[0]}</span>${item[2] || item[1]}`;
}

function applyReasoningStepEffect(step) {
  if (state.subject !== "生物") return;
  if (step === 2) renderCellDetail(defaultOrganelleForCellType());
  if (step === 3) {
    const target = state.cellType === "animal" ? "mitochondrion" : "chloroplast";
    if (currentCellOrganelleMap().has(target)) renderCellDetail(target);
  }
}

function activateReasoningStep(step, options = {}) {
  if (!state.hasGenerated) return;
  if (activeGenericTemplate()?.protocolFrame) {
    if (options.manual) seekExperimentStep(Number(step) - 1);
    return;
  }
  const maxStep = Math.max(config().steps.length, 4);
  const nextStep = Math.max(1, Math.min(maxStep, Number(step) || 1));
  if (options.manual) clearReasoningTimers();
  applyReasoningStepEffect(nextStep);
  setReasoningStep(nextStep, reasoningStepMessage(nextStep));
}

function scheduleReasoningAutoAdvance() {
  clearReasoningTimers();
  if (!state.hasGenerated || activeGenericTemplate()?.protocolFrame) return;
  const runId = state.reasoningAutoRun;
  const subject = state.subject;
  const question = state.generatedQuestion;
  const steps = Math.max(config().steps.length, 4);
  const delays = [300, 1500, 2700, 3900];

  for (let step = 1; step <= steps; step += 1) {
    const timer = setTimeout(() => {
      if (!state.hasGenerated || state.subject !== subject || state.generatedQuestion !== question) return;
      if (runId !== state.reasoningAutoRun) return;
      activateReasoningStep(step);
    }, delays[step - 1] ?? (420 + (step - 1) * 1800));
    state.reasoningTimers.push(timer);
  }
}

function playDemoSequence() {
  clearDemoTimers();
  resetExperiment();
  setDemoStep(3, "观察实验过程");
  const content = buildPhysicsBrakeContent();
  const vText = smartNumber(state.p1);
  const aText = smartNumber(state.p2);
  const sText = content.stopDistanceText;
  const sEq = eqSign(content.model.stopDistance);
  const playStartMs = 820;
  const experimentMs = (duration() / state.playbackRate) * 1000;
  const solveMs = playStartMs + Math.max(1200, experimentMs * 0.38);
  const verifyMs = playStartMs + Math.max(2400, experimentMs * 0.72);
  const finishMs = playStartMs + experimentMs + 160;
  setReasoningStep(1, `<span>观察目标</span>先看速度如何从 ${vText}m/s 逐步归零。`);
  // 演示固定讲“求刹车距离”的预设题
  state.demoTimers = [
    setTimeout(() => setReasoningStep(2, "<span>公式选择</span>没有给时间 t，直接用速度—位移关系式。"), 520),
    setTimeout(() => { if (!motionPreference.matches) playExperiment(); }, 820),
    setTimeout(() => setReasoningStep(3, `<span>代入求解</span>0² − ${vText}² = 2 × (−${aText}) × x，所以 x ${sEq} ${sText}m。`), solveMs),
    setTimeout(() => setReasoningStep(4, `<span>现象验证</span>小车速度归零时，停止点对应 ${aboutText(content.model.stopDistance)}${sText}m。`), verifyMs),
    setTimeout(() => {
      state.time = duration();
      updateScene();
      setReasoningStep(4, `<span>现象验证</span>速度归零，刹车距离稳定对应 ${sText}m。`);
    }, finishMs)
  ];
}
