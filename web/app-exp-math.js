/* 大师实验室 · 数学专用实验：多项式函数的切线（2026-12-13 从 app.js 拆出，代码逐字未改）。
   多项式解析与格式、数学模型、题目解析、实验内容生成，以及该实验的函数图像（renderMathGraph）。
   与通用模板共用的坐标轴、刻度和标注函数（mathGraphFrame、placeMathLabels 等）仍在 app.js，留给“画布绘制”一批。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

function defaultMathSpec() {
  return { kind: "polynomial", a: 1, b: 0, c: 0 };
}

function formatMathNumber(value, decimals = 2) {
  if (!Number.isFinite(value)) return "--";
  const places = exactPlaces(value, 4);
  const digits = places !== null && places > decimals ? places : decimals;
  const rounded = Number(Number(value).toFixed(digits));
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits);
}

// Textbook style: "−0.5x² + 2x + 3" (minus sign, spaced binary operators, no trailing zeros).
function formatCoefficient(value) {
  // 系数按题目原样显示（0.125 不能写成 0.13）
  return String(Number(Number(value).toFixed(exactPlaces(value, 4) ?? 4)));
}

function formatSignedTerm(value, body, isFirst = false) {
  if (!value) return "";
  const sign = value < 0 ? (isFirst ? "−" : "− ") : isFirst ? "" : "+ ";
  const abs = Math.abs(value);
  const coeff = abs === 1 && body ? "" : formatCoefficient(abs);
  return `${sign}${coeff}${body}`;
}

function formatPolynomialSpec(spec) {
  const terms = [
    formatSignedTerm(spec.a, "x²", true),
    formatSignedTerm(spec.b, "x", !spec.a),
    formatSignedTerm(spec.c, "", !spec.a && !spec.b)
  ].filter(Boolean);
  return terms.join(" ") || "0";
}

function formatPolynomialDerivative(spec) {
  const linear = {
    a: 0,
    b: 2 * (spec.a || 0),
    c: spec.b || 0
  };
  const expression = formatPolynomialSpec(linear).replace(/x²/g, "x");
  return expression === "0" ? "0" : expression;
}

function polynomialValue(spec, x) {
  return (spec.a || 0) * x * x + (spec.b || 0) * x + (spec.c || 0);
}

function polynomialDerivativeValue(spec, x) {
  return 2 * (spec.a || 0) * x + (spec.b || 0);
}

function parsePolynomialExpression(expression) {
  const raw = String(expression || "")
    .replace(/\s+/g, "")
    .replace(/\*/g, "")
    .replace(/²/g, "^2")
    .replace(/x2/g, "x^2")
    .replace(/X/g, "x");
  if (!raw || /[^0-9x+\-.^]/i.test(raw)) return null;
  const normalized = raw.startsWith("-") ? raw : `+${raw}`;
  const terms = normalized.match(/[+-][^+-]+/g);
  if (!terms) return null;
  const spec = { kind: "polynomial", a: 0, b: 0, c: 0 };
  for (const term of terms) {
    let match = term.match(/^([+-])(\d*(?:\.\d+)?)?x\^2$/i);
    if (match) {
      const coeff = match[2] === "" || match[2] === undefined ? 1 : Number(match[2]);
      spec.a += match[1] === "-" ? -coeff : coeff;
      continue;
    }
    match = term.match(/^([+-])(\d*(?:\.\d+)?)?x$/i);
    if (match) {
      const coeff = match[2] === "" || match[2] === undefined ? 1 : Number(match[2]);
      spec.b += match[1] === "-" ? -coeff : coeff;
      continue;
    }
    match = term.match(/^([+-])(\d+(?:\.\d+)?)$/);
    if (match) {
      spec.c += match[1] === "-" ? -Number(match[2]) : Number(match[2]);
      continue;
    }
    return null;
  }
  if (!spec.a && !spec.b && !spec.c) return null;
  return spec;
}

