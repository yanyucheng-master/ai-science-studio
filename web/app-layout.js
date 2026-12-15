/* 大师实验室 · 页面布局与外观（2026-12-14 从 app.js 拆出，代码逐字未改）。
   按学科切换页面外观（body 类名、场景类名、侧栏标题、识别结果标签、学科标签高亮）、手机版判断 phoneLabLayout、
   生成后聚焦实验卡、实验全屏。
   全屏按钮、窗口尺寸变化等事件绑定仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

function updateSubjectBodyClass(subject = state.subject) {
  document.body.classList.toggle("subject-physics-active", subject === "物理");
  document.body.classList.toggle("subject-chemistry-active", subject === "化学");
  document.body.classList.toggle("subject-math-active", subject === "数学");
  document.body.classList.toggle("subject-biology-active", subject === "生物");
  document.body.classList.toggle("subject-solenoid-active", subject === "物理" && state.physicsTemplate === "solenoid" && state.hasGenerated);
  document.body.classList.toggle("subject-circuit-active", subject === "物理" && state.physicsTemplate === "circuit" && state.hasGenerated);
  document.body.classList.toggle("subject-board-slider-active", subject === "物理" && state.physicsTemplate === "boardSlider" && state.hasGenerated);
  document.body.classList.toggle("subject-extra-physics-active", subject === "物理" && isExtraPhysicsTemplate() && state.hasGenerated);
  document.body.classList.toggle("subject-generic-template-active", Boolean(activeGenericTemplate(subject)) && state.hasGenerated);
  const template = activeGenericTemplate(subject);
  document.body.classList.toggle("experiment-step-playback", Boolean(template?.protocolSteps || template?.manualSteps) && state.hasGenerated);
  document.body.classList.toggle("experiment-static-playback", Boolean(template && !template.motion) && state.hasGenerated);
}

function setActiveSubjectTab(subject) {
  $$(".subject-tab").forEach(tab => {
    const active = tab.dataset.subject === subject;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
}

function physicsSceneClassName() {
  if (state.physicsTemplate === "boardSlider") return "board-slider";
  if (state.physicsTemplate === "solenoid") return "solenoid";
  if (state.physicsTemplate === "projectile") return "projectile";
  if (state.physicsTemplate === "circuit") return "circuit";
  return "physics";
}

function physicsSideKicker() {
  if (state.physicsTemplate === "boardSlider") return "高中拓展 × 相对运动";
  if (state.physicsTemplate === "solenoid") return "安培定则 × 变量探究";
  if (state.physicsTemplate === "projectile") return "运动合成 × 轨迹验证";
  if (state.physicsTemplate === "circuit") return "欧姆定律 × 变量探究";
  if (state.brakeMode === "friction") return "受力分析 × 摩擦制动";
  if (state.brakeMode === "linear_drag") return "高中拓展 × 变力模型";
  return "公式 × 过程联动";
}

function physicsRecognitionResult() {
  if (state.physicsTemplate === "boardSlider") {
    return { ok: true, subject: "物理", type: "board_slider", recognitionText: buildPhysicsBoardSliderContent().recognitionText };
  }
  if (state.physicsTemplate === "solenoid") {
    return { ok: true, subject: "物理", type: "solenoid_electromagnet", recognitionText: buildPhysicsSolenoidContent().recognitionText };
  }
  if (state.physicsTemplate === "projectile") {
    return { ok: true, subject: "物理", type: "projectile_motion", recognitionText: buildPhysicsProjectileContent().recognitionText };
  }
  if (state.physicsTemplate === "circuit") {
    return { ok: true, subject: "物理", type: "ohms_law_circuit", recognitionText: buildPhysicsCircuitContent().recognitionText };
  }
  const content = buildPhysicsBrakeContent();
  return {
    ok: true,
    subject: "物理",
    type: content.model.mode === "linear_drag" ? "linear_drag_braking" : content.model.mode === "friction" ? "friction_braking" : "braking_distance",
    recognitionText: content.recognitionText
  };
}

// 场景、侧栏标题和识别结果：通用模板优先（任一学科），其次是各学科的专用实验
function sceneClassFor(subject = state.subject) {
  const generic = activeGenericTemplate(subject);
  if (generic) return generic.scene || "generic-physics";
  if (subject === "物理") return physicsSceneClassName();
  return subject === "化学" ? "chemistry" : subject === "数学" ? "math" : "biology";
}

function sideKickerFor(subject = state.subject) {
  if (activeGenericTemplate(subject)) return `${buildGenericContent(activeGenericId(subject)).block} × 典型题型模板`;
  if (subject === "生物") return "结构 × 功能联动";
  if (subject === "物理") return physicsSideKicker();
  return "公式 × 过程联动";
}

function sideHeadingFor(subject = state.subject) {
  if (activeGenericTemplate(subject)) return "解题路径";
  if (subject === "生物") return "结构识别路径";
  return subject === "物理" && state.physicsTemplate !== "brake" ? "解题路径" : "解题思维链";
}

function recognitionResultFor(subject = state.subject) {
  if (activeGenericTemplate(subject)) return genericRecognitionResult(subject);
  if (subject === "物理") return physicsRecognitionResult();
  if (subject === "化学") return { ok: true, recognitionText: buildChemistryFeCuSO4Content().recognitionText };
  if (subject === "数学") return parseMathTangentQuestion(state.generatedQuestion);
  return biologyTemplateRecognition();
}

function focusExperimentCard() {
  if (!elements.experimentCard) return;
  if (phoneLabLayout()) {
    window.scrollTo({ top: 0, behavior: "instant" });
    $(".phone-back")?.focus({ preventScroll: true });
    return;
  }
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const top = elements.experimentCard.getBoundingClientRect().top + window.scrollY - 18;
  window.scrollTo({
    top: Math.max(0, top),
    behavior: reducedMotion ? "auto" : "smooth"
  });
}

// 手机版布局：竖屏 ≤640px，或横屏矮屏的触屏手机；平板（短边 ≥ 500px）与电脑使用宽屏版。
// mobile-shell.js、ai-tutor.js 使用同一条件。
function phoneLabLayout() {
  return !document.body.matches(".demo-mode, .harmony-compat-mode") &&
    matchMedia("(max-width: 640px), (orientation: landscape) and (max-height: 500px) and (pointer: coarse)").matches;
}

function syncFullscreenButtons() {
  const active = elements.experimentCard?.classList.contains("immersive-mode") || document.fullscreenElement === elements.experimentCard;
  elements.fullscreenButtons.forEach(button => {
    button.classList.toggle("fullscreen-active", active);
    button.setAttribute("aria-label", active ? "退出全屏" : "全屏查看实验");
    button.setAttribute("aria-pressed", String(active));
  });
}

function setExperimentFullscreen(active) {
  elements.experimentCard?.classList.toggle("immersive-mode", active);
  document.body.classList.toggle("fullscreen-lock", active);
  syncFullscreenButtons();
}

function toggleExperimentFullscreen() {
  setExperimentFullscreen(!elements.experimentCard?.classList.contains("immersive-mode"));
}
