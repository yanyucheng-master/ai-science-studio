"use strict";

const $ = (id) => document.getElementById(id);
const show = (id, on) => $(id).toggleAttribute("hidden", !on);
const text = (id, value) => {
  $(id).textContent = value;
};
const path = (id, d) => $(id).setAttribute("d", d);

const motion = matchMedia("(prefers-reduced-motion: reduce)");
const tau = 2 * Math.PI;
const angle = (4 * Math.PI) / 180;
const pixelPerCm = 2.24;
const gravity = 9.82; // Fixed simulation parameter, not a measured local value.
const eps = 1e-9;
let page, length, endpoint, speed, trial, current, frameId, lastFrame;
const historyRows = [];

function feedback(id, message = "", ok = false) {
  text(id, message);
  $(id).classList.toggle("good", ok);
}
function number(id) {
  const raw = $(id).value.trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) return NaN;
  return Number(raw);
}

function drawScale() {
  const parts = ['<text x="55" y="78" text-anchor="end">cm</text>'];
  for (let cm = 0; cm <= 105; cm++) {
    const y = 73 + cm * pixelPerCm;
    const major = cm % 10 === 0;
    const size = major ? 17 : cm % 5 === 0 ? 12 : 6;
    parts.push('<path d="M111 ' + y + "h-" + size + '" stroke="#6685ac"/>');
    if (major) parts.push('<text x="87" y="' + (y + 5) + '" text-anchor="end">' + cm + "</text>");
  }
  $("scale").innerHTML = parts.join("");
}

function identify(label, detail) {
  return "<div><small>" + label + "</small><b>" + detail + "</b></div>";
}

function setPage(next) {
  cancelAnimationFrame(frameId);
  if (trial) trial.running = false;
  page = next;
  ["measure", "timing", "calculate"].forEach((id, i) => {
    show(id, next === i);
    const li = $("steps").children[i];
    if (i === next) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  });
  show("track", page === 1);
  show("measurement", page !== 1);
  $("state").classList.remove("active");
  if (page !== 1) $("pendulum").removeAttribute("transform");
  if (page === 1) {
    $("under").innerHTML =
      identify("摆长 L", length.toFixed(3) + " m") +
      '<div><small>屏幕速度</small><div id="speeds" class="segment" role="group" aria-label="屏幕速度">' +
      [1, 2, 4, 8].map((rate) => '<button data-rate="' + rate + '">' + rate + "×</button>").join("") +
      "</div></div>";
    paintSpeed();
  }
  $("example").disabled = page === 1;
  $("records")
    .querySelectorAll("button")
    .forEach((button) => {
      button.disabled = page === 1;
    });
  if (innerWidth <= 745 || innerHeight <= 560)
    document.querySelector(".bench").scrollIntoView({ block: "start", behavior: "instant" });
  else window.scrollTo({ top: 0, behavior: "instant" });
}

