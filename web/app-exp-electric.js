/* 大师实验室 · 电学专用实验：串联电路、通电螺线管（2026-12-13 从 app.js 拆出，代码逐字未改）。
   取值范围、计算模型、题目解析、实验内容与题目文字生成，螺线管画布绘制（线圈、磁感线、小磁针、磁极）和电路电流动画同步。
   动画状态变量（circuitMotion、solenoidMotionTime 等）、螺线管拖动等控件事件仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

const SOLENOID_LIMITS = {
  currentMin: 0.1,
  currentMax: 2,
  turnsMin: 100,
  turnsMax: 500
};

const CIRCUIT_LIMITS = {
  voltageMin: 1,
  voltageMax: 24,
  resistanceMin: 1,
  resistanceMax: 20
};

function solenoidModel(
  current = state.p1,
  turns = state.p2,
  viewEnd = state.solenoidViewEnd,
  windingDirection = state.solenoidWindingDirection,
  hasCore = state.solenoidHasCore
) {
  const observedPole = windingDirection === "counterclockwise" ? "N" : "S";
  const leftPole = viewEnd === "left" ? observedPole : (observedPole === "N" ? "S" : "N");
  const rightPole = leftPole === "N" ? "S" : "N";
  const base = (current / 0.5) * (turns / 200) * (hasCore ? 1.65 : 1);
  const strengthLevel = base < 0.75 ? "较弱" : base < 1.6 ? "中等" : base < 3 ? "较强" : "很强";
  const visualStrength = clamp((base - 0.25) / 4, 0.16, 1);
  return {
    current,
    turns,
    viewEnd,
    windingDirection,
    hasCore,
    leftPole,
    rightPole,
    strengthLevel,
    visualStrength,
    observedPole,
    isReversed: leftPole === "S"
  };
}

function buildSolenoidQuestionText(model = solenoidModel()) {
  const directionText = model.windingDirection === "counterclockwise" ? "逆时针" : "顺时针";
  const viewText = model.viewEnd === "left" ? "左端" : "右端";
  const changes = [];
  if (model.current < 1 - 1e-9) changes.push("将电流增大到1.0A");
  if (model.turns < 400) changes.push(changes.length ? "线圈匝数增加到400匝" : "将线圈匝数增加到400匝");
  let hypothesis = changes.join("、");
  if (!model.hasCore) hypothesis = hypothesis ? `${hypothesis}，并在线圈中插入铁芯` : "在线圈中插入铁芯";
  const tail = hypothesis ? `若${hypothesis}，磁性将如何变化？` : "";
  return `一个${Math.round(model.turns)}匝的通电螺线管接入${decimalPlaces(model.current) > 2 ? exactNumber(model.current) : formatAmp(model.current)}A电流${model.hasCore ? "，线圈中已插入铁芯" : ""}。从${viewText}观察，线圈中的电流沿${directionText}方向。请判断螺线管左右两端的磁极。${tail}`;
}

function formatAmp(value) {
  const places = exactPlaces(value, 4);
  if (places !== null && places > 2) return String(Number(Number(value).toFixed(places)));
  return Number(value).toFixed(2).replace(/0$/, "").replace(/\.0$/, ".0");
}

function solenoidDirectionText(direction = state.solenoidWindingDirection) {
  return direction === "counterclockwise" ? "逆时针" : "顺时针";
}

function solenoidViewText(viewEnd = state.solenoidViewEnd) {
  return viewEnd === "left" ? "左端" : "右端";
}

function buildPhysicsSolenoidContent(
  current = state.p1,
  turns = state.p2,
  options = {}
) {
  const viewEnd = options.viewEnd || state.solenoidViewEnd || "left";
  const windingDirection = options.windingDirection || state.solenoidWindingDirection || "counterclockwise";
  const hasCore = options.hasCore ?? state.solenoidHasCore;
  const model = solenoidModel(current, turns, viewEnd, windingDirection, hasCore);
  const currentText = formatAmp(model.current);
  const turnsText = Math.round(model.turns);
  const directionText = solenoidDirectionText(model.windingDirection);
  const viewText = solenoidViewText(model.viewEnd);
  const observedText = model.viewEnd === "left" ? `左端为${model.leftPole}极` : `右端为${model.rightPole}极`;
  const coreText = model.hasCore ? "已插入" : "未插入";
  return {
    title: "通电螺线管：磁场方向与电磁铁磁性",
    description: "调节电流、匝数和铁芯，观察磁极与磁场变化。",
    engine: "电磁学典型题模板",
    ar: "移动端扩展可继续展示螺线管空间磁场与观察端切换。",
    metrics: [["左端磁极", ""], ["右端磁极", ""], ["当前磁性", ""]],
    params: [
      { label: "电流大小 I", desc: "调整电流大小", unit: "A", min: SOLENOID_LIMITS.currentMin, max: SOLENOID_LIMITS.currentMax, step: 0.1, value: model.current },
      { label: "线圈匝数 N", desc: "其他条件与长度基本相同时", unit: "匝", min: SOLENOID_LIMITS.turnsMin, max: SOLENOID_LIMITS.turnsMax, step: 50, value: model.turns, control: "number" }
    ],
    steps: [
      ["提取条件", `从${viewText}观察，电流沿${directionText}方向。`, `电流 I = ${currentText}A，线圈匝数 N = ${turnsText}匝，铁芯：${coreText}。`],
      ["使用安培定则", "右手握住螺线管，四指指向电流的方向", "大拇指所指的那端就是螺线管的 N 极。"],
      ["判断磁极", `${observedText}，另一端相反。`, `所以左端为${model.leftPole}极，右端为${model.rightPole}极。`],
      ["分析磁性", "电流越大、匝数越多、插入铁芯，磁性越强。", "匝数规律需限定在其他条件和线圈长度基本相同时。"]
    ],
    mentor: "为什么反转电流后，电磁铁的 N、S 极会交换，但磁性不一定减弱？",
    hint: "分别考虑“电流方向”和“电流大小”影响的是磁场的哪个属性：方向改变会交换磁极，大小改变才影响强弱。",
    challenge: `将电流由 <strong>${currentText}A</strong> ${solenoidChallengeCurrent(model.current) > model.current ? "增大" : "减小"}到 <strong>${formatAmp(solenoidChallengeCurrent(model.current))}A</strong>，同时反转电流方向（匝数和铁芯不变）。磁极和磁性分别怎样变化？`,
    generationStages: [
      { label: "识别电磁题", text: `识别 ${turnsText}匝、${currentText}A、${viewText}${directionText}`, progress: 28 },
      { label: "生成螺线管", text: "生成3D线圈、电流方向箭头与闭合磁感线", progress: 63 },
      { label: "判断磁极", text: `${viewText}${directionText} → ${observedText}`, progress: 100 }
    ],
    recognitionText: `从${viewText}观察电流为${directionText}｜左端${model.leftPole}极｜右端${model.rightPole}极｜磁性：${model.strengthLevel}`,
    formulaHtml: `观察端：逆时针 → N 极；顺时针 → S 极<br>磁感线闭合：外部 N → S，内部 S → N<br>强弱看电流、匝数、铁芯；不显示伪精确 B 值。`,
    sceneTip: `当前：左端 ${model.leftPole} 极，右端 ${model.rightPole} 极；I=${currentText}A，N=${turnsText}匝，铁芯${coreText}，磁性${model.strengthLevel}。`,
    model
  };
}

function syncPhysicsSolenoidContent(current = state.p1, turns = state.p2, options = {}) {
  state.physicsTemplate = "solenoid";
  const content = buildPhysicsSolenoidContent(current, turns, options);
  const physics = SUBJECTS["物理"];
  physics.question = buildSolenoidQuestionText(content.model);
  physics.title = content.title;
  physics.description = content.description;
  physics.engine = content.engine;
  physics.ar = content.ar;
  physics.metrics = content.metrics;
  physics.params = content.params;
  physics.steps = content.steps;
  physics.mentor = content.mentor;
  physics.hint = content.hint;
  physics.challenge = content.challenge;
  physics.generationStages = content.generationStages;
  physics.recognitionText = content.recognitionText;
  return content.model;
}

function circuitModel(voltage = state.p1, resistance = state.p2) {
  const current = voltage / resistance;
  const power = voltage * current;
  const brightness = clamp(power / 24, 0.12, 1);
  return { voltage, resistance, current, power, brightness };
}

function buildPhysicsCircuitQuestionText(voltage = state.p1, resistance = state.p2) {
  return `某纯电阻电路两端电压为 ${exactNumber(voltage)}V，电阻为 ${exactNumber(resistance)}Ω。求电路中的电流，并观察电压或电阻改变时电流如何变化。`;
}

// 题目求哪个量：给 U、I 求 R，给 I、R 求 U，其余按 I = U/R 展示。拖动滑块改变数值后回到 I = U/R 的探究形式。
function circuitAskedForm(voltage, resistance, solve = state.circuitSolve) {
  if (!solve || solve.solveFor === "I") return null;
  if (Math.abs(solve.voltage - voltage) > 1e-9 || Math.abs(solve.resistance - resistance) > 1e-9) return null;
  return solve;
}

function circuitResultLine(model, solve = state.circuitSolve) {
  const asked = circuitAskedForm(model.voltage, model.resistance, solve);
  const uText = smartNumber(model.voltage);
  const rText = smartNumber(model.resistance);
  if (asked?.solveFor === "R") return `R = ${uText} V ÷ ${smartNumber(asked.current, 2)} A ${eqSign(model.resistance)} ${rText} Ω`;
  if (asked?.solveFor === "U") return `U = ${smartNumber(asked.current, 2)} A × ${rText} Ω ${eqSign(model.voltage)} ${uText} V`;
  if (asked?.solveFor === "P") {
    // 只用题目给出的两个量计算，避免用四舍五入后的中间量相乘
    const pEq = eqSign(model.power);
    const pText = smartNumber(model.power, 2);
    if (asked.pair === "UR") return `P = U²/R = (${uText} V)² ÷ ${rText} Ω ${pEq} ${pText} W`;
    if (asked.pair === "IR") return `P = I²R = (${smartNumber(asked.current, 2)} A)² × ${rText} Ω ${pEq} ${pText} W`;
    return `P = UI = ${uText} V × ${smartNumber(asked.current, 2)} A ${pEq} ${pText} W`;
  }
  return `I = ${uText} V ÷ ${rText} Ω ${eqSign(model.current)} ${smartNumber(model.current, 2)} A`;
}

function buildPhysicsCircuitContent(voltage = state.p1, resistance = state.p2, solve = state.circuitSolve) {
  const model = circuitModel(voltage, resistance);
  const asked = circuitAskedForm(model.voltage, model.resistance, solve);
  const uText = smartNumber(model.voltage);
  const rText = smartNumber(model.resistance);
  const iText = smartNumber(asked ? asked.current : model.current, 2);
  const pText = smartNumber(model.power, 2);
  const uEq = eqSign(model.voltage);
  const rEq = eqSign(model.resistance);
  const iEq = eqSign(model.current);
  const pEq = eqSign(model.power);
  const pAbout = aboutText(model.power);
  const powerLine = `电阻的电功率：P = UI ${pEq} ${pText} W`;
  const particleNote = "运动粒子表示电流方向与相对快慢，金属导体中自由电子定向移动的方向与电流方向相反，点速也不表示电子运动快慢或真实漂移速度。";
  const shared = {
    title: "欧姆定律电路：电压、电阻与电流",
    engine: "电路定量模板演示",
    ar: "移动端扩展可继续展示电路连接与电流变化。",
    metrics: [["电压 U", "V"], ["电阻 R", "Ω"], ["电流 I", "A"]],
    params: [
      { label: "电压 U", desc: "调整电源两端电压", unit: "V", min: CIRCUIT_LIMITS.voltageMin, max: CIRCUIT_LIMITS.voltageMax, step: 1, value: model.voltage },
      { label: "电阻 R", desc: "调整纯电阻阻值", unit: "Ω", min: CIRCUIT_LIMITS.resistanceMin, max: CIRCUIT_LIMITS.resistanceMax, step: 1, value: model.resistance }
    ],
    challenge: `如果电压变为 <strong>${smartNumber(circuitChallengeVoltage(model.voltage))}V</strong>，电阻不变，电流会怎样变化？`,
    model
  };
  if (asked?.solveFor === "R") {
    return {
      ...shared,
      description: `纯电阻电路中 R = U / I：电压 ${uText}V，电流 ${iText}A，电阻 ${rText}Ω。电流粒子仅表示电流方向与相对快慢。`,
      formula: "R = U / I",
      steps: [
        ["提取条件", `U = ${uText}V，I = ${iText}A`, "识别电阻两端的电压和通过它的电流。"],
        ["选择公式", "R = U / I", "由欧姆定律 I = U / R 变形得到。"],
        ["代入计算", `R = U/I = ${uText} V ÷ ${iText} A ${rEq} ${rText} Ω`, "用欧姆定律求出电阻。"],
        ["现象验证", `R ${rEq} ${rText}Ω，电阻功率 P ${pEq} ${pText}W`, "电阻由导体本身决定；改变电压时电流随之改变，U 与 I 的比值不变。"]
      ],
      mentor: "为什么电压与电流的比值就是电阻？因为欧姆定律 <strong>I = U / R</strong> 可以变形为 <strong>R = U / I</strong>。",
      hint: "小提示：用 R = U / I 求电阻时，U 和 I 必须是同一段导体、同一时刻的电压和电流。",
      generationStages: [
        { label: "识别电路条件", text: `识别 U = ${uText}V，I = ${iText}A`, progress: 28 },
        { label: "匹配欧姆定律", text: "匹配纯电阻电路模板：R = U / I", progress: 63 },
        { label: "生成电路反馈", text: `求得电阻 ${aboutText(model.resistance)}${rText}Ω，电阻功率 ${pAbout}${pText}W`, progress: 100 }
      ],
      recognitionText: `电压 ${uText}V｜电流 ${iText}A｜电阻 ${aboutText(model.resistance)}${rText}Ω｜功率 ${pAbout}${pText}W`,
      formulaHtml: `代入：R = U/I = ${uText} V ÷ ${iText} A ${rEq} ${rText} Ω<br>${powerLine}`,
      sceneTip: `电压 ${uText}V、电流 ${iText}A 时，电阻${rEq === "≈" ? "约为" : "为"} ${rText}Ω；${particleNote}`
    };
  }
  if (asked?.solveFor === "P") {
    const pair = asked.pair || "UR";
    const given = pair === "UI" ? `U = ${uText}V，I = ${iText}A`
      : pair === "IR" ? `I = ${iText}A，R = ${rText}Ω`
        : pair === "UR" ? `U = ${uText}V，R = ${rText}Ω`
          : `U = ${uText}V，I = ${iText}A，R = ${rText}Ω`;
    // 纯电阻电路：给 U、R 用 P = U²/R，给 I、R 用 P = I²R，给 U、I 用 P = UI，都不经过四舍五入的中间量
    const formula = pair === "UR" ? "P = U²/R" : pair === "IR" ? "P = I²R" : "P = UI";
    const powerCalc = pair === "UR" ? `P = U²/R = (${uText} V)² ÷ ${rText} Ω ${pEq} ${pText} W`
      : pair === "IR" ? `P = I²R = (${iText} A)² × ${rText} Ω ${pEq} ${pText} W`
        : `P = UI = ${uText} V × ${iText} A ${pEq} ${pText} W`;
    const why = pair === "UR" ? "纯电阻电路中 I = U/R，代入 P = UI 得 P = U²/R。"
      : pair === "IR" ? "纯电阻电路中 U = IR，代入 P = UI 得 P = I²R。"
        : "电功率等于电压与电流的乘积。";
    return {
      ...shared,
      description: `纯电阻电路中 ${formula}：${pair === "IR" ? `电流 ${iText}A，电阻 ${rText}Ω` : pair === "UR" ? `电压 ${uText}V，电阻 ${rText}Ω` : `电压 ${uText}V，电流 ${iText}A`}，电功率 ${pAbout}${pText}W。电流粒子仅表示电流方向与相对快慢。`,
      formula,
      steps: [
        ["提取条件", given, "识别电阻两端的电压、通过的电流或电阻阻值。"],
        ["选择公式", pair === "UI" ? "P = UI" : `P = UI → ${formula}`, why],
        ["代入计算", powerCalc, "求出电阻消耗的电功率。"],
        ["现象验证", `P ${pEq} ${pText}W`, "电阻一定时，电压越大，电流和电功率都越大。"]
      ],
      mentor: pair === "UI"
        ? "为什么电功率等于电压与电流的乘积？因为 P = W/t，而电流做的功 W = UIt。"
        : `为什么这里用 <strong>${formula}</strong>？题目给的是${pair === "UR" ? "电压和电阻" : "电流和电阻"}，把欧姆定律代入 <strong>P = UI</strong>，就不用先算出${pair === "UR" ? "电流" : "电压"}。`,
      hint: "小提示：先确认已知的是哪两个量，再选 P = UI、P = U²/R 或 P = I²R。",
      generationStages: [
        { label: "识别电路条件", text: `识别 ${given}`, progress: 28 },
        { label: "匹配电功率公式", text: `匹配纯电阻电路模板：${formula}`, progress: 63 },
        { label: "生成电路反馈", text: `求得电功率 ${pAbout}${pText}W`, progress: 100 }
      ],
      recognitionText: `${given.replace(/，/g, "｜")}｜电功率 ${pAbout}${pText}W`,
      formulaHtml: powerCalc,
      sceneTip: `${pair === "IR" ? `电流 ${iText}A、电阻 ${rText}Ω` : pair === "UR" ? `电压 ${uText}V、电阻 ${rText}Ω` : `电压 ${uText}V、电流 ${iText}A`} 时，电阻消耗的电功率${pEq === "≈" ? "约为" : "为"} ${pText}W；${particleNote}`
    };
  }
  if (asked?.solveFor === "U") {
    return {
      ...shared,
      description: `纯电阻电路中 U = IR：电流 ${iText}A，电阻 ${rText}Ω，电压 ${uText}V。电流粒子仅表示电流方向与相对快慢。`,
      formula: "U = IR",
      steps: [
        ["提取条件", `I = ${iText}A，R = ${rText}Ω`, "识别通过电阻的电流和电阻的阻值。"],
        ["选择公式", "U = IR", "由欧姆定律 I = U / R 变形得到。"],
        ["代入计算", `U = IR = ${iText} A × ${rText} Ω ${uEq} ${uText} V`, "用欧姆定律求出电阻两端的电压。"],
        ["现象验证", `U ${uEq} ${uText}V，电阻功率 P ${pEq} ${pText}W`, "电阻一定时，电流越大，电阻两端电压越大。"]
      ],
      mentor: "为什么电流和电阻相乘就得到电压？因为欧姆定律 <strong>I = U / R</strong> 可以变形为 <strong>U = IR</strong>。",
      hint: "小提示：用 U = IR 时，I 和 R 必须对应同一段导体。",
      generationStages: [
        { label: "识别电路条件", text: `识别 I = ${iText}A，R = ${rText}Ω`, progress: 28 },
        { label: "匹配欧姆定律", text: "匹配纯电阻电路模板：U = IR", progress: 63 },
        { label: "生成电路反馈", text: `求得电压 ${aboutText(model.voltage)}${uText}V，电阻功率 ${pAbout}${pText}W`, progress: 100 }
      ],
      recognitionText: `电流 ${iText}A｜电阻 ${rText}Ω｜电压 ${aboutText(model.voltage)}${uText}V｜功率 ${pAbout}${pText}W`,
      formulaHtml: `代入：U = IR = ${iText} A × ${rText} Ω ${uEq} ${uText} V<br>${powerLine}`,
      sceneTip: `电流 ${iText}A、电阻 ${rText}Ω 时，电阻两端电压${uEq === "≈" ? "约为" : "为"} ${uText}V；${particleNote}`
    };
  }
  return {
    ...shared,
    description: `纯电阻电路中 I = U / R：电压 ${uText}V，电阻 ${rText}Ω，电流 ${aboutText(model.current)}${iText}A。电流粒子仅表示电流方向与相对快慢。`,
    formula: "I = U / R",
    steps: [
      ["提取条件", `U = ${uText}V，R = ${rText}Ω`, "识别电路两端电压和电阻。"],
      ["选择公式", "I = U / R", "纯电阻电路中电流与电压成正比，与电阻成反比。"],
      ["代入计算", `I = U/R = ${uText} V ÷ ${rText} Ω ${iEq} ${iText} A`, "用欧姆定律求出电流。"],
      ["现象验证", `电流 ${aboutText(model.current)}${iText}A，电阻功率 P ${pEq} ${pText}W`, "电压增大或电阻改变时，电流与电阻消耗的功率同步变化。"]
    ],
    mentor: `为什么电阻变大后电流会变小？因为在电压 ${uText}V 不变时，<strong>I = U / R</strong> 中分母变大。`,
    hint: "小提示：先确认这是纯电阻电路，再直接使用欧姆定律 I = U / R。",
    generationStages: [
      { label: "识别电路条件", text: `识别 U = ${uText}V，R = ${rText}Ω`, progress: 28 },
      { label: "匹配欧姆定律", text: "匹配纯电阻电路模板：I = U / R", progress: 63 },
      { label: "生成电路反馈", text: `生成电流 ${aboutText(model.current)}${iText}A 与电阻功率 ${pAbout}${pText}W`, progress: 100 }
    ],
    recognitionText: `电压 ${uText}V｜电阻 ${rText}Ω｜电流 ${aboutText(model.current)}${iText}A｜功率 ${pAbout}${pText}W`,
    formulaHtml: `代入：I = U/R = ${uText} V ÷ ${rText} Ω ${iEq} ${iText} A<br>${powerLine}`,
    sceneTip: `电压 ${uText}V、电阻 ${rText}Ω 时，电流${iEq === "≈" ? "约为" : "为"} ${iText}A；${particleNote}`
  };
}

function syncPhysicsCircuitContent(voltage = state.p1, resistance = state.p2) {
  state.physicsTemplate = "circuit";
  const content = buildPhysicsCircuitContent(voltage, resistance);
  const physics = SUBJECTS["物理"];
  physics.question = buildPhysicsCircuitQuestionText(voltage, resistance);
  physics.title = content.title;
  physics.description = content.description;
  physics.engine = content.engine;
  physics.ar = content.ar;
  physics.metrics = content.metrics;
  physics.params = content.params;
  physics.steps = content.steps;
  physics.mentor = content.mentor;
  physics.hint = content.hint;
  physics.challenge = content.challenge;
  physics.generationStages = content.generationStages;
  physics.recognitionText = content.recognitionText;
  return content.model;
}

function parsePhysicsSolenoidCore(text) {
  const normalized = normalizeQuestionText(text);
  const failMessage = "当前电磁学演示支持通电螺线管磁极判断题，请输入包含电流、匝数、观察端和顺/逆时针绕向的题目。";
  if (!/螺线管|电磁铁|线圈|磁极|安培定则|铁芯/.test(normalized)) {
    return { ok: false, message: failMessage };
  }

  let current = null;
  const currentMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(mA|毫安|A|安)/i);
  if (currentMatch) {
    current = Number(currentMatch[1]);
    if (/mA|毫安/i.test(currentMatch[2])) current /= 1000;
  }

  const turns = firstNumberByPatterns(normalized, [
    /(\d+(?:\.\d+)?)\s*匝/,
    /匝数\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)/,
    /(\d+(?:\.\d+)?)\s*(?:圈|组线圈)/
  ]);

  // 观察端只看“从……端看/观察”这类短语；题目问“右端是什么极”并不表示从右端观察
  const viewMatches = [...normalized.matchAll(/(?:从|由|在|面对|对着)[^，,。；;？?]{0,8}?(左|右)(?:端|侧|边|面)?[^，,。；;？?]{0,3}?(?:看|观察|望)|(左|右)端(?:看去|观察|看)|面对[^，,。；;？?]{0,6}?(左|右)端/g)];
  const viewSides = new Set(viewMatches.map(match => match[1] || match[2] || match[3]));
  const viewEnd = viewSides.size === 1 ? ([...viewSides][0] === "右" ? "right" : "left") : null;
  // 同时出现顺、逆时针（如“顺时针还是逆时针”）时绕向不确定
  const counterclockwise = /逆时针|逆时針|counterclockwise/i.test(normalized);
  const clockwise = /顺时针|順时針|(?<!counter)clockwise/i.test(normalized);
  const windingDirection = counterclockwise !== clockwise ? (counterclockwise ? "counterclockwise" : "clockwise") : null;
  // 铁芯逐句判断；“若/如果/假如……插入铁芯”是假设的变化，不算已经插入
  let hasCore = false;
  for (const sentence of normalized.split(/[。；;？?！!]/)) {
    const at = sentence.indexOf("铁芯");
    if (at < 0 || /若|如果|假如|假设|要使/.test(sentence.slice(0, at))) continue;
    if (/无铁芯|没有铁芯|不含铁芯|未插|拔出|取出|抽出/.test(sentence)) hasCore = false;
    else if (/(?:插入|插进|放入|装入|插有|装有|带有|含有|有)[^，,]{0,4}铁芯|铁芯[^，,]{0,4}(?:插入|插进|放入)/.test(sentence)) hasCore = true;
  }

  if (!viewEnd) return { ok: false, message: "请说明从螺线管哪一端观察电流的绕向，例如“从左端看”。" };
  if (!Number.isFinite(current) || !Number.isFinite(turns) || !windingDirection) {
    return { ok: false, message: failMessage };
  }
  if (current < SOLENOID_LIMITS.currentMin || current > SOLENOID_LIMITS.currentMax) {
    return { ok: false, message: `识别到电流 ${formatAmp(current)}A，但当前演示范围为 ${SOLENOID_LIMITS.currentMin}–${SOLENOID_LIMITS.currentMax}A。` };
  }
  if (turns < SOLENOID_LIMITS.turnsMin || turns > SOLENOID_LIMITS.turnsMax) {
    return { ok: false, message: `识别到线圈 ${Math.round(turns)}匝，但当前演示范围为 ${SOLENOID_LIMITS.turnsMin}–${SOLENOID_LIMITS.turnsMax}匝。` };
  }

  const model = solenoidModel(current, turns, viewEnd, windingDirection, hasCore);
  return {
    ok: true,
    subject: "物理",
    type: "solenoid_electromagnet",
    current,
    turns,
    viewEnd,
    windingDirection,
    hasCore,
    leftPole: model.leftPole,
    rightPole: model.rightPole,
    strengthLevel: model.strengthLevel,
    message: `已识别：从${solenoidViewText(viewEnd)}观察电流为${solenoidDirectionText(windingDirection)}，${solenoidViewText(viewEnd)}为${model.observedPole}极`,
    recognitionText: buildPhysicsSolenoidContent(current, turns, { viewEnd, windingDirection, hasCore }).recognitionText
  };
}

function parsePhysicsSolenoidQuestion(text) {
  const result = parsePhysicsSolenoidCore(text);
  if (!result.ok) return result;
  if (!Number.isInteger(result.turns)) return { ok: false, message: "线圈匝数需为整数。" };
  const check = solenoidStrictCheck(text, result);
  return check.ok ? result : { ok: false, message: check.message };
}

function parsePhysicsCircuitQuestion(text) {
  const failMessage = "当前物理演示支持欧姆定律纯电阻电路题，请给出电压、电流、电阻中的任意两个。";
  const guard = questionGuard();
  if (!guard) return { ok: false, message: failMessage };
  const source = guard.normalize(text);
  if (!/欧姆|电压|电阻|电流|纯电阻|电路|导体|Ω/.test(source)) return { ok: false, message: failMessage };
  const tokens = guard.extractQuantities(source);
  const pick = cls => tokens.filter(token => token.cls === cls);
  const volts = pick("voltage");
  const amps = pick("current");
  const ohms = pick("resistance");
  if (volts.length > 1 || amps.length > 1 || ohms.length > 1) return { ok: false, message: failMessage };
  let voltage = volts[0]?.value;
  const current = amps[0]?.value;
  let resistance = ohms[0]?.value;
  const given = [voltage, current, resistance].filter(Number.isFinite).length;
  // 题目缺哪个量就求哪个量：给 U、I 求 R，给 I、R 求 U，其余求 I；只问功率时求 P
  const askPower = (() => {
    const targets = new Set();
    for (const raw of guard.askItems(source)) {
      // 所问的量是每一项里最后出现的物理量：“该电阻消耗的电功率”问的是功率，“通过电阻的电流”问的是电流
      const item = raw.replace(/(?:是|为|有|等于)?\s*(?:多少|多大|几)[\s\S]*$/, "");
      let best = "";
      let at = -1;
      for (const [key, pattern] of [["P", /功率|(?<![A-Za-z])P(?![A-Za-z0-9₀-₉])/g], ["R", /电阻|阻值|(?<![A-Za-z])R(?![A-Za-z0-9₀-₉])/g], ["I", /电流|(?<![A-Za-z])I(?![A-Za-z0-9₀-₉])/g], ["U", /电压|(?<![A-Za-z])U(?![A-Za-z0-9₀-₉])/g]]) {
        for (const match of item.matchAll(pattern)) {
          if (match.index > at) {
            at = match.index;
            best = key;
          }
        }
      }
      if (best) targets.add(best);
    }
    return targets.has("P") && targets.size === 1;
  })();
  const pair = `${Number.isFinite(voltage) ? "U" : ""}${Number.isFinite(current) ? "I" : ""}${Number.isFinite(resistance) ? "R" : ""}`;
  const solveFor = askPower ? "P" : given === 3 ? "I" : !Number.isFinite(voltage) ? "U" : !Number.isFinite(resistance) ? "R" : "I";
  if (given < 2) return { ok: false, message: failMessage };
  if (given === 3 && Math.abs(voltage - current * resistance) > 1e-6 * Math.max(1, Math.abs(voltage))) {
    return { ok: false, message: "题目给出的电压、电流、电阻不满足 U = IR。" };
  }
  if (!Number.isFinite(voltage)) voltage = current * resistance;
  if (!Number.isFinite(resistance)) resistance = voltage / current;
  voltage = guard.tidy(voltage);
  resistance = guard.tidy(resistance);
  if (!(voltage > 0) || !(resistance > 0)) return { ok: false, message: failMessage };
  if (voltage < CIRCUIT_LIMITS.voltageMin || voltage > CIRCUIT_LIMITS.voltageMax) {
    return { ok: false, message: `识别到电压 ${exactNumber(voltage)}V，但当前演示范围为 ${CIRCUIT_LIMITS.voltageMin}–${CIRCUIT_LIMITS.voltageMax}V。` };
  }
  if (resistance < CIRCUIT_LIMITS.resistanceMin || resistance > CIRCUIT_LIMITS.resistanceMax) {
    return { ok: false, message: `识别到电阻 ${exactNumber(resistance)}Ω，但当前演示范围为 ${CIRCUIT_LIMITS.resistanceMin}–${CIRCUIT_LIMITS.resistanceMax}Ω。` };
  }
  const model = circuitModel(voltage, resistance);
  const circuitSolve = { solveFor, pair, voltage, resistance, current: Number.isFinite(current) ? current : model.current };
  const message = solveFor === "P"
    ? `已识别：${pair.includes("U") ? `电压 ${exactNumber(voltage)}V，` : ""}${pair.includes("I") ? `电流 ${exactNumber(current)}A，` : ""}${pair.includes("R") ? `电阻 ${exactNumber(resistance)}Ω，` : ""}求电功率`
    : solveFor === "R"
    ? `已识别：电压 ${exactNumber(voltage)}V，电流 ${exactNumber(current)}A，求电阻`
    : solveFor === "U"
      ? `已识别：电流 ${exactNumber(current)}A，电阻 ${exactNumber(resistance)}Ω，求电压`
      : given === 3
        ? `已识别：电压 ${exactNumber(voltage)}V，电流 ${exactNumber(current)}A，电阻 ${exactNumber(resistance)}Ω`
        : `已识别：电压 ${exactNumber(voltage)}V，电阻 ${exactNumber(resistance)}Ω`;
  const result = {
    ok: true,
    subject: "物理",
    type: "ohms_law_circuit",
    voltage,
    resistance,
    current: model.current,
    power: model.power,
    solveFor,
    circuitSolve,
    message,
    recognitionText: buildPhysicsCircuitContent(voltage, resistance, circuitSolve).recognitionText
  };
  const check = circuitStrictCheck(text, result);
  return check.ok ? result : { ok: false, message: check.message };
}

function resizeSolenoidCanvas() {
  const canvas = elements.solenoidCanvas;
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.round(rect.width * dpr);
  const height = Math.round(rect.height * dpr);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { canvas, ctx, width: rect.width, height: rect.height };
}

function solenoidRenderState(time = solenoidMotionTime) {
  const model = solenoidModel();
  return {
    current: model.current,
    turns: model.turns,
    core: model.hasCore,
    reversed: model.leftPole === "S",
    leftPole: model.leftPole,
    rightPole: model.rightPole,
    strength: model.visualStrength,
    yaw: (-0.18 + state.solenoidRotateY * Math.PI / 180),
    pitch: (-0.12 + state.solenoidRotateX * Math.PI / 180),
    zoom: state.solenoidZoom || 1,
    time
  };
}

function rotateSolenoidPoint(point, renderState) {
  const cy = Math.cos(renderState.yaw);
  const sy = Math.sin(renderState.yaw);
  const cp = Math.cos(renderState.pitch);
  const sp = Math.sin(renderState.pitch);
  const x1 = point.x * cy + point.z * sy;
  const z1 = -point.x * sy + point.z * cy;
  const y1 = point.y * cp - z1 * sp;
  const z2 = point.y * sp + z1 * cp;
  return { x: x1, y: y1, z: z2 };
}

// 基础缩放：除了按宽高等比放进画布，还要保证最下方那根磁针（圆 + “磁针”标注，约 226 个单位）
// 不会越过画布底边被裁掉；窄屏的画布更高，这一项不起作用
function solenoidBaseScale(bounds) {
  const bottomFit = (bounds.height * (1 - SOLENOID_CENTER_Y) - 8) / (226 * 1.12);
  return Math.min(bounds.width / 780, bounds.height / 500, bottomFit) * 1.12;
}
const SOLENOID_CENTER_Y = 0.53;

function projectSolenoidPoint(point, renderState, bounds) {
  const rotated = rotateSolenoidPoint(point, renderState);
  const scale = renderState.zoom * solenoidBaseScale(bounds);
  const perspective = 820 / (820 + rotated.z);
  return {
    x: bounds.width * 0.5 + rotated.x * scale * perspective,
    y: bounds.height * SOLENOID_CENTER_Y + rotated.y * scale * perspective,
    depth: rotated.z,
    scale: scale * perspective
  };
}

// 线圈画得很小时（窄屏），磁针、磁极圆和回形针随之缩小，磁针标注不再被磁极圆盖住
function solenoidGlyphScale(renderState, bounds) {
  const scale = renderState.zoom * solenoidBaseScale(bounds);
  return clamp(scale / 0.42, 0.68, 1);
}

function drawSolenoidPath(ctx, points, renderState, bounds, stroke, width, alpha = 1, dash = null) {
  if (!points.length) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  points.forEach((point, index) => {
    const projected = projectSolenoidPoint(point, renderState, bounds);
    if (index === 0) ctx.moveTo(projected.x, projected.y);
    else ctx.lineTo(projected.x, projected.y);
  });
  ctx.stroke();
  ctx.restore();
}

function drawSolenoidArrow(ctx, start, end, renderState, bounds, color, size = 7, alpha = 1) {
  const p1 = projectSolenoidPoint(start, renderState, bounds);
  const p2 = projectSolenoidPoint(end, renderState, bounds);
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.translate(p2.x, p2.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, size * 0.55);
  ctx.lineTo(-size, -size * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function solenoidFieldPoint(t, radius, plane) {
  let x;
  let radial;
  if (t <= Math.PI) {
    x = -270 * Math.cos(t);
    radial = radius * Math.sin(t);
  } else {
    const u = (t - Math.PI) / Math.PI;
    x = 270 - u * 540;
    radial = 12 * Math.sin(u * Math.PI);
  }
  return { x, y: radial * Math.cos(plane), z: radial * Math.sin(plane) };
}

// Fixed world-space samples are shared between frames; only projection and styling change.
// Four planes so the closed field lines appear on both sides of the coil, as in the textbook figure.
const solenoidFieldGeometry = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map(plane => ({
  plane,
  lines: [98, 136, 174].map(radius => ({
    radius,
    points: Array.from({ length: 101 }, (_, i) => solenoidFieldPoint(i / 100 * Math.PI * 2, radius, plane))
  }))
}));

function drawSolenoidFieldLines(ctx, renderState, bounds) {
  const relative = Math.min(2.4, (renderState.current / 0.5) * (renderState.turns / 200) * (renderState.core ? 1.65 : 1));
  const alpha = 0.18 + Math.min(0.42, relative * 0.14);
  // Keep the field geometry fixed; strength changes line opacity and width.
  solenoidFieldGeometry.forEach(({ plane, lines }) => {
    lines.forEach(({ radius, points }, index) => {
      drawSolenoidPath(ctx, points, renderState, bounds, "#1b71d8", 1.4 + relative * 0.18, Math.max(0.12, alpha - index * 0.035), [8, 8]);
      const direction = renderState.reversed ? -1 : 1;
      const t1 = direction > 0 ? 0.62 : 0.38;
      const t2 = t1 + direction * 0.035;
      drawSolenoidArrow(
        ctx,
        solenoidFieldPoint(t1 * Math.PI, radius, plane),
        solenoidFieldPoint(t2 * Math.PI, radius, plane),
        renderState,
        bounds,
        "#1f69e8",
        7,
        0.65
      );
    });
  });
}

function roundedCanvasRect(ctx, x, y, width, height, radius) {
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, width, height, radius);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
}

function drawSolenoidCore(ctx, renderState, bounds) {
  const start = projectSolenoidPoint({ x: -215, y: 0, z: 0 }, renderState, bounds);
  const end = projectSolenoidPoint({ x: 215, y: 0, z: 0 }, renderState, bounds);
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const radius = 32 * (start.scale + end.scale) / 2;
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(angle);
  const gradient = ctx.createLinearGradient(0, -radius, 0, radius);
  if (renderState.core) {
    gradient.addColorStop(0, "#687385");
    gradient.addColorStop(0.46, "#d1d8e3");
    gradient.addColorStop(1, "#596575");
    ctx.globalAlpha = 0.96;
  } else {
    gradient.addColorStop(0, "#dce7f2");
    gradient.addColorStop(0.5, "#fbfdff");
    gradient.addColorStop(1, "#c9d7e8");
    ctx.globalAlpha = 0.36;
  }
  ctx.fillStyle = gradient;
  ctx.beginPath();
  roundedCanvasRect(ctx, 0, -radius, length, radius * 2, radius);
  ctx.fill();
  ctx.strokeStyle = renderState.core ? "#657283" : "#a9bdd4";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();
}

function drawSolenoidInternalField(ctx, renderState, bounds) {
  [-13, 0, 13].forEach((offset) => {
    const points = [];
    for (let i = 0; i <= 34; i += 1) {
      points.push({ x: -205 + i * 12, y: offset, z: 4 });
    }
    drawSolenoidPath(ctx, points, renderState, bounds, "#1f69e8", 1.5, renderState.core ? 0.72 : 0.48, [5, 5]);
  });
  const direction = renderState.reversed ? 1 : -1;
  drawSolenoidArrow(
    ctx,
    { x: direction > 0 ? -28 : 28, y: 0, z: 8 },
    { x: direction > 0 ? 28 : -28, y: 0, z: 8 },
    renderState,
    bounds,
    "#1f69e8",
    8,
    0.9
  );
}

function drawSolenoidCoil(ctx, renderState, bounds) {
  const visibleTurns = Math.round(13 + (renderState.turns - 100) / 400 * 12);
  const segments = visibleTurns * 22;
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    const angle = u * Math.PI * 2 * visibleTurns;
    points.push({ x: -220 + u * 440, y: Math.cos(angle) * 56, z: Math.sin(angle) * 56 });
  }

  for (let i = 0; i < points.length - 1; i += 1) {
    const p = projectSolenoidPoint(points[i], renderState, bounds);
    const q = projectSolenoidPoint(points[i + 1], renderState, bounds);
    const depth = Math.max(0, Math.min(1, (p.depth + 280) / 560));
    ctx.save();
    ctx.strokeStyle = depth > 0.5 ? "#f39a56" : "#9d4327";
    ctx.globalAlpha = 0.7 + depth * 0.3;
    ctx.lineWidth = 2.2 + depth * 1.9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.restore();
  }

  const speed = renderState.reversed ? -1 : 1;
  const timeFactor = renderState.time * 0.00008 * speed;
  for (let index = 0; index < 8; index += 1) {
    let u = (index / 8 + timeFactor) % 1;
    if (u < 0) u += 1;
    const nextU = Math.max(0, Math.min(1, u + 0.006 * speed));
    const angle = u * Math.PI * 2 * visibleTurns;
    const nextAngle = nextU * Math.PI * 2 * visibleTurns;
    const start = { x: -220 + u * 440, y: Math.cos(angle) * 56, z: Math.sin(angle) * 56 };
    const end = { x: -220 + nextU * 440, y: Math.cos(nextAngle) * 56, z: Math.sin(nextAngle) * 56 };
    drawSolenoidArrow(ctx, start, end, renderState, bounds, "#fff4d0", 7, 0.95);
  }
}

function solenoidDipoleField(pos, renderState) {
  const m = renderState.reversed ? 1 : -1;
  const x = pos.x / 100;
  const y = pos.y / 100;
  const r2 = x * x + y * y + 0.45;
  const r5 = Math.pow(r2, 2.5);
  return {
    x: (3 * x * (m * x) / r5) - m / Math.pow(r2, 1.5),
    y: 3 * y * (m * x) / r5
  };
}

function drawSolenoidCompass(ctx, pos, renderState, bounds) {
  const center = projectSolenoidPoint({ x: pos.x, y: pos.y, z: 8 }, renderState, bounds);
  const field = solenoidDipoleField(pos, renderState);
  const tip = projectSolenoidPoint({ x: pos.x + field.x * 26, y: pos.y + field.y * 26, z: 8 }, renderState, bounds);
  const angle = Math.atan2(tip.y - center.y, tip.x - center.x);
  const k = solenoidGlyphScale(renderState, bounds);
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.scale(k, k);
  ctx.fillStyle = "rgba(255,255,255,.88)";
  ctx.strokeStyle = "#9fb3c8";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(angle);
  ctx.fillStyle = "#e34a5f";
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-1, 3.4);
  ctx.lineTo(-1, -3.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#2567e8";
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.lineTo(1, 3.4);
  ctx.lineTo(1, -3.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "#526b86";
  ctx.font = `800 ${(10 * Math.max(k, 0.8)).toFixed(1)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("磁针", center.x, center.y + 27 * k);
  ctx.restore();
}

function drawSolenoidPoleLabel(ctx, world, pole, renderState, bounds) {
  const point = projectSolenoidPoint(world, renderState, bounds);
  const k = solenoidGlyphScale(renderState, bounds);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.scale(k, k);
  ctx.font = "900 22px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const gradient = ctx.createLinearGradient(-22, -22, 22, 22);
  if (pole === "N") {
    gradient.addColorStop(0, "#ff6874");
    gradient.addColorStop(1, "#d83246");
  } else {
    gradient.addColorStop(0, "#4b8dff");
    gradient.addColorStop(1, "#1749c8");
  }
  ctx.shadowColor = "rgba(31, 72, 132, .18)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 9;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(255,255,255,.9)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.fillText(pole, 0, 1);
  ctx.restore();
}

function drawSolenoidClips(ctx, renderState, bounds) {
  const pull = 1 + renderState.strength * 38;
  const baseX = 300 - pull;
  const opacity = 0.32 + renderState.strength * 0.55;
  const k = solenoidGlyphScale(renderState, bounds);
  ctx.save();
  ctx.globalAlpha = opacity;
  for (let i = 0; i < 4; i += 1) {
    const p = projectSolenoidPoint({ x: baseX + i * 18, y: 76 + (i % 2) * 9, z: 10 }, renderState, bounds);
    ctx.strokeStyle = "rgba(74, 91, 117, .78)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 5 * k, 15 * k, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSolenoidCanvas(time = solenoidMotionTime) {
  if (document.hidden || !state.hasGenerated || state.subject !== "物理" || state.physicsTemplate !== "solenoid") return;
  const setup = resizeSolenoidCanvas();
  if (!setup) return;
  const { ctx, width, height } = setup;
  const renderState = solenoidRenderState(time);
  ctx.clearRect(0, 0, width, height);

  const ground = ctx.createRadialGradient(width * 0.5, height * 0.72, 10, width * 0.5, height * 0.72, width * 0.42);
  ground.addColorStop(0, "rgba(61, 95, 138, .18)");
  ground.addColorStop(1, "rgba(61, 95, 138, 0)");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, width, height);

  const bounds = { width, height };
  drawSolenoidFieldLines(ctx, renderState, bounds);
  drawSolenoidCore(ctx, renderState, bounds);
  drawSolenoidInternalField(ctx, renderState, bounds);
  drawSolenoidCoil(ctx, renderState, bounds);
  [
    { x: -285, y: -145 },
    { x: 0, y: -195 },
    { x: 285, y: -145 },
    { x: -285, y: 145 },
    { x: 0, y: 195 },
    { x: 285, y: 145 }
  ].forEach(point => drawSolenoidCompass(ctx, point, renderState, bounds));
  drawSolenoidPoleLabel(ctx, { x: -250, y: 0, z: 0 }, renderState.leftPole, renderState, bounds);
  drawSolenoidPoleLabel(ctx, { x: 250, y: 0, z: 0 }, renderState.rightPole, renderState, bounds);
  drawSolenoidClips(ctx, renderState, bounds);
}

function syncCircuitMotion(values) {
  let svg = null;
  let current = 0;
  if (state.subject === "物理" && state.physicsTemplate === "circuit") {
    svg = $("#circuitStage .edu-circuit-svg");
    if (!svg.querySelector(".current-loop")) svg.insertAdjacentHTML("beforeend", ScienceMotion.circuitMarkup("M110 125V60H238L282 50L294 60H610V220H110V125Z"));
    current = values.circuit.current;
  } else if (state.subject === "物理" && ["lampPower", "seriesCircuit", "parallelCircuit"].includes(state.physicsTemplate)) {
    svg = elements.genericPhysicsVisual.querySelector(".edu-circuit-svg");
    current = values.generic.model.metrics[state.physicsTemplate === "lampPower" ? 1 : 2];
  }
  if (!svg) { circuitMotion = null; return; }
  if (circuitMotion?.svg !== svg || (extraPhysicsTemplate()?.bindMotion && circuitMotion?.layout !== svg.getAttribute("viewBox"))) {
    const bind = extraPhysicsTemplate()?.bindMotion || ScienceMotion.bindCircuit;
    circuitMotion = bind(svg, circuitPhases.get(state.physicsTemplate) || 0);
  }
  circuitMotion.current = current;
  circuitMotion.render(0, motionPreference.matches);
}
