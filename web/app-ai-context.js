/* 大师实验室 · AI 上下文与导师反馈（2026-12-14 从 app.js 拆出，代码逐字未改）。
   发给 AI 导师的实验上下文（模板编号与参数名对照、学段讲法、buildMasterLabAIContext）、导师调整参数的入口 applyAIParameterPatch、
   上下文变化事件，以及实验卡上提示 / 挑战题的反馈显示和挑战题取值。
   window.MasterLabAIHost 的导出、提示与挑战按钮的事件处理仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

function hideMentorFeedback() {
  if (!elements.mentorFeedback) return;
  elements.mentorFeedback.className = "mentor-feedback";
  elements.mentorFeedback.innerHTML = "";
}

function showMentorFormulaFeedback() {
  if (!elements.mentorFeedback) return;
  const content = buildPhysicsBrakeContent();
  elements.mentorFeedback.className = "mentor-feedback show formula";
  elements.mentorFeedback.innerHTML = `
    <span>核心公式</span>
    <strong>${verticalizeFormulaHtml(content.formula)}</strong>
    <p>${verticalizeFormulaHtml(content.formulaHtml)}</p>
  `;
}

function showMentorChallengeFeedback(previous, next) {
  if (!elements.mentorFeedback) return;
  elements.mentorFeedback.className = "mentor-feedback show challenge";
  elements.mentorFeedback.innerHTML = `
    <span>变式题已加载</span>
    <strong>题目参数已同步更新</strong>
    <p>初速度 <em>${smartNumber(previous.v0)} → ${smartNumber(next.v0)}m/s</em>｜停止距离 <em>${aboutText(previous.stopDistance)}${smartNumber(previous.stopDistance)} → ${aboutText(next.stopDistance)}${smartNumber(next.stopDistance)}m</em></p>
  `;
}

function frictionChallengeMu(mu) {
  const up = Number((mu + 0.1).toFixed(6));
  return up <= PHYSICS_FRICTION_BRAKE_LIMITS.muMax ? up : Math.max(PHYSICS_FRICTION_BRAKE_LIMITS.muMin, Number((mu - 0.1).toFixed(6)));
}

function linearDragChallengeK(k, mass = state.brakeMass) {
  const bounds = linearDragKBounds(mass);
  const up = k * 1.5;
  return up <= bounds.max ? up : Math.max(bounds.min, k * 0.75);
}

function projectileChallengeSpeed(speed) {
  let next = Math.round(speed * 1.5);
  if (next > PROJECTILE_LIMITS.speedMax || next === speed) next = Math.round(speed * 0.75);
  return clamp(next, PROJECTILE_LIMITS.speedMin, PROJECTILE_LIMITS.speedMax);
}

function circuitChallengeVoltage(voltage) {
  return voltage * 2 <= CIRCUIT_LIMITS.voltageMax ? voltage * 2 : Math.max(CIRCUIT_LIMITS.voltageMin, voltage / 2);
}

function solenoidChallengeCurrent(current) {
  return current * 2 <= SOLENOID_LIMITS.currentMax ? current * 2 : Math.max(SOLENOID_LIMITS.currentMin, current / 2);
}

function chemistryChallengeFe(feMass) {
  return feMass * 2 <= CHEMISTRY_CONSTANTS.feMassMax ? feMass * 2 : Math.max(CHEMISTRY_CONSTANTS.feMassMin, feMass / 2);
}

function nextPhysicsChallengeSpeed(currentSpeed) {
  let next = Math.round(currentSpeed * 1.5);
  if (next > PHYSICS_BRAKE_LIMITS.speedMax || next === currentSpeed) {
    next = Math.round(currentSpeed * 0.75);
  }
  if (next === currentSpeed) next += currentSpeed < PHYSICS_BRAKE_LIMITS.speedMax ? 5 : -5;
  return Math.max(PHYSICS_BRAKE_LIMITS.speedMin, Math.min(PHYSICS_BRAKE_LIMITS.speedMax, next));
}

const AI_TEMPLATE_ID_MAP = Object.freeze({
  brake: "brake",
  solenoid: "solenoid",
  boardSlider: "board_slider",
  projectile: "projectile",
  circuit: "ohm_circuit",
  lever: "lever",
  lens: "lens",
  buoyancy: "buoyancy",
  friction: "friction",
  lampPower: "lamp_power",
  seriesCircuit: "series_circuit",
  heatBalance: "heat_balance",
  liquidPressure: "liquid_pressure",
  efficiency: "efficiency",
  sound: "sound"
});

const AI_PARAMETER_NAMES = Object.freeze({
  lever: ["leftForce", "leftArm"],
  lens: ["objectDistance", "focalLength"],
  buoyancy: ["displacedVolume", "density"],
  friction: ["normalForce", "frictionCoefficient"],
  lamp_power: ["voltage", "current"],
  series_circuit: ["voltage", "resistance"],
  heat_balance: ["hotWaterMass", "hotTemperature"],
  liquid_pressure: ["depthCm", "density"],
  efficiency: ["loadForce", "pullForce"],
  sound: ["frequency", "amplitudePercent"]
});

// 只有服务端协议里登记过的模板才有 AI 模板标识；其他通用模板（并联、平面镜、数学新模板等）返回空字符串
function currentAITemplateId() {
  const generic = activeGenericTemplate();
  if (generic) {
    // 同一模板的另一种讲法参数含义不同（如初中摩擦的“接触面”不是动摩擦因数），不能套用协议参数
    const compatible = generic.protocolCompatible ? generic.protocolCompatible(generic.fixedWithDefaults(state.extraFixed?.[generic.id])) : true;
    return compatible ? AI_TEMPLATE_ID_MAP[generic.id] || "" : "";
  }
  // 足量题只有一种反应物有用量，不能按协议的“铁质量 + 硫酸铜质量”两参数发送
  if (state.subject === "化学") return chemistryForm().excess ? "" : "fe_cuso4";
  if (state.subject === "数学") return "tangent";
  if (state.subject === "生物") return "cell";
  return AI_TEMPLATE_ID_MAP[state.physicsTemplate] || "";
}

function currentAIParameters(templateId = currentAITemplateId()) {
  if (templateId === "brake") {
    const model = physicsBrakeModel();
    return { initialSpeed: model.v0, deceleration: model.aAbs };
  }
  if (templateId === "solenoid") return { current: state.p1, turns: state.p2 };
  if (templateId === "board_slider") return { initialSpeed: state.p1, boardLength: state.p2 };
  if (templateId === "projectile") return { horizontalSpeed: state.p1, height: state.p2 };
  if (templateId === "ohm_circuit") return { voltage: state.p1, resistance: state.p2 };
  if (templateId === "fe_cuso4") return { ironMass: state.p1, copperSulfateMass: chemistryForm().level === "junior" ? state.p2 : state.p2 * 160 };
  if (templateId === "tangent") return { coefficient: 1, pointX: state.p1 };
  if (templateId === "cell") return { cellType: state.cellType === "animal" ? 0 : 1 };
  const parameterNames = AI_PARAMETER_NAMES[templateId];
  return parameterNames ? { [parameterNames[0]]: state.p1, [parameterNames[1]]: state.p2 } : {};
}

// 学段放进 deterministicResult：服务端只保留 context 的固定字段，新增顶层字段会被丢弃
const GRADE_LEVEL_GUIDES = Object.freeze({
  junior: "学生选择初中学段：讲解优先用初中方法。化学按相对分子质量列质量比，不用物质的量；数学不用导数，用配方法、图像和顶点坐标公式；物理按初中教材的说法。题目本身需要高中知识时照常解答，并说明属于高中内容。",
  senior: "学生选择高中学段：按高中教材讲解，可以使用物质的量、导数等高中方法。"
});

function gradeLevelContext(contentLevel = "") {
  const context = {
    gradeLevel: GRADE_LEVEL_LABELS[state.gradeLevel],
    levelGuide: GRADE_LEVEL_GUIDES[state.gradeLevel]
  };
  if (contentLevel && contentLevel !== state.gradeLevel) context.contentLevel = `${GRADE_LEVEL_LABELS[contentLevel]}内容`;
  return context;
}

function dispatchAIContextChanged(reason = "context") {
  window.dispatchEvent(new CustomEvent("masterlab:context-changed", { detail: { reason } }));
}

function buildMasterLabAIContext() {
  const instantContext = window.MasterLabInstant?.getContext();
  if (instantContext) return instantContext;
  // Read the original notation, not concatenated numerator/denominator or the
  // visual order of simultaneous scripts. This keeps display DOM out of AI data.
  const displayedSource = node => window.ScienceFormula?.sourceText(node) ?? node?.textContent ?? "";
  const questionInput = $("#questionInput");
  // The prefilled sample is not the student's problem until it has been generated;
  // otherwise a question asked from the home-page AI entry would be tied to it.
  const untouchedSample = !state.hasGenerated && questionInput && questionInput.value === questionInput.defaultValue;
  const inputQuestion = untouchedSample ? "" : questionInput?.value.trim() || "";
  const generatedQuestion = state.generatedQuestion || "";
  const currentExperimentIsActive = state.hasGenerated && generatedQuestion && inputQuestion === generatedQuestion;
  if (!currentExperimentIsActive) {
    const genetics = window.MasterLabGeneticsQuestions?.plan(inputQuestion);
    const joule = window.MasterLabJouleQuestions?.plan(inputQuestion);
    const localGap = [genetics, joule].find(plan => plan?.owned && !plan.ok);
    return {
      mode: "question",
      subject: localGap?.subject || state.subject,
      originalQuestion: inputQuestion,
      templateId: "",
      parameters: {},
      deterministicResult: gradeLevelContext(),
      formula: "",
      currentStep: localGap ? ("本地核对未通过：" + localGap.parse.message).slice(0, 600) : ""
    };
  }
  const metricText = elements.metricLabels.map((label, index) => {
    const value = displayedSource(elements.metricValues[index]);
    const unit = displayedSource(elements.metricUnits[index]);
    return `${displayedSource(label) || "参数"} ${value}${unit}`.trim();
  }).join("｜");
  const currentReasoning = $(".reason-step.active") || $(`.reason-step[data-step="${state.reasonStep}"]`);
  const templateId = currentAITemplateId();
  // 没有协议模板标识的通用模板：按题目问答模式发送（服务端会拒收 experiment + 空模板），
  // 确定性结果取自模板模型本身，不取动画中途的读数，也不扩展 AI 协议
  const genericModel = !templateId && activeGenericTemplate() ? buildGenericContent().model : null;
  return {
    mode: templateId ? "experiment" : "question",
    subject: state.subject,
    title: config().title,
    originalQuestion: generatedQuestion,
    templateId,
    parameters: templateId ? currentAIParameters(templateId) : {},
    deterministicResult: {
      resultText: (genericModel?.conclusion || displayedSource(elements.sceneTip)).trim().slice(0, 300),
      metrics: (genericModel ? [genericModel.contextParameters, ...genericModel.facts.map(item => `${item.label}：${item.value}`)].filter(Boolean).join("｜") : metricText).slice(0, 300),
      ...gradeLevelContext(experimentLevelInfo()?.content)
    },
    formula: displayedSource($(".formula-spotlight strong")).trim().slice(0, 600),
    currentStep: (genericModel && activeGenericTemplate()?.stepContext
      ? activeGenericTemplate().stepContext(state.time / duration())
      : displayedSource(currentReasoning)).replace(/\s+/g, " ").trim().slice(0, 600)
  };
}

function applyAIParameterPatch(patch) {
  if (!state.hasGenerated || !patch || currentAITemplateId() === "") {
    return { ok: false, message: "请先生成一个可交互实验" };
  }
  const templateId = currentAITemplateId();
  if (templateId === "cell" && patch.parameterKey === "cellType") {
    switchBiologyCellType(Number(patch.nextValue) === 0 ? "animal" : "plant");
    saveCurrentSubjectSnapshot();
    dispatchAIContextChanged("parameters");
    showToast("已按确认切换细胞模型");
    return { ok: true };
  }
  const bindings = {
    brake: { initialSpeed: [0, value => value], deceleration: [1, value => value] },
    solenoid: { current: [0, value => value], turns: [1, value => value] },
    board_slider: { initialSpeed: [0, value => value], boardLength: [1, value => value] },
    projectile: { horizontalSpeed: [0, value => value], height: [1, value => value] },
    ohm_circuit: { voltage: [0, value => value], resistance: [1, value => value] },
    // 初中讲法的第二个滑块就是硫酸铜质量（g），高中是物质的量（mol）
    fe_cuso4: { ironMass: [0, value => value], copperSulfateMass: [1, value => (chemistryForm().level === "junior" ? value : value / 160)] },
    tangent: { pointX: [0, value => value] }
  };
  const extraNames = AI_PARAMETER_NAMES[templateId];
  if (extraNames) {
    bindings[templateId] = {
      [extraNames[0]]: [0, value => value],
      [extraNames[1]]: [1, value => value]
    };
  }
  const binding = bindings[templateId]?.[patch.parameterKey];
  if (!binding) return { ok: false, message: "当前实验不支持应用这项参数建议" };
  const [rangeIndex, convert] = binding;
  const range = elements.ranges[rangeIndex];
  const converted = Number(convert(Number(patch.nextValue)));
  if (!range || !Number.isFinite(converted) || converted < Number(range.min) || converted > Number(range.max)) {
    return { ok: false, message: "建议值超出当前实验允许范围" };
  }
  range.value = String(converted);
  updateParameters(true, { syncQuestion: true });
  saveCurrentSubjectSnapshot();
  dispatchAIContextChanged();
  showToast("已按确认应用 AI 导师的参数建议");
  return { ok: true };
}
