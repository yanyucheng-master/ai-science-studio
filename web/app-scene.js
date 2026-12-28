/* 大师实验室 · 实验画面：画布与场景绘制（2026-12-14 从 app.js 拆出，代码逐字未改）。
   通用模板的图示与图解（renderGenericVisual、renderDiagramVisual）、实验时长与任一时刻的读数（duration、valuesAt、formatMetricValue），
   函数图像与通用模板图像共用的坐标轴、刻度、标注绘制（mathGraphFrame、placeMathLabels、renderTemplateGraph 等），
   每帧的场景更新（updateSubjectVisuals、updateScene）和公式聚光栏（updateFormulaSpotlight）。
   场景区的事件绑定（如函数图像随尺寸重绘）仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

// 通用模板的场景：教材图示（物理）或函数图像（数学，复用 renderMathGraph 的坐标系）
function renderGenericVisual(content = buildGenericContent()) {
  if (!content) return;
  if (content.graph) {
    renderTemplateGraph(content);
    return;
  }
  renderDiagramVisual(content);
}

// 演示按钮：模板写了 demo 才有，播放见 scene-demo.js
function demoBar(demo) {
  return demo ? `<div class="diagram-demo"><button type="button" data-demo-play>${demo.label}</button><span data-demo-note role="status"></span></div>` : "";
}

function renderDiagramVisual(content) {
  if (!content || !elements.genericPhysicsVisual) return;
  const html = content.visualHtml || "";
  const diagramId = html.includes('edu-diagram') ? activeGenericId() : "";
  const diagramChanged = elements.genericPhysicsVisual.dataset.diagramId !== diagramId;
  if (diagramChanged) {
    elements.genericPhysicsVisual.classList.remove("diagram-zoomed");
    elements.genericPhysicsVisual.dataset.diagramId = diagramId;
  }
  if (elements.genericPhysicsVisual._visualHtml !== html) {
    const retained = extraPhysicsTemplate()?.updateVisual?.(elements.genericPhysicsVisual, html);
    // 同一张教材图示只是参数变了：只换图，保留工具条和放大后的横向位置，拖参数时不再跳回最左（2026-12-06）
    const pan = !retained && diagramId && !diagramChanged
      ? elements.genericPhysicsVisual.querySelector(".diagram-pan-viewport")
      : null;
    if (pan) {
      const scrollLeft = pan.scrollLeft;
      pan.innerHTML = html;
      pan.scrollLeft = scrollLeft;
    } else if (!retained) {
      elements.genericPhysicsVisual.innerHTML = diagramId
        ? `<div class="diagram-mobile-toolbar"><span>放大后左右滑动看全图</span><button type="button" class="diagram-zoom-toggle" aria-pressed="false">放大图示</button></div>
           <div class="diagram-pan-viewport" role="region" aria-label="教材图示，放大后可左右滚动查看" tabindex="0">${html}</div>${demoBar(activeGenericTemplate()?.demo)}`
        : html;
    }
    elements.genericPhysicsVisual._visualHtml = html;
  }
  const zoomButton = elements.genericPhysicsVisual.querySelector(".diagram-zoom-toggle");
  if (zoomButton) {
    const zoomed = elements.genericPhysicsVisual.classList.contains("diagram-zoomed");
    zoomButton.setAttribute("aria-pressed", String(zoomed));
    zoomButton.textContent = zoomed ? "缩小图示" : "放大图示";
  }
  if (elements.genericPhysicsMeta) elements.genericPhysicsMeta.textContent = `${content.stage} · ${content.block}`;
  setFormulaHtml(elements.genericPhysicsResult, content.resultTitle);
  // 结论长句已在“解题思维链 / 实验解析”里，场景只留模板专门给的短标语（2026-12-06）
  setFormulaHtml(elements.genericPhysicsDescription, content.resultDescription || "");
  if (elements.genericPhysicsDescription) elements.genericPhysicsDescription.hidden = !content.resultDescription;
  if (elements.genericPhysicsFacts) {
    const facts = readoutFactsWithoutRepeats(content.facts, content.resultTitle);
    elements.genericPhysicsFacts.innerHTML = facts
      .map(item => `<div><dt>${item.label}</dt><dd>${verticalizeFormulaHtml(item.value)}</dd></div>`)
      .join("");
    elements.genericPhysicsFacts.hidden = !facts.length;
  }
}

// 读数表不再重复结果标题里已经写出的数值或结论（如标题“F浮 = 2.94N”与表中“浮力 2.94 N”）
function readoutFactsWithoutRepeats(facts = [], title = "") {
  const plain = value => String(value ?? "").replace(/<[^>]*>/g, "").replace(/[\s，,。；;：:（）()]/g, "");
  const heading = plain(title);
  const segments = String(title ?? "").replace(/<[^>]*>/g, "").split(/[·；;]/).map(plain).filter(Boolean);
  const appears = needle => {
    for (let at = heading.indexOf(needle); at >= 0; at = heading.indexOf(needle, at + 1)) {
      if (!/[\d.+−-]/.test(heading[at - 1] || "") && !/[\d.]/.test(heading[at + needle.length] || "")) return true;
    }
    return false;
  };
  return facts.filter(item => {
    if (item?.keepInReadout) return true;
    const value = plain(item?.value).replace(/^[≈≐=约~]+/, "");
    if (!value || !heading) return true;
    const repeats = segments.includes(value) || ((/\d/.test(value) || value.length >= 4) && appears(value));
    return !repeats;
  });
}

function duration() {
  if (activeGenericTemplate()) return activeGenericTemplate().motion?.duration || 6;
  if (state.subject === "物理" && state.physicsTemplate === "brake") return physicsBrakeModel().duration;
  if (state.subject === "物理" && state.physicsTemplate === "boardSlider") return boardSliderModel().endTime;
  if (state.subject === "物理" && state.physicsTemplate === "solenoid") return 8;
  if (state.subject === "物理" && state.physicsTemplate === "projectile") return projectileModel().fallTime;
  if (state.subject === "物理" && state.physicsTemplate === "circuit") return 6;
  if (state.subject === "数学") return 8 / state.p2;
  return 8;
}

function valuesAt(time) {
  const t = Math.min(time, duration());
  const progress = Math.min(1, t / duration());

  if (activeGenericTemplate()) {
    const content = buildGenericContent();
    return {
      progress,
      timelineProgress: progress,
      metrics: content.model.metrics,
      generic: content
    };
  }

  if (state.subject === "物理" && state.physicsTemplate === "brake") {
    const model = physicsBrakeModel();
    if (model.mode === "linear_drag") {
      const decay = Math.exp(-(model.k / model.mass) * t);
      const speed = model.v0 * decay;
      const distance = model.stopDistance * (1 - decay);
      const experimentProgress = Math.min(1, distance / model.stopDistance);
      return {
        progress: experimentProgress,
        experimentProgress,
        timelineProgress: t / model.duration,
        metrics: [speed, distance, t],
        brake: model
      };
    }
    const speed = Math.max(0, model.v0 - model.aAbs * t);
    const distance = model.v0 * t - 0.5 * model.aAbs * t * t;
    const experimentProgress = Math.min(1, distance / model.stopDistance);
    return {
      progress: experimentProgress,
      experimentProgress,
      timelineProgress: t / model.duration,
      metrics: [speed, distance, t],
      brake: model
    };
  }

  if (state.subject === "物理" && state.physicsTemplate === "boardSlider") {
    return boardSliderValuesAt(t);
  }

  if (state.subject === "物理" && state.physicsTemplate === "solenoid") {
    const solenoid = solenoidModel();
    return {
      progress,
      metrics: [solenoid.leftPole, solenoid.rightPole, solenoid.strengthLevel],
      solenoid
    };
  }

  if (state.subject === "物理" && state.physicsTemplate === "projectile") {
    const projectile = projectileModel();
    const localT = Math.min(t, projectile.fallTime);
    const x = projectile.speed * localT;
    const yDrop = 0.5 * projectile.gravity * localT * localT;
    return {
      progress,
      timelineProgress: progress,
      metrics: [projectile.speed, localT, x],
      projectile: { ...projectile, t: localT, x, yDrop }
    };
  }

  if (state.subject === "物理" && state.physicsTemplate === "circuit") {
    const circuit = circuitModel();
    return {
      progress,
      timelineProgress: progress,
      metrics: [circuit.voltage, circuit.resistance, circuit.current],
      circuit
    };
  }

  if (state.subject === "化学") {
    const form = chemistryForm();
    const amounts = chemistryAmounts();
    const chem = chemistryFeCuSO4Model(amounts.feMass, amounts.cuso4Mol);
    const reaction = ScienceMotion.reactionAt(chem, progress);
    // 足量的一方读数写“足量”；初中读数只用质量
    const fe = form.excess === "fe" ? "足量" : chem.feMass;
    const metrics = form.level === "junior"
      ? [fe, form.excess === "cuso4" ? "足量" : state.p2, reaction.producedMass]
      : [fe, reaction.producedMol, reaction.producedMass];
    return { progress, metrics, chem, reaction };
  }

  if (state.subject === "数学") {
    const x = state.p1;
    const model = currentMathModel();
    const y = model.value(x);
    const slope = model.derivative(x);
    return { progress: 0, timelineProgress: 0, metrics: [x, slope, y], x, y, slope };
  }

  return { progress, metrics: [currentCellOrganelles().length, currentCellAngle(), t] };
}

function formatMetricValue(value, index) {
  if (typeof value === "string") return value;
  const generic = activeGenericTemplate();
  if (generic) return generic.formatMetric ? generic.formatMetric(value, index) : smartNumber(value, index === 2 ? 2 : 1);
  if (state.subject === "化学") {
    if (index === 1 && chemistryForm().level !== "junior") return formatMol(value);
    return formatGram(value);
  }
  if (state.subject === "数学" && index < 3) return formatMathNumber(value);
  if (state.subject === "生物" && index < 2) return Number(value).toFixed(0);
  if (state.subject === "物理" && state.physicsTemplate === "projectile") {
    const model = projectileModel();
    if (index === 0) return smartNumber(value, 1);
    const places = exactPlaces(index === 1 ? model.fallTime : model.range, 4);
    const base = index === 1 ? 2 : 1;
    return Number(value).toFixed(places === null ? base : clamp(places, base, 4));
  }
  if (state.subject === "物理" && state.physicsTemplate === "circuit") {
    if (index === 2) return smartNumber(value, 2);
    return smartNumber(value, 1);
  }
  if (state.subject === "物理" && state.physicsTemplate === "boardSlider") return smartNumber(value, index === 2 ? 3 : 2);
  if (state.subject === "物理" && state.physicsTemplate === "brake") {
    const model = physicsBrakeModel();
    // 线性阻力动画在 v = 1%v₀ 结束：速度读数的位数跟随这个终点速度
    const reference = index === 0 && model.mode === "linear_drag" ? model.practicalSpeed : [model.v0, model.stopDistance, model.duration][index];
    const places = exactPlaces(reference, 4);
    return Number(value).toFixed(places === null ? (index === 2 ? 2 : 1) : clamp(places, 1, 4));
  }
  return formatNumber(value);
}

function mathNiceStep(range, target = 6) {
  const raw = Math.max(Math.abs(range) / target, 1e-6);
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10) * power;
}

function mathTickText(value, step) {
  const decimals = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step)));
  const text = Number(value.toFixed(decimals)).toString();
  return text.replace("-", "−");
}

// One pixel-exact coordinate system for axes, grid and ticks (textbook style: O, x, y, arrows).
// The tangent graph and the generic math templates (quadratic, linear systems) draw on the same frame.
function mathGraphFrame(svg, bounds, options = {}) {
  const width = Math.max(260, Math.round(svg.clientWidth || 600));
  const height = Math.max(170, Math.round(svg.clientHeight || 280));
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const pad = { left: 30, right: width < 420 && options.narrowPadRight ? options.narrowPadRight : 30, top: 18, bottom: 22 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const sx = value => pad.left + ((value - bounds.minX) / (bounds.maxX - bounds.minX)) * plotW;
  const sy = value => pad.top + ((bounds.maxY - value) / (bounds.maxY - bounds.minY)) * plotH;
  const fx = value => Number(value.toFixed(2));
  const within = (value, min, max) => value >= min && value <= max;
  const axisY = within(0, bounds.minY, bounds.maxY) ? sy(0) : sy(bounds.minY > 0 ? bounds.minY : bounds.maxY);
  const axisX = within(0, bounds.minX, bounds.maxX) ? sx(0) : sx(bounds.minX);
  const xStep = mathNiceStep(bounds.maxX - bounds.minX, width < 420 ? 5 : 8);
  const yStep = mathNiceStep(bounds.maxY - bounds.minY, height < 230 ? 4 : 6);
  const parts = [];
  parts.push(`<defs><clipPath id="mathPlotClip"><rect x="${pad.left}" y="${pad.top}" width="${fx(plotW)}" height="${fx(plotH)}"/></clipPath>
    <marker id="mathAxisArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z"/></marker></defs>`);

  const grid = [];
  const ticks = [];
  for (let v = Math.ceil(bounds.minX / xStep) * xStep; v <= bounds.maxX + 1e-9; v += xStep) {
    const px = fx(sx(v));
    grid.push(`M${px} ${pad.top}V${fx(pad.top + plotH)}`);
    if (Math.abs(v) < xStep / 1000) continue;
    ticks.push(`<path class="math-tick-mark" d="M${px} ${fx(axisY - 3)}V${fx(axisY + 3)}"/><text class="math-tick-label" x="${px}" y="${fx(Math.min(axisY + 15, height - 4))}" text-anchor="middle">${mathTickText(v, xStep)}</text>`);
  }
  for (let v = Math.ceil(bounds.minY / yStep) * yStep; v <= bounds.maxY + 1e-9; v += yStep) {
    const py = fx(sy(v));
    grid.push(`M${pad.left} ${py}H${fx(pad.left + plotW)}`);
    if (Math.abs(v) < yStep / 1000) continue;
    ticks.push(`<path class="math-tick-mark" d="M${fx(axisX - 3)} ${py}H${fx(axisX + 3)}"/><text class="math-tick-label" x="${fx(Math.max(axisX - 6, 12))}" y="${fx(py + 4)}" text-anchor="end">${mathTickText(v, yStep)}</text>`);
  }
  parts.push(`<path class="math-grid-line" d="${grid.join("")}"/>`);
  parts.push(`<path class="math-axis-line" d="M${pad.left - 6} ${fx(axisY)}H${fx(pad.left + plotW + 16)}" marker-end="url(#mathAxisArrow)"/>`);
  parts.push(`<path class="math-axis-line" d="M${fx(axisX)} ${fx(pad.top + plotH + 6)}V${pad.top - 12}" marker-end="url(#mathAxisArrow)"/>`);
  parts.push(`<text class="math-axis-name" x="${fx(pad.left + plotW + 18)}" y="${fx(axisY - 7)}">x</text>`);
  parts.push(`<text class="math-axis-name" x="${fx(axisX + 8)}" y="${pad.top - 4}">y</text>`);
  if (within(0, bounds.minX, bounds.maxX) && within(0, bounds.minY, bounds.maxY)) {
    parts.push(`<text class="math-origin" x="${fx(axisX - 5)}" y="${fx(axisY + 14)}" text-anchor="end">O</text>`);
  }
  parts.push(ticks.join(""));
  return { bounds, width, height, pad, plotW, plotH, sx, sy, fx, within, axisX, axisY, xStep, yStep, parts };
}

// Sampled function path over the frame; breaks where the function is undefined.
function mathCurvePath(frame, fn, count = 240) {
  const { bounds, sx, sy, fx } = frame;
  const samples = [];
  let started = false;
  let lastPoint = null;
  let firstPoint = null;
  for (let i = 0; i <= count; i += 1) {
    const vx = bounds.minX + ((bounds.maxX - bounds.minX) * i) / count;
    const vy = fn(vx);
    if (!Number.isFinite(vy)) {
      started = false;
      continue;
    }
    samples.push(`${started ? "L" : "M"}${fx(sx(vx))} ${fx(sy(vy))}`);
    started = true;
    lastPoint = [sx(vx), sy(vy)];
    if (!firstPoint && vy <= bounds.maxY && vy >= bounds.minY) firstPoint = [sx(vx), sy(vy)];
  }
  return { d: samples.join(" "), firstPoint, lastPoint };
}

// Tick labels give way to the labels that carry results.
function pruneMathTickLabels(svg, keepSelector) {
  try {
    const keep = [...svg.querySelectorAll(keepSelector)].map(node => node.getBBox());
    // 叠在图左下角的“图像解释 / 观察提示”说明条也算占用：被它盖住的刻度数字不再画
    const svgRect = svg.getBoundingClientRect();
    for (const note of document.querySelectorAll("#mathSlopeNote, #sceneTip")) {
      if (!note.textContent.trim() || getComputedStyle(note).display === "none" || !svgRect.width || !svg.viewBox?.baseVal?.width) continue;
      const rect = note.getBoundingClientRect();
      const scaleX = svg.viewBox.baseVal.width / svgRect.width, scaleY = svg.viewBox.baseVal.height / svgRect.height;
      if (rect.width && rect.height) keep.push({ x: (rect.left - svgRect.left) * scaleX, y: (rect.top - svgRect.top) * scaleY, width: rect.width * scaleX, height: rect.height * scaleY });
    }
    svg.querySelectorAll(".math-tick-label").forEach(label => {
      const box = label.getBBox();
      const hit = keep.some(other => box.x < other.x + other.width + 3 && other.x < box.x + box.width + 3 && box.y < other.y + other.height + 1 && other.y < box.y + box.height + 1);
      if (hit) label.remove();
    });
  } catch {
    // 不可见时无法测量，保持原样
  }
}

// 数学画面右上角的标签：切线图是“动点 P”，二次函数是“顶点”，方程组是“交点”
function setMathStageLabel(title, value) {
  const label = $(".math-label span");
  if (label && label.textContent !== title) label.textContent = title;
  const strong = $("#mathCoordinate");
  if (strong) strong.textContent = value;
}

// 数学通用模板的取景：关键点（顶点、交点等）都在图内；曲线远端按关键点的范围截断，不把顶点附近压扁
function templateGraphNeeded(spec) {
  const focus = (spec.focus || []).filter(point => Number.isFinite(point.x) && Number.isFinite(point.y));
  const xs = focus.length ? focus.map(point => point.x) : [0];
  let minX = Math.min(...xs);
  let maxX = Math.max(...xs);
  if (Number.isFinite(spec.center)) {
    const half = Math.max(spec.center - minX, maxX - spec.center);
    minX = spec.center - half;
    maxX = spec.center + half;
  }
  const margin = Math.max(1, (maxX - minX) * 0.3);
  minX -= margin;
  maxX += margin;
  if (maxX - minX < 4) {
    const mid = (minX + maxX) / 2;
    minX = mid - 2;
    maxX = mid + 2;
  }
  const focusYs = [0, ...focus.map(point => point.y)];
  const low = Math.min(...focusYs);
  const high = Math.max(...focusYs);
  const span = Math.max(2, high - low);
  const ys = [...focusYs];
  const sample = fn => {
    for (let i = 0; i <= 96; i += 1) {
      const y = fn(minX + ((maxX - minX) * i) / 96);
      if (Number.isFinite(y)) ys.push(clamp(y, low - 1.5 * span, high + 1.5 * span));
    }
  };
  (spec.curves || []).forEach(curve => sample(curve.fn));
  (spec.lines || []).forEach(line => {
    if (Math.abs(line.b) > 1e-12) sample(x => (line.c - line.a * x) / line.b);
  });
  let minY = Math.min(...ys);
  let maxY = Math.max(...ys);
  if (maxY - minY < 1) {
    maxY += 1;
    minY -= 1;
  }
  const pad = Math.max(0.3, (maxY - minY) * 0.14);
  return { minX, maxX, minY: minY - pad, maxY: maxY + pad };
}

// 拖动滑块时尽量保持坐标系不动，便于看出图形的平移；关键点跑出范围或图形缩得太小时才重新取景
function templateGraphView(svg, spec) {
  const needed = templateGraphNeeded(spec);
  const view = svg._templateView;
  if (view && view.key === spec.key) {
    const bounds = view.bounds;
    const mx = (bounds.maxX - bounds.minX) * 0.04;
    const my = (bounds.maxY - bounds.minY) * 0.04;
    const fits = (spec.focus || []).every(point => !Number.isFinite(point.x) || !Number.isFinite(point.y)
      || (point.x >= bounds.minX + mx && point.x <= bounds.maxX - mx && point.y >= bounds.minY + my && point.y <= bounds.maxY - my));
    const xRatio = (needed.maxX - needed.minX) / (bounds.maxX - bounds.minX);
    const yRatio = (needed.maxY - needed.minY) / (bounds.maxY - bounds.minY);
    if (fits && xRatio >= 0.4 && yRatio >= 0.4) return bounds;
  }
  svg._templateView = { key: spec.key, bounds: needed };
  return needed;
}

// 图中直线与曲线的线段（坐标与 viewBox 一致），用于让标注避开线条
function mathPlotSegments(svg) {
  const segments = [];
  svg.querySelectorAll("line.math-line, line.math-tangent").forEach(node => {
    const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map(name => Number(node.getAttribute(name)));
    if ([x1, y1, x2, y2].every(Number.isFinite)) segments.push([x1, y1, x2, y2]);
  });
  svg.querySelectorAll("path.math-curve").forEach(node => {
    let last = null;
    for (const [, command, x, y] of String(node.getAttribute("d") || "").matchAll(/([ML])\s*(-?[\d.]+)[\s,]+(-?[\d.]+)/g)) {
      const point = [Number(x), Number(y)];
      if (command === "L" && last) segments.push([...last, ...point]);
      last = point;
    }
  });
  // 切线图的斜率三角形和投影线：M x y、H x2、V y2 组成的折线
  svg.querySelectorAll("path.math-slope-triangle, path.math-projection").forEach(node => {
    let at = null;
    let start = null;
    for (const [, command, a, b] of String(node.getAttribute("d") || "").matchAll(/([MHV])\s*(-?[\d.]+)(?:[\s,]+(-?[\d.]+))?/g)) {
      if (command === "M") { at = [Number(a), Number(b)]; start = at; continue; }
      if (!at) continue;
      const next = command === "H" ? [Number(a), at[1]] : [at[0], Number(a)];
      segments.push([...at, ...next]);
      at = next;
    }
  });
  return segments;
}

// 坐标轴（M x y H x2 / M x y V y2）
function mathAxisSegments(svg) {
  return [...svg.querySelectorAll("path.math-axis-line")].map(node => {
    const match = String(node.getAttribute("d") || "").match(/M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*([HV])\s*(-?[\d.]+)/);
    if (!match) return null;
    const [x, y, end] = [Number(match[1]), Number(match[2]), Number(match[4])];
    return match[3] === "H" ? [x, y, end, y] : [x, y, x, end];
  }).filter(Boolean);
}

// 线段是否穿过矩形（Liang–Barsky 裁剪）
function segmentHitsBox([x1, y1, x2, y2], box) {
  const dx = x2 - x1, dy = y2 - y1;
  let t0 = 0, t1 = 1;
  for (const [p, q] of [[-dx, x1 - box.x], [dx, box.x + box.width - x1], [-dy, y1 - box.y], [dy, box.y + box.height - y1]]) {
    if (Math.abs(p) < 1e-9) {
      if (q < 0) return false;
      continue;
    }
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else { if (r < t0) return false; if (r < t1) t1 = r; }
  }
  return true;
}

// 标注依次尝试候选位置：不出图、不压住已放好的标注和关键点；优先选不压线的位置，
// 都会压线时退回只要求不压标注；仍放不下就不画（数值仍在步骤和读数里）
function placeMathLabels(svg, labels, frame) {
  try {
    const placed = [...svg.querySelectorAll(".math-point, .math-axis-name, .math-origin")].map(node => node.getBBox());
    // 叠在图上的说明条（如“两直线交于 …”）也算已占用的位置；viewBox 与图的像素尺寸一致，可直接换算
    const svgRect = svg.getBoundingClientRect();
    const note = document.querySelector("#mathSlopeNote");
    if (note && note.textContent.trim() && getComputedStyle(note).display !== "none" && svgRect.width) {
      const rect = note.getBoundingClientRect();
      const scaleX = frame.width / svgRect.width, scaleY = frame.height / svgRect.height;
      if (rect.width && rect.height) placed.push({ x: (rect.left - svgRect.left) * scaleX, y: (rect.top - svgRect.top) * scaleY, width: rect.width * scaleX, height: rect.height * scaleY });
    }
    const segments = mathPlotSegments(svg);
    const axes = mathAxisSegments(svg);
    const overlaps = (box, other) => box.x < other.x + other.width + 2 && other.x < box.x + box.width + 2
      && box.y < other.y + other.height + 1 && other.y < box.y + box.height + 1;
    const inside = box => box.x >= 2 && box.y >= 2 && box.x + box.width <= frame.width - 2 && box.y + box.height <= frame.height - 2;
    const crosses = (box, list) => {
      const padded = { x: box.x - 2, y: box.y - 1, width: box.width + 4, height: box.height + 2 };
      return list.some(segment => segmentHitsBox(segment, padded));
    };
    labels.forEach((label, index) => {
      const node = svg.querySelector(`[data-label="${index}"]`);
      if (!node) return;
      const tryAt = ([x, y, anchor]) => {
        node.setAttribute("x", frame.fx(x));
        node.setAttribute("y", frame.fx(y));
        node.setAttribute("text-anchor", anchor);
        // 含分数的标注会排成上下两层，先按排版后的实际大小测量
        window.ScienceFormula?.enhance?.(node);
        return node.getBBox();
      };
      // 依次放宽：先避开图线和坐标轴，再只避开图线，最后只要求不压其他标注
      for (const avoid of [[...segments, ...axes], segments, []]) {
        for (const candidate of label.candidates) {
          const box = tryAt(candidate);
          if (inside(box) && !placed.some(other => overlaps(box, other)) && !crosses(box, avoid)) {
            placed.push(box);
            return;
          }
        }
      }
      node.remove();
    });
  } catch {
    // 不可见时无法测量，保持首选位置
  }
}

const mathLabelText = text => String(text).replace(/[&<>]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[ch]);

// 数学通用模板的图像（二次函数的抛物线、方程组的两条直线等）：与切线图共用坐标系和曲线采样
function renderTemplateGraph(content = buildGenericContent()) {
  const svg = elements.mathGraph;
  const spec = content?.graph;
  if (!svg || !spec) return;
  state.mathGraphX = NaN;
  const frame = mathGraphFrame(svg, templateGraphView(svg, spec));
  const { bounds, width, height, pad, plotH, sx, sy, fx, within, parts } = frame;
  const plot = [];
  const labels = [];
  for (const guide of spec.guides || []) {
    if (!within(guide.x, bounds.minX, bounds.maxX)) continue;
    const px = sx(guide.x);
    plot.push(`<path class="math-guide" d="M${fx(px)} ${pad.top}V${fx(pad.top + plotH)}"/>`);
    if (guide.label) labels.push({ text: guide.label, cls: "math-guide-label", priority: 3, candidates: [[px + 6, pad.top + 13, "start"], [px - 6, pad.top + 13, "end"]] });
  }
  for (const line of spec.lines || []) {
    // a·x + b·y = c；b = 0 时是竖直线
    const vertical = Math.abs(line.b) < 1e-12;
    if (vertical && !within(line.c / line.a, bounds.minX, bounds.maxX)) continue;
    const ends = vertical
      ? [[line.c / line.a, bounds.minY], [line.c / line.a, bounds.maxY]]
      : [bounds.minX, bounds.maxX].map(x => [x, (line.c - line.a * x) / line.b]);
    plot.push(`<line class="${line.cls || "math-line"}" x1="${fx(sx(ends[0][0]))}" y1="${fx(sy(ends[0][1]))}" x2="${fx(sx(ends[1][0]))}" y2="${fx(sy(ends[1][1]))}"/>`);
    if (line.label) {
      // 标注放在直线上靠近图框两端、仍在图内的位置（第二条直线默认从另一端开始，两条标注分开）
      const preferred = line.spots || [0.86, 0.14, 0.7, 0.3];
      // 首选位置都压线时，再沿直线多试几处
      const spots = [...preferred, ...[0.94, 0.06, 0.78, 0.22, 0.6, 0.4, 0.5].filter(t => !preferred.includes(t))].map(t => vertical
        ? [line.c / line.a, bounds.minY + (bounds.maxY - bounds.minY) * t]
        : [bounds.minX + (bounds.maxX - bounds.minX) * t, (line.c - line.a * (bounds.minX + (bounds.maxX - bounds.minX) * t)) / line.b])
        .filter(([x, y]) => within(y, bounds.minY, bounds.maxY));
      // 很陡的直线可能没有落在图内的候选标签位置；保留直线，数值仍可在步骤中阅读。
      if (spots.length) labels.push({ text: line.label, cls: `math-line-label ${(line.cls || "").replace(/\bmath-line\b|\bcoincide\b/g, "")}`.replace(/\s+/g, " ").trim(), priority: 2,
        candidates: spots.flatMap(([x, y]) => [[sx(x) + 8, sy(y) - 8, "start"], [sx(x) - 8, sy(y) - 8, "end"], [sx(x) + 8, sy(y) + 18, "start"], [sx(x) - 8, sy(y) + 18, "end"]]) });
    }
  }
  for (const curve of spec.curves || []) {
    const path = mathCurvePath(frame, curve.fn);
    plot.push(`<path class="${curve.cls || "math-curve"}" d="${path.d}"/>`);
    if (curve.label && path.firstPoint && path.lastPoint) {
      // 函数名放在曲线一端的内侧，离开曲线一点，不压线
      const at = end => fx(Math.max(Math.min(end[1] + (end[1] < height / 2 ? 22 : -12), height - 26), 14));
      // 两端都会压住曲线时（开口很窄等），退到图框四角
      labels.push({ text: curve.label, cls: "math-function-label", priority: 2,
        candidates: [[Math.min(path.lastPoint[0] - 16, width - 8), at(path.lastPoint), "end"], [Math.max(path.firstPoint[0] + 16, 8), at(path.firstPoint), "start"],
          [width - pad.right - 6, pad.top + 16, "end"], [pad.left + 6, pad.top + 16, "start"],
          [width - pad.right - 6, pad.top + plotH - 8, "end"], [pad.left + 6, pad.top + plotH - 8, "start"]] });
    }
  }
  const dots = [];
  for (const point of spec.points || []) {
    if (!within(point.x, bounds.minX, bounds.maxX) || !within(point.y, bounds.minY, bounds.maxY)) continue;
    const px = sx(point.x);
    const py = sy(point.y);
    dots.push(`<circle class="math-point ${point.cls || ""}" cx="${fx(px)}" cy="${fx(py)}" r="${point.cls === "vertex" || point.cls === "solution" ? 6.5 : 5}"/>`);
    const spots = {
      "above-right": [px + 9, py - 10, "start"],
      "above-left": [px - 9, py - 10, "end"],
      "below-right": [px + 9, py + 20, "start"],
      "below-left": [px - 9, py + 20, "end"],
      right: [px + 11, py + 4, "start"],
      left: [px - 11, py + 4, "end"]
    };
    const prefer = { above: ["above-right", "above-left"], below: ["below-right", "below-left"], right: ["right", "left"] }[point.place] || [point.place];
    const candidates = [...new Set([...prefer, "above-right", "above-left", "below-right", "below-left", "right", "left"])].filter(key => spots[key]).map(key => spots[key]);
    // 紧贴点的位置都压线时（如两直线交点），再在稍远的一圈里找空档
    for (const radius of [18, 28, 40]) {
      for (const angle of [-45, -135, 45, 135, -90, 90, 0, 180, -22, -158, 22, 158]) {
        const ux = Math.cos(angle * Math.PI / 180), uy = Math.sin(angle * Math.PI / 180);
        const anchor = ux > 0.2 ? "start" : ux < -0.2 ? "end" : "middle";
        candidates.push([px + ux * radius, py + uy * radius + (uy > 0.2 ? 12 : uy < -0.2 ? 0 : 5), anchor]);
      }
    }
    labels.push({ text: point.label, cls: `math-point-label ${point.cls || ""}`.trim(), priority: point.cls === "vertex" || point.cls === "solution" ? 0 : 1, candidates });
  }
  labels.sort((a, b) => a.priority - b.priority);
  parts.push(`<g clip-path="url(#mathPlotClip)">${plot.join("")}</g>${dots.join("")}`);
  parts.push(labels.map((label, index) => `<text class="${label.cls}" data-label="${index}" x="${fx(label.candidates[0][0])}" y="${fx(label.candidates[0][1])}" text-anchor="${label.candidates[0][2]}">${mathLabelText(label.text)}</text>`).join(""));
  svg.innerHTML = parts.join("");
  // 先写好图上的说明条，标注排布时才能按它的实际大小避开
  const note = $("#mathSlopeNote");
  if (note) {
    note.textContent = spec.note || "";
    window.ScienceFormula?.enhance?.(note);
  }
  placeMathLabels(svg, labels, frame);
  pruneMathTickLabels(svg, ".math-point, .math-point-label, .math-function-label, .math-guide-label, .math-line-label");
  svg.setAttribute("aria-label", spec.ariaLabel || "函数图像");
  setMathStageLabel(spec.badge?.title || "", spec.badge?.value || "");
}

function updateSubjectVisuals(values) {
  elements.scene.style.setProperty("--experiment-progress", values.progress);
  elements.scene.style.setProperty("--chem-rise", `${-values.progress * 105}px`);
  elements.scene.style.setProperty("--chem-rise-short", `${-values.progress * 78}px`);
  elements.scene.style.setProperty("--chem-rise-mid", `${-values.progress * 92}px`);
  elements.scene.style.setProperty("--chem-rise-long", `${-values.progress * 118}px`);
  elements.scene.style.setProperty("--bio-travel", `${values.progress * 260}px`);
  elements.scene.style.setProperty("--bio-travel-short", `${values.progress * 210}px`);
  elements.scene.style.setProperty("--bio-travel-mid", `${values.progress * 235}px`);

  if (state.subject === "物理" && state.physicsTemplate === "brake") {
    const model = values.brake || physicsBrakeModel();
    const content = buildPhysicsBrakeContent();
    elements.scene.classList.toggle("brake-friction", model.mode === "friction");
    elements.scene.classList.toggle("brake-linear", model.mode === "linear_drag");
    const forceLevel = model.mode === "linear_drag"
      ? clamp(values.metrics[0] / model.v0, 0.08, 1)
      : model.mode === "friction"
        ? clamp(model.mu / PHYSICS_FRICTION_BRAKE_LIMITS.muMax, 0.08, 1)
        : clamp(model.aAbs / PHYSICS_BRAKE_LIMITS.accelMax, 0.08, 1);
    elements.scene.style.setProperty("--brake-force-level", String(forceLevel));
    if (elements.stopDistanceCaption) elements.stopDistanceCaption.textContent = model.markerLabel;
    if (elements.brakeModelLabel) elements.brakeModelLabel.textContent = content.indicatorLabel;
    if (elements.brakeModelFormula) setFormulaHtml(elements.brakeModelFormula, content.indicatorFormula);
    const roadWidth = physicsRoadWidth();
    const noseOffsetPx = carNoseOffsetPx();
    const visualMax = physicsVisualDistanceMax(model.stopDistance);
    // 车头起点就是刻度 0 m；停止线在刻度上的读数等于停止距离
    const startNosePx = (physicsDistanceLeftPercent(0, visualMax) / 100) * roadWidth;
    const startLeftPx = startNosePx - noseOffsetPx;
    const startTracePx = startLeftPx + roadWidth * 0.01;
    const stopNosePx = Math.max(startNosePx, physicsStopLeftPx(model.stopDistance));
    const layoutKey = `${Math.round(roadWidth)}|${Math.round(noseOffsetPx)}|${model.stopDistance}`;
    if (elements.ruler && elements.ruler.dataset.layout !== layoutKey) {
      // 路面宽度变化（窗口、全屏、首次显示）后，刻度和停止线随之重新定位
      elements.ruler.dataset.layout = layoutKey;
      setPhysicsStopMarker(model.stopDistance);
    }
    const nosePx = startNosePx + (stopNosePx - startNosePx) * (values.experimentProgress ?? values.progress);
    const carLeftPx = nosePx - noseOffsetPx;
    const wheelRadius = (elements.car.querySelector(".wheel")?.offsetWidth || 17) / 2;
    elements.car.style.left = `${carLeftPx}px`;
    // The friction preset explicitly locks the wheels; rolling presets use s = rθ.
    elements.car.style.setProperty("--wheel-angle", `${model.mode === "friction" ? 0 : (carLeftPx - startLeftPx) / wheelRadius}rad`);
    elements.brakeTrace.style.left = `${startTracePx}px`;
    elements.brakeTrace.style.width = `${Math.max(0, nosePx - startTracePx)}px`;
    elements.car.classList.toggle("moving", state.playing && values.metrics[0] > 0);
  }

  if (state.subject === "物理" && state.physicsTemplate === "boardSlider") {
    renderBoardSliderScene(values);
  }

  if (state.subject === "物理" && state.physicsTemplate === "solenoid") {
    const model = values.solenoid || solenoidModel();
    const strength = model.visualStrength;
    const density = clamp((model.turns - SOLENOID_LIMITS.turnsMin) / (SOLENOID_LIMITS.turnsMax - SOLENOID_LIMITS.turnsMin));
    elements.scene.style.setProperty("--solenoid-strength", String(strength));
    elements.scene.style.setProperty("--solenoid-opacity", String(0.34 + strength * 0.44));
    elements.scene.style.setProperty("--solenoid-field-width", `${2.2 + strength * 2}px`);
    elements.scene.style.setProperty("--solenoid-inner-field-width", `${2 + strength * 1.6}px`);
    elements.scene.style.setProperty("--solenoid-coil-width", `${14 + density * 8}px`);
    elements.scene.style.setProperty("--solenoid-clip-shift", `${strength * -22}px`);
    elements.scene.style.setProperty("--solenoid-extra-clip-opacity", String(0.15 + strength * 0.85));
    elements.scene.style.setProperty("--solenoid-rotate-x", `${state.solenoidRotateX}deg`);
    elements.scene.style.setProperty("--solenoid-rotate-y", `${state.solenoidRotateY}deg`);
    elements.scene.classList.toggle("solenoid-reversed", model.isReversed);
    elements.scene.classList.toggle("solenoid-core-on", model.hasCore);
    elements.scene.classList.toggle("solenoid-paused", state.solenoidPaused);
    const leftPole = $("#solenoidLeftPole");
    const rightPole = $("#solenoidRightPole");
    if (leftPole) {
      leftPole.textContent = model.leftPole;
      leftPole.dataset.pole = model.leftPole;
    }
    if (rightPole) {
      rightPole.textContent = model.rightPole;
      rightPole.dataset.pole = model.rightPole;
    }
    const viewText = $("#solenoidViewText");
    const coreText = $("#solenoidCoreText");
    const ruleText = $("#solenoidRuleText");
    const currentText = $("#solenoidCurrentText");
    const turnsText = $("#solenoidTurnsText");
    const coreStateText = $("#solenoidCoreStateText");
    const strengthText = $("#solenoidStrengthText");
    if (viewText) viewText.textContent = solenoidViewText(model.viewEnd);
    if (coreText) coreText.textContent = model.hasCore ? "已插入" : "未插入";
    if (ruleText) {
      const observed = model.viewEnd === "left" ? `左端为 ${model.leftPole} 极` : `右端为 ${model.rightPole} 极`;
      ruleText.textContent = `从${solenoidViewText(model.viewEnd)}观察${solenoidDirectionText(model.windingDirection)} → ${observed}`;
    }
    if (currentText) currentText.textContent = `${formatAmp(model.current)}A`;
    if (turnsText) turnsText.textContent = `${Math.round(model.turns)}匝`;
    if (coreStateText) coreStateText.textContent = model.hasCore ? "已插入" : "未插入";
    if (strengthText) strengthText.textContent = model.strengthLevel;
    // Active animation paints on its next frame; paused/manual changes paint once.
    if (state.solenoidPaused || motionPreference.matches) drawSolenoidCanvas();
  }

  if (state.subject === "物理" && state.physicsTemplate === "projectile") {
    renderProjectile(values);
  }

  if (state.subject === "物理" && state.physicsTemplate === "circuit") {
    const model = values.circuit || circuitModel();
    elements.scene.style.setProperty("--circuit-current", String(clamp(model.current / 4, 0.12, 1)));
    elements.scene.style.setProperty("--circuit-speed", `${3.8 - clamp(model.current / 4, 0.12, 1) * 1.9}s`);
    if (elements.circuitVoltageText) elements.circuitVoltageText.textContent = `U = ${smartNumber(model.voltage)}V`;
    if (elements.circuitVoltmeterText) elements.circuitVoltmeterText.textContent = `${smartNumber(model.voltage)}V`;
    if (elements.circuitResistanceText) elements.circuitResistanceText.textContent = `R = ${smartNumber(model.resistance)}Ω`;
    if (elements.circuitCurrentText) elements.circuitCurrentText.textContent = `${smartNumber(model.current, 2)}A`;
    if (elements.circuitResultText) elements.circuitResultText.textContent = circuitResultLine(model);
    if (elements.circuitReadoutVoltage) elements.circuitReadoutVoltage.textContent = `${smartNumber(model.voltage)}V`;
    if (elements.circuitReadoutResistance) elements.circuitReadoutResistance.textContent = `${smartNumber(model.resistance)}Ω`;
    if (elements.circuitReadoutCurrent) elements.circuitReadoutCurrent.textContent = `${smartNumber(model.current, 2)}A`;
    if (elements.circuitPowerText) elements.circuitPowerText.textContent = `${smartNumber(model.power, 2)}W`;
    if (elements.circuitResistor) {
      elements.circuitResistor.style.setProperty("--resistor-heat", String(model.brightness));
    }
  }

  const generic = activeGenericTemplate();
  if (generic) {
    renderGenericVisual(values.generic || buildGenericContent());
    generic.renderFrame?.(elements.genericPhysicsVisual, values.generic.model, values.progress, { reducedMotion: motionPreference.matches, playing: state.playing });
  }

  if (state.subject === "化学" && !generic) {
    const r = values.reaction;
    const convertedFraction = values.chem.cuso4Mol > 0 ? r.producedMol / values.chem.cuso4Mol : 0;
    const color = [45, 148, 229].map((start, i) => Math.round(start + ([166, 215, 181][i] - start) * convertedFraction));
    elements.scene.style.setProperty("--iron-drop", String(r.contact));
    elements.scene.style.setProperty("--chem-reaction-progress", String(r.extent));
    elements.cuso4Solution.style.setProperty("--cuso4-color", `rgb(${color.join(",")})`);
    $("#ironWire").style.opacity = String(values.chem.feMol ? r.feLeftMol / values.chem.feMol : 0);
    $("#copperCoating").style.opacity = String(r.extent);
    $("#copperCoating").style.strokeWidth = String(2 + r.producedMol / CHEMISTRY_CONSTANTS.cuso4MolMax * 8);
    $(".chem-label span").textContent = "反应完成度";
    $("#chemRate").textContent = `${Math.round(r.extent * 100)}%`;
    $("#chemPhase").textContent = r.stage;
    $("#chemAmounts").textContent = chemistryAmountsLine(r);
  }

  if (state.subject === "数学" && !generic) {
    const x = values.x;
    const model = currentMathModel();
    const slope = model.derivative(x);
    renderMathGraph(model, x);
    elements.mathGraph?.setAttribute("aria-label", "函数图像、动点 P 与切线");
    setMathStageLabel("动点 P", `(${formatMathNumber(x)}, ${formatMathNumber(model.value(x))})`);
    const slopeNote = $("#mathSlopeNote");
    if (slopeNote) slopeNote.textContent = `切线斜率 k = f′(${formatMathNumber(x)}) ${eqSign(slope, 4)} ${formatMathNumber(slope)}`;
  }

  if (state.subject === "生物" && !generic) renderCellDetail(state.selectedOrganelle);
  syncCircuitMotion(values);
  animationClock.reconcile();
}

function updateScene() {
  state.time = clamp(state.time, 0, duration());
  const values = valuesAt(state.time);
  values.metrics.forEach((value, index) => {
    elements.metricValues[index].textContent = formatMetricValue(value, index);
  });
  elements.timeline.value = (values.timelineProgress ?? values.progress) * 100;
  elements.currentTime.textContent = formatTimelineTime(state.time);
  updateSubjectVisuals(values);
  syncTextbookReasoning(values.progress);

  const completed = (values.timelineProgress ?? values.progress) >= 1;
  if (completed) {
    pauseExperiment();
    let conclusion = "";
    if (activeGenericTemplate()) {
      if (values.generic) conclusion = values.generic.model.conclusion;
    } else if (state.subject === "物理") {
      if (state.physicsTemplate === "boardSlider") {
        const model = values.boardSlider || boardSliderValuesAt(state.time).boardSlider;
        conclusion = model.conclusion;
      } else if (state.physicsTemplate === "solenoid") {
        conclusion = `左端为 ${values.solenoid.leftPole} 极，右端为 ${values.solenoid.rightPole} 极；当前磁性${values.solenoid.strengthLevel}。`;
      } else if (state.physicsTemplate === "projectile") {
        const vyAsked = projectileAskFor(values.projectile).vy;
        const vy = values.projectile.verticalSpeed;
        conclusion = `小球${aboutText(values.projectile.fallTime) ? "约" : "经"} ${smartNumber(values.projectile.fallTime, 2)} 秒落地，水平位移${aboutText(values.projectile.range) ? "约为" : "为"} ${smartNumber(values.projectile.range, 1)} 米${vyAsked ? `，落地时竖直分速度${aboutText(vy) ? "约为" : "为"} ${smartNumber(vy, 1)}m/s` : ""}。`;
      } else if (state.physicsTemplate === "circuit") {
        const asked = circuitAskedForm(values.circuit.voltage, values.circuit.resistance);
        const powerText = `纯电阻消耗功率 P ${eqSign(values.circuit.power)} ${smartNumber(values.circuit.power, 2)}W`;
        conclusion = asked?.solveFor === "P"
          ? `电阻消耗的电功率 ${asked.pair === "UR" ? "P = U²/R" : asked.pair === "IR" ? "P = I²R" : "P = UI"} ${eqSign(values.circuit.power)} ${smartNumber(values.circuit.power, 2)}W。`
          : asked?.solveFor === "R"
          ? `待测电阻 R = U/I ${eqSign(values.circuit.resistance)} ${smartNumber(values.circuit.resistance)}Ω，${powerText}。`
          : asked?.solveFor === "U"
            ? `电阻两端电压 U = IR ${eqSign(values.circuit.voltage)} ${smartNumber(values.circuit.voltage)}V，${powerText}。`
            : `电路电流 I ${eqSign(values.circuit.current)} ${smartNumber(values.circuit.current, 2)}A，${powerText}。`;
      } else {
        const brake = values.brake || physicsBrakeModel();
        if (brake.mode === "linear_drag") {
          conclusion = `经过约 ${smartNumber(brake.duration, 2)} 秒，速度衰减到初速度的 1%，位移${aboutText(brake.practicalDistance) ? "约为" : "为"} ${smartNumber(brake.practicalDistance, 1)} 米；理论极限位移${aboutText(brake.stopDistance) ? "约为" : "为"} ${smartNumber(brake.stopDistance)} 米，速度只会渐近于 0。`;
        } else if (brake.mode === "friction") {
          conclusion = `由滑动摩擦产生 ${aboutText(brake.aAbs)}${plainNumber(brake.aAbs, 2)}m/s² 的减速度，车辆${aboutText(brake.duration) ? "约" : "在"} ${smartNumber(brake.duration, 2)} 秒后停止，刹车距离${aboutText(brake.stopDistance) ? "约为" : "为"} ${smartNumber(brake.stopDistance, 1)} 米。`;
        } else {
          conclusion = `车辆${aboutText(brake.duration) ? "约" : "在"} ${smartNumber(brake.duration, 2)} 秒后停止，刹车距离${aboutText(brake.stopDistance) ? "约为" : "为"} ${smartNumber(brake.stopDistance, 1)} 米。`;
        }
      }
    } else if (state.subject === "化学" && values.chem && (chemistryForm().level === "junior" || chemistryForm().excess)) {
      // 初中讲法与足量题：结论由内容生成（足量的一方不写剩余量）
      conclusion = buildChemistryFeCuSO4Content().conclusion;
    } else if (state.subject === "化学" && values.chem) {
      const cuAbout = eqSign(values.chem.cuMol, 4) === "≈" || eqSign(values.chem.cuMass, 3) === "≈" ? "约 " : "";
      const chem = values.chem;
      const leftText = chem.feLeftMol > 1e-12
        ? `Fe 剩余 ${aboutText(chem.feLeftMol, 4)}${formatMol(chem.feLeftMol)}mol（${formatGram(chem.feLeftMol * CHEMISTRY_CONSTANTS.feMolarMass)}g）`
        : chem.cuso4Left > 1e-12 ? `CuSO₄ 剩余 ${aboutText(chem.cuso4Left, 4)}${formatMol(chem.cuso4Left)}mol（${formatGram(chem.cuso4Left * 160)}g）` : "二者均无剩余";
      conclusion = `铁表面析出红色铜；${chem.cuso4Left > 0 ? "CuSO₄ 仍有剩余，保留蓝色" : "CuSO₄ 耗尽，溶液呈浅绿色"}；${chemistryReactionJudgement(chem).short}，生成 Cu ${cuAbout}${formatMol(chem.cuMol)}mol / ${formatGram(chem.cuMass)}g；${leftText}。`;
    } else if (state.subject === "数学") {
      const slopeNow = currentMathModel().derivative(state.p1);
      conclusion = `函数 y = ${currentMathModel().expression}；当 x = ${formatMathNumber(state.p1)} 时，切线斜率 k ${eqSign(slopeNow, 4)} ${formatMathNumber(slopeNow)}。`;
    } else if (state.subject === "生物") {
      conclusion = `已完成${state.cellType === "animal" ? "动物" : "植物"}细胞截面识别，可点击结构查看名称、类型和功能。`;
    }
    if (conclusion) elements.sceneTip.innerHTML = `<span>实验结论</span>${conclusion}`;
  }
}

function updateFormulaSpotlight(subject) {
  const spotlight = $(".formula-spotlight");
  if (!spotlight) return;
  const physics = buildPhysicsBrakeContent();
  const solenoid = buildPhysicsSolenoidContent();
  const projectile = buildPhysicsProjectileContent();
  const circuit = buildPhysicsCircuitContent();
  const boardSlider = buildPhysicsBoardSliderContent();
  // 当前学科正在使用通用模板时，公式卡取模板自己的关系式和结论（物理、数学等一致）
  const generic = activeGenericTemplate(subject) ? buildGenericContent(activeGenericId(subject)) : null;
  const chemistry = buildChemistryFeCuSO4Content();
  const mathModel = currentMathModel();
  const mathValue = subject === "数学" ? state.p1 : SUBJECTS["数学"].params[0].value;
  const mathSlope = formatMathNumber(mathModel.derivative(mathValue));
  const mathX = formatMathNumber(mathValue);
  const mathY = formatMathNumber(mathModel.value(mathValue));

  const biologyConcept = state.cellType === "animal"
    ? [
        "核心概念",
        "先看边界，再辨结构",
        `<span class="bio-concept-line"><b>边界</b>细胞膜</span>
         <span class="bio-concept-line"><b>内部</b>细胞质、细胞核及其他结构</span>
         <span class="bio-concept-line"><b>区别</b>无细胞壁、叶绿体和中央大液泡</span>`
      ]
    : [
        "核心概念",
        "先看边界，再辨结构",
        `<span class="bio-concept-line"><b>边界</b>细胞壁 → 细胞膜</span>
         <span class="bio-concept-line"><b>内部</b>细胞质、细胞核及其他结构</span>
         <span class="bio-concept-line"><b>特征</b>中央大液泡；绿色组织常见叶绿体</span>`
      ];

  const physicsFormula = state.physicsTemplate === "boardSlider"
    ? [
        boardSlider.formulaLabel,
        boardSlider.formula,
        boardSlider.formulaHtml
      ]
    : state.physicsTemplate === "solenoid"
    ? [
        "安培定则",
        "四指沿电流方向，大拇指指向 N 极",
        solenoid.formulaHtml
      ]
    : state.physicsTemplate === "projectile"
      ? [
          "运动合成",
          "h = 1/2gt²，x = v₀t",
          projectile.formulaHtml
        ]
        : state.physicsTemplate === "circuit"
        ? [
            "欧姆定律",
            circuit.formula || "I = U / R",
            circuit.formulaHtml
          ]
        : [
            physics.formulaLabel,
            physics.formula,
            physics.formulaHtml
          ];

  const formulas = {
    "物理": physicsFormula,
    "化学": [
      "核心关系",
      "Fe + CuSO₄ = FeSO₄ + Cu",
      `${chemistry.spotlightNote}<br>${chemistry.formulaHtml}`
    ],
    "数学": [
      "导数关系",
      `y′ = ${mathModel.derivativeText}`,
      `函数 y = ${mathModel.expression}；当 x = ${mathX} 时，y ${eqSign(mathModel.value(mathValue), 4)} ${mathY}，斜率 k ${eqSign(mathModel.derivative(mathValue), 4)} ${mathSlope}`
    ],
    "生物": biologyConcept
  };

  const [label, formula, desc] = generic
    ? [generic.model.badge, generic.model.formula, generic.formulaHtml]
    : formulas[subject] || formulas["物理"];
  const labelEl = $("span", spotlight);
  const formulaEl = $("strong", spotlight);
  const descEl = $("p", spotlight);

  if (labelEl) labelEl.textContent = label;
  setFormulaHtml(formulaEl, formula);
  const mathSlopeEq = eqSign(mathModel.derivative(mathValue), 4);
  const result = formulaSpotlightResult(subject, { physics, projectile, circuit, solenoid, boardSlider, generic, chemistry, mathX, mathSlope, mathSlopeEq });
  if (descEl) descEl.classList.toggle("formula-result", Boolean(result));
  // 有明确结果时只显示结果，代入过程留给下面的步骤；生物等概念类保留原说明
  setFormulaHtml(descEl, result ? `<b>结果</b><span>${result}</span>` : desc);
}

// 取各模板已算好的结论（识别摘要或实验读数），不在这里重新计算
function formulaSpotlightResult(subject, parts) {
  const segments = text => String(text || "").split("｜").map(item => item.trim()).filter(Boolean);
  if (parts.generic) return parts.generic.model?.readout || "";
  if (subject === "物理") {
    if (state.physicsTemplate === "projectile") return segments(parts.projectile.recognitionText).slice(-2).join(" · ");
    if (state.physicsTemplate === "circuit") return segments(parts.circuit.recognitionText).slice(-2).join(" · ");
    if (state.physicsTemplate === "solenoid") return segments(parts.solenoid.recognitionText).slice(1, 3).join(" · ");
    if (state.physicsTemplate === "boardSlider") return parts.boardSlider.steps[3][1];
    return segments(parts.physics.recognitionText).slice(-1).join("");
  }
  if (subject === "化学") return segments(parts.chemistry.recognitionText).slice(-1).join("");
  if (subject === "数学") return `x = ${parts.mathX} 时，切线斜率 k ${parts.mathSlopeEq || "="} ${parts.mathSlope}`;
  return "";
}