function normalizeMathExpression(expression) {
  return String(expression || "")
    .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[＝]/g, "=")
    .replace(/[（]/g, "(")
    .replace(/[）]/g, ")")
    .replace(/[－−–—]/g, "-")
    .replace(/×/g, "*")
    .replace(/²/g, "^2")
    .replace(/\s+/g, "")
    .toLowerCase()
    .replace(/lnx/g, "ln(x)")
    .replace(/sinx/g, "sin(x)")
    .replace(/cosx/g, "cos(x)")
    .replace(/sqrtx/g, "sqrt(x)")
    .replace(/√x/g, "sqrt(x)")
    .replace(/(\d)(x)/g, "$1*$2")
    .replace(/x2/g, "x^2");
}

function createMathModel(spec = defaultMathSpec()) {
  const safeSpec = { ...defaultMathSpec(), ...spec };
  if (safeSpec.kind === "ln") {
    return {
      spec: { kind: "ln" },
      expression: "ln x",
      derivativeText: "1/x",
      domainMin: 0.2,
      domainMax: 6,
      step: 0.1,
      defaultX: 3,
      challengeX: 5,
      value: x => Math.log(x),
      derivative: x => 1 / x
    };
  }
  if (safeSpec.kind === "sin") {
    return {
      spec: { kind: "sin" },
      expression: "sin x",
      derivativeText: "cos x",
      domainMin: -6.3,
      domainMax: 6.3,
      step: 0.1,
      defaultX: 1,
      challengeX: 2,
      value: x => Math.sin(x),
      derivative: x => Math.cos(x)
    };
  }
  if (safeSpec.kind === "cos") {
    return {
      spec: { kind: "cos" },
      expression: "cos x",
      derivativeText: "-sin x",
      domainMin: -6.3,
      domainMax: 6.3,
      step: 0.1,
      defaultX: 1,
      challengeX: 2,
      value: x => Math.cos(x),
      derivative: x => -Math.sin(x)
    };
  }
  if (safeSpec.kind === "exp") {
    return {
      spec: { kind: "exp" },
      expression: "e^x",
      derivativeText: "e^x",
      domainMin: -2,
      domainMax: 2,
      step: 0.1,
      defaultX: 1,
      challengeX: 2,
      value: x => Math.exp(x),
      derivative: x => Math.exp(x)
    };
  }
  if (safeSpec.kind === "sqrt") {
    return {
      spec: { kind: "sqrt" },
      expression: "√x",
      derivativeText: "1/(2√x)",
      domainMin: 0.1,
      domainMax: 9,
      step: 0.1,
      defaultX: 4,
      challengeX: 9,
      value: x => Math.sqrt(x),
      derivative: x => 1 / (2 * Math.sqrt(x))
    };
  }

  const polynomialSpec = {
    kind: "polynomial",
    a: Number(safeSpec.a) || 0,
    b: Number(safeSpec.b) || 0,
    c: Number(safeSpec.c) || 0
  };
  return {
    spec: polynomialSpec,
    expression: formatPolynomialSpec(polynomialSpec),
    derivativeText: formatPolynomialDerivative(polynomialSpec),
    domainMin: -5,
    domainMax: 5,
    step: 0.1,
    defaultX: 3,
    challengeX: 5,
    value: x => polynomialValue(polynomialSpec, x),
    derivative: x => polynomialDerivativeValue(polynomialSpec, x)
  };
}

function currentMathModel() {
  if (!state.mathModel) state.mathModel = createMathModel(defaultMathSpec());
  return state.mathModel;
}

function createMathModelFromExpression(expression) {
  const normalized = normalizeMathExpression(expression);
  if (/^ln\(x\)$/.test(normalized)) return createMathModel({ kind: "ln" });
  if (/^sin\(x\)$/.test(normalized)) return createMathModel({ kind: "sin" });
  if (/^cos\(x\)$/.test(normalized)) return createMathModel({ kind: "cos" });
  if (/^(e\^x|exp\(x\))$/.test(normalized)) return createMathModel({ kind: "exp" });
  if (/^sqrt\(x\)$/.test(normalized)) return createMathModel({ kind: "sqrt" });
  const polynomial = parsePolynomialExpression(normalized);
  return polynomial ? createMathModel(polynomial) : null;
}