function geometry() {
  const distance = length * 100 * pixelPerCm;
  const y = 73 + distance;
  path("string", "M230 73V" + y);
  for (const id of ["ball", "center"]) $(id).setAttribute("cy", y);
  // The ruler view is to scale. During timing enlarge the moving marker around the same centre.
  $("ball").setAttribute("r", page === 1 ? 10 : pixelPerCm);
  $("center").setAttribute("r", page === 1 ? 1.8 : 0.7);
  const dx = distance * Math.sin(angle);
  const top = 73 + distance * Math.cos(angle);
  for (const id of ["arc", "arcEdge"])
    path(id, "M" + (230 - dx) + " " + top + "a" + distance + " " + distance + " 0 0 0 " + 2 * dx + " 0");
  $("zero").setAttribute("y", y + 34);
  return y;
}
function ruler() {
  const y = geometry() + pixelPerCm * endpoint;
  const cm = length * 100 + endpoint;
  const label = ["球顶", "球心", "球底"][endpoint + 1];
  const str = cm.toFixed(1) + " cm";
  const offset = 24 * endpoint;
  path("dimension", "M117 73h10m-5 0V" + y + "m-5 0h10");
  path("level", "M111 73H225M111 " + y + "H230");
  const centerY = y - pixelPerCm * endpoint;
  $("lens").setAttribute("cy", centerY);
  path("leader", "M243 " + centerY + " L287 180");
  text("reading", str);
  path("zoomLine", "M-34 " + offset + "H32m-7 -4 7 4-7 4");
  text("zoomLabel", label);
  text("rigTitle", "悬点至" + label + "为 " + str + "，球径 2.0 cm");
  text("lineValue", (length * 100 - 1).toFixed(1) + " cm");
  $("endpoints")
    .querySelectorAll("button")
    .forEach((b) => b.setAttribute("aria-pressed", Number(b.dataset.end) === endpoint));
  if (page === 0) {
    $("under").innerHTML =
      identify("刻度尺", "悬点 → " + label) + identify("当前读数", str) + identify("球半径", "1.0 cm");
    $("L").value = "";
    feedback("lengthHint");
  }
}
function measure() {
  setPage(0);
  text("state", "静止测量");
  $("length").value = Math.round(length * 100) - 1;
  endpoint = -1;
  ruler();
  notebook();
}
$("length").oninput = () => {
  length = (Number($("length").value) + 1) / 100;
  ruler();
};
$("endpoints").onclick = (e) => {
  if (!e.target.matches("button")) return;
  endpoint = Number(e.target.dataset.end);
  ruler();
};
$("L").oninput = $("lengthUnit").onchange = () => feedback("lengthHint");
$("lengthForm").onsubmit = (e) => {
  e.preventDefault();
  const value = number("L");
  const metres = value / ($("lengthUnit").value === "cm" ? 100 : 1);
  let problem;
  if (!(metres > 0)) problem = "请填正的十进制读数，单位用右侧选框。";
  else if (Math.abs(metres - length) < eps) return timing();
  else if (Math.abs(metres - length + 0.01) < eps) problem = "量到球顶只得到线长，还要加上球半径。";
  else if (Math.abs(metres - length - 0.01) < eps) problem = "量到了球底。请把终点移到球心。";
  else if (metres > 2 || metres < 0.1) problem = "检查单位，1 m 等于 100 cm。";
  else problem = "再看刻度，摆长从悬点量到摆球球心。";
  feedback("lengthHint", problem);
};

// Phase in turns since release. Crossing k occurs at 1/4 + k/2 turns.
// Start and end are integer crossing indices, so skipped display frames cannot lose a crossing.
const crossingAt = (turn) => Math.floor((turn - 0.25) * 2 + eps);
const turnAt = (k) => 0.25 + k / 2;
const seconds = () => Math.max(0, trial.turn - turnAt(trial.start)) * trial.period;
function timing() {
  setPage(1);
  geometry();
  trial = {
    turn: 0,
    period: tau * Math.sqrt(length / gravity),
    running: false,
    released: false,
    start: Infinity,
    stop: Infinity,
    done: false,
    manualStop: false,
  };
  paintClock();
  controls();
}

function paintSpeed() {
  for (const b of $("speeds").children) {
    b.setAttribute("aria-pressed", Number(b.dataset.rate) === speed);
    b.disabled = motion.matches;
  }
}
$("under").onclick = (e) => {
  if (!e.target.dataset.rate) return;
  if (trial.running) advance(performance.now());
  speed = Number(e.target.dataset.rate);
  paintSpeed();
};

