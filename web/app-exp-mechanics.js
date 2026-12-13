/* 大师实验室 · 力学专用实验：刹车（含摩擦、线性阻力）、板块模型、平抛（2026-12-13 从 app.js 拆出，代码逐字未改）。
   各实验的取值范围、计算模型、题目解析、实验内容与题目文字生成，以及刹车标尺、板块场景、平抛轨迹的绘制。
   预设菜单的 preselect*Question、导师挑战题的取值函数和控件事件绑定仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

const PHYSICS_BRAKE_LIMITS = {
  speedMin: 5,
  speedMax: 80,
  accelMin: 1,
  accelMax: 20
};

const PHYSICS_FRICTION_BRAKE_LIMITS = {
  muMin: 0.05,
  muMax: 1.2,
  gravityMin: 9.8,
  gravityMax: 10
};

const PHYSICS_LINEAR_DRAG_LIMITS = {
  kMin: 20,
  kMax: 2000,
  massMin: 100,
  massMax: 5000,
  durationMin: 1,
  durationMax: 60,
  endSpeedRatio: 0.01
};

const BOARD_SLIDER_DEFAULTS = Object.freeze({
  blockMass: 1,
  boardMass: 1,
  boardLength: 2,
  frictionCoefficient: 0.2,
  initialSpeed: 4,
  gravity: 10,
  gravityWasDefaulted: false
});

const BOARD_SLIDER_LIMITS = Object.freeze({
  blockMassMin: 0.1,
  blockMassMax: 10,
  boardMassMin: 0.1,
  boardMassMax: 20,
  boardLengthMin: 1,
  boardLengthMax: 5,
  frictionMin: 0.05,
  frictionMax: 0.8,
  speedMin: 1,
  speedMax: 8,
  gravityMin: 9.8,
  gravityMax: 10,
  epsilon: 1e-6
});

const BOARD_SLIDER_DEFAULT_QUESTION = "光滑水平地面上放有一块质量为1.0kg、长度为2.0m的木板B。质量为1.0kg的滑块A可视为质点，最初位于木板左端，以4.0m/s的初速度沿木板向右滑动。滑块与木板间的动摩擦因数为0.20，取g=10m/s²。求滑块和木板的加速度、达到共同速度所需时间，并判断滑块是否会从木板右端滑落。";

const PROJECTILE_LIMITS = {
  speedMin: 2,
  speedMax: 30,
  heightMin: 1,
  heightMax: 80,
  gravity: 9.8
};

function linearDragKBounds(mass = state.brakeMass || 1000) {
  const scale = Number(mass) * Math.log(1 / PHYSICS_LINEAR_DRAG_LIMITS.endSpeedRatio);
  const min = Math.max(
    PHYSICS_LINEAR_DRAG_LIMITS.kMin,
    Math.ceil(scale / PHYSICS_LINEAR_DRAG_LIMITS.durationMax / 10) * 10
  );
  const max = Math.min(
    PHYSICS_LINEAR_DRAG_LIMITS.kMax,
    Math.floor(scale / PHYSICS_LINEAR_DRAG_LIMITS.durationMin / 10) * 10
  );
  return { min, max: Math.max(min, max) };
}

function physicsBrakeModel(v0 = state.p1, parameter = state.p2, options = {}) {
  const mode = options.mode || state.brakeMode || "constant";
  if (mode === "friction") {
    const mu = Number(parameter);
    const gravity = Number(options.gravity ?? state.brakeGravity ?? 9.8);
    const aAbs = mu * gravity;
    const stopTime = v0 / aAbs;
    const stopDistance = (v0 * v0) / (2 * aAbs);
    return {
      mode,
      v0,
      parameter: mu,
      mu,
      gravity,
      aAbs,
      stopTime,
      duration: stopTime,
      stopDistance,
      markerLabel: "停止点"
    };
  }

  if (mode === "linear_drag") {
    const k = Number(parameter);
    const mass = Number(options.mass ?? state.brakeMass ?? 1000);
    const endSpeedRatio = PHYSICS_LINEAR_DRAG_LIMITS.endSpeedRatio;
    const tau = mass / k;
    const duration = tau * Math.log(1 / endSpeedRatio);
    const stopDistance = (mass * v0) / k;
    return {
      mode,
      v0,
      parameter: k,
      k,
      mass,
      tau,
      aAbs: (k * v0) / mass,
      stopTime: Infinity,
      duration,
      stopDistance,
      practicalDistance: stopDistance * (1 - endSpeedRatio),
      practicalSpeed: v0 * endSpeedRatio,
      endSpeedRatio,
      markerLabel: "极限位置"
    };
  }

  const aAbs = Number(parameter);
  const stopTime = v0 / aAbs;
  const stopDistance = (v0 * v0) / (2 * aAbs);
  return {
    mode: "constant",
    v0,
    parameter: aAbs,
    aAbs,
    stopTime,
    duration: stopTime,
    stopDistance,
    markerLabel: "停止点"
  };
}

function physicsVisualDistanceMax(stopDistance = physicsBrakeModel().stopDistance) {
  const target = Math.max(40, stopDistance);
  const scales = [40, 80, 120, 160, 240, 320, 480, 640];
  return scales.find(scale => target <= scale) || Math.ceil(target / 160) * 160;
}

// 距离 → 路面位置（占路面宽度的百分比）。车头、停止线和刻度尺都用这一换算，读数才能一一对应。
// 0 m 对应车头起点：窄屏上车身较宽，起点随之右移，保证整辆车在路面内。
function physicsDistanceLeftPercent(distance, visualMax) {
  const roadWidth = physicsRoadWidth();
  const start = clamp(8 + (carNoseOffsetPx() / roadWidth) * 100, 16, 50);
  const end = 86;
  const cappedDistance = Math.max(0, Math.min(visualMax, distance));
  return start + (cappedDistance / visualMax) * (end - start);
}

function physicsStopLeftPercent(stopDistance = physicsBrakeModel().stopDistance) {
  return physicsDistanceLeftPercent(stopDistance, physicsVisualDistanceMax(stopDistance));
}

function physicsRoadWidth() {
  const road = elements.car?.parentElement;
  return road?.clientWidth || road?.getBoundingClientRect().width || 1;
}

function physicsStopLeftPx(stopDistance = physicsBrakeModel().stopDistance) {
  return (physicsStopLeftPercent(stopDistance) / 100) * physicsRoadWidth();
}

function carNoseOffsetPx() {
  const carWidth = elements.car?.offsetWidth || 88;
  return carWidth * 1.05;
}

function updatePhysicsRuler(stopDistance = physicsBrakeModel().stopDistance) {
  if (!elements.ruler) return;
  const visualMax = physicsVisualDistanceMax(stopDistance);
  // 刻度位置与车头、停止线同一换算（路面近边缘处），不再在整条路上平均分布
  const ratios = [0, 0.25, 0.5, 0.75, 1];
  const lefts = ratios.map(ratio => physicsDistanceLeftPercent(visualMax * ratio, visualMax));
  elements.ruler.innerHTML = ratios.map((ratio, index) => {
    return `<span${index === 4 ? ' class="ruler-last"' : ""} style="left:${lefts[index].toFixed(3)}%">${smartNumber(visualMax * ratio)}</span>`;
  }).join("");
  // 路面上同步画出对应的距离线：它们与小车同在透视路面上，小车在远处车道时也能对齐读数
  const road = elements.car?.parentElement;
  if (road) {
    let marks = road.querySelector(".road-distance-marks");
    if (!marks) {
      marks = document.createElement("div");
      marks.className = "road-distance-marks";
      marks.setAttribute("aria-hidden", "true");
      road.insertBefore(marks, road.firstChild);
    }
    marks.innerHTML = lefts.map(left => `<i style="left:${left.toFixed(3)}%"></i>`).join("");
  }
}

function setPhysicsStopMarker(stopDistance = physicsBrakeModel().stopDistance) {
  const leftPx = physicsStopLeftPx(stopDistance);
  if (elements.roadStopLine) {
    elements.roadStopLine.style.left = `${leftPx}px`;
    const lineRect = elements.roadStopLine.getBoundingClientRect();
    const areaRect = elements.distanceFlag.parentElement.getBoundingClientRect();
    const lineCenter = lineRect.left + lineRect.width / 2 - areaRect.left;
    elements.distanceFlag.style.left = `${lineRect.width && areaRect.width ? lineCenter : leftPx}px`;
  } else {
    elements.distanceFlag.style.left = `${leftPx}px`;
  }
  updatePhysicsRuler(stopDistance);
}

function buildPhysicsBrakeContentBase(v0 = state.p1, parameter = state.p2, options = {}) {
  const model = physicsBrakeModel(v0, parameter, options);
  const vText = smartNumber(model.v0);
  const aText = smartNumber(model.aAbs);
  const tText = smartNumber(model.duration, 2);
  const sText = smartNumber(model.stopDistance);
  // 停止距离除不尽时写“≈ / 约”，能精确写出时写“=”
  const sEq = eqSign(model.stopDistance);
  const sAbout = aboutText(model.stopDistance);
  const challengeSpeed = smartNumber(nextPhysicsChallengeSpeed(model.v0));

  if (model.mode === "friction") {
    const muText = smartNumber(model.mu, 2);
    const gText = smartNumber(model.gravity);
    const frictionAText = plainNumber(model.aAbs, 2);
    const aEq = eqSign(model.aAbs);
    const nextMu = frictionChallengeMu(model.mu);
    return {
      title: "摩擦制动：路面摩擦如何决定刹车距离",
      description: `按水平路面、车轮滑动且摩擦力为主要制动力建模：μ = ${muText}，减速度 μg ${aEq} ${frictionAText}m/s²，停止距离 ${sAbout}${sText}m。`,
      engine: "摩擦制动典型题模板",
      ar: "网页端展示滑动摩擦、减速度与停止距离的定量关系。",
      params: [
        { label: "初速度 v₀", desc: "调整车辆开始制动时的速度", unit: "m/s", min: PHYSICS_BRAKE_LIMITS.speedMin, max: PHYSICS_BRAKE_LIMITS.speedMax, step: 1, value: model.v0 },
        { label: "动摩擦因数 μ", desc: "水平路面且车轮发生滑动", unit: "", min: PHYSICS_FRICTION_BRAKE_LIMITS.muMin, max: PHYSICS_FRICTION_BRAKE_LIMITS.muMax, step: 0.05, value: model.mu }
      ],
      steps: [
        ["提取条件", `v₀ = ${vText}m/s，μ = ${muText}，g 取 ${gText}m/s²`, "明确水平路面、滑动摩擦为主要制动力。"],
        ["受力求加速度", `f = μF压 = μmg，a = −f/m = −μg ${aEq} −${frictionAText}m/s²`, "质量在求加速度时约去，减速度由 μ 和 g 决定。"],
        ["代入运动学", `0² − ${vText}² = 2×(−${frictionAText})×x`, `计算得到停止距离 x ${sEq} ${sText}m。`],
        ["现象验证", `速度归零，停止点 ${sAbout}${sText}m`, "路面越粗糙，μ 越大，停止距离越短。"]
      ],
      mentor: `为什么汽车质量没有出现在最终刹车距离中？因为 <strong>f = μmg</strong>，再由 <strong>a = f/m</strong> 得到 <strong>a = μg</strong>。`,
      hint: "先画水平路面受力图：竖直方向 N = mg，水平方向只有与运动方向相反的滑动摩擦力。",
      challenge: `如果动摩擦因数${nextMu > model.mu ? "增大" : "减小"}到 <strong>${smartNumber(nextMu, 2)}</strong>，停止距离会怎样变化？`,
      generationStages: [
        { label: "识别条件", text: `识别 v₀ = ${vText}m/s，μ = ${muText}，g 取 ${gText}m/s²`, progress: 28 },
        { label: "建立受力模型", text: `由 f = μF压 与 F = ma 得 a ${aEq} −${frictionAText}m/s²`, progress: 63 },
        { label: "生成制动过程", text: `速度匀减至 0，停止点锁定 ${sAbout}${sText}m`, progress: 100 }
      ],
      recognitionText: `摩擦制动｜v₀ = ${vText}m/s｜μ = ${muText}｜g 取 ${gText}m/s²｜a ${aEq} −${frictionAText}m/s²｜停止距离 ${sAbout}${sText}m`,
      formulaLabel: "摩擦制动",
      formula: "f = μF压，a = −μg",
      formulaHtml: `F压 = mg，f = μF压 = μmg<br>a = −f/m = −μg ${aEq} −${frictionAText}m/s²<br>x = v₀²/(2μg) ${sEq} ${sText}m`,
      sceneTip: `水平路面上按滑动摩擦制动建模：μ = ${muText}，速度每秒${aEq === "≈" ? "约" : ""}减少 ${frictionAText}m/s。`,
      indicatorLabel: "滑动摩擦制动",
      indicatorFormula: `a = −μg ${aEq} −${frictionAText}m/s²`,
      stopTimeText: tText,
      stopDistanceText: sText,
      model
    };
  }

  if (model.mode === "linear_drag") {
    const kText = smartNumber(model.k);
    const massText = smartNumber(model.mass);
    const tauText = smartNumber(model.tau, 2);
    const tauEq = eqSign(model.tau);
    const practicalSpeedText = smartNumber(model.practicalSpeed, 2);
    const practicalDistanceText = smartNumber(model.practicalDistance, 1);
    const kBounds = linearDragKBounds(model.mass);
    const nextK = linearDragChallengeK(model.k, model.mass);
    return {
      title: "线性阻力制动：f = kv 时速度如何衰减",
      description: `高中拓展模型：阻力大小 f = kv、方向与速度相反。速度按指数规律衰减，极限位移${sAbout ? "约为" : "为"} ${sText}m。`,
      engine: "高中拓展 · 线性阻力模型",
      ar: "网页端展示速度相关阻力下的指数衰减与极限位移。",
      params: [
        { label: "初速度 v₀", desc: "调整物体进入线性阻力区的速度", unit: "m/s", min: PHYSICS_BRAKE_LIMITS.speedMin, max: PHYSICS_BRAKE_LIMITS.speedMax, step: 1, value: model.v0 },
        { label: "阻力系数 k", desc: `质量 m = ${massText}kg；k 的单位为 kg/s`, unit: "kg/s", min: kBounds.min, max: kBounds.max, step: 10, value: model.k }
      ],
      steps: [
        ["提取条件", `v₀ = ${vText}m/s，m = ${massText}kg，k = ${kText}kg/s`, "阻力大小与速率成正比，方向始终与速度相反。"],
        ["建立动力学方程", "m dv/dt = −kv", "取运动方向为正，阻力在方程中带负号。"],
        ["求速度与位移", `v(t) = v₀e<sup>−kt/m</sup>，x(t) = mv₀/k(1−e<sup>−kt/m</sup>)`, "速度和位移都按指数函数变化。"],
        ["判断极限", `τ = m/k ${tauEq} ${tauText}s，x∞ = mv₀/k ${sEq} ${sText}m`, `动画在 v = 1%v₀ 时结束：t ${eqSign(model.duration)} ${tText}s，x ${eqSign(model.practicalDistance)} ${practicalDistanceText}m。`]
      ],
      mentor: "为什么这里不能使用匀变速公式？因为 <strong>f = kv</strong> 随速度减小，因而加速度 <strong>a = −kv/m</strong> 也不断变化。",
      hint: "先由牛顿第二定律写出 m·dv/dt = −kv，再分离变量求解指数函数。",
      challenge: `如果 k ${nextK > model.k ? "增大" : "减小"}到 <strong>${smartNumber(nextK)}kg/s</strong>，时间常数和极限位移会怎样变化？`,
      generationStages: [
        { label: "识别条件", text: `识别 v₀、m 与线性阻力系数 k = ${kText}kg/s`, progress: 28 },
        { label: "建立变力模型", text: "建立 m·dv/dt = −kv，求指数衰减解", progress: 63 },
        { label: "生成衰减过程", text: `演示至 v = 1%v₀；极限位置 ${sAbout}${sText}m`, progress: 100 }
      ],
      recognitionText: `高中拓展｜线性阻力 f = kv｜v₀ = ${vText}m/s｜m = ${massText}kg｜k = ${kText}kg/s｜τ ${tauEq} ${tauText}s｜极限位移 ${sAbout}${sText}m`,
      formulaLabel: "线性阻力",
      formula: "m dv/dt = −kv",
      formulaHtml: `v(t) = v₀e<sup>−kt/m</sup><br>x(t) = mv₀/k(1−e<sup>−kt/m</sup>)<br>x∞ = mv₀/k ${sEq} ${sText}m`,
      sceneTip: `线性阻力适用于题设模型或低速黏性介质近似；动画终点为 v = ${practicalSpeedText}m/s（初速度的 1%），理论速度只会渐近于 0。`,
      indicatorLabel: "线性阻力模型",
      indicatorFormula: `f = −kv｜τ ${tauEq} ${tauText}s`,
      stopTimeText: tText,
      stopDistanceText: sText,
      model
    };
  }

  return {
    title: "刹车距离实验 · 速度如何归零",
    description: `从题目生成刹车实验：速度从 ${vText}m/s 逐步归零，停止点对应 ${sAbout}${sText}m。`,
    engine: "运动过程可视化",
    ar: "移动端扩展可继续展示汽车刹车实验。",
    params: [
      { label: "初速度 v₀", desc: "调整车辆起始速度", unit: "m/s", min: PHYSICS_BRAKE_LIMITS.speedMin, max: PHYSICS_BRAKE_LIMITS.speedMax, step: 1, value: model.v0 },
      { label: "加速度 a", desc: "调整刹车减速度", unit: "m/s²", min: PHYSICS_BRAKE_LIMITS.accelMin, max: PHYSICS_BRAKE_LIMITS.accelMax, step: 1, value: model.aAbs, prefix: "−" }
    ],
    steps: [
      ["题干条件", `v₀ = ${vText}m/s，a = −${aText}m/s²，v = 0`, "先识别初速度、刹车加速度和末速度。"],
      ["选择公式", "v² − v₀² = 2ax", "题目没有给出时间，所以选择不含 t 的速度位移公式。"],
      ["代入求解", `0² − ${vText}² = 2×(−${aText})×x`, `计算得到刹车距离 x ${sEq} ${sText}m。`],
      ["现象验证", `速度归零，停止点 ${sAbout}${sText}m`, "结果与实验停止点一致。"]
    ],
    mentor: `为什么这里选 <strong>v² − v₀² = 2ax</strong>？因为题目没有给时间，却给了初速度 ${vText}m/s、末速度 0 和加速度 −${aText}m/s²。`,
    hint: "小提示：题目给出了初速度、末速度和加速度，但没有给时间。哪条公式不含 t？",
    challenge: `如果初速度变为 <strong>${challengeSpeed}m/s</strong>，刹车距离会怎样变化？`,
    generationStages: [
      { label: "识别条件", text: `识别题干条件：v₀ = ${vText}m/s，a = −${aText}m/s²`, progress: 28 },
      { label: "匹配模板", text: "匹配刹车实验模板：速度递减至 0", progress: 63 },
      { label: "锁定停止点", text: `生成可视化过程：停止点锁定 ${sAbout}${sText}m`, progress: 100 }
    ],
    recognitionText: `初速度 ${vText}m/s｜刹车加速度 ${aText}m/s²｜停止距离 ${sAbout}${sText}m`,
    formulaLabel: "核心公式",
    formula: "v² − v₀² = 2ax",
    formulaHtml: `0² − ${vText}² = 2 × (−${aText}) × x，得到 x ${sEq} ${sText}m`,
    sceneTip: `刹车开始后，速度每秒减少 ${aText}m/s。`,
    indicatorLabel: "恒定减速度",
    indicatorFormula: `a = −${aText}m/s²`,
    stopTimeText: tText,
    stopDistanceText: sText,
    model
  };
}

// 题目问的量只在参数仍与原题一致时采用；拖动滑块后按“求刹车距离”展示
function brakeAskFor(model, ask = state.brakeAsk) {
  const fallback = { time: false, distance: true };
  if (!ask || ask.mode !== model.mode) return fallback;
  const parameter = model.mode === "friction" ? model.mu : model.mode === "linear_drag" ? model.k : model.aAbs;
  return Math.abs(ask.v0 - model.v0) < 1e-9 && Math.abs(ask.parameter - parameter) < 1e-9 ? ask : fallback;
}

// 题目问刹车时间（或时间和距离）时，公式卡、步骤和识别结果都以所问的量为准
function buildPhysicsBrakeContent(v0 = state.p1, parameter = state.p2, options = {}) {
  const content = buildPhysicsBrakeContentBase(v0, parameter, options);
  const model = content.model;
  if (model.mode === "linear_drag") return content;
  const ask = options.ask || brakeAskFor(model);
  const withConditions = value => ask.conditionNote ? { ...value,
    steps: value.steps.map((step, index) => index === 0 ? [step[0], `${step[1]}；${ask.conditionNote}`, step[2]] : step),
    recognitionText: `${value.recognitionText}｜${ask.conditionNote}` } : value;
  if (!ask.time) return withConditions(content);
  const both = Boolean(ask.distance);
  const friction = model.mode === "friction";
  const vText = smartNumber(model.v0);
  const aText = friction ? plainNumber(model.aAbs, 2) : smartNumber(model.aAbs);
  const tText = smartNumber(model.duration, 2);
  const sText = content.stopDistanceText;
  const tEq = eqSign(model.duration);
  const sEq = eqSign(model.stopDistance);
  const tAbout = aboutText(model.duration);
  const sAbout = aboutText(model.stopDistance);
  const timeSolve = `${friction ? "t = v₀/(μg)" : "t = v₀/a"} ${tEq} ${tText}s`;
  const distanceSolve = `${friction ? "x = v₀²/(2μg)" : "x = v₀²/(2a)"} ${sEq} ${sText}m`;
  const steps = content.steps.map(step => [...step]);
  if (friction) {
    steps[2] = ["代入运动学", both ? `${timeSolve}；${distanceSolve}` : `0 = ${vText} − ${aText}t`,
      both ? "分别由速度公式和速度位移公式求出刹车时间和刹车距离。" : `计算得到刹车时间 ${timeSolve}。`];
  } else {
    steps[1] = ["选择公式", both ? "v = v₀ + at；v² − v₀² = 2ax" : "v = v₀ + at",
      both ? "求时间用速度公式，求距离用不含 t 的速度位移公式。" : "题目问刹车时间，选择含 t 的速度公式。"];
    steps[2] = ["代入求解", both ? `${timeSolve}；${distanceSolve}` : `0 = ${vText} + (−${aText})t`,
      both ? "分别求出刹车时间和刹车距离。" : `计算得到刹车时间 ${timeSolve}。`];
  }
  steps[3] = ["现象验证", `速度归零用时 ${tAbout}${tText}s，停止点 ${sAbout}${sText}m`, "结果与实验的停止时刻和停止点一致。"];
  const answer = both ? `刹车时间 ${tAbout}${tText}s，停止距离 ${sAbout}${sText}m` : `刹车时间 ${tAbout}${tText}s`;
  return withConditions({
    ...content,
    steps,
    formula: friction ? content.formula : both ? "v = v₀ + at，v² − v₀² = 2ax" : "v = v₀ + at",
    recognitionText: content.recognitionText.replace(/｜停止距离 [^｜]*$/, `｜${answer}`),
    formulaHtml: friction
      ? content.formulaHtml.replace(/<br>x = v₀²\/\(2μg\)[^<]*$/, `<br>${both ? `${timeSolve}<br>${distanceSolve}` : timeSolve}`)
      : both
        ? `0 = ${vText} + (−${aText}) × t，得到 t ${tEq} ${tText}s<br>0² − ${vText}² = 2 × (−${aText}) × x，得到 x ${sEq} ${sText}m`
        : `0 = ${vText} + (−${aText}) × t，得到 t ${tEq} ${tText}s`,
    mentor: friction ? content.mentor : both
      ? "为什么这里用两条公式？题目同时问时间和距离：求时间用 <strong>v = v₀ + at</strong>，求距离用不含 t 的 <strong>v² − v₀² = 2ax</strong>。"
      : `为什么这里选 <strong>v = v₀ + at</strong>？因为题目问的是刹车时间，已知初速度 ${vText}m/s、末速度 0 和加速度 −${aText}m/s²。`,
    hint: friction ? content.hint : "小提示：末速度为 0，把 v₀ 和 a 代入 v = v₀ + at 就能解出 t。"
  });
}

function buildPhysicsBrakeQuestionText(v0 = state.p1, parameter = state.p2, options = {}) {
  const model = physicsBrakeModel(v0, parameter, options);
  if (model.mode === "friction") {
    return `一辆汽车以 ${exactNumber(v0)}m/s 的速度在水平路面行驶，紧急刹车后车轮发生滑动，轮胎与路面的动摩擦因数为 ${exactNumber(model.mu)}，取 g = ${exactNumber(model.gravity)}m/s²。求刹车距离。`;
  }
  if (model.mode === "linear_drag") {
    return `质量为 ${exactNumber(model.mass)}kg 的小车以 ${exactNumber(v0)}m/s 行驶，随后只受大小满足 f = kv、方向与速度相反的阻力，k = ${exactNumber(model.k)}kg/s。求速度随时间的关系和极限位移。`;
  }
  return `一辆汽车以 ${exactNumber(v0)}m/s 的速度行驶，紧急刹车后加速度大小为 ${exactNumber(model.aAbs)}m/s²，求刹车距离。`;
}

function boardSliderNumber(value, decimals = 3) {
  const places = exactPlaces(value, 4);
  return String(Number(Number(value).toFixed(places !== null && places > decimals ? places : decimals)));
}

function boardSliderModel(params = state.boardSliderParams) {
  const blockMass = Number(params.blockMass);
  const boardMass = Number(params.boardMass);
  const boardLength = Number(params.boardLength);
  const frictionCoefficient = Number(params.frictionCoefficient);
  const initialSpeed = Number(params.initialSpeed);
  const gravity = Number(params.gravity);
  const friction = frictionCoefficient * blockMass * gravity;
  const blockAcceleration = -frictionCoefficient * gravity;
  const boardAcceleration = friction / boardMass;
  const relativeDeceleration = frictionCoefficient * gravity * (1 + blockMass / boardMass);
  const syncTime = initialSpeed / relativeDeceleration;
  const relativeStopDistance = (initialSpeed * initialSpeed) / (2 * relativeDeceleration);
  const commonSpeed = (blockMass * initialSpeed) / (blockMass + boardMass);
  const criticalSpeed = Math.sqrt(2 * relativeDeceleration * boardLength);
  const difference = relativeStopDistance - boardLength;
  const outcome = Math.abs(difference) <= BOARD_SLIDER_LIMITS.epsilon
    ? "critical"
    : difference < 0
      ? "safe"
      : "fall";
  const discriminant = Math.max(0, initialSpeed * initialSpeed - 2 * relativeDeceleration * boardLength);
  const exitTime = outcome === "fall"
    ? (initialSpeed - Math.sqrt(discriminant)) / relativeDeceleration
    : null;
  const endTime = outcome === "fall"
    ? exitTime
    : outcome === "safe"
      ? syncTime + 1
      : syncTime;
  const remainingDistance = Math.max(0, boardLength - relativeStopDistance);
  const outcomeLabel = outcome === "safe" ? "未滑落" : outcome === "critical" ? "临界" : "已滑落";
  const relationSymbol = outcome === "safe" ? "<" : outcome === "critical" ? "=" : ">";
  const conclusion = outcome === "safe"
    ? `滑块先与木板达到共同速度，最大相对位移${eqSign(relativeStopDistance, 4) === "≈" ? "约为" : "为"} ${boardSliderNumber(relativeStopDistance)}m，小于木板长度；随后二者共同匀速运动。`
    : outcome === "critical"
      ? "临界：滑块恰好到达木板右端时与木板相对静止。"
      : `最大相对位移${eqSign(relativeStopDistance, 4) === "≈" ? "约为" : "为"} ${boardSliderNumber(relativeStopDistance)}m，大于木板长度，滑块${eqSign(exitTime, 4) === "≈" ? "约在" : "在"} ${boardSliderNumber(exitTime)}s 时从右端滑出。`;
  const recognitionText = `木板—滑块｜m=${boardSliderNumber(blockMass)}kg｜M=${boardSliderNumber(boardMass)}kg｜L=${boardSliderNumber(boardLength)}m｜μ=${boardSliderNumber(frictionCoefficient, 2)}｜v₀=${boardSliderNumber(initialSpeed)}m/s｜${outcomeLabel}`;

  return {
    blockMass,
    boardMass,
    boardLength,
    frictionCoefficient,
    initialSpeed,
    gravity,
    gravityWasDefaulted: Boolean(params.gravityWasDefaulted),
    friction,
    blockAcceleration,
    boardAcceleration,
    relativeDeceleration,
    syncTime,
    relativeStopDistance,
    commonSpeed,
    criticalSpeed,
    outcome,
    outcomeLabel,
    relationSymbol,
    exitTime,
    endTime,
    remainingDistance,
    conclusion,
    recognitionText
  };
}

function buildPhysicsBoardSliderQuestionText(params = state.boardSliderParams) {
  const model = boardSliderModel(params);
  const isDefault = ["blockMass", "boardMass", "boardLength", "frictionCoefficient", "initialSpeed", "gravity"]
    .every(key => Math.abs(model[key] - BOARD_SLIDER_DEFAULTS[key]) <= BOARD_SLIDER_LIMITS.epsilon);
  if (isDefault && !model.gravityWasDefaulted) return BOARD_SLIDER_DEFAULT_QUESTION;
  return `光滑水平地面上有一块初始静止的木板B，木板质量为${boardSliderNumber(model.boardMass)}kg，长度为${boardSliderNumber(model.boardLength)}m。滑块A质量为${boardSliderNumber(model.blockMass)}kg，可视为质点，从木板左端以${boardSliderNumber(model.initialSpeed)}m/s的初速度向右滑动，二者间动摩擦因数μ=${boardSliderNumber(model.frictionCoefficient, 2)}，取g=${boardSliderNumber(model.gravity)}m/s²。求两者加速度、共同速度时间，并判断滑块是否会从木板右端滑落。`;
}

function buildPhysicsBoardSliderContent(params = state.boardSliderParams) {
  const model = boardSliderModel(params);
  const m = boardSliderNumber(model.blockMass);
  const M = boardSliderNumber(model.boardMass);
  const L = boardSliderNumber(model.boardLength);
  const mu = boardSliderNumber(model.frictionCoefficient, 2);
  const v0 = boardSliderNumber(model.initialSpeed);
  const g = boardSliderNumber(model.gravity);
  const f = boardSliderNumber(model.friction);
  const aA = boardSliderNumber(Math.abs(model.blockAcceleration));
  const aB = boardSliderNumber(model.boardAcceleration);
  const aRel = boardSliderNumber(model.relativeDeceleration);
  const tSync = boardSliderNumber(model.syncTime);
  const sRel = boardSliderNumber(model.relativeStopDistance);
  const vCommon = boardSliderNumber(model.commonSpeed);
  const relation = `${eqSign(model.relativeStopDistance, 4) === "≈" ? "≈" : ""}${sRel}m ${model.relationSymbol} ${L}m`;
  const timeNote = model.outcome === "fall"
    ? `（${aboutText(model.exitTime, 4) ? "约" : ""}${boardSliderNumber(model.exitTime)}s 时滑出）`
    : model.outcome === "critical"
      ? `（${aboutText(model.syncTime, 4) ? "约" : ""}${tSync}s 时恰好到达右端）`
      : `（${aboutText(model.syncTime, 4) ? "约" : ""}${tSync}s 后共速）`;
  // 除不尽的结果写“≈”
  const fEq = eqSign(model.friction, 4);
  const aAEq = eqSign(Math.abs(model.blockAcceleration), 4);
  const aBEq = eqSign(model.boardAcceleration, 4);
  const aRelEq = eqSign(model.relativeDeceleration, 4);
  const sRelEq = eqSign(model.relativeStopDistance, 4);
  const gravityNote = model.gravityWasDefaulted ? "｜未识别到g，当前按10m/s²计算" : "";
  const blockAccelerationSymbol = "a<sub>A</sub>";
  const boardAccelerationSymbol = "a<sub>B</sub>";
  const relativeAccelerationSymbol = "a<sub>相</sub>";
  const relativeDisplacementSymbol = "Δx<sub>相</sub>";
  const boardAccelerationFormula = fractionHtml("μmg", "M");
  const massRatioFormula = fractionHtml("m", "M");
  const relativeDistanceFormula = fractionHtml("v₀²", `2${relativeAccelerationSymbol}`);

  return {
    title: "木板—滑块：相对运动与临界滑落",
    description: `光滑地面上的双物体相对运动：分别追踪滑块A和木板B，再用相对位移判断是否滑落。当前结论：${model.outcomeLabel}。`,
    engine: "高中拓展 · 双物体相对运动",
    ar: "网页端展示滑块与木板分别运动、摩擦力方向和相对位移判定。",
    metrics: [["滑块速度", "m/s"], ["木板速度", "m/s"], ["相对位移 Δx", "m"]],
    params: [
      { label: "滑块初速度 v₀", desc: "速度以地面为参考系", unit: "m/s", min: BOARD_SLIDER_LIMITS.speedMin, max: BOARD_SLIDER_LIMITS.speedMax, step: 0.5, value: model.initialSpeed },
      { label: "木板长度 L", desc: "可供滑块相对运动的有效长度", unit: "m", min: BOARD_SLIDER_LIMITS.boardLengthMin, max: BOARD_SLIDER_LIMITS.boardLengthMax, step: 0.25, value: model.boardLength }
    ],
    steps: [
      ["提取条件", `m = ${m}kg，M = ${M}kg，L = ${L}m，v₀ = ${v0}m/s，μ = ${mu}，g 取 ${g}m/s²`, "光滑水平地面：木板只受滑块对它的摩擦力。"],
      ["受力与加速度", `f = μmg ${fEq} ${f}N；${blockAccelerationSymbol} = −μg ${aAEq} −${aA}m/s²；${boardAccelerationSymbol} = ${boardAccelerationFormula} ${aBEq} ${aB}m/s²`, "滑块受摩擦力向左减速，木板受摩擦力向右加速；两个摩擦力大小相等、方向相反，二者加速度大小不一定相同。"],
      ["转化为相对运动", `相对加速度大小 ${relativeAccelerationSymbol} = μg(1 + ${massRatioFormula}) ${aRelEq} ${aRel}m/s²；最大相对位移 ${relativeDisplacementSymbol} = ${relativeDistanceFormula} ${sRelEq} ${sRel}m`, model.outcome === "fall"
        ? `若木板足够长，需${aboutText(model.syncTime, 4) ? "约" : ""} ${tSync}s 才能共速；实际上滑块在此之前已从右端滑出。`
        : `达到共同速度需${aboutText(model.syncTime, 4) ? "约" : ""} ${tSync}s，共同速度${aboutText(model.commonSpeed, 4) ? "约为" : "为"} ${vCommon}m/s。`],
      ["与木板长度比较", `${relation}，结论：${model.outcomeLabel}${timeNote}`, model.conclusion]
    ],
    mentor: "为什么这里不能直接把滑块对地面的位移与木板长度比较？",
    hint: "木板本身也在运动。判断滑块是否滑落，应该观察滑块相对木板移动了多远。",
    challenge: "保持其他条件不变，如果滑块初速度改为 5m/s，它会不会从木板右端滑落？",
    generationStages: [
      { label: "识别双物体", text: `识别滑块m=${m}kg、木板M=${M}kg、长度L=${L}m与μ=${mu}`, progress: 28 },
      { label: "建立相对运动模型", text: `分别求滑块加速度${aAEq === "≈" ? "约 " : ""}−${aA}m/s²、木板加速度${aboutText(model.boardAcceleration, 4)}${aB}m/s²与相对加速度大小${aboutText(model.relativeDeceleration, 4)}${aRel}m/s²`, progress: 63 },
      { label: "判断临界状态", text: `比较最大相对位移 ${aboutText(model.relativeStopDistance, 4)}${sRel}m 与木板长度 ${L}m：${model.outcomeLabel}`, progress: 100 }
    ],
    recognitionText: `${model.recognitionText}｜相对加速度大小${aRelEq}${aRel}m/s²｜最大相对位移${sRelEq}${sRel}m${gravityNote}`,
    formulaLabel: "相对运动判定",
    formula: "比较最大相对位移与 L",
    formulaHtml: `f = μmg ${fEq} ${f}N<br>${blockAccelerationSymbol} = −μg ${aAEq} −${aA}m/s²；${boardAccelerationSymbol} = ${boardAccelerationFormula} ${aBEq} ${aB}m/s²<br>相对加速度大小 ${relativeAccelerationSymbol} = μg(1 + ${massRatioFormula}) ${aRelEq} ${aRel}m/s²<br>最大相对位移 ${relativeDisplacementSymbol} = ${relativeDistanceFormula} ${sRelEq} ${sRel}m<br><b>${relation}｜${model.outcomeLabel}</b>`,
    sceneTip: model.outcome === "critical"
      ? `最大相对位移 ${sRel}m，等于木板长度 ${L}m，当前为临界状态。`
      : model.conclusion,
    model
  };
}

function syncPhysicsBoardSliderContent(params = state.boardSliderParams) {
  const merged = { ...BOARD_SLIDER_DEFAULTS, ...params };
  state.physicsTemplate = "boardSlider";
  state.boardSliderParams = merged;
  state.p1 = Number(merged.initialSpeed);
  state.p2 = Number(merged.boardLength);
  const content = buildPhysicsBoardSliderContent(merged);
  const physics = SUBJECTS["物理"];
  physics.question = buildPhysicsBoardSliderQuestionText(merged);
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

function boardSliderValuesAt(time, sourceModel = boardSliderModel()) {
  const model = sourceModel;
  const t = clamp(time, 0, model.endTime);
  const slidingEnd = model.outcome === "fall" ? model.exitTime : model.syncTime;
  const slidingTime = Math.min(t, slidingEnd);
  let blockSpeed = Math.max(0, model.initialSpeed + model.blockAcceleration * slidingTime);
  let boardSpeed = model.boardAcceleration * slidingTime;
  let blockPosition = model.initialSpeed * slidingTime + 0.5 * model.blockAcceleration * slidingTime * slidingTime;
  let boardPosition = 0.5 * model.boardAcceleration * slidingTime * slidingTime;
  let relativePosition = blockPosition - boardPosition;

  if (model.outcome !== "fall" && t > model.syncTime) {
    const sharedTime = t - model.syncTime;
    blockSpeed = model.commonSpeed;
    boardSpeed = model.commonSpeed;
    blockPosition += model.commonSpeed * sharedTime;
    boardPosition += model.commonSpeed * sharedTime;
    relativePosition = model.relativeStopDistance;
  }

  const frictionActive = t < slidingEnd - BOARD_SLIDER_LIMITS.epsilon;
  const reachedEnd = t >= model.endTime - BOARD_SLIDER_LIMITS.epsilon;
  return {
    progress: model.endTime > 0 ? t / model.endTime : 1,
    timelineProgress: model.endTime > 0 ? t / model.endTime : 1,
    metrics: [blockSpeed, boardSpeed, relativePosition],
    boardSlider: {
      ...model,
      t,
      blockSpeed,
      boardSpeed,
      blockPosition,
      boardPosition,
      relativePosition,
      frictionActive,
      reachedEnd
    }
  };
}

function renderBoardSliderScene(values = boardSliderValuesAt(state.time)) {
  const data = values.boardSlider || boardSliderValuesAt(state.time).boardSlider;
  const world = elements.boardSliderWorld;
  if (!world || !elements.boardSliderBoard || !elements.boardSliderBlock) return;
  const endData = boardSliderValuesAt(data.endTime, data).boardSlider;
  const worldWidth = world.clientWidth || 760;
  // 窄屏：受力与速度箭头改为紧凑排布，两侧只留箭头所需空间，木板按比例显示，不再被压成细条
  const compact = worldWidth < 520;
  world.classList.toggle("board-slider-compact", compact);
  const blockWidth = elements.boardSliderBlock.offsetWidth || 68;
  const liveCard = world.querySelector(".board-slider-live-card");
  const liveCardWidth = liveCard?.offsetWidth || 0;
  const origin = compact ? 78 : Math.max(blockWidth / 2 + 88, worldWidth * 0.14);
  const rightReserve = compact ? Math.max(blockWidth / 2, 44) + 6 : liveCardWidth + 150;
  const availableTrackWidth = Math.max(24, worldWidth - origin - rightReserve);
  const maxGroundPosition = Math.max(endData.blockPosition, endData.boardPosition + data.boardLength, data.boardLength);
  const scale = Math.min(150, availableTrackWidth / Math.max(1, maxGroundPosition));
  const boardLeft = origin + data.boardPosition * scale;
  const blockLeft = origin + data.blockPosition * scale;
  const boardWidth = data.boardLength * scale;
  const relativeRatio = clamp(data.relativePosition / data.boardLength, 0, 1);

  world.style.setProperty("--board-origin-x", `${origin}px`);
  elements.boardSliderBoard.style.left = `${boardLeft}px`;
  elements.boardSliderBoard.style.width = `${boardWidth}px`;
  elements.boardSliderBlock.style.left = `${blockLeft}px`;
  if (elements.boardSliderTrace) elements.boardSliderTrace.style.width = `${relativeRatio * 100}%`;
  elements.boardSliderStage?.classList.toggle("friction-off", !data.frictionActive);
  elements.boardSliderStage?.classList.toggle("motion-complete", data.reachedEnd);
  elements.boardSliderStage?.setAttribute("data-outcome", data.outcome);
  elements.boardSliderBlock.classList.toggle("exited", data.outcome === "fall" && data.reachedEnd);
  world.style.setProperty("--board-block-speed", String(clamp(data.blockSpeed / Math.max(1, data.initialSpeed), 0.08, 1)));
  world.style.setProperty("--board-board-speed", String(clamp(data.boardSpeed / Math.max(1, data.initialSpeed), 0.08, 1)));

  if (elements.boardSliderStatus) {
    const statusText = data.outcome === "fall"
      ? data.reachedEnd ? "已从右端滑出" : "将从右端滑出"
      : data.outcome === "safe" && data.t >= data.syncTime - BOARD_SLIDER_LIMITS.epsilon
        ? "共同运动"
        : data.outcome === "critical" && data.reachedEnd
          ? "临界到达"
          : data.outcomeLabel;
    elements.boardSliderStatus.textContent = statusText;
    elements.boardSliderStatus.dataset.status = data.outcome;
  }
  if (elements.boardSliderRelation) {
    elements.boardSliderRelation.textContent = `${eqSign(data.relativeStopDistance, 4) === "≈" ? "≈" : ""}${boardSliderNumber(data.relativeStopDistance)}m ${data.relationSymbol} ${boardSliderNumber(data.boardLength)}m`;
  }
  if (elements.boardSliderFrictionText) {
    elements.boardSliderFrictionText.textContent = data.frictionActive ? `f = μmg ${eqSign(data.friction, 4)} ${boardSliderNumber(data.friction)}N` : data.outcome === "fall" ? "接触结束：f = 0" : "共同运动：f = 0";
  }
  if (elements.boardSliderRelativeText) elements.boardSliderRelativeText.textContent = `Δx = ${boardSliderNumber(data.relativePosition)}m`;
  if (elements.boardSliderBlockSpeed) elements.boardSliderBlockSpeed.textContent = `滑块 ${boardSliderNumber(data.blockSpeed)}m/s`;
  if (elements.boardSliderBoardSpeed) elements.boardSliderBoardSpeed.textContent = `木板 ${boardSliderNumber(data.boardSpeed)}m/s`;
  if (elements.boardSliderBlockMass) elements.boardSliderBlockMass.textContent = `${boardSliderNumber(data.blockMass)}kg`;
  if (elements.boardSliderBoardMass) elements.boardSliderBoardMass.textContent = `${boardSliderNumber(data.boardMass)}kg`;
  if (elements.boardSliderMu) elements.boardSliderMu.textContent = boardSliderNumber(data.frictionCoefficient, 2);
  if (elements.boardSliderGravity) elements.boardSliderGravity.textContent = `${boardSliderNumber(data.gravity)}m/s²`;
}

function resetBoardSliderAnimation() {
  state.time = 0;
  renderBoardSliderScene(boardSliderValuesAt(0));
}

function syncPhysicsBrakeContent(v0 = state.p1, parameter = state.p2, options = {}) {
  state.physicsTemplate = "brake";
  state.brakeMode = options.mode || state.brakeMode || "constant";
  if (Number.isFinite(options.gravity)) state.brakeGravity = options.gravity;
  if (Number.isFinite(options.mass)) state.brakeMass = options.mass;
  const content = buildPhysicsBrakeContent(v0, parameter, {
    mode: state.brakeMode,
    gravity: state.brakeGravity,
    mass: state.brakeMass
  });
  const physics = SUBJECTS["物理"];
  physics.question = buildPhysicsBrakeQuestionText(v0, parameter, {
    mode: state.brakeMode,
    gravity: state.brakeGravity,
    mass: state.brakeMass
  });
  physics.title = content.title;
  physics.description = content.description;
  physics.engine = content.engine;
  physics.ar = content.ar;
  physics.metrics = [["速度 v", "m/s"], ["位移 x", "m"], ["时间 t", "s"]];
  physics.params = content.params;
  physics.steps = content.steps;
  physics.mentor = content.mentor;
  physics.hint = content.hint;
  physics.challenge = content.challenge;
  physics.generationStages = content.generationStages;
  physics.recognitionText = content.recognitionText;
  return content.model;
}

function projectileModel(speed = state.p1, height = state.p2, gravity = state.projectileGravity ?? PROJECTILE_LIMITS.gravity) {
  const g = gravity;
  const fallTime = Math.sqrt((2 * height) / g);
  const range = speed * fallTime;
  const verticalSpeed = g * fallTime;
  return { speed, height, gravity: g, fallTime, range, verticalSpeed };
}

function buildPhysicsProjectileQuestionText(speed = state.p1, height = state.p2, gravity = state.projectileGravity ?? PROJECTILE_LIMITS.gravity) {
  const gravityText = `，取 g = ${exactNumber(gravity)}m/s²`;
  return `小球以 ${exactNumber(speed)}m/s 的水平速度从 ${exactNumber(height)}m 高的平台水平抛出，不计空气阻力${gravityText}。求落地时间和水平位移，并观察运动轨迹。`;
}

// 题目问的量只在参数仍与原题一致时采用
function projectileAskFor(model, ask = state.projectileAsk) {
  if (!ask) return { vy: false };
  const same = Math.abs(ask.speed - model.speed) < 1e-9 && Math.abs(ask.height - model.height) < 1e-9 && Math.abs(ask.gravity - model.gravity) < 1e-9;
  return same ? ask : { vy: false };
}

function buildPhysicsProjectileContent(speed = state.p1, height = state.p2, gravity = state.projectileGravity ?? PROJECTILE_LIMITS.gravity, askOverride = null) {
  const model = projectileModel(speed, height, gravity);
  const ask = askOverride || projectileAskFor(model);
  const vText = smartNumber(model.speed);
  const hText = smartNumber(model.height);
  const gText = smartNumber(model.gravity);
  const tText = smartNumber(model.fallTime, 2);
  const xText = smartNumber(model.range, 1);
  const vyText = smartNumber(model.verticalSpeed, 1);
  // 落地时间、水平位移除不尽时写“≈ / 约”
  const tEq = eqSign(model.fallTime);
  const xEq = eqSign(model.range);
  const tAbout = aboutText(model.fallTime);
  const xAbout = aboutText(model.range);
  const rangeLine = tEq === "=" ? `x = v₀t = ${vText} × ${tText} ${xEq} ${xText}m` : `x = v₀t ${xEq} ${xText}m`;
  const vyEq = eqSign(model.verticalSpeed);
  const vyLine = tEq === "=" ? `vᵧ = gt = ${gText} × ${tText} ${vyEq} ${vyText}m/s` : `vᵧ = gt ${vyEq} ${vyText}m/s`;
  return {
    title: "平抛运动：水平位移与落地时间",
    description: `把平抛运动拆成水平匀速和竖直自由落体：落地时间 ${tAbout}${tText}s，水平位移 ${xAbout}${xText}m。`,
    engine: "运动合成模板演示",
    ar: "移动端扩展可继续展示平抛轨迹与速度分解。",
    metrics: [["水平速度 v₀", "m/s"], ["落地时间 t", "s"], ["水平位移 x", "m"]],
    params: [
      { label: "水平速度 v₀", desc: "调整小球抛出时的水平速度", unit: "m/s", min: PROJECTILE_LIMITS.speedMin, max: PROJECTILE_LIMITS.speedMax, step: 1, value: model.speed },
      { label: "释放高度 h", desc: "释放点到地面的竖直距离", unit: "m", min: PROJECTILE_LIMITS.heightMin, max: PROJECTILE_LIMITS.heightMax, step: 1, value: model.height }
    ],
    steps: [
      ["提取条件", `v₀ = ${vText}m/s，h = ${hText}m，g 取 ${gText}m/s²`, "识别水平初速度、释放高度和不计空气阻力。"],
      ["拆分运动", "水平方向匀速，竖直方向自由落体", "平抛运动可以看作两个方向的独立运动。"],
      ["计算时间", `h = 1/2gt²，t = √(2h/g) ${tEq} ${tText}s`, "落地时间只由竖直高度决定。"],
      ask.vy
        ? ["计算竖直分速度", `${rangeLine}；${vyLine}`, "竖直方向做自由落体运动，落地时竖直分速度 vᵧ = gt。"]
        : ["计算位移", rangeLine, "水平位移由水平速度和落地时间共同决定。"]
    ],
    mentor: `为什么平抛的落地时间只由 <strong>高度 ${hText}m</strong> 决定？因为竖直方向初速度为 0，只受重力加速度影响。`,
    hint: "小提示：先不要把曲线当成一个整体算，把水平方向和竖直方向分开看。",
    challenge: `如果水平速度变为 <strong>${smartNumber(projectileChallengeSpeed(model.speed))}m/s</strong>，落地时间会变吗？水平位移会怎样变化？`,
    generationStages: [
      { label: "识别条件", text: `识别平抛条件：v₀ = ${vText}m/s，h = ${hText}m`, progress: 28 },
      { label: "拆分运动", text: "建立水平匀速 + 竖直自由落体模型", progress: 63 },
      { label: "生成轨迹", text: `生成平抛轨迹：水平位移 ${xAbout}${xText}m`, progress: 100 }
    ],
    recognitionText: `水平速度 ${vText}m/s｜高度 ${hText}m｜落地时间 ${tAbout}${tText}s｜水平位移 ${xAbout}${xText}m${ask.vy ? `｜竖直分速度 ${aboutText(model.verticalSpeed)}${vyText}m/s` : ""}`,
    formulaHtml: `由竖直运动得 t = √(2h/g) ${tEq} ${tText}s<br>水平方向：${rangeLine}<br>落地瞬间竖直速度 ${aboutText(model.verticalSpeed)}${vyText}m/s`,
    sceneTip: `小球从 ${hText}m 高处水平抛出，${tAbout}${tText}s 后落地，水平位移${xAbout ? "约为" : "为"} ${xText}m${ask.vy ? `，落地时竖直分速度${vyEq === "≈" ? "约为" : "为"} ${vyText}m/s` : ""}。`,
    model
  };
}

function syncPhysicsProjectileContent(speed = state.p1, height = state.p2) {
  state.physicsTemplate = "projectile";
  const content = buildPhysicsProjectileContent(speed, height);
  const physics = SUBJECTS["物理"];
  physics.question = buildPhysicsProjectileQuestionText(speed, height);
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

function parsePhysicsBrakeCore(text) {
  const normalized = normalizeQuestionText(text);
  const guard = questionGuard();
  const conditions = guard?.brakingOf(text);
  const conditionIssue = window.MasterLabQuestionConditions?.inspect(text, { forExperiment: true });
  if (conditionIssue) return { ok: false, ...conditionIssue };
  const failMessage = "暂未识别该刹车题，请输入初速度，并给出刹车加速度、动摩擦因数，或线性阻力模型中的质量 m 与系数 k。";
  if (!normalized) return { ok: false, message: failMessage };
  const linearDragCandidate = /(?:f|F)(?:阻)?\s*(?:=|＝)\s*-?\s*k\s*v/i.test(normalized)
    || /线性阻力|阻力[^。；]{0,28}(?:与速度成正比|正比于速度)/.test(normalized);
  const frictionCandidate = /动摩擦因数|滑动摩擦因数|动摩擦系数|滑动摩擦系数|摩擦因数|摩擦系数|μ/.test(normalized)
    && !linearDragCandidate && !conditions?.backgroundConfirmed;
  if (!/刹车|制动|减速|减速度|停止|停下|停车|阻力|极限位移/.test(normalized) && !linearDragCandidate) {
    return { ok: false, message: failMessage };
  }

  let v0 = firstNumberByPatterns(normalized, [
    /(?:初速度|初速|v\s*0|v₀)\s*(?:为|是|=|:|：)?\s*(-?\d+(?:\.\d+)?)\s*m\s*\/\s*s(?!2|\s*\^\s*\d)/i,
    /以\s*(-?\d+(?:\.\d+)?)\s*m\s*\/\s*s\s*(?:的)?速度/i,
    /(?:^|[，,。；;\s])速度(?:大小)?\s*(?:为|是|=|:|：)\s*(-?\d+(?:\.\d+)?)\s*m\s*\/\s*s(?!2|\s*\^\s*\d)/i
  ]);

  if (v0 === null) {
    const speedMatches = [...normalized.matchAll(/(-?\d+(?:\.\d+)?)\s*m\s*\/\s*s(?!\s*(?:²|2|\^\s*2))/gi)];
    if (speedMatches.length) v0 = Number(speedMatches[0][1]);
  }

  if (!Number.isFinite(v0)) {
    return { ok: false, message: "未识别到初速度，请使用“初速度为20m/s”或“以20m/s行驶”等写法。" };
  }

  v0 = Math.abs(v0);
  if (v0 < PHYSICS_BRAKE_LIMITS.speedMin || v0 > PHYSICS_BRAKE_LIMITS.speedMax) {
    return { ok: false, message: `识别到初速度 ${smartNumber(v0)}m/s，但当前演示范围为 ${PHYSICS_BRAKE_LIMITS.speedMin}–${PHYSICS_BRAKE_LIMITS.speedMax}m/s。` };
  }

  if (linearDragCandidate) {
    const massMatch = normalized.match(/(?:质量|m)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*(kg|千克|t|吨)/i);
    const kMatch = normalized.match(/(?:阻力系数|比例系数|系数|k)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*(?:kg\s*\/\s*s|N\s*[·・*]?\s*s\s*\/\s*m|牛\s*[·・*]?\s*秒\s*\/\s*米)?/i);
    if (!massMatch || !kMatch) {
      return { ok: false, message: "线性阻力题需要同时给出质量 m 和阻力系数 k，例如：m=1000kg，f=kv，k=250kg/s。" };
    }
    let mass = Number(massMatch[1]);
    if (/t|吨/i.test(massMatch[2])) mass *= 1000;
    const k = Math.abs(Number(kMatch[1]));
    if (mass < PHYSICS_LINEAR_DRAG_LIMITS.massMin || mass > PHYSICS_LINEAR_DRAG_LIMITS.massMax) {
      return { ok: false, message: `识别到质量 ${smartNumber(mass)}kg，但当前线性阻力演示范围为 ${PHYSICS_LINEAR_DRAG_LIMITS.massMin}–${PHYSICS_LINEAR_DRAG_LIMITS.massMax}kg。` };
    }
    if (k < PHYSICS_LINEAR_DRAG_LIMITS.kMin || k > PHYSICS_LINEAR_DRAG_LIMITS.kMax) {
      return { ok: false, message: `识别到 k = ${smartNumber(k)}kg/s，但当前演示范围为 ${PHYSICS_LINEAR_DRAG_LIMITS.kMin}–${PHYSICS_LINEAR_DRAG_LIMITS.kMax}kg/s。` };
    }
    const model = physicsBrakeModel(v0, k, { mode: "linear_drag", mass });
    if (model.duration < PHYSICS_LINEAR_DRAG_LIMITS.durationMin || model.duration > PHYSICS_LINEAR_DRAG_LIMITS.durationMax) {
      return {
        ok: false,
        message: `该参数组合使“速度降至初速度1%”的时间为 ${smartNumber(model.duration, 2)}s，超出当前 1–60s 演示范围；请适当调整质量 m 或阻力系数 k。`
      };
    }
    const recognitionText = `高中拓展｜线性阻力 f = kv｜v₀ = ${smartNumber(v0)}m/s｜m = ${smartNumber(mass)}kg｜k = ${smartNumber(k)}kg/s｜τ = ${smartNumber(model.tau, 2)}s｜极限位移 ${smartNumber(model.stopDistance)}m`;
    return {
      ok: true,
      subject: "物理",
      type: "linear_drag_braking",
      mode: "linear_drag",
      v0,
      k,
      parameter: k,
      mass,
      tau: model.tau,
      stopTime: Infinity,
      practicalTime: model.duration,
      stopDistance: model.stopDistance,
      recognitionText,
      message: `已识别：线性阻力 f = kv，m = ${smartNumber(mass)}kg，k = ${smartNumber(k)}kg/s`
    };
  }

  if (frictionCandidate) {
    const mu = conditions?.mu ?? firstNumberByPatterns(normalized, [
      /(?:动摩擦因数|滑动摩擦因数|动摩擦系数|滑动摩擦系数|摩擦因数|摩擦系数|μ)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)/i
    ]);
    const gravityInfo = guard?.gravityOf(text);
    if (!Number.isFinite(gravityInfo?.value)) return { ok: false, code: gravityInfo?.stated ? "INVALID_GRAVITY" : "MISSING_GRAVITY",
      message: gravityInfo?.stated ? "g 无法识别、存在冲突或超出当前摩擦制动模板范围（9.8、9.81、10m/s²）。" : "摩擦制动需要明确 g，请先确认是否取 10m/s²。" };
    const gravity = gravityInfo.value;
    if (conditions?.accelValues.length && !guard.approx(conditions.acceleration, mu * gravity)) {
      return { ok: false, code: "BRAKE_MODEL_REQUIRED", message: "题给加速度与 μg 不一致，请先确认制动模型。" };
    }
    if (!Number.isFinite(mu)) {
      return { ok: false, message: "摩擦制动题需要给出动摩擦因数 μ，例如：μ=0.5。" };
    }
    if (mu < PHYSICS_FRICTION_BRAKE_LIMITS.muMin || mu > PHYSICS_FRICTION_BRAKE_LIMITS.muMax) {
      return { ok: false, message: `识别到 μ = ${smartNumber(mu, 2)}，但当前演示范围为 ${PHYSICS_FRICTION_BRAKE_LIMITS.muMin}–${PHYSICS_FRICTION_BRAKE_LIMITS.muMax}。` };
    }
    const model = physicsBrakeModel(v0, mu, { mode: "friction", gravity });
    const preciseAcceleration = String(Number(model.aAbs.toFixed(2)));
    const recognitionText = `摩擦制动｜v₀ = ${smartNumber(v0)}m/s｜μ = ${smartNumber(mu, 2)}｜g = ${smartNumber(gravity)}m/s²｜a = −${preciseAcceleration}m/s²｜停止距离 ${smartNumber(model.stopDistance)}m`;
    return {
      ok: true,
      subject: "物理",
      type: "friction_braking",
      mode: "friction",
      v0,
      mu,
      parameter: mu,
      gravity,
      statedAcceleration: conditions?.acceleration,
      conditionNote: conditions?.accelValues.length ? `题给加速度大小 ${smartNumber(conditions.acceleration, 3)}m/s²，已核对与 μg 一致。` : "",
      aAbs: model.aAbs,
      stopTime: model.stopTime,
      stopDistance: model.stopDistance,
      recognitionText,
      message: `已识别：初速度 ${smartNumber(v0)}m/s，动摩擦因数 ${smartNumber(mu, 2)}，减速度 ${preciseAcceleration}m/s²`
    };
  }

  let aAbs = firstNumberByPatterns(normalized, [
    /(?:刹车|制动)?\s*(?:加速度大小|加速度|减速度|减速加速度|制动加速度)\s*(?:大小)?\s*(?:为|是|=|:|：)?\s*(-?\d+(?:\.\d+)?)/i,
    /(?:^|[，,；;\s])a\s*(?:=|为|是|:|：)\s*(-?\d+(?:\.\d+)?)/i
  ]);

  if (aAbs === null) {
    const accelMatches = [...normalized.matchAll(/(-?\d+(?:\.\d+)?)\s*m\s*\/\s*s\s*(?:²|2|\^\s*2)/gi)];
    if (accelMatches.length) aAbs = Number(accelMatches[0][1]);
  }

  if (!Number.isFinite(aAbs)) {
    return { ok: false, message: failMessage };
  }

  aAbs = Math.abs(aAbs);
  if (aAbs <= 0) return { ok: false, message: failMessage };

  if (aAbs < PHYSICS_BRAKE_LIMITS.accelMin || aAbs > PHYSICS_BRAKE_LIMITS.accelMax) {
    return { ok: false, message: `识别到刹车加速度 ${smartNumber(aAbs)}m/s²，但当前演示范围为 ${PHYSICS_BRAKE_LIMITS.accelMin}–${PHYSICS_BRAKE_LIMITS.accelMax}m/s²。` };
  }

  const model = physicsBrakeModel(v0, aAbs, { mode: "constant" });
  const checkedGravity = conditions?.backgroundConfirmed ? guard.gravityOf(text, { allowAny: true }).value : undefined;
  return {
    ok: true,
    subject: "物理",
    type: "braking_distance",
    mode: "constant",
    v0,
    parameter: aAbs,
    aAbs,
    givenMu: conditions?.backgroundConfirmed ? conditions.mu : undefined,
    gravity: checkedGravity,
    conditionNote: conditions?.backgroundConfirmed ? `经用户确认，μ = ${smartNumber(conditions.mu, 3)} 为背景信息，按已给加速度计算，不采用 a = μg${Number.isFinite(checkedGravity) ? `；g = ${checkedGravity}m/s² 仅用于条件核对` : ""}。` : "",
    stopTime: model.stopTime,
    stopDistance: model.stopDistance,
    message: `已识别：初速度 ${smartNumber(v0)}m/s，刹车加速度 ${smartNumber(aAbs)}m/s²`
  };
}

// 题目问的是刹车时间、刹车距离还是两者：公式卡、步骤和结论按所问的量来写
function brakeAskOf(text) {
  const guard = questionGuard();
  const source = guard ? guard.normalize(text) : String(text || "");
  const joined = (guard ? guard.askItems(source) : []).join("｜") || source;
  const time = /时间|多久|多长|几秒|用时|多少秒/.test(joined);
  const distance = /距离|位移|路程|多远|滑行/.test(joined);
  return { time, distance: distance || !time };
}

function parsePhysicsBrakeQuestion(text) {
  const result = parsePhysicsBrakeCore(convertSpeedUnits(text));
  if (!result.ok) return result;
  const check = brakeStrictCheck(text, result);
  if (!check.ok) return { ok: false, message: check.message };
  const mode = result.mode || "constant";
  const parameter = result.parameter ?? result.aAbs;
  const ask = { ...brakeAskOf(text), v0: result.v0, mode, parameter, conditionNote: result.conditionNote || "" };
  const options = { mode, gravity: result.gravity || 9.8, mass: result.mass || 1000, ask };
  return { ...result, brakeAsk: ask, recognitionText: buildPhysicsBrakeContent(result.v0, parameter, options).recognitionText };
}

function isPhysicsBoardSliderQuestion(text) {
  const source = normalizeQuestionText(text);
  return /木板|长木板/.test(source)
    && /滑块|物块|小物块/.test(source)
    && /摩擦|动摩擦因数|相对滑动|相对运动|滑落|μ/.test(source);
}

function parsePhysicsBoardSliderCore(text, massOverride = null) {
  const source = normalizeQuestionText(text);
  const scopeMessage = "当前演示支持光滑地面上，滑块以初速度滑上静止木板的典型模型。";
  const missingMessage = "当前木板—滑块模板需要滑块质量、木板质量、木板长度、初速度和动摩擦因数。";
  if (!isPhysicsBoardSliderQuestion(source)) return { ok: false, message: missingMessage };

  const unsupported = [
    /粗糙(?:的)?(?:水平)?地面|地面[^。；]{0,10}(?:粗糙|有摩擦)/,
    /斜面|斜板|倾斜木板/,
    /弹簧|碰撞|木板固定|固定木板/,
    /多个滑块|多个物块|两(?:个|块|只)(?:滑块|物块)|静摩擦临界|临界启动/,
    /(?:受到|施加|作用|用)[^。；]{0,12}(?:水平)?(?:外力|恒力|拉力)|(?:水平)?(?:外力|恒力|拉力)[^。；]{0,12}(?:作用|拉动)/
  ];
  if (unsupported.some(pattern => pattern.test(source))) return { ok: false, message: scopeMessage };
  if (/(?:最初|初始|开始)[^。；]{0,12}右端|从右端|向左(?:滑动|运动)/.test(source)) {
    return { ok: false, message: scopeMessage };
  }

  const boardInitialSpeedMatch = source.match(/(?:木板|木板B|B板)[^。；]{0,18}(?:初速度|速度)\s*(?:为|是|=|:|：)?\s*(-?\d+(?:\.\d+)?)\s*m\s*\/\s*s/i);
  if (boardInitialSpeedMatch && Math.abs(Number(boardInitialSpeedMatch[1])) > BOARD_SLIDER_LIMITS.epsilon) {
    return { ok: false, message: scopeMessage };
  }

  const equalMass = firstNumberByPatterns(source, [
    /(?:二者|两者|滑块与木板|木板与滑块)\s*(?:的)?质量\s*均\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*kg/i,
    /质量\s*均\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*kg/i
  ]);

  const blockMass = massOverride?.block ?? equalMass ?? firstNumberByPatterns(source, [
    /(?:滑块|小物块|物块)\s*A?[^。；，,]{0,18}?质量\s*(?:m\s*)?(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*kg/i,
    /质量\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*kg[^。；]{0,22}?(?:滑块|小物块|物块)\s*A/i,
    /(?:^|[，,；;\s])m\s*(?:=|:|：)\s*(\d+(?:\.\d+)?)\s*kg/
  ]);
  const boardMass = massOverride?.board ?? equalMass ?? firstNumberByPatterns(source, [
    /(?:长木板|木板)\s*B?[^。；，,]{0,20}?质量\s*(?:M\s*)?(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*kg/,
    /质量\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*kg[^。；]{0,24}?(?:长木板|木板)\s*B/,
    /(?:^|[，,；;\s])M\s*(?:=|:|：)\s*(\d+(?:\.\d+)?)\s*kg/
  ]);
  const boardLength = firstNumberByPatterns(source, [
    /(?:长木板|木板)\s*B?[^。；]{0,42}?(?:长度|长|L)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*m(?!\s*\/)/i,
    /(?:长度|板长|L)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*m(?!\s*\/)/i,
    /(?:长度|长)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*m[^。；]{0,20}?(?:长木板|木板)\s*B/i
  ]);
  const initialSpeed = firstNumberByPatterns(source, [
    /(?:初速度|初速|v\s*0)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*m\s*\/\s*s/i,
    /以\s*(\d+(?:\.\d+)?)\s*m\s*\/\s*s\s*(?:的)?初速度/i,
    /(?:滑块|物块|小物块)[^。；]{0,30}?以\s*(\d+(?:\.\d+)?)\s*m\s*\/\s*s/i
  ]);
  const frictionCoefficient = firstNumberByPatterns(source, [
    /(?:动摩擦因数|滑动摩擦因数|动摩擦系数|摩擦因数|μ)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)/i
  ]);
  const gravityInfo = questionGuard()?.gravityOf(text);
  if (!Number.isFinite(gravityInfo?.value)) return { ok: false, code: gravityInfo?.stated ? "INVALID_GRAVITY" : "MISSING_GRAVITY",
    message: gravityInfo?.stated ? "g 无法识别、存在冲突或超出当前木板—滑块模板范围（9.8、9.81、10m/s²）。" : "木板—滑块模型需要明确 g，请先确认是否取 10m/s²。" };
  const gravity = gravityInfo.value;
  const gravityWasDefaulted = false;

  if (![blockMass, boardMass, boardLength, initialSpeed, frictionCoefficient].every(Number.isFinite)) {
    return { ok: false, message: missingMessage };
  }

  const ranges = [
    ["滑块质量", blockMass, BOARD_SLIDER_LIMITS.blockMassMin, BOARD_SLIDER_LIMITS.blockMassMax, "kg"],
    ["木板质量", boardMass, BOARD_SLIDER_LIMITS.boardMassMin, BOARD_SLIDER_LIMITS.boardMassMax, "kg"],
    ["木板长度", boardLength, BOARD_SLIDER_LIMITS.boardLengthMin, BOARD_SLIDER_LIMITS.boardLengthMax, "m"],
    ["初速度", initialSpeed, BOARD_SLIDER_LIMITS.speedMin, BOARD_SLIDER_LIMITS.speedMax, "m/s"],
    ["动摩擦因数", frictionCoefficient, BOARD_SLIDER_LIMITS.frictionMin, BOARD_SLIDER_LIMITS.frictionMax, ""],
    ["重力加速度", gravity, BOARD_SLIDER_LIMITS.gravityMin, BOARD_SLIDER_LIMITS.gravityMax, "m/s²"]
  ];
  const invalid = ranges.find(([, value, min, max]) => value < min || value > max);
  if (invalid) {
    const [label, value, min, max, unit] = invalid;
    return { ok: false, message: `识别到${label} ${boardSliderNumber(value)}${unit}，当前演示范围为 ${min}–${max}${unit}。` };
  }

  const params = {
    blockMass,
    boardMass,
    boardLength,
    frictionCoefficient,
    initialSpeed,
    gravity,
    gravityWasDefaulted
  };
  const model = boardSliderModel(params);
  const gravityNote = gravityWasDefaulted ? "｜未识别到g，当前按10m/s²计算" : "";
  const recognitionText = `${model.recognitionText}｜相对加速度大小=${boardSliderNumber(model.relativeDeceleration)}m/s²｜最大相对位移=${boardSliderNumber(model.relativeStopDistance)}m${gravityNote}`;
  return {
    ok: true,
    subject: "物理",
    type: "board_slider",
    direction: "right",
    ...params,
    params,
    model,
    recognitionText,
    message: `已识别木板—滑块相对运动题：${model.outcomeLabel}`
  };
}

// 每个质量归属于它所描述的物体：“质量为 0.5kg 的滑块”“质量为 2kg、长 1.5m 的木板”“滑块的质量为 1kg”“M = 2kg”
function boardSliderMassOwners(source, guard) {
  const tokens = guard.extractQuantities(source).filter(token => token.cls === "mass");
  if (/质量\s*(?:均|都)\s*(?:为|是)|质量相(?:等|同)/.test(source)) {
    const values = [...new Set(tokens.map(token => token.value))];
    return values.length === 1 ? { block: values[0], board: values[0] } : null;
  }
  const owners = { block: [], board: [] };
  for (const token of tokens) {
    const end = token.index + token.text.length;
    const after = source.slice(end, end + 18);
    const before = source.slice(Math.max(0, token.index - 16), token.index);
    let owner = "";
    // “0.5kg 的滑块”“2kg、长 1.5m 的木板”；逗号后直接出现名词（“木板质量为2kg，滑块……”）是另一句，不算
    const follow = after.match(/^\s*(?:[、，,]\s*长(?:度)?\s*(?:为|是|L?\s*[=＝])?\s*\d+(?:\.\d+)?\s*m\s*)?的\s*(长木板|木板|平板|小滑块|滑块|小物块|物块|木块)/);
    if (follow) owner = /板/.test(follow[1]) ? "board" : "block";
    else if (/(?:^|[^A-Za-z])m\s*[=＝:：]\s*$/.test(before)) owner = "block";
    else if (/M\s*[=＝:：]\s*$/.test(before)) owner = "board";
    else {
      const clause = before.split(/[，,。；;]/).pop();
      const nouns = [...clause.matchAll(/长木板|木板|平板|滑块|物块|木块/g)];
      if (nouns.length) owner = /板/.test(nouns[nouns.length - 1][0]) ? "board" : "block";
    }
    if (!owner) return null;
    owners[owner].push(token.value);
  }
  const block = [...new Set(owners.block)];
  const board = [...new Set(owners.board)];
  return block.length === 1 && board.length === 1 ? { block: block[0], board: board[0] } : null;
}

function parsePhysicsBoardSliderQuestion(text) {
  const guard = questionGuard();
  if (!guard) return { ok: false, message: "题目解析组件未加载，暂不生成本地实验。" };
  const source = guard.normalize(text);
  // 质量先按所描述的物体归属，再交给核心解析做范围检查（题目不写 A、B 也能识别）
  const masses = boardSliderMassOwners(source, guard);
  const core = parsePhysicsBoardSliderCore(text, masses);
  if (!core.ok) return core;
  // 模板只演示光滑水平地面：没写“光滑”，或给了木板与地面间的摩擦，都交给 AI
  if (!/光滑/.test(source) || /(?:与|和|跟)地面(?:之)?间[^。；，,]{0,4}(?:的)?(?:动)?摩擦|地面(?:的)?(?:动)?摩擦因数|地面[^。；，,]{0,4}粗糙/.test(source)) {
    return { ok: false, message: "当前木板—滑块模板只演示光滑水平地面上的情形。" };
  }
  if (guard.extractQuantities(source).filter(token => token.cls === "coef").length > 1) {
    return { ok: false, message: "题目给出了多个动摩擦因数，超出当前木板—滑块模板的范围。" };
  }
  if (!masses) return { ok: false, message: "未能确定滑块和木板各自的质量。" };
  const params = { ...core.params, blockMass: masses.block, boardMass: masses.board };
  const content = buildPhysicsBoardSliderContent(params);
  const result = {
    ...core,
    ...params,
    params,
    model: content.model,
    recognitionText: content.recognitionText,
    message: `已识别木板—滑块相对运动题：${content.model.outcomeLabel}`
  };
  const check = boardSliderStrictCheck(text, result);
  return check.ok ? result : { ok: false, message: check.message };
}

function parsePhysicsProjectileCore(text) {
  const normalized = normalizeQuestionText(text);
  const failMessage = "当前物理演示支持平抛运动模板，请输入含有水平速度和高度的平抛题。";
  if (!/平抛|水平抛|水平速度|水平位移|落地|抛出|平台/.test(normalized)) {
    return { ok: false, message: failMessage };
  }

  let speed = firstNumberByPatterns(normalized, [
    /(?:水平速度|水平初速度|v\s*0|v₀)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*m\s*\/\s*s/i,
    /以\s*(\d+(?:\.\d+)?)\s*m\s*\/\s*s\s*(?:的)?水平速度/i,
    /(\d+(?:\.\d+)?)\s*m\s*\/\s*s\s*(?:的)?水平速度/i
  ]);

  if (speed === null) {
    const speedMatches = [...normalized.matchAll(/(\d+(?:\.\d+)?)\s*m\s*\/\s*s(?!\s*(?:²|2|\^\s*2))/gi)];
    if (speedMatches.length) speed = Number(speedMatches[0][1]);
  }

  let height = firstNumberByPatterns(normalized, [
    /(?:高度|高|距地面|离地面|平台高|平台高度)\s*(?:为|是|=|:|：)?\s*(\d+(?:\.\d+)?)\s*m/i,
    /从\s*(\d+(?:\.\d+)?)\s*m\s*(?:高|高度)?(?:的)?(?:平台|处)/i,
    /(\d+(?:\.\d+)?)\s*m\s*高/i
  ]);

  if (!Number.isFinite(speed) || !Number.isFinite(height)) {
    return { ok: false, message: failMessage };
  }
  if (speed < PROJECTILE_LIMITS.speedMin || speed > PROJECTILE_LIMITS.speedMax) {
    return { ok: false, message: `识别到水平速度 ${smartNumber(speed)}m/s，但当前演示范围为 ${PROJECTILE_LIMITS.speedMin}–${PROJECTILE_LIMITS.speedMax}m/s。` };
  }
  if (height < PROJECTILE_LIMITS.heightMin || height > PROJECTILE_LIMITS.heightMax) {
    return { ok: false, message: `识别到高度 ${smartNumber(height)}m，但当前演示范围为 ${PROJECTILE_LIMITS.heightMin}–${PROJECTILE_LIMITS.heightMax}m。` };
  }

  const model = projectileModel(speed, height);
  return {
    ok: true,
    subject: "物理",
    type: "projectile_motion",
    speed,
    height,
    fallTime: model.fallTime,
    range: model.range,
    message: `已识别：水平速度 ${smartNumber(speed)}m/s，高度 ${smartNumber(height)}m`,
    recognitionText: buildPhysicsProjectileContent(speed, height).recognitionText
  };
}

function parsePhysicsProjectileQuestion(text) {
  const result = parsePhysicsProjectileCore(text);
  if (!result.ok) return result;
  const guard = questionGuard();
  const gravity = guard ? guard.gravityOf(text) : { stated: false, value: NaN };
  if (!Number.isFinite(gravity.value)) return { ok: false, code: gravity.stated ? "INVALID_GRAVITY" : "MISSING_GRAVITY",
    message: gravity.stated ? "g 无法识别、存在冲突或超出当前平抛模板范围（9.8、9.81、10m/s²）。" : "平抛运动需要明确 g，请先确认是否取 10m/s²。" };
  const model = projectileModel(result.speed, result.height, gravity.value);
  const asks = guard ? guard.askItems(guard.normalize(text)).join("｜") : "";
  const projectileAsk = { vy: /竖直(?:分)?速度|vᵧ|vy/i.test(asks), speed: result.speed, height: result.height, gravity: gravity.value };
  const withGravity = {
    ...result,
    gravity: gravity.value,
    fallTime: model.fallTime,
    range: model.range,
    projectileAsk,
    recognitionText: buildPhysicsProjectileContent(result.speed, result.height, gravity.value, projectileAsk).recognitionText
  };
  const check = projectileStrictCheck(text, withGravity);
  return check.ok ? withGravity : { ok: false, message: check.message };
}

function renderProjectile(values) {
  const model = values.projectile;
  const g = ScienceMotion.projectileGeometry(model, model.t);
  const attr = (id, attributes) => { const node = $(id); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); };
  attr("#projectileBall", { cx: g.point.x, cy: g.point.y });
  attr("#projectilePlatform", { d: `M48 210V${g.origin.y + 10}H80V210` });
  attr("#projectilePath", { d: g.trail });
  attr("#projectilePrediction", { d: g.prediction });
  const ghosts = $("#projectileGhosts");
  // Only rebuild when another fixed-time sample becomes visible or geometry changes.
  const ghostKey = `${model.speed}/${model.height}/${g.ghosts.length}`;
  if (ghosts.dataset.key !== ghostKey) {
    ghosts.dataset.key = ghostKey;
    ghosts.innerHTML = g.ghosts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3"/>`).join("");
  }
  attr("#projectileVelocity", { transform: `translate(${g.point.x} ${g.point.y})` });
  attr("#projectileVx", { d: `M0 0H${g.dx}` });
  attr("#projectileVy", { d: `M0 0V${g.dy}`, visibility: g.dy > 0 ? "visible" : "hidden" });
  attr("#projectileV", { d: `M0 0L${g.dx} ${g.dy}`, visibility: g.dy > 0 ? "visible" : "hidden" });
  attr("#projectileVxLabel", { x: g.dx + 8, y: -6 });
  attr("#projectileVyLabel", { x: -24, y: g.dy + 14, visibility: g.dy > 0 ? "visible" : "hidden" });
  attr("#projectileVLabel", { x: g.dx + 8, y: g.dy + 12, visibility: g.dy > 0 ? "visible" : "hidden" });
  // 实时读数被四舍五入时写“≈”，能精确写出时写“=”，与结论的写法一致
  const shown = (value, places) => `${Math.abs(Number(value.toFixed(places)) - value) > 1e-9 * Math.max(1, Math.abs(value)) ? "≈" : "="} ${Number(value).toFixed(places)}`;
  const speed = Math.hypot(g.vx, g.vy);
  $("#projectileVelocityNote").textContent = `vₓ = ${smartNumber(g.vx)} m/s    vᵧ ${shown(g.vy, 1)} m/s ↓    |v| ${shown(speed, 1)} m/s`;
  $("#projectileMobileVectors").textContent = $("#projectileVelocityNote").textContent;
  elements.projectileHeightText.textContent = `${smartNumber(model.height)} m`;
  // 实时读数的位数随本题答案而定，播放到终点时与结论完全一致
  const tPlaces = exactPlaces(model.fallTime, 4);
  const xPlaces = exactPlaces(model.range, 4);
  elements.projectileResultText.textContent = `t ${shown(g.t, tPlaces === null ? 2 : clamp(tPlaces, 2, 4))}s，x ${shown(model.x, xPlaces === null ? 1 : clamp(xPlaces, 1, 4))}m`;
  elements.projectileTimeText.textContent = `${smartNumber(model.fallTime, 2)}s`;
  elements.projectileRangeText.textContent = `${smartNumber(model.range, 1)}m`;
  elements.projectileVyText.textContent = `${smartNumber(model.verticalSpeed, 1)}m/s`;
}