function matchMathExpression(text) {
  const raw = String(text || "").replace(/[；;。]/g, "，");
  const match = raw.match(/(?:y|f\s*\(\s*x\s*\))\s*(?:=|＝|为|是)\s*([^，,]+?)(?=\s*(?:在|上|运动|，|,|当|求|处|时|的|点|图像|$))/i);
  return match ? { raw: match[0], expression: match[1].trim() } : null;
}

function extractMathExpression(text) {
  return matchMathExpression(text)?.expression || "";
}

function extractMathX(text, model) {
  const normalized = normalizeQuestionText(text);
  const match = normalized.match(/x\s*(?:=|为|是|:|：)\s*(-?\d+(?:\.\d+)?)/i);
  const parsed = match ? Number(match[1]) : model.defaultX;
  return Number.isFinite(parsed) ? parsed : model.defaultX;
}

function buildMathQuestionText(x = state.p1, model = currentMathModel()) {
  return `点 P 在函数 y = ${model.expression} 上运动，当 x = ${formatMathNumber(x)} 时，求该点处切线斜率，并观察 x 改变时斜率如何变化。`;
}

function syncMathContent(x = state.p1, model = currentMathModel()) {
  setSubjectTemplate("数学", "");
  restoreSubjectBaseFields("数学");
  state.mathModel = model;
  const safeX = clamp(Number(x), model.domainMin, model.domainMax);
  state.p1 = Number(Number(safeX).toFixed(6));
  const y = model.value(state.p1);
  const slope = model.derivative(state.p1);
  const xText = formatMathNumber(state.p1);
  const yText = formatMathNumber(y);
  const slopeText = formatMathNumber(slope);
  const math = SUBJECTS["数学"];
  math.question = buildMathQuestionText(state.p1, model);
  const yEq = eqSign(y, 4);
  const kEq = eqSign(slope, 4);
  math.title = model.spec.kind === "polynomial" && model.spec.a ? "抛物线上的动点与切线" : "函数图像上的动点与切线";
  math.description = `函数 y = ${model.expression}，导数 y′ = ${model.derivativeText}；当 x = ${xText} 时，切线斜率 k ${kEq} ${slopeText}。`;
  math.params[0] = { label: "自变量 x", desc: `拖动观察 y = ${model.expression}`, unit: "", min: model.domainMin, max: model.domainMax, step: model.step, value: state.p1 };
  math.params[1] = { label: "缩放倍率", desc: "保持图像清晰展示", unit: "x", min: 1, max: 1, step: 1, value: 1 };
  math.steps = [
    ["提取函数", `y = ${model.expression}，x = ${xText}`, "识别函数表达式和题目给定位置。"],
    ["求导", `y′ = ${model.derivativeText}`, "导函数在给定点的值表示该点处切线斜率。"],
    ["代入坐标", `x = ${xText}，k ${kEq} ${slopeText}`, `函数值 y ${yEq} ${yText}，切线斜率 k ${kEq} ${slopeText}。`],
    ["观察变化", "拖动 x，图像与切线同步更新", "通过动点观察切线斜率随横坐标改变而变化。"]
  ];
  math.mentor = `为什么函数 y = ${model.expression} 在 x = ${xText} 处的切线斜率${kEq === "≈" ? "约为" : "等于"} <strong>${slopeText}</strong>？`;
  math.hint = `先求导得到 y′ = ${model.derivativeText}，再把 x = ${xText} 代入；导函数值就是该点切线斜率。`;
  math.challenge = `如果 <strong>x = ${formatMathNumber(model.challengeX)}</strong>，切线斜率是多少？`;
  math.recognitionText = `函数 y = ${model.expression}｜导数 y′ = ${model.derivativeText}｜x = ${xText}｜y ${yEq} ${yText}｜切线斜率 k ${kEq} ${slopeText}`;
}