function paintClock() {
  const t = trial;
  const k = crossingAt(t.turn);
  const since = k - t.start;
  const count = Math.max(0, Math.floor(since / 2));
  const theta = -4 * Math.cos(tau * t.turn);
  const v = Math.sin(tau * t.turn);
  const dir = Math.sign(v);
  $("pendulum").setAttribute("transform", "rotate(" + -theta + " 230 73)");
  const y = 73 + 100 * length * pixelPerCm - 26;
  show("arrow", Math.abs(v) > eps);
  path("arrow", "M" + (230 - 24 * dir) + " " + y + "h" + 48 * dir);
  text("time", seconds().toFixed(1));
  text("count", count);
  text("startArrow", since < 0 ? "—" : t.start % 2 ? "←" : "→");
  text("lastArrow", k < 0 ? "—" : k % 2 ? "←" : "→");
  const event =
    k < 0
      ? "待过零"
      : since < 0
        ? "未计时"
        : since === 0
          ? "起表 · 0 次"
          : since % 2
            ? "反向 · 半次"
            : "同向 · +1 次";
  text("lastEvent", event);
  const status = t.done
    ? "已停表"
    : !t.released
      ? "左侧 4° · 静止"
      : !t.running
        ? "已暂停"
        : since >= 0
          ? "计时中"
          : isFinite(t.start)
            ? "等待过零"
            : "观察中";
  text("state", status);
  $("state").classList.toggle("active", t.running);
  text(
    "rigTitle",
    status +
      "，最近过零" +
      (k < 0 ? "无" : k % 2 ? "向左" : "向右") +
      "，" +
      event +
      "，已完成 " +
      count +
      " 次",
  );
}

function controls() {
  const t = trial;
  const ready = isFinite(t.start);
  const counting = crossingAt(t.turn) >= t.start;
  const reduced = motion.matches;
  const action = t.done
    ? "记录并计算"
    : !t.released
      ? "释放摆球"
      : !ready
        ? "准备计时"
        : !counting
          ? "等待起表"
          : t.manualStop
            ? "已预约停表"
            : "下次同向停表";
  text("action", action);
  $("action").disabled = !t.done && ready && (!counting || t.manualStop);
  $("goal").disabled = ready;
  $("pause").disabled = !t.released || t.done || reduced;
  text("pause", reduced ? "逐次模式" : t.running ? "暂停" : "继续");
  $("cross").disabled = !t.released || t.done;
  $("finish").disabled = !ready || t.done || t.manualStop;
  text(
    "instruction",
    t.done
      ? "停表与起表方向相同。记录本次用时，再计算周期。"
      : !t.released
        ? "从左侧 4° 处静止释放。" + (reduced ? "已减少动效，可逐次观察。" : "先看方向，再准备计时。")
        : !ready
          ? "按「准备计时」，下次过零时从第 0 次起表。"
          : !counting
            ? t.running
              ? "等待下一次经过平衡位置时起表。"
              : "点「下一次过零」起表，或直接到目标次数。"
            : t.manualStop
              ? "已预约在下次同向过零停表。" + (!t.running ? "请继续或逐次过零。" : "")
              : "同向过零加 1，反向只过了半次。满 " + $("goal").value + " 次自动停表，也可提前停表。",
  );
}

function moveTo(turn) {
  const wasCounting = crossingAt(trial.turn) >= trial.start;
  const end = turnAt(trial.stop);
  trial.turn = Math.min(turn, end);
  if (trial.turn >= end - eps) {
    trial.turn = end;
    trial.running = false;
    trial.done = true;
    cancelAnimationFrame(frameId);
  }
  paintClock();
  const counting = crossingAt(trial.turn) >= trial.start;
  if (trial.done || wasCounting !== counting) controls();
}
function advance(now) {
  const elapsed = Math.max(0, now - lastFrame);
  lastFrame = Math.max(lastFrame, now);
  moveTo(trial.turn + (elapsed * speed) / (1000 * trial.period));
}
function tick(now) {
  if (!trial.running) return;
  advance(now);
  if (trial.running) frameId = requestAnimationFrame(tick);
}
function run() {
  if (motion.matches || document.hidden || trial.done || trial.running) return;
  trial.running = true;
  lastFrame = performance.now();
  frameId = requestAnimationFrame(tick);
  controls();
  paintClock();
}
function pause() {
  if (page !== 1 || !trial.running) return;
  cancelAnimationFrame(frameId);
  trial.running = false;
  controls();
  paintClock();
}
$("action").onclick = () => {
  const t = trial;
  if (t.done)
    return record({ length, n: (t.stop - t.start) / 2, time: Number(seconds().toFixed(1)), example: false });
  if (!t.released) {
    t.released = true;
    run();
  } else {
    if (t.running) advance(performance.now());
    if (!isFinite(t.start)) {
      t.start = crossingAt(t.turn) + 1;
      t.stop = t.start + 2 * Number($("goal").value);
    } else if (!t.done) {
      const full = Math.floor((crossingAt(t.turn) - t.start) / 2);
      t.stop = t.start + 2 * (full + 1);
      t.manualStop = true;
    }
  }
  paintClock();
  controls();
};
$("cross").onclick = () => {
  pause();
  moveTo(turnAt(crossingAt(trial.turn) + 1));
  controls();
};
$("finish").onclick = () => {
  pause();
  moveTo(turnAt(trial.stop));
};
$("pause").onclick = () => (trial.running ? pause() : run());
$("again").onclick = timing;
$("edit").onclick = measure;
window.addEventListener("pagehide", pause);
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
motion.addEventListener("change", () => {
  if (page === 1) {
    pause();
    paintSpeed();
    controls();
  }
});

