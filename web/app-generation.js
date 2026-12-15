/* 大师实验室 · 生成实验（2026-12-14 从 app.js 拆出，代码逐字未改）。
   生成动画（三阶段进度浮层与时序常量）、按题目判断生成学科、本地模板接不住时转交 AI（handOffUnmatchedQuestion），
   生成入口 generateExperiment 和按本地方案搭建实验 buildLocalExperiment。
   生成按钮的事件绑定仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

const GENERATION_STAGES = [
  { label: "识别条件", text: "识别题干条件与问题目标", progress: 28 },
  { label: "匹配实验模板", text: "匹配可视化实验模板", progress: 63 },
  { label: "生成实验场景", text: "生成实验场景、公式与思维链", progress: 100 }
];

function clearGenerationTimers() {
  state.generationTimers.forEach(timer => clearTimeout(timer));
  state.generationTimers = [];
  // 正在等烧瓶视频开播的那次生成也作废，不再补排阶段计时。
  state.generationRun = (state.generationRun || 0) + 1;
}

const GENERATION_TIMING = Object.freeze({
  // complete → resolve 留出 760ms：完成徽章（.12s 起）和对勾（.30–.62s）画完后再生成实验页、退场。
  // 原来只留 360ms，退场时对勾还没开始画，就被暂停、淡出了。
  full: Object.freeze({ stageStarts: [0, 640, 1280], complete: 1900, resolve: 2660, exit: 460 }),
  reduced: Object.freeze({ stageStarts: [0, 260, 520], complete: 760, resolve: 940, exit: 0 })
});

const GENERATION_SUBJECT_KEYS = Object.freeze({ "物理": "physics", "化学": "chemistry", "数学": "mathematics", "生物": "biology" });

const GENERATION_KEYWORDS = /植物细胞|动物细胞|细胞壁|细胞膜|细胞核|液泡|叶绿体|线粒体|抛物线|切线斜率|切线|导数|单位圆|正弦|余弦|勾股定理|直角边|斜边|硫酸铜|铁粉|中和|硝酸钾|冷却结晶|刹车|制动|平抛|螺线管|欧姆定律|杠杆|凸透镜|浮力|液体压强|热平衡|电功率|机械效率/g;

function generationPrefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches === true;
}

function generationTiming() {
  return generationPrefersReducedMotion() ? GENERATION_TIMING.reduced : GENERATION_TIMING.full;
}

// Highlight the quantities the parser reads, so the "识别条件" step is visible on the user's own text.
function generationQuestionTokens(text) {
  const tokens = [];
  // Alternatives are tried in order, so a longer unit must precede its prefix (mL before m, mol/L before mol).
  const numberPattern = /[-−]?\d+(?:\.\d+)?\s*(?:m\/s²|m\/s\^?2|m\/s|km\/h|kg\/m³|g\/cm³|g\/mL|mol\/L|mol·L⁻¹|mol|kg|kJ|kW|kPa|kΩ|cm|mm|mL|ml|mA|mV|min|m²|m³|m|g|L|N|V|Ω|A|W|J|Pa|Hz|s|℃|°C|°|rad|毫升|升|%|匝|倍|个)?/g;
  let match;
  while ((match = numberPattern.exec(text)) && tokens.length < 6) {
    const previous = text[match.index - 1] || "";
    if (/[A-Za-z0-9_.]/.test(previous)) continue;
    tokens.push({ start: match.index, end: match.index + match[0].trimEnd().length });
  }
  // Questions with few quantities (math, biology) also mark their key concepts.
  if (tokens.length < 2) {
    GENERATION_KEYWORDS.lastIndex = 0;
    while ((match = GENERATION_KEYWORDS.exec(text)) && tokens.length < 4) {
      const start = match.index;
      const end = start + match[0].length;
      if (!tokens.some(token => start < token.end && end > token.start)) tokens.push({ start, end });
    }
  }
  return tokens.sort((left, right) => left.start - right.start);
}

function renderGenerationQuestion(question) {
  const container = elements.generationQuestion;
  if (!container) return;
  container.replaceChildren();
  const normalized = String(question ?? "").replace(/\s+/g, " ").trim();
  if (!normalized) {
    container.hidden = true;
    return;
  }
  const limit = 92;
  let cut = normalized.length;
  if (cut > limit) {
    // Do not split a number or unit at the ellipsis ("0.20" must not become "0…").
    cut = limit;
    while (cut > limit - 12 && /[\w.²³]/.test(normalized[cut - 1]) && /[\w.²³/]/.test(normalized[cut])) cut -= 1;
  }
  const text = cut < normalized.length ? `${normalized.slice(0, cut).trimEnd()}…` : normalized;
  let cursor = 0;
  generationQuestionTokens(text).forEach((token, index) => {
    if (token.start > cursor) container.append(document.createTextNode(text.slice(cursor, token.start)));
    const mark = document.createElement("mark");
    mark.className = "gen-token";
    mark.style.setProperty("--i", String(index));
    mark.textContent = text.slice(token.start, token.end);
    container.append(mark);
    cursor = token.end;
  });
  if (cursor < text.length) container.append(document.createTextNode(text.slice(cursor)));
  container.hidden = false;
}

function renderGenerationSteps(stages) {
  const list = elements.generationSteps;
  if (!list) return;
  list.replaceChildren(...stages.map((stage, index) => {
    const item = document.createElement("li");
    item.className = "gen-step";
    item.dataset.state = "pending";
    item.style.setProperty("--i", String(index));
    item.innerHTML = `
      <span class="gen-step-icon" aria-hidden="true"><i class="gen-step-spinner"></i><svg viewBox="0 0 20 20"><path d="m5.4 10.4 3 3 6.2-6.6"/></svg></span>
      <span class="gen-step-copy">
        <strong></strong>
        <span class="gen-step-detail"><span class="gen-step-skeleton" aria-hidden="true"><i></i><i></i></span><span class="gen-step-text"></span></span>
      </span>`;
    $("strong", item).textContent = stage.label;
    const detail = document.createElement("span");
    detail.textContent = stage.text;
    $(".gen-step-text", item).innerHTML = verticalizeFormulaHtml(detail.innerHTML);
    return item;
  }));
}

// 进度条只改 transform（由 GPU 合成），不改 width，避免进度推进时每一帧都重新布局。
function setGenerationProgress(percent) {
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  elements.generationProgress.style.transform = `translateX(${(value - 100).toFixed(2)}%)`;
}

function moveGenerationHighlight() {
  const highlight = elements.generationStepsHighlight;
  const active = elements.generationSteps && $('.gen-step[data-state="active"]', elements.generationSteps);
  if (!highlight) return;
  if (!active) {
    highlight.classList.remove("show");
    return;
  }
  highlight.style.setProperty("--y", `${active.offsetTop}px`);
  highlight.style.setProperty("--h", `${active.offsetHeight}px`);
  highlight.classList.add("show");
}

function setGenerationStage(index) {
  const stages = state.generationStages || GENERATION_STAGES;
  const stage = stages[index];
  if (!stage) return;
  const timing = generationTiming();
  const nextStart = index + 1 < timing.stageStarts.length ? timing.stageStarts[index + 1] : timing.complete;
  elements.generationOverlay.dataset.stage = String(index);
  window.MasterLabBrandMotion?.loaderStage(elements.generationOverlay, index, stage.progress);
  elements.generationStatus.textContent = `${stage.label}：${stage.text}`;
  elements.generationProgress.style.transitionDuration = `${Math.max(0, nextStart - timing.stageStarts[index])}ms`;
  setGenerationProgress(stage.progress);
  $$(".gen-step", elements.generationSteps).forEach((item, itemIndex) => {
    item.dataset.state = itemIndex < index ? "done" : itemIndex === index ? "active" : "pending";
  });
  moveGenerationHighlight();
}

function completeGenerationOverlay() {
  const overlay = elements.generationOverlay;
  overlay.dataset.stage = "complete";
  window.MasterLabBrandMotion?.loaderComplete(overlay);
  $$(".gen-step", elements.generationSteps).forEach(item => { item.dataset.state = "done"; });
  moveGenerationHighlight();
  elements.generationProgress.style.transitionDuration = "240ms";
  setGenerationProgress(100);
  elements.generationTitle.textContent = "实验已生成";
  elements.generationKicker.textContent = "READY";
  elements.generationStatus.textContent = "实验已生成";
}

function showGenerationOverlay(stages = null, options = {}) {
  clearGenerationTimers();
  state.generationStages = stages;
  setDemoStep(2, "识别题干并匹配实验");
  const overlay = elements.generationOverlay;
  const activeStages = (state.generationStages || GENERATION_STAGES).slice(0, 3).map((stage, index) => ({
    ...GENERATION_STAGES[index],
    ...stage
  }));
  state.generationStages = activeStages;
  overlay.classList.remove("is-leaving");
  // 手机版烧瓶是预渲染视频：loaderReset 返回“视频已开播（或放弃等待，最长约 1 秒）”的 Promise，
  // 阶段计时从那一刻开始，视频里的三个阶段和完成对勾与卡片步骤对齐。电脑版返回 null，计时立即开始。
  const flaskStarted = window.MasterLabBrandMotion?.loaderReset(overlay);
  overlay.dataset.subject = GENERATION_SUBJECT_KEYS[options.subject] || "physics";
  elements.generationTitle.textContent = "正在把题目生成实验";
  elements.generationKicker.textContent = "SEMANTIC INPUT";
  renderGenerationQuestion(options.question);
  renderGenerationSteps(activeStages);
  elements.generationProgress.style.transitionDuration = "0ms";
  setGenerationProgress(0);
  // 先在隐藏状态下准备好第一阶段（内容、高亮位置、进度起点），最后才加 .show。
  // 原来先显示再多次强制布局，每次都要重算整个等待层的样式，入场动画的前一两百毫秒在手机上被跳过。
  const compat = document.body.classList.contains("harmony-compat-mode");
  // Commit the 0% state before the first stage starts its progress transition.
  void elements.generationProgress.offsetWidth;
  // Bundled local templates do not need the simulated web generation delay.
  setGenerationStage(compat ? activeStages.length - 1 : 0);
  overlay.classList.add("show");
  overlay.setAttribute("aria-hidden", "false");
  if (compat) return Promise.resolve();

  const timing = generationTiming();
  const run = state.generationRun;
  return new Promise(resolve => {
    const startTimeline = () => {
      if (run !== state.generationRun) return;
      state.generationTimers = [
        ...timing.stageStarts.slice(1).map((delay, offset) => setTimeout(() => setGenerationStage(offset + 1), delay)),
        setTimeout(completeGenerationOverlay, timing.complete),
        setTimeout(resolve, timing.resolve)
      ];
    };
    if (typeof flaskStarted?.then === "function") flaskStarted.then(startTimeline, startTimeline);
    else startTimeline();
  });
}

// 等主线程空闲（实验页已绘制）再退场；最多等 260ms。Safari 没有 requestIdleCallback，固定等 120ms。
// 不用 requestAnimationFrame：实验动画按“同一时刻只有一个待执行的动画帧”验收。
function waitForGenerationSettle() {
  return new Promise(resolve => {
    let idle = 0;
    const finish = () => {
      clearTimeout(timer);
      if (idle && typeof cancelIdleCallback === "function") cancelIdleCallback(idle);
      resolve();
    };
    const timer = setTimeout(finish, typeof requestIdleCallback === "function" ? 260 : 120);
    if (typeof requestIdleCallback === "function") idle = requestIdleCallback(finish, { timeout: 260 });
  });
}

function hideGenerationOverlay() {
  clearGenerationTimers();
  state.generationStages = null;
  const overlay = elements.generationOverlay;
  const wasVisible = overlay.classList.contains("show");
  overlay.classList.remove("show");
  overlay.setAttribute("aria-hidden", "true");
  const exit = generationTiming().exit;
  if (!wasVisible || exit <= 0) return;
  overlay.classList.add("is-leaving");
  state.generationTimers = [setTimeout(() => overlay.classList.remove("is-leaving"), exit)];
}

function getGenerationSubject(question) {
  const selectedPreset = SUBJECTS[state.subject]?.question;
  if (selectedPreset && question === selectedPreset) return state.subject;
  return detectSubject(question);
}

// While the AI analyses an unmatched question (the public service can take minutes), another
// "生成实验" click cannot start a second analysis; it must say so instead of doing nothing.
let aiHandoffPending = false;
const AI_HANDOFF_BUSY_MESSAGE = "AI 正在分析上一题，请等它完成后再点“生成实验”识别新题";
const AI_HANDOFF_EDIT_MESSAGE = "AI 仍在分析上一题；完成后点击“生成实验”识别修改后的题目。";

async function handOffUnmatchedQuestion(parseResult, question, detected, allowAiFallback) {
  const message = parseResult?.message || "当前题目没有匹配到本地实验模板。";
  if (!allowAiFallback || !window.MasterLabAITutor?.resolveUnmatchedQuestion) {
    setRecognitionFeedback({ message }, true);
    showToast(message);
    return { mode: "unavailable" };
  }
  const button = $("#generateButton");
  setRecognitionPending("本地模板暂未匹配，正在请 AI 判断题型与所需条件……");
  button.classList.add("loading");
  $("span", button).textContent = "AI 分析中";
  aiHandoffPending = true;
  // .loading sets pointer-events:none; keep taps reaching generateExperiment so a second
  // click gets the busy notice (the handler still refuses to start another analysis).
  button.style.pointerEvents = "auto";
  button.setAttribute("aria-busy", "true");
  try {
    if (window.MasterLabInstant && window.MasterLabAITutor?.explainQuestion) {
      // Keep the existing route first: an equivalent question whose conditions all come from the
      // original is mapped onto a local interactive experiment. Only unmapped questions try a diagram.
      const mapped = await window.MasterLabAITutor.resolveUnmatchedQuestion({
        question,
        preferredSubject: detected,
        localMessage: message,
        mapOnly: true,
        acceptPlan: plan => mappedPlanFitsOriginal(question, plan?.question)
      });
      if (mapped?.mode === "experiment" && mappedPlanFitsOriginal(question, mapped.question)) return mapped;
      if (mapped?.mode === "unavailable") {
        window.MasterLabInstant.dismiss();
        setRecognitionPending("AI 模板识别暂不可用，原题与当前实验已保留。");
        const detail = elements.parseFeedback?.querySelector("strong");
        if (detail && mapped.message) detail.textContent = mapped.message;
        return mapped;
      }
      setRecognitionPending("暂无对应的交互实验模板，正在核对本题是否支持受力示意图……");
      const sceneResult = await window.MasterLabInstant.generate(question, detected);
      if (sceneResult.mode === "instant") {
        setRecognitionFeedback({ recognitionText: "已生成受力方向示意图，可放大查看或继续向导师提问。" });
        return sceneResult;
      }
      if (sceneResult.mode === "cancelled") { clearRecognitionFeedback(); return sceneResult; }
      const reason = sceneResult.code === "DECLINED" && sceneResult.reason ? String(sceneResult.reason) : "";
      setRecognitionPending(sceneResult.code === "DECLINED"
        ? "本题暂不支持受力图示，已保留题目并转入 AI 导师讲解。"
        : "本次图示未通过核查，已保留题目并转入 AI 导师讲解。");
      // The refusal reason is model text: insert it with textContent, never through the HTML template.
      const detail = reason && elements.parseFeedback?.querySelector("strong");
      if (detail) detail.textContent = `暂不绘图：${reason.length > 120 ? `${reason.slice(0, 120)}…` : reason} 已保留题目并转入 AI 导师讲解。`;
      return await window.MasterLabAITutor.explainQuestion(question, detected);
    }
    const result = await window.MasterLabAITutor.resolveUnmatchedQuestion({
      question,
      preferredSubject: detected,
      localMessage: message,
      acceptPlan: mapped => mappedPlanFitsOriginal(question, mapped?.question)
    });
    // 旧版导师脚本不认 acceptPlan 时在这里再核对一次，宁可不生成也不生成错的
    if (result?.mode === "experiment" && !mappedPlanFitsOriginal(question, result.question)) {
      setRecognitionFeedback({ message: "AI 匹配到的实验模板与原题条件不完全一致，为避免给出错误结果，未生成本地实验，可在问答页查看讲解。" }, true);
      return { mode: "unavailable" };
    }
    if (result?.mode === "explanation") {
      setRecognitionPending("当前题目暂无可视化实验模板，已转入 AI 导师讲解。");
    } else if (result?.mode === "unavailable") {
      setRecognitionFeedback({ message: "未匹配实验模板；AI 服务暂未完成分析，可在问答页重试。" }, true);
    }
    return result || { mode: "unavailable" };
  } finally {
    aiHandoffPending = false;
    button.style.pointerEvents = "";
    button.removeAttribute("aria-busy");
    button.classList.remove("loading");
    $("span", button).textContent = "生成实验";
  }
}

let experimentConditionsPending = false;
async function generateExperiment(options = {}) {
  const button = $("#generateButton");
  if (button.classList.contains("loading") || experimentConditionsPending) {
    if (aiHandoffPending && !options.shared) showToast(AI_HANDOFF_BUSY_MESSAGE);
    return;
  }
  const allowAiFallback = options.allowAiFallback !== false;
  state.userGeneratedOnce = true;
  if (state.autoDemoTimer) clearTimeout(state.autoDemoTimer);
  clearReasoningTimers();
  let question = String(options.questionOverride ?? $("#questionInput").value).trim();
  let displayQuestion = String(options.displayQuestion ?? question).trim();
  // A selection is consumed by exactly one attempt, including an aborted or unrelated question.
  const jouleFavorite = options.shared ? null : state.joulePendingFavorite;
  state.joulePendingFavorite = null;
  if (!question) {
    showToast("请先输入一道理科题目");
    return;
  }

  // Share imports already carry a validated local plan for the sender's experiment.
  if (!options.shared) {
    const inputBefore = $("#questionInput").value;
    const subjectBefore = state.subject;
    experimentConditionsPending = true;
    let prepared;
    try {
      prepared = await window.MasterLabQuestionConditions?.resolve(question, { forExperiment: true,
        isCurrent: () => $("#questionInput").value === inputBefore && state.subject === subjectBefore });
    } finally { experimentConditionsPending = false; }
    if (!prepared?.ok) {
      showToast(prepared?.cancelled ? "已保留题目，请补充或确认条件后再生成" : "条件检查组件未加载，请刷新后重试");
      return;
    }
    if (prepared.changed) {
      question = prepared.question;
      displayQuestion = question;
      $("#questionInput").value = question;
    }
  }

  const plan = options.shared ? window.MasterLabShare.planFor(options.shared)
    : options.mapped ? planLocalExperiment(question, MAPPED_PLAN_CONTEXT) : planLocalExperiment(question);
  const detected = plan.subject;
  if (!plan.ok) {
    const inputAtHandoff = $("#questionInput").value;
    const localReason = plan.localOnly ? { ...plan.parse, message: plan.parse.message + " 如需讲解，请主动打开 AI 导师提问。" } : plan.parse;
    const remote = await handOffUnmatchedQuestion(localReason, displayQuestion, detected, allowAiFallback && !plan.localOnly);
    // The student edited the question during the analysis: never overwrite the new text
    // with the old question or open the old question's experiment.
    if ($("#questionInput").value !== inputAtHandoff) {
      setRecognitionPending(`上一题的 AI 分析已结束${remote?.mode === "explanation" ? "，讲解在 AI 导师中" : ""}；题目已修改，点击“生成实验”识别当前题目。`);
      return;
    }
    if (remote?.mode === "experiment") {
      $("#questionInput").value = remote.question;
      await generateExperiment({ questionOverride: remote.question, displayQuestion, allowAiFallback: false, mapped: true });
    }
    return;
  }
  // 手机与电脑播放同一套生成动画；手机版另外把实验页作为一页打开（可返回首页或实验库）
  const phonePage = !options.shared && phoneLabLayout();
  button.classList.add("loading");
  $("span", button).textContent = "生成中";
  try {
    return await buildLocalExperiment(plan, displayQuestion, options, phonePage, jouleFavorite);
  } finally {
    button.classList.remove("loading");
    $("span", button).textContent = "生成实验";
    hideGenerationOverlay();
  }
}

async function buildLocalExperiment(plan, displayQuestion, options, phonePage, jouleFavorite = null) {
  const detected = plan.subject;
  window.MasterLabPhotosynthesisLearning?.clear(elements.genericPhysicsVisual);
  // A prompt can switch subjects without clicking a subject tab. Save the
  // still-active experiment before assigning the new template and parameters.
  if (detected !== state.subject) saveCurrentSubjectSnapshot();
  window.MasterLabShare?.leaveContext();
  window.MasterLabInstant?.dismiss();
  let physicsParse = null;
  let boardSliderParse = null;
  let solenoidParse = null;
  let projectileParse = null;
  let circuitParse = null;
  let genericParse = null;
  let chemistryParse = null;
  let mathParse = null;
  let templateRecognition = null;
  if (plan.kind === "boardSlider") {
    boardSliderParse = plan.parse;
    state.subject = "物理";
    state.physicsTemplate = "boardSlider";
    state.boardSliderParams = { ...boardSliderParse.params };
    state.p1 = boardSliderParse.initialSpeed;
    state.p2 = boardSliderParse.boardLength;
    syncPhysicsBoardSliderContent(state.boardSliderParams);
    setRecognitionFeedback(boardSliderParse);
  } else if (plan.kind === "solenoid") {
    solenoidParse = plan.parse;
    state.subject = "物理";
    state.physicsTemplate = "solenoid";
    state.p1 = solenoidParse.current;
    state.p2 = solenoidParse.turns;
    state.solenoidViewEnd = solenoidParse.viewEnd;
    state.solenoidWindingDirection = solenoidParse.windingDirection;
    state.solenoidHasCore = solenoidParse.hasCore;
    state.solenoidPaused = false;
    state.solenoidRotateX = 0;
    state.solenoidRotateY = 0;
    state.solenoidZoom = 1;
    syncPhysicsSolenoidContent(solenoidParse.current, solenoidParse.turns, solenoidParse);
    setRecognitionFeedback(solenoidParse);
  } else if (plan.kind === "projectile") {
    projectileParse = plan.parse;
    state.subject = "物理";
    state.physicsTemplate = "projectile";
    state.projectileGravity = projectileParse.gravity;
    state.projectileAsk = projectileParse.projectileAsk || null;
    state.p1 = projectileParse.speed;
    state.p2 = projectileParse.height;
    syncPhysicsProjectileContent(projectileParse.speed, projectileParse.height);
    syncPhysicsControlsFromState();
    setRecognitionFeedback(projectileParse);
  } else if (plan.kind === "extra") {
    // 任一学科的通用模板：学科取自模板登记的 subject
    genericParse = plan.parse;
    if (genericParse.templateId === "jouleHeating") {
      window.MasterLabJoule?.clear();
      const comparison = jouleFavorite?.question === displayQuestion
        ? window.MasterLabJouleQuestions.comparison(displayQuestion, jouleFavorite.comparison)
        : null;
      if (comparison) {
        const [p1, p2] = comparison.params;
        genericParse = { ...genericParse, p1, p2, fixed: { ...genericParse.fixed, ...comparison.mode } };
      }
    }
    if (window.MasterLabGeneticsData?.byId[genericParse.templateId]) window.MasterLabGeneticsUI?.clearAll();
    const genericSubject = GENERIC_TEMPLATES[genericParse.templateId].subject;
    state.subject = genericSubject;
    setSubjectTemplate(genericSubject, genericParse.templateId);
    state.extraFixed = { ...state.extraFixed, [genericParse.templateId]: genericParse.fixed };
    state.p1 = genericParse.p1;
    state.p2 = genericParse.p2;
    state.genericQuestionBaseline = GENERIC_TEMPLATES[genericParse.templateId].resetToQuestion
      ? { id: genericParse.templateId, question: displayQuestion } : null;
    syncGenericContent(genericParse.templateId, genericParse.p1, genericParse.p2);
    syncPhysicsControlsFromState();
    setRecognitionFeedback(genericParse);
  } else if (plan.kind === "circuit") {
    circuitParse = plan.parse;
    state.subject = "物理";
    state.physicsTemplate = "circuit";
    state.circuitSolve = circuitParse.circuitSolve || null;
    state.p1 = circuitParse.voltage;
    state.p2 = circuitParse.resistance;
    syncPhysicsCircuitContent(circuitParse.voltage, circuitParse.resistance);
    syncPhysicsControlsFromState();
    setRecognitionFeedback(circuitParse);
  } else if (plan.kind === "brake") {
    physicsParse = plan.parse;
    state.subject = "物理";
    state.physicsTemplate = "brake";
    state.brakeMode = physicsParse.mode || "constant";
    state.brakeAsk = physicsParse.brakeAsk || null;
    state.brakeGravity = physicsParse.gravity || 9.8;
    state.brakeMass = physicsParse.mass || state.brakeMass || 1000;
    state.p1 = physicsParse.v0;
    state.p2 = physicsParse.parameter ?? physicsParse.aAbs;
    syncPhysicsBrakeContent(state.p1, state.p2, {
      mode: state.brakeMode,
      gravity: state.brakeGravity,
      mass: state.brakeMass
    });
    syncPhysicsControlsFromState();
    setRecognitionFeedback(physicsParse);
  } else if (plan.kind === "chemistry") {
    chemistryParse = plan.parse;
    state.subject = "化学";
    state.chemGiven = chemistryParse.chemGiven || null;
    state.chemForm = chemistryForm(chemistryParse.chemForm);
    // 足量的一方滑块锁定，状态里的数值不参与计算
    state.p1 = chemistryParse.p1 ?? 0;
    state.p2 = chemistryParse.p2 ?? 0;
    syncChemistryFeCuSO4Content();
    setRecognitionFeedback(chemistryParse);
  } else if (plan.kind === "math") {
    mathParse = plan.parse;
    state.subject = "数学";
    state.mathModel = mathParse.model;
    state.p1 = mathParse.x;
    state.p2 = 1;
    syncMathContent(mathParse.x, mathParse.model);
    setRecognitionFeedback(mathParse);
  } else if (plan.kind === "biology") {
    const cellType = plan.parse.cellType;
    state.cellType = cellType;
    state.cellLevel = plan.parse.cellLevel;
    state.cellLevelLocked = Boolean(plan.parse.cellLevelLocked);
    syncBiologyContent(cellType, state.cellLevel);
    templateRecognition = biologyTemplateRecognition();
    state.subject = "生物";
    state.p1 = -10;
    state.p2 = currentCellOrganelles().length;
    state.selectedOrganelle = defaultOrganelleForCellType(cellType);
    resetBiologyCellModel();
    setRecognitionFeedback(templateRecognition);
  }

  clearDemoTimers();
  const generationStages = solenoidParse
    ? SUBJECTS["物理"].generationStages
    : boardSliderParse
    ? SUBJECTS["物理"].generationStages
    : projectileParse
    ? SUBJECTS["物理"].generationStages
    : circuitParse
    ? SUBJECTS["物理"].generationStages
    : genericParse
    ? SUBJECTS[GENERIC_TEMPLATES[genericParse.templateId].subject].generationStages
    : physicsParse
    ? SUBJECTS["物理"].generationStages
    : chemistryParse
      ? SUBJECTS["化学"].generationStages
      : mathParse
        ? SUBJECTS["数学"].generationStages
        : templateRecognition
          ? SUBJECTS["生物"].generationStages
      : null;
  if (!options.shared) await showGenerationOverlay(generationStages, { question: displayQuestion, subject: detected });
  applySubject(detected, false);
  if (genericParse) {
    syncGenericContent(genericParse.templateId, genericParse.p1, genericParse.p2);
    syncPhysicsControlsFromState();
    refreshGeneratedSubjectSurface(GENERIC_TEMPLATES[genericParse.templateId].subject, { preserveProblemText: true });
  }
  if (options.shared) window.MasterLabShare.applyParameters(options.shared);
  $("#questionInput").value = displayQuestion;
  $("#problemText").textContent = displayQuestion;
  state.generatedQuestion = displayQuestion;
  if (solenoidParse) setRecognitionFeedback(solenoidParse);
  if (boardSliderParse) setRecognitionFeedback(boardSliderParse);
  if (projectileParse) setRecognitionFeedback(projectileParse);
  if (circuitParse) setRecognitionFeedback(circuitParse);
  if (genericParse) setRecognitionFeedback(genericParse);
  if (physicsParse) setRecognitionFeedback(physicsParse);
  if (chemistryParse) setRecognitionFeedback(chemistryParse);
  if (mathParse) setRecognitionFeedback(mathParse);
  if (templateRecognition) setRecognitionFeedback(templateRecognition);
  state.generatedSubjects.add(detected);
  saveCurrentSubjectSnapshot();
  state.generated = Math.min(3, state.generated + 1);
  clearDemoTimers();
  resetExperiment({ restoreQuestion: false });
  updateGradeTag();
  dispatchAIContextChanged();
  setDemoStep(3, "点击播放或请求 AI 导师提示");
  // 实验页先在等待层后面完成样式、布局和首次绘制，再开始退场。原来退场和这些主线程工作挤在同一帧里，
  // 退场动画被跳过大半，看起来是“卡一下后突然消失”。
  if (!options.shared && generationTiming().exit > 0 && !document.body.classList.contains("harmony-compat-mode")) {
    await waitForGenerationSettle();
  }
  if (!options.shared) {
    // 手机：实验页在生成动画后面翻到顶部，动画退场后直接看到实验页；电脑：滚到实验卡
    if (phonePage) {
      window.dispatchEvent(new Event("masterlab:phone-experiment-open"));
      focusExperimentCard();
    }
    else setTimeout(focusExperimentCard, 80);
    scheduleReasoningAutoAdvance();
  }
  if (!options.shared && !phonePage) showToast(boardSliderParse ? "木板—滑块实验已生成，点击播放观察相对运动" : solenoidParse ? "通电螺线管实验已生成，可反转电流或插入铁芯观察" : projectileParse ? "平抛实验已生成，点击播放观察轨迹" : circuitParse ? "欧姆定律电路已生成，可调电压和电阻观察电流" : genericParse?.templateId === "leafDisks" ? "高中光合作用教材流程已生成，可播放或回看六步操作": genericParse?.templateId === "photosynthesis" ? "教材光合作用实验已生成，可播放或回看六步操作" : genericParse ? `${GENERIC_TEMPLATES[genericParse.templateId].subject}典型题模板已生成，可拖动参数观察变化` : detected === "生物" ? "生物模型已生成，可拖动旋转或点击结构识别" : `${detected}实验已生成，点击播放开始观察`);
  return true;
}