function parseMathTangentQuestion(text) {
  const failMessage = "当前数学演示支持函数在给定点处的切线斜率题，例如：y = x²，当 x = 3 时求切线斜率。";
  const guard = questionGuard();
  if (!guard) return { ok: false, message: failMessage };
  const normalized = normalizeQuestionText(text);
  const spec = QUESTION_SPECS.math;
  if (!spec.require.every(pattern => pattern.test(normalized))) return { ok: false, message: failMessage };
  const blocked = spec.forbid.find(pattern => pattern.test(normalized));
  if (blocked) return { ok: false, message: `题目包含“${normalized.match(blocked)[0]}”，超出函数切线模板的范围。` };
  const expressionMatch = matchMathExpression(text);
  if (!expressionMatch) return { ok: false, message: failMessage };
  const expression = expressionMatch.expression;
  if (!/x/i.test(expression)) return { ok: false, message: failMessage };
  const model = createMathModelFromExpression(expression);
  if (!model) return { ok: false, message: "当前只支持一次、二次多项式及 ln x、sin x、cos x、eˣ、√x。" };
  const residueSource = normalized.replace(normalizeQuestionText(expressionMatch.raw), " ");
  const xMatch = residueSource.match(/(?:^|[^A-Za-z])x\s*(?:=|为|是|:|：)\s*(-?\d+(?:\.\d+)?)/i)
    || residueSource.match(/横坐标\s*(?:为|是|=|:|：)\s*(-?\d+(?:\.\d+)?)/);
  const pointMatch = residueSource.match(/[(（]\s*(-?\d+(?:\.\d+)?)\s*[,，]\s*(-?\d+(?:\.\d+)?)\s*[)）]/);
  let x = null;
  if (xMatch) x = Number(xMatch[1]);
  if (pointMatch) {
    const px = Number(pointMatch[1]);
    const py = Number(pointMatch[2]);
    if (x !== null && Math.abs(x - px) > 1e-9) return { ok: false, message: "题目中的观察点不一致。" };
    if (!Number.isFinite(model.value(px)) || Math.abs(model.value(px) - py) > 1e-6) return { ok: false, message: "题目中的点不在该函数图像上。" };
    x = px;
  }
  if (x === null || !Number.isFinite(x)) return { ok: false, message: "请给出观察点的横坐标，例如“当 x = 3 时”。" };
  if (exactPlaces(x, 4) === null) return { ok: false, message: "观察点横坐标最多支持 4 位小数。" };
  const residue = residueSource
    .replace(xMatch?.[0] || "\u0000", " ")
    .replace(pointMatch?.[0] || "\u0000", " ")
    .replace(/[(（]\s*\d\s*[)）]|第\s*\d+\s*(?:问|小题)|[①②③④]/g, " ");
  if (/\d/.test(residue)) return { ok: false, message: "题目中还有函数和观察点以外的数值，超出函数切线模板的范围。" };
  if (x < model.domainMin || x > model.domainMax) {
    return { ok: false, message: `识别到 x = ${formatMathNumber(x)}，但函数 y = ${model.expression} 的当前演示范围为 ${formatMathNumber(model.domainMin)} 到 ${formatMathNumber(model.domainMax)}。` };
  }
  const asks = guard.checkAsks(normalized, spec.asks.supported, spec.asks.unsupported);
  if (!asks.ok) return { ok: false, message: `函数切线模板不能直接回答“${asks.item}”。` };
  const y = model.value(x);
  const slope = model.derivative(x);
  if (!Number.isFinite(y) || !Number.isFinite(slope)) return { ok: false, message: failMessage };
  return {
    ok: true,
    subject: "数学",
    type: "function_tangent_slope",
    model,
    modelSpec: model.spec,
    expression: model.expression,
    derivativeText: model.derivativeText,
    x,
    y,
    slope,
    recognitionText: `函数 y = ${model.expression}｜导数 y′ = ${model.derivativeText}｜x = ${formatMathNumber(x)}｜y ${eqSign(y, 4)} ${formatMathNumber(y)}｜切线斜率 k ${eqSign(slope, 4)} ${formatMathNumber(slope)}`
  };
}