function expected(row) {
  const period = row.time / row.n;
  return { period, g: (tau * tau * row.length) / (period * period) };
}
function clearCheck(name) {
  feedback(name + "Hint");
  current[name] = false;
  current.fields = Object.fromEntries(["period", "gravity", "pUnit", "gUnit"].map((id) => [id, $(id).value]));
  notebook();
}
function clearAnswers() {
  $("answerForm").reset();
  current.period = current.gravity = false;
  current.fields = null;
  feedback("periodHint");
  feedback("gravityHint");
  notebook();
}
function record(row) {
  historyRows.push(row);
  openRecord(row);
}
function openRecord(row) {
  current = row;
  length = row.length;
  endpoint = 0;
  setPage(2);
  ruler();
  const kind = row.example ? "题给数据" : "仿真记录";
  text("state", kind);
  text("origin", kind + " · " + row.n + " 次全振动，用时 " + row.time.toFixed(1) + " s");
  $("under").innerHTML =
    identify("摆长 L", row.length.toFixed(3) + " m") +
    identify("全振动 N", row.n + " 次") +
    identify("总时间 t", row.time.toFixed(1) + " s");
  $("answerForm").reset();
  for (const [id, value] of Object.entries(row.fields || {})) $(id).value = value;
  for (const name of ["period", "gravity"])
    feedback(name + "Hint", row[name] ? "这项已核对正确。" : "", Boolean(row[name]));
  notebook();
}

function notebook() {
  const n = historyRows.length;
  show("blank", !n);
  show("records", !!n);
  text("total", n ? n + " 组" : "");
  const tbody = $("records").tBodies[0];
  tbody.replaceChildren();
  const values = [];
  for (const [i, row] of historyRows.entries()) {
    const tr = tbody.insertRow();
    const { period, g } = expected(row);
    if (row === current && page === 2) tr.className = "selected";
    if (row.period && row.gravity && !row.example) values.push(g);
    const cells = [
      (row.example ? "题给" : "仿真") + (i + 1),
      row.length.toFixed(3),
      row.n,
      row.time.toFixed(1),
      row.period ? period.toFixed(2) : "—",
      row.gravity ? g.toFixed(2) : "—",
    ];
    const button = document.createElement("button");
    button.textContent = cells.shift();
    button.setAttribute("aria-label", "打开" + button.textContent + "的计算");
    button.disabled = page === 1;
    button.onclick = () => openRecord(row);
    tr.insertCell().append(button);
    for (const str of cells) tr.insertCell().textContent = str;
  }
  show("mean", values.length >= 2);
  text(
    "mean",
    values.length >= 2
      ? "两项均正确的 " +
          values.length +
          " 组仿真记录，逐组计算后平均 g ≈ " +
          (values.reduce((x, y) => x + y, 0) / values.length).toFixed(2) +
          " m/s²。题给练习不计入。"
      : "",
  );
}
function checkPeriod(row) {
  const input = number("period");
  const unit = $("pUnit").value;
  const scale = { s: 1, ms: 1000, min: 1 / 60 }[unit];
  const { period } = expected(row);
  const value = input / scale;
  const close = (x) => Math.abs(value - x) < 0.005 + eps;
  if (!(input > 0)) return "请填写正的周期数值，再选择单位。";
  if (close(period)) {
    row.period = true;
    return "正确。" + row.time.toFixed(1) + " s ÷ " + row.n + " ≈ " + period.toFixed(2) + " s。";
  }
  if (
    Math.abs(input - period) < 0.005 + eps ||
    close(period * 1000) ||
    close(period / 1000) ||
    close(period * 60) ||
    close(period / 60)
  )
    return "检查单位。毫秒是秒的千分之一，1 min 是 60 s。";
  if (close(period / 2)) return "你算的是半周期。反向过零不计整次，分母用全振动次数。";
  if (close(period * 2)) return "一个来回就是一次全振动，不要把同向计次再减半。";
  if (close(row.time)) return "这是总用时，要除以全振动次数。";
  if (close(row.time / (row.n + 1)) || (row.n > 1 && close(row.time / (row.n - 1))))
    return "检查计次。第一次过零是起点，记作 0。";
  return "检查 t ÷ N。用整段时间除以全振动次数，按秒保留两位小数。";
}
function checkGravity(row) {
  const input = number("gravity");
  const unit = $("gUnit").value;
  const { period, g } = expected(row);
  if (!(input > 0)) return "请填写正的加速度数值，再选择单位。";
  if (unit === "m/s") return "m/s 是速度单位，加速度的时间单位要平方。";
  const value = input / (unit === "m/s²" ? 1 : 100);
  const close = (x) => Math.abs(value - x) < 0.005 + eps;
  if (close(g)) {
    row.gravity = true;
    return "正确。用未舍入的 t/N 代入，g ≈ " + g.toFixed(2) + " m/s²。";
  }
  if (Math.abs(value / g - 100) < 0.5 || Math.abs(value / g - 0.01) < 0.0006)
    return "检查长度或答案单位。1 m = 100 cm。";
  if (!row.example && close((g * (row.length - 0.01)) / row.length))
    return "代入的是线长。摆长还包含球半径。";
  if (close(4 * g) || close(g / 4)) return "检查半周期和全周期，周期在分母中要平方。";
  if (close((tau * tau * row.length) / Number(period.toFixed(2)) ** 2))
    return "周期可能先取了近似值。用 (t/N)² 直接代入。";
  return "检查摆长单位和周期的平方，用计算器的 π 键代入。";
}

$("answerForm").onsubmit = (e) => {
  e.preventDefault();
  current.period = current.gravity = false;
  const p = checkPeriod(current);
  const g = checkGravity(current);
  feedback("periodHint", p, current.period);
  feedback("gravityHint", g, current.gravity);
  notebook();
};
for (const [name, id] of [
  ["period", "pUnit"],
  ["gravity", "gUnit"],
]) {
  $(name).oninput = $(id).onchange = () => clearCheck(name);
}
$("example").onclick = () => {
  const previous = historyRows.find((row) => row.example);
  if (previous) openRecord(previous);
  else record({ length: 0.8, n: 30, time: 53.8, example: true });
};
$("retry").onclick = clearAnswers;
$("newRun").onclick = measure;
$("repeat").onclick = timing;
$("help").onclick = () => {
  pause();
  $("guide").showModal();
};
function reset() {
  historyRows.length = 0;
  current = null;
  length = 0.8;
  speed = 1;
  $("goal").value = "30";
  $("lengthForm").reset();
  $("lengthUnit").value = "m";
  $("answerForm").reset();
  measure();
  window.scrollTo({ top: 0, behavior: "instant" });
}
$("reset").onclick = reset;
drawScale();
reset();