function mathGraphBounds(model = currentMathModel()) {
  const values = [0];
  const minX = model.domainMin;
  const maxX = model.domainMax;
  for (let i = 0; i <= 96; i += 1) {
    const x = minX + ((maxX - minX) * i) / 96;
    const y = model.value(x);
    if (Number.isFinite(y)) values.push(y);
  }
  const currentY = model.value(state.p1);
  if (Number.isFinite(currentY)) values.push(currentY);
  let minY = Math.min(...values);
  let maxY = Math.max(...values);
  if (Math.abs(maxY - minY) < 0.1) {
    maxY += 1;
    minY -= 1;
  }
  const pad = Math.max(0.3, (maxY - minY) * 0.14);
  return {
    minX,
    maxX,
    minY: minY - pad,
    maxY: maxY + pad
  };
}

// One pixel-exact coordinate system for axes, curve, tangent and point (textbook style: O, x, y, arrows).
function renderMathGraph(model = currentMathModel(), x = state.p1) {
  const svg = elements.mathGraph;
  if (!svg) return;
  state.mathGraphX = x;
  // 窄屏多留一点右边距，斜率三角形右侧的 Δy 标注才放得下
  const frame = mathGraphFrame(svg, mathGraphBounds(model), { narrowPadRight: 52 });
  const { bounds, width, height, pad, plotW, sx, sy, fx, within, axisX, axisY, xStep, parts } = frame;
  const labels = [];

  const { d, firstPoint, lastPoint } = mathCurvePath(frame, value => model.value(value));
  const y0 = model.value(x);
  const slope = model.derivative(x);
  const hasPoint = Number.isFinite(y0);
  const plot = [`<path class="math-curve" d="${d}"/>`];
  let triangleDir = 0;
  if (hasPoint && Number.isFinite(slope)) {
    const t1 = y0 + slope * (bounds.minX - x);
    const t2 = y0 + slope * (bounds.maxX - x);
    plot.push(`<line class="math-tangent" x1="${fx(sx(bounds.minX))}" y1="${fx(sy(t1))}" x2="${fx(sx(bounds.maxX))}" y2="${fx(sy(t2))}"/>`);
    // Slope triangle: run Δx = one grid step, rise Δy = k·Δx along the tangent.
    const run = xStep;
    const dir = x + run <= bounds.maxX ? 1 : -1;
    triangleDir = dir;
    const xEnd = x + dir * run;
    const yEnd = y0 + slope * dir * run;
    if (within(xEnd, bounds.minX, bounds.maxX) && within(yEnd, bounds.minY, bounds.maxY) && Math.abs(sy(yEnd) - sy(y0)) > 8) {
      const px = sx(x);
      const py = sy(y0);
      const qx = sx(xEnd);
      const qy = sy(yEnd);
      plot.push(`<path class="math-slope-triangle" d="M${fx(px)} ${fx(py)}H${fx(qx)}V${fx(qy)}"/>`);
      // 标注依次尝试候选位置（见 placeMathLabels）：Δx 贴水平边，Δy 贴竖直边，不压曲线、切线和 P 点标注
      const midX = (px + qx) / 2;
      const midY = (py + qy) / 2 + 4;
      const outside = qy < py ? 14 : -6;
      labels.push({ text: `Δx = ${mathTickText(run, xStep)}`, cls: "math-slope-text", priority: 1,
        candidates: [[midX, py + outside, "middle"], [midX, py + (qy < py ? -6 : 14), "middle"], [midX, py + outside + (outside > 0 ? 14 : -14), "middle"],
          [qx + dir * 4, py + outside, dir > 0 ? "start" : "end"], [px - dir * 8, py + outside, dir > 0 ? "end" : "start"]] });
      const rise = `Δy ${eqSign(slope * run, 4)} ${formatMathNumber(slope * run)}`;
      labels.push({ text: rise, cls: "math-slope-text", priority: 1,
        candidates: [[qx + dir * 6, midY, dir > 0 ? "start" : "end"], [qx - dir * 6, midY, dir > 0 ? "end" : "start"],
          [qx + dir * 6, midY + 16, dir > 0 ? "start" : "end"], [qx + dir * 6, midY - 16, dir > 0 ? "start" : "end"],
          [qx - dir * 6, midY + 16, dir > 0 ? "end" : "start"], [qx - dir * 6, midY - 16, dir > 0 ? "end" : "start"]] });
    }
  }
  parts.push(`<g clip-path="url(#mathPlotClip)">${plot.join("")}</g>`);
  if (hasPoint) {
    const px = sx(x);
    const py = sy(y0);
    parts.push(`<path class="math-projection" d="M${fx(px)} ${fx(py)}V${fx(axisY)}M${fx(px)} ${fx(py)}H${fx(axisX)}"/>`);
    parts.push(`<circle class="math-point" cx="${fx(px)}" cy="${fx(py)}" r="6.5"/>`);
    const labelRight = triangleDir > 0 ? px - 110 < pad.left : px < pad.left + plotW - 90;
    const side = labelRight ? 1 : -1;
    const anchor = labelRight ? "start" : "end";
    const candidates = [[px + side * 11, py - 10, anchor], [px - side * 11, py - 10, anchor === "start" ? "end" : "start"],
      [px + side * 11, py + 20, anchor], [px - side * 11, py + 20, anchor === "start" ? "end" : "start"]];
    // 贴近点的位置都被占用时，再在稍远的一圈里找空档
    for (const radius of [22, 34]) {
      for (const angle of [-60, -120, 60, 120, -90, 90, 0, 180]) {
        const ux = Math.cos(angle * Math.PI / 180), uy = Math.sin(angle * Math.PI / 180);
        candidates.push([px + ux * radius, py + uy * radius + (uy > 0.2 ? 12 : uy < -0.2 ? 0 : 5), ux > 0.2 ? "start" : ux < -0.2 ? "end" : "middle"]);
      }
    }
    labels.push({ text: `P(${formatMathNumber(x)}, ${formatMathNumber(y0)})`, cls: "math-point-label", priority: 0, candidates });
  }
  if (lastPoint && firstPoint) {
    // 函数名先尝试离 P 较远的曲线端点旁，再沿绘图区由近及远找不压线、不压其他标注的空位
    const pointX = hasPoint ? sx(x) : width / 2;
    const useLeft = Math.abs(firstPoint[0] - pointX) > Math.abs(lastPoint[0] - pointX);
    const end = useLeft ? firstPoint : lastPoint;
    const labelY = Math.max(Math.min(end[1] + (end[1] < height / 2 ? 18 : -10), height - 26), 14);
    const candidates = [[useLeft ? Math.max(end[0] + 6, 8) : Math.min(end[0] - 6, width - 8), labelY, useLeft ? "start" : "end"]];
    const grid = [];
    for (let gx = pad.left + 6; gx <= pad.left + plotW - 6; gx += 14) {
      for (let gy = pad.top + 16; gy <= pad.top + (height - pad.top - pad.bottom) - 6; gy += 14) grid.push([gx, gy, "start"]);
    }
    grid.sort((m, n) => Math.hypot(m[0] - end[0], m[1] - end[1]) - Math.hypot(n[0] - end[0], n[1] - end[1]));
    labels.push({ text: `y = ${model.expression}`, cls: "math-function-label", priority: 2, candidates: [...candidates, ...grid.slice(0, 60)], raw: true });
  }
  labels.sort((m, n) => m.priority - n.priority);
  parts.push(labels.map((label, index) => `<text class="${label.cls}" data-label="${index}" x="${fx(label.candidates[0][0])}" y="${fx(label.candidates[0][1])}" text-anchor="${label.candidates[0][2]}">${label.raw ? label.text : mathLabelText(label.text)}</text>`).join(""));
  svg.innerHTML = parts.join("");
  placeMathLabels(svg, labels, frame);
  pruneMathTickLabels(svg, ".math-slope-text, .math-point-label, .math-function-label");
}
