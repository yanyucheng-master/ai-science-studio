/* Teaching figures for AI tutor answers (presentation v2).
 *
 * The model describes WHAT to draw: an expression, a named solid, points referred to by
 * name, force directions, a flow of steps. This file validates that description and
 * computes every coordinate and SVG element itself, so a figure is drawn from the
 * description instead of model-supplied pixels. Model text only ever reaches the page
 * through textContent.
 *
 * Shared by the page (window.MasterLabTutorFigures) and the Node gateways
 * (module.exports), which use the validators and the prompt text.
 */
(() => {
  "use strict";

  const MAX_FIGURES = 3;
  const MAX_TABLES = 3;
  const LIMIT = 1e6;
  const NS = "http://www.w3.org/2000/svg";
  const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
  const PALETTE = ["#2563eb", "#d97706", "#0d9488", "#7c3aed", "#dc2626", "#0369a1"];
  const INK = "#1f2f42";
  const MUTED = "#64748b";
  const AXIS = "#94a3b8";
  const AUX = "#7b8898";
  const WIDTH = 440;

  // ---------------------------------------------------------------- data helpers

  const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const list = value => Array.isArray(value) ? value : [];

  function num(value, limit = LIMIT) {
    let n = value;
    if (typeof n === "string" && /^\s*[-+−]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?\s*$/.test(n)) n = Number(n.replace("−", "-"));
    return typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
  }

  function str(value, max) {
    if (typeof value === "number" && Number.isFinite(value)) value = String(value);
    if (typeof value !== "string") return "";
    const clean = value.replace(CONTROL, "").replace(/\s+/g, " ").trim();
    return clean.length > max ? clean.slice(0, max - 1) + "…" : clean;
  }

  function range(value) {
    if (!Array.isArray(value) || value.length !== 2) return null;
    const a = num(value[0]), b = num(value[1]);
    return a !== null && b !== null && b > a ? [a, b] : null;
  }

  function stepIndex(value) {
    const n = num(value, 99);
    return n === null ? 0 : Math.max(0, Math.min(12, Math.round(n)));
  }

  // Point names match in any common spelling: A1, A_1, A_{1}, A₁ and A′/A' are one point.
  function refKey(value) {
    return String(value).replace(/[′’‘`´]/g, "'").normalize("NFKC").replace(/[\s_{}\\$]/g, "");
  }

  function resolver(names) {
    const index = new Map();
    names.forEach((name, i) => {
      const key = refKey(name);
      if (key && !index.has(key)) index.set(key, i);
    });
    const resolve = ref => {
      if (Number.isInteger(ref)) return ref >= 0 && ref < names.length ? ref : -1;
      if (typeof ref !== "string" || !ref.trim()) return -1;
      const key = refKey(ref);
      if (index.has(key)) return index.get(key);
      return /^\d+$/.test(key) && Number(key) < names.length ? Number(key) : -1;
    };
    // "ABCD" or "A₁C" written as one string: split it into known names.
    resolve.many = value => {
      if (Array.isArray(value)) return value.map(resolve);
      if (typeof value !== "string") return [];
      const whole = resolve(value);
      if (whole >= 0) return [whole];
      const key = refKey(value), keys = names.map(refKey);
      const out = [];
      for (let i = 0; i < key.length;) {
        let found = -1, length = 0;
        keys.forEach((candidate, j) => {
          if (candidate && candidate.length > length && key.startsWith(candidate, i)) { found = j; length = candidate.length; }
        });
        if (found < 0) return [];
        out.push(found);
        i += length;
      }
      return out;
    };
    return resolve;
  }

  // ---------------------------------------------------------------- expressions

  const FUNCTIONS = Object.freeze({
    abs: Math.abs, sqrt: Math.sqrt, cbrt: Math.cbrt, exp: Math.exp, ln: Math.log, lg: Math.log10,
    log10: Math.log10, log2: Math.log2, log: (a, b) => b === undefined ? Math.log(a) : Math.log(b) / Math.log(a),
    sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: v => 1 / Math.tan(v), sec: v => 1 / Math.cos(v), csc: v => 1 / Math.sin(v),
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    sign: Math.sign, sgn: Math.sign, min: Math.min, max: Math.max, pow: Math.pow
  });
  const MULTI_ARGUMENT = new Set(["log", "min", "max", "pow"]);
  const FUNCTION_NAMES = Object.keys(FUNCTIONS).sort((a, b) => b.length - a.length);
  const SUPERSCRIPT = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-", "⁺": "+" };

  function normalizeExpression(source) {
    let s = typeof source === "number" && Number.isFinite(source) ? String(source) : typeof source === "string" ? source : "";
    if (!s.trim() || s.length > 240) return "";
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+/g, run => `^(${[...run].map(c => SUPERSCRIPT[c]).join("")})`)
      .normalize("NFKC")
      .replace(/\\[()[\]]|\$/g, "")
      .replace(/[−–—]/g, "-").replace(/[×·∙⋅]/g, "*").replace(/÷/g, "/").replace(/π/g, "pi")
      .replace(/\\left|\\right/g, "").replace(/\\(?:cdot|times)/g, "*").replace(/\\div/g, "/")
      .replace(/\\[,;:! ]/g, "").replace(/\\pi(?![A-Za-z])/g, "pi")
      .replace(/\^\{?\\circ\}?/g, "°").replace(/°/g, "*(pi/180)")
      .replace(/\\(?:mathrm|operatorname|text)\{([^{}]*)\}/g, "$1")
      .replace(/\\(arcsin|arccos|arctan|sinh|cosh|tanh|sin|cos|tan|cot|sec|csc|ln|lg|log|exp)(?![A-Za-z])/g, "$1");
    for (let guard = 0; guard < 24; guard += 1) {
      const next = s.replace(/\^\{([^{}]*)\}/g, "^($1)")
        .replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "(($1)/($2))")
        .replace(/\\sqrt\[([^\]{}]*)\]\{([^{}]*)\}/g, "(($2)^(1/($1)))")
        .replace(/\\sqrt\{([^{}]*)\}/g, "sqrt($1)");
      if (next === s) break;
      s = next;
    }
    s = s.replace(/\{/g, "(").replace(/\}/g, ")").replace(/\s+/g, "");
    if (/\\/.test(s)) return "";
    // Only the right-hand side is drawn: drop "y=", "f(x)=", "v_t=".
    s = s.replace(/^(?:[A-Za-z](?:_?\(?[A-Za-z0-9]{1,3}\)?)?)=(?!=)/, "");
    return /[=<>≤≥]/.test(s) ? "" : s;
  }

  function tokenize(source, variable) {
    const tokens = [];
    let i = 0;
    while (i < source.length) {
      const rest = source.slice(i);
      const numberMatch = /^(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(rest);
      if (numberMatch) {
        tokens.push({ type: "num", value: Number(numberMatch[0]) });
        i += numberMatch[0].length;
      } else if (rest.startsWith("**")) {
        tokens.push({ type: "op", value: "^" });
        i += 2;
      } else if ("+-*/^(),|".includes(rest[0])) {
        tokens.push({ type: "op", value: rest[0] });
        i += 1;
      } else if (rest[0] === "√") {
        tokens.push({ type: "fn", value: "sqrt", bare: true });
        i += 1;
      } else {
        const word = /^[A-Za-zα-ωΑ-Ω]+/.exec(rest);
        if (!word) return null;
        let w = word[0];
        while (w) {
          const name = FUNCTION_NAMES.find(item => w.startsWith(item));
          if (name) { tokens.push({ type: "fn", value: name }); w = w.slice(name.length); }
          else if (w.startsWith("pi")) { tokens.push({ type: "num", value: Math.PI }); w = w.slice(2); }
          else if (w.startsWith(variable)) { tokens.push({ type: "var" }); w = w.slice(variable.length); }
          else if (w[0] === "e") { tokens.push({ type: "num", value: Math.E }); w = w.slice(1); }
          else return null;
        }
        i += word[0].length;
      }
      if (tokens.length > 200) return null;
    }
    return tokens.length ? tokens : null;
  }

  // A small recursive-descent parser that builds closures; nothing is ever evaluated as code.
  function compileExpression(source, variable = "x") {
    if (!/^[A-Za-df-zα-ωΑ-Ω]$/.test(variable)) return null;
    const tokens = tokenize(normalizeExpression(source), variable);
    if (!tokens) return null;
    let index = 0, absDepth = 0, depth = 0;
    const peek = () => tokens[index];
    const isOp = (token, value) => Boolean(token) && token.type === "op" && token.value === value;
    const fail = () => { throw new SyntaxError("expression"); };
    const startsOperand = token => Boolean(token) && (token.type === "num" || token.type === "var" || token.type === "fn" ||
      isOp(token, "(") || (isOp(token, "|") && absDepth === 0));

    function expression() {
      if (++depth > 80) fail();
      let left = term();
      while (isOp(peek(), "+") || isOp(peek(), "-")) {
        const op = tokens[index++].value, right = term(), l = left;
        left = op === "+" ? v => l(v) + right(v) : v => l(v) - right(v);
      }
      depth -= 1;
      return left;
    }
    function term() {
      let left = unary();
      for (;;) {
        const token = peek();
        if (isOp(token, "*") || isOp(token, "/")) {
          index += 1;
          const right = unary(), l = left;
          left = token.value === "*" ? v => l(v) * right(v) : v => l(v) / right(v);
        } else if (startsOperand(token)) {
          const right = power(), l = left;
          left = v => l(v) * right(v);
        } else return left;
      }
    }
    function unary() {
      if (isOp(peek(), "-")) { index += 1; const inner = unary(); return v => -inner(v); }
      if (isOp(peek(), "+")) { index += 1; return unary(); }
      return power();
    }
    function power() {
      const base = primary();
      if (!isOp(peek(), "^")) return base;
      index += 1;
      const exponent = unary();
      return v => Math.pow(base(v), exponent(v));
    }
    function implicitProduct() {
      let left = power();
      while (startsOperand(peek()) && peek().type !== "fn") {
        const right = power(), l = left;
        left = v => l(v) * right(v);
      }
      return left;
    }
    function primary() {
      const token = tokens[index++];
      if (!token) fail();
      if (token.type === "num") { const value = token.value; return () => value; }
      if (token.type === "var") return v => v;
      if (isOp(token, "(")) {
        const inner = expression();
        if (!isOp(tokens[index++], ")")) fail();
        return inner;
      }
      if (isOp(token, "|")) {
        absDepth += 1;
        const inner = expression();
        absDepth -= 1;
        if (!isOp(tokens[index++], "|")) fail();
        return v => Math.abs(inner(v));
      }
      if (token.type !== "fn") fail();
      const fn = FUNCTIONS[token.value];
      // sin^2(x) and sin²x: the power applies to the function value.
      let outerPower = null;
      if (!token.bare && isOp(peek(), "^")) {
        index += 1;
        outerPower = primary();
      }
      let call;
      if (isOp(peek(), "(")) {
        index += 1;
        const args = [expression()];
        while (isOp(peek(), ",")) { index += 1; args.push(expression()); }
        if (!isOp(tokens[index++], ")")) fail();
        if (args.length > 1 && !MULTI_ARGUMENT.has(token.value)) fail();
        if (token.value === "pow" && args.length !== 2) fail();
        if (args.length === 1) { const [a] = args; call = v => fn(a(v)); }
        else call = v => fn(...args.map(a => a(v)));
      } else {
        if (token.value === "pow") fail();
        const argument = token.bare ? power() : implicitProduct();
        call = v => fn(argument(v));
      }
      return outerPower ? v => Math.pow(call(v), outerPower(v)) : call;
    }
    try {
      const compiled = expression();
      if (index !== tokens.length) return null;
      return v => {
        const value = compiled(v);
        return typeof value === "number" && Number.isFinite(value) ? value : NaN;
      };
    } catch {
      return null;
    }
  }

  function variableName(value, fallback = "x") {
    const name = typeof value === "string" ? value.trim().normalize("NFKC") : "";
    return /^[A-Za-df-zα-ωΑ-Ω]$/.test(name) ? name : fallback;
  }

  // ---------------------------------------------------------------- curves

  function validateCurve(raw, variable) {
    if (typeof raw === "string" || typeof raw === "number") raw = { expr: raw };
    if (!isRecord(raw)) return null;
    const label = str(raw.label, 40);
    const dashed = raw.dashed === true || raw.style === "dashed";
    if (raw.x !== undefined && raw.y !== undefined && raw.expr === undefined) {
      const t = range(raw.t) || range(raw.range) || [0, 2 * Math.PI];
      const x = str(String(raw.x), 160), y = str(String(raw.y), 160);
      if (!compileExpression(x, "t") || !compileExpression(y, "t")) return null;
      return { x, y, t, ...(label ? { label } : {}), ...(dashed ? { dashed } : {}) };
    }
    const source = raw.expr ?? raw.f ?? raw.y;
    const expr = typeof source === "number" ? String(source) : str(source, 160);
    if (!expr || !compileExpression(expr, variable)) return null;
    const domain = range(raw.domain);
    return { expr, ...(domain ? { domain } : {}), ...(label ? { label } : {}), ...(dashed ? { dashed } : {}) };
  }

  function compileCurve(curve, variable) {
    if (curve.x !== undefined) {
      const fx = compileExpression(curve.x, "t"), fy = compileExpression(curve.y, "t");
      return fx && fy ? { ...curve, fx, fy, parametric: true } : null;
    }
    const f = compileExpression(curve.expr, variable);
    return f ? { ...curve, f } : null;
  }

  // Runs of finite samples; a gap (division by zero, outside the domain) starts a new run.
  function sampleCurve(curve, window, samples = 360) {
    const runs = [];
    let run = [];
    const push = point => {
      if (point) run.push(point);
      else if (run.length) { runs.push(run); run = []; }
    };
    if (curve.parametric) {
      const [a, b] = curve.t;
      for (let i = 0; i <= samples; i += 1) {
        const t = a + (b - a) * i / samples, x = curve.fx(t), y = curve.fy(t);
        push(Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < LIMIT && Math.abs(y) < LIMIT ? [x, y] : null);
      }
    } else {
      const lo = Math.max(window[0], curve.domain ? curve.domain[0] : -Infinity);
      const hi = Math.min(window[1], curve.domain ? curve.domain[1] : Infinity);
      if (!(hi > lo)) return [];
      for (let i = 0; i <= samples; i += 1) {
        const x = lo + (hi - lo) * i / samples, y = curve.f(x);
        push(Number.isFinite(y) && Math.abs(y) < LIMIT ? [x, y] : null);
      }
    }
    push(null);
    return runs;
  }

  function pair(value) {
    if (Array.isArray(value)) {
      const x = num(value[0]), y = num(value[1]);
      return x !== null && y !== null ? [x, y] : null;
    }
    if (isRecord(value)) return pair([value.x, value.y]);
    return null;
  }

  function markPoint(value) {
    if (Array.isArray(value)) value = { x: value[0], y: value[1], label: value[2] };
    if (!isRecord(value)) return null;
    const x = num(value.x), y = num(value.y);
    if (x === null || y === null) return null;
    const label = str(value.label ?? value.name, 20);
    return { x, y, ...(label ? { label } : {}), ...(value.open === true ? { open: true } : {}) };
  }

  function plotWindow(curves, series, points, variable) {
    const xs = [];
    curves.forEach(curve => { if (curve.domain) xs.push(...curve.domain); });
    series.forEach(item => item.points.forEach(([x]) => xs.push(x)));
    points.forEach(point => xs.push(point.x));
    if (!xs.length) return [-5, 5];
    let lo = Math.min(...xs), hi = Math.max(...xs);
    if (hi - lo < 1e-9) { lo -= 2; hi += 2; }
    const pad = curves.some(curve => !curve.domain && curve.x === undefined) ? (hi - lo) * 0.35 : (hi - lo) * 0.06;
    if (variable === "t" && lo >= 0) return [0, hi + pad];
    return [lo - pad, hi + pad];
  }

  // ---------------------------------------------------------------- validators

  function validatePlot(raw) {
    const variable = variableName(raw.variable, "x");
    const curves = list(raw.functions ?? raw.curves).slice(0, 5).map(item => validateCurve(item, variable)).filter(Boolean);
    const series = list(raw.series).slice(0, 4).map(item => {
      if (!isRecord(item)) return null;
      const points = list(item.points).slice(0, 200).map(pair).filter(Boolean);
      const label = str(item.label, 40);
      return points.length >= 2 ? { points, ...(label ? { label } : {}), ...(item.dashed === true ? { dashed: true } : {}) } : null;
    }).filter(Boolean);
    const points = list(raw.points ?? raw.marks).slice(0, 12).map(markPoint).filter(Boolean);
    const x = range(raw.x ?? raw.xRange ?? raw.xrange);
    const y = range(raw.y ?? raw.yRange ?? raw.yrange);
    const window = x || plotWindow(curves, series, points, variable);
    const drawable = curves.filter(curve => {
      const compiled = compileCurve(curve, variable);
      return compiled && sampleCurve(compiled, window, 60).some(run => run.length >= 2);
    });
    if (!drawable.length && !series.length && !points.length) return null;
    const lines = (value, key) => list(value).slice(0, 6).map(item => {
      const record = typeof item === "number" ? { [key]: item } : item;
      if (!isRecord(record)) return null;
      const at = num(record[key]);
      const label = str(record.label, 20);
      return at === null ? null : { [key]: at, ...(label ? { label } : {}) };
    }).filter(Boolean);
    const explicit = drawable.filter(curve => curve.x === undefined);
    let shade = null;
    if (isRecord(raw.shade)) {
      const between = Array.isArray(raw.shade.between) ? raw.shade.between.map(i => num(i, 10)) : null;
      const fn = num(raw.shade.function ?? raw.shade.under ?? 0, 10);
      const from = num(raw.shade.from), to = num(raw.shade.to);
      const valid = i => Number.isInteger(i) && i >= 0 && i < drawable.length && drawable[i].x === undefined;
      if (from !== null && to !== null && to > from) {
        if (between && between.length === 2 && between.every(valid)) shade = { between, from, to };
        else if (valid(fn)) shade = { function: fn, from, to };
      }
    }
    let move = null;
    if (isRecord(raw.move) && explicit.length) {
      const fn = num(raw.move.function ?? 0, 10);
      const from = num(raw.move.from), to = num(raw.move.to);
      if (Number.isInteger(fn) && fn >= 0 && fn < drawable.length && drawable[fn].x === undefined) {
        const lo = from ?? window[0], hi = to ?? window[1];
        const label = str(raw.move.label, 12);
        if (hi > lo) move = { function: fn, from: lo, to: hi, ...(label ? { label } : {}) };
      }
    }
    const equal = raw.equal === true || (drawable.length > 0 && drawable.every(curve => curve.x !== undefined));
    return {
      kind: "plot",
      xLabel: str(raw.xLabel ?? raw.xlabel, 24) || variable,
      yLabel: str(raw.yLabel ?? raw.ylabel, 24) || "y",
      ...(variable !== "x" ? { variable } : {}),
      ...(x ? { x } : {}), ...(y ? { y } : {}),
      functions: drawable, series, points,
      vlines: lines(raw.vlines, "x"), hlines: lines(raw.hlines, "y"),
      ...(shade ? { shade } : {}), ...(move ? { move } : {}), ...(equal ? { equal: true } : {})
    };
  }

  const LINE_STYLES = new Set(["solid", "dashed", "bold", "hidden", "visible", "dotted", "auxiliary"]);

  function segment(raw, resolve, names) {
    let from, to, style = "", label = "";
    if (typeof raw === "string") {
      const parts = resolve.many(raw);
      if (parts.length !== 2) return null;
      [from, to] = parts;
    } else if (Array.isArray(raw)) {
      [from, to] = raw;
      for (const extra of raw.slice(2, 4)) {
        const word = typeof extra === "string" ? extra.trim().toLowerCase() : "";
        if (LINE_STYLES.has(word)) style = word;
        else if (extra !== undefined && extra !== null && extra !== "") label = str(extra, 16);
      }
    } else if (isRecord(raw)) {
      from = raw.from ?? raw.start ?? raw.a;
      to = raw.to ?? raw.end ?? raw.b;
      style = raw.dashed === true ? "dashed" : str(raw.style, 12).toLowerCase();
      label = str(raw.label, 16);
    } else return null;
    const a = resolve(from), b = resolve(to);
    if (a < 0 || b < 0 || a === b || (names && a >= names.length)) return null;
    style = ["hidden", "dotted", "auxiliary"].includes(style) ? "dashed" : style === "visible" ? "solid" : LINE_STYLES.has(style) ? style : "";
    return { from: a, to: b, ...(style ? { style } : {}), ...(label ? { label } : {}) };
  }

  function point2(value) {
    if (isRecord(value)) value = [value.name ?? value.label ?? "", value.x, value.y];
    if (!Array.isArray(value)) return null;
    const [name, rawX, rawY] = typeof value[0] === "number" ? ["", value[0], value[1]] : value;
    const x = num(rawX), y = num(rawY);
    return x === null || y === null ? null : [str(name, 10), x, y];
  }

  function point3(value) {
    if (isRecord(value)) value = [value.name ?? value.label ?? "", value.x, value.y, value.z];
    if (!Array.isArray(value)) return null;
    const [name, rawX, rawY, rawZ] = typeof value[0] === "number" ? ["", value[0], value[1], value[2]] : value;
    const x = num(rawX), y = num(rawY), z = num(rawZ);
    return x === null || y === null || z === null ? null : [str(name, 10), x, y, z];
  }

  function refList(value, resolve, minimum) {
    const refs = resolve.many(value);
    return refs.length >= minimum && refs.length <= 40 && refs.every(i => i >= 0) ? refs : null;
  }

  function validateGeometry(raw) {
    const points = list(raw.points).slice(0, 40).map(point2).filter(Boolean);
    const resolve = resolver(points.map(point => point[0]));
    const polygons = list(raw.polygons).slice(0, 12).map(item => refList(item, resolve, 3)).filter(Boolean);
    const lines = list(raw.lines).slice(0, 48).map(item => refList(item, resolve, 2)).filter(Boolean);
    const segments = list(raw.segments).slice(0, 60).map(item => segment(item, resolve)).filter(Boolean);
    const arrows = list(raw.arrows ?? raw.vectors).slice(0, 12).map(item => segment(item, resolve)).filter(Boolean);
    const circles = list(raw.circles).slice(0, 8).map(item => {
      const record = Array.isArray(item) ? { center: item[0], radius: item[1] } : item;
      if (!isRecord(record)) return null;
      const center = resolve(record.center);
      if (center < 0) return null;
      const through = resolve(record.through);
      const radius = num(record.radius ?? record.r);
      if (through >= 0 && through !== center) return { center, through };
      return radius !== null && radius > 0 ? { center, radius } : null;
    }).filter(Boolean);
    const angles = list(raw.angles).slice(0, 12).map(item => {
      let record = item;
      if (typeof item === "string") {
        const refs = resolve.many(item);
        record = refs.length === 3 ? { from: refs[0], at: refs[1], to: refs[2] } : null;
      } else if (Array.isArray(item)) record = { from: item[0], at: item[1], to: item[2], label: item[3] };
      if (!isRecord(record)) return null;
      const at = resolve(record.at ?? record.vertex), from = resolve(record.from), to = resolve(record.to);
      if (at < 0 || from < 0 || to < 0 || at === from || at === to || from === to) return null;
      const label = str(record.label, 12);
      return { at, from, to, ...(label ? { label } : {}), ...(record.right === true ? { right: true } : {}) };
    }).filter(Boolean);
    const curves = list(raw.curves ?? raw.functions).slice(0, 4).map(item => validateCurve(item, "x")).filter(Boolean);
    if (!polygons.length && !lines.length && !segments.length && !arrows.length && !circles.length && !curves.length) return null;
    if (points.length < 2 && !curves.length) return null;
    return { kind: "geometry", points, polygons, lines, segments, arrows, circles, angles, curves, ...(raw.axes === true ? { axes: true } : {}) };
  }

  const SOLIDS = new Set(["cube", "cuboid", "pyramid", "prism", "tetrahedron", "cylinder", "cone", "sphere"]);
  const SOLID_ALIASES = { "正方体": "cube", "长方体": "cuboid", "棱锥": "pyramid", "棱柱": "prism", "四面体": "tetrahedron", "圆柱": "cylinder", "圆锥": "cone", "球": "sphere", box: "cuboid" };

  function validateSolid(raw) {
    if (typeof raw === "string") raw = { type: raw };
    if (!isRecord(raw)) return null;
    let type = str(raw.type ?? raw.kind ?? raw.name, 16).toLowerCase();
    type = SOLID_ALIASES[type] || type;
    if (!SOLIDS.has(type)) return null;
    const positive = (value, fallback) => {
      const n = num(value, 1e4);
      return n !== null && n > 0 ? n : fallback;
    };
    const solid = { type };
    if (type === "cuboid") {
      const size = Array.isArray(raw.size) ? raw.size : [raw.length ?? raw.size, raw.width ?? raw.size, raw.height ?? raw.size];
      solid.size = [positive(size[0], 3), positive(size[1], 2), positive(size[2], 2)];
    } else if (type === "cylinder" || type === "cone" || type === "sphere") {
      solid.radius = positive(raw.radius ?? raw.r, 1);
      if (type !== "sphere") solid.height = positive(raw.height ?? raw.h, 2);
    } else {
      solid.size = positive(Array.isArray(raw.size) ? raw.size[0] : raw.size ?? raw.edge ?? raw.side, 2);
      if (type === "pyramid" || type === "prism") {
        const base = num(raw.base ?? raw.sides, 10);
        solid.base = [3, 4, 5, 6].includes(base) ? base : type === "pyramid" ? 4 : 3;
        solid.height = positive(raw.height ?? raw.h, type === "pyramid" ? 2.5 : 2.5);
      }
    }
    const labels = list(raw.labels).slice(0, 14).map(label => str(label, 8));
    if (labels.length) solid.labels = labels;
    return solid;
  }

  const SUB_DIGITS = "₀₁₂₃₄₅₆₇₈₉";
  const subscript = n => String(n).split("").map(d => SUB_DIGITS[Number(d)]).join("");
  const LETTERS = "ABCDEFGH";

  function regularPolygon(n, side) {
    const radius = side / (2 * Math.sin(Math.PI / n));
    const start = -Math.PI / 2 - Math.PI / n;
    return Array.from({ length: n }, (_, k) => {
      const angle = start + 2 * Math.PI * k / n;
      return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
  }

  // Preset vertices, faces and default names, following textbook naming (ABCD-A₁B₁C₁D₁, P-ABCD).
  function solidModel(solid) {
    const named = (defaults, coords) => coords.map((point, i) => [solid.labels?.[i] || defaults[i], ...point]);
    if (solid.type === "cube" || solid.type === "cuboid") {
      const [a, b, c] = solid.type === "cube" ? [solid.size, solid.size, solid.size] : solid.size;
      return {
        points: named(["A", "B", "C", "D", "A₁", "B₁", "C₁", "D₁"],
          [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0], [0, 0, c], [a, 0, c], [a, b, c], [0, b, c]]),
        faces: [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
      };
    }
    if (solid.type === "pyramid") {
      const base = regularPolygon(solid.base, solid.size);
      return {
        points: named(["P", ...LETTERS.slice(0, solid.base)], [[0, 0, solid.height], ...base.map(([x, y]) => [x, y, 0])]),
        faces: [base.map((_, k) => k + 1), ...base.map((_, k) => [0, k + 1, (k + 1) % solid.base + 1])]
      };
    }
    if (solid.type === "tetrahedron") {
      const base = regularPolygon(3, solid.size);
      return {
        points: named(["A", "B", "C", "D"], [...base.map(([x, y]) => [x, y, 0]), [0, 0, solid.size * Math.sqrt(2 / 3)]]),
        faces: [[0, 1, 2], [0, 1, 3], [1, 2, 3], [2, 0, 3]]
      };
    }
    if (solid.type === "prism") {
      const n = solid.base, base = regularPolygon(n, solid.size);
      const names = [...LETTERS.slice(0, n)].flatMap(letter => [letter]).concat([...LETTERS.slice(0, n)].map(letter => letter + "₁"));
      return {
        points: named(names, [...base.map(([x, y]) => [x, y, 0]), ...base.map(([x, y]) => [x, y, solid.height])]),
        faces: [base.map((_, k) => k), base.map((_, k) => k + n), ...base.map((_, k) => [k, (k + 1) % n, (k + 1) % n + n, k + n])]
      };
    }
    if (solid.type === "cylinder") return { points: named(["O", "O₁"], [[0, 0, 0], [0, 0, solid.height]]), faces: [] };
    if (solid.type === "cone") return { points: named(["O", "P"], [[0, 0, 0], [0, 0, solid.height]]), faces: [] };
    return { points: named(["O"], [[0, 0, 0]]), faces: [] };
  }

  function spacePoints(solid, extra) {
    const points = solid ? solidModel(solid).points.map(point => point.slice()) : [];
    for (const point of extra) {
      const key = refKey(point[0]);
      const existing = key ? points.findIndex(item => refKey(item[0]) === key) : -1;
      if (existing >= 0) points[existing] = point.slice();
      else points.push(point.slice());
    }
    return points;
  }

  function validateSpace(raw) {
    const solid = validateSolid(raw.solid ?? (SOLIDS.has(str(raw.shape, 16)) ? raw.shape : null));
    const extra = list(raw.points).slice(0, 40).map(point3).filter(Boolean);
    const points = spacePoints(solid, extra);
    if (points.length > 48) return null;
    const resolve = resolver(points.map(point => point[0]));
    const faces = list(raw.faces ?? raw.planes).slice(0, 16).map(item => {
      const record = isRecord(item) ? item : { points: item };
      const refs = refList(record.points ?? record.vertices, resolve, 3);
      if (!refs) return null;
      const label = str(record.label, 16);
      return { points: refs, ...(label ? { label } : {}) };
    }).filter(Boolean);
    const edges = list(raw.edges ?? raw.segments).slice(0, 48).map(item => segment(item, resolve)).filter(Boolean);
    const arrows = list(raw.arrows ?? raw.vectors).slice(0, 10).map(item => segment(item, resolve)).filter(Boolean);
    let axes = null;
    if (raw.axes === true) axes = ["x", "y", "z"];
    else if (Array.isArray(raw.axes) && raw.axes.length === 3) axes = raw.axes.map((label, i) => str(label, 8) || "xyz"[i]);
    else if (isRecord(raw.axes) && Array.isArray(raw.axes.labels)) axes = raw.axes.labels.slice(0, 3).map((label, i) => str(label, 8) || "xyz"[i]);
    if (!solid && !faces.length && !edges.length && !arrows.length) return null;
    if (!solid && points.length < 2) return null;
    return {
      kind: "space", ...(raw.projection === "iso" ? { projection: "iso" } : {}),
      ...(solid ? { solid } : {}), points: extra, faces, edges, arrows, ...(axes && axes.length === 3 ? { axes } : {})
    };
  }

  function validateNumberline(raw) {
    const points = list(raw.points).slice(0, 10).map(item => {
      const record = typeof item === "number" ? { x: item } : Array.isArray(item) ? { x: item[0], label: item[1], open: item[2] } : item;
      if (!isRecord(record)) return null;
      const x = num(record.x ?? record.value);
      if (x === null) return null;
      const label = str(record.label, 20);
      return { x, ...(label ? { label } : {}), ...(record.open === true ? { open: true } : {}) };
    }).filter(Boolean);
    const intervals = list(raw.intervals).slice(0, 6).map(item => {
      const record = Array.isArray(item) ? { from: item[0], to: item[1] } : item;
      if (!isRecord(record)) return null;
      const from = record.from === null ? null : num(record.from);
      const to = record.to === null ? null : num(record.to);
      if ((from === null && record.from !== null) || (to === null && record.to !== null)) return null;
      if (from === null && to === null) return null;
      if (from !== null && to !== null && !(to > from)) return null;
      const open = Array.isArray(record.open) ? record.open : [record.openFrom ?? record.open, record.openTo ?? record.open];
      return { from, to, open: [open[0] === true, open[1] === true] };
    }).filter(Boolean);
    if (!points.length && !intervals.length) return null;
    const window = range([raw.min, raw.max]);
    return { kind: "numberline", points, intervals, ...(window ? { min: window[0], max: window[1] } : {}) };
  }

  const FORCE_DIRECTIONS = new Set(["up", "down", "left", "right", "normal", "up-slope", "down-slope"]);
  const FORCE_ALIASES = { "竖直向上": "up", "竖直向下": "down", "向上": "up", "向下": "down", "向左": "left", "向右": "right",
    "垂直斜面向上": "normal", "垂直接触面": "normal", "沿斜面向上": "up-slope", "沿斜面向下": "down-slope",
    upslope: "up-slope", downslope: "down-slope", "up_slope": "up-slope", "down_slope": "down-slope", perpendicular: "normal" };

  function validateForces(raw) {
    let surface = null;
    if (raw.surface === "ground" || raw.surface === 0) surface = { angle: 0 };
    else if (isRecord(raw.surface)) {
      const angle = num(raw.surface.angle ?? 0, 80);
      const label = str(raw.surface.label, 12);
      if (angle !== null) surface = { angle, ...(label ? { label } : {}) };
    }
    const forces = list(raw.forces).slice(0, 8).map(item => {
      if (!isRecord(item)) return null;
      const label = str(item.label ?? item.name, 14);
      if (!label) return null;
      let dir = str(item.dir ?? item.direction, 16);
      dir = FORCE_ALIASES[dir] || dir.toLowerCase();
      const angle = num(item.angle, 3600);
      if (!FORCE_DIRECTIONS.has(dir) && angle === null) return null;
      const size = num(item.size, 10);
      return {
        label, ...(FORCE_DIRECTIONS.has(dir) ? { dir } : { angle }),
        ...(size !== null && size > 0 ? { size: Math.max(0.3, Math.min(3, size)) } : {}),
        ...(item.dashed === true ? { dashed: true } : {})
      };
    }).filter(Boolean);
    if (!forces.length) return null;
    const body = ["block", "ball", "point"].includes(raw.body) ? raw.body : "block";
    return { kind: "forces", body, ...(surface ? { surface } : {}), forces };
  }

  function validateFlow(raw) {
    const nodes = list(raw.nodes).slice(0, 10).map(node => str(isRecord(node) ? node.label ?? node.text : node, 30));
    if (nodes.length < 2 || nodes.some(node => !node)) return null;
    const resolve = resolver(nodes);
    const edges = list(raw.edges ?? raw.links).slice(0, 16).map(item => {
      const record = Array.isArray(item) ? { from: item[0], to: item[1], label: item[2] } : item;
      if (!isRecord(record)) return null;
      const from = resolve(record.from), to = resolve(record.to);
      if (from < 0 || to < 0 || from === to) return null;
      const label = str(record.label, 14);
      return { from, to, ...(label ? { label } : {}) };
    }).filter(Boolean);
    if (!edges.length) return null;
    return { kind: "flow", direction: raw.direction === "down" ? "down" : "right", nodes, edges };
  }

  function validateBars(raw) {
    const labels = list(raw.labels).slice(0, 12).map(label => str(label, 16));
    const values = list(raw.values).slice(0, 12).map(value => num(value));
    if (!labels.length || labels.length !== values.length || values.some(value => value === null) || labels.some(label => !label)) return null;
    return {
      kind: "bars", labels, values,
      ...(str(raw.xLabel, 16) ? { xLabel: str(raw.xLabel, 16) } : {}),
      ...(str(raw.yLabel, 16) ? { yLabel: str(raw.yLabel, 16) } : {}),
      ...(raw.histogram === true ? { histogram: true } : {})
    };
  }

  const VALIDATORS = {
    plot: validatePlot, function: validatePlot, graph: validatePlot, chart: validatePlot,
    geometry: validateGeometry, plane: validateGeometry,
    space: validateSpace, solid: validateSpace, "3d": validateSpace,
    numberline: validateNumberline, "number-line": validateNumberline, number_line: validateNumberline,
    forces: validateForces, force: validateForces,
    flow: validateFlow, tree: validateFlow,
    bars: validateBars, bar: validateBars, histogram: validateBars
  };
  const DEFAULT_TITLES = { plot: "函数图像", geometry: "几何示意图", space: "立体示意图", numberline: "数轴表示", forces: "受力示意图", flow: "过程示意图", bars: "数据统计图" };

  function validateFigure(raw) {
    if (!isRecord(raw)) return null;
    const kind = str(raw.kind ?? raw.type, 20).toLowerCase();
    const validator = VALIDATORS[kind];
    if (!validator) return null;
    let figure;
    try { figure = validator(kind === "histogram" ? { ...raw, histogram: true } : raw); }
    catch { return null; }
    if (!figure) return null;
    const note = str(raw.note ?? raw.caption ?? raw.description, 120);
    return {
      ...figure, step: stepIndex(raw.step ?? raw.afterStep), title: str(raw.title, 60) || DEFAULT_TITLES[figure.kind],
      ...(note ? { note } : {}), ...(raw.animate === false ? { animate: false } : {})
    };
  }

  function validateFigures(raw) {
    const items = Array.isArray(raw) ? raw : isRecord(raw) ? [raw] : [];
    return items.slice(0, MAX_FIGURES * 2).map(validateFigure).filter(Boolean).slice(0, MAX_FIGURES);
  }

  function validateTable(raw) {
    if (!isRecord(raw)) return null;
    const headers = list(raw.headers ?? raw.header ?? raw.columns).slice(0, 6).map(cell => str(cell, 40));
    const rows = list(raw.rows ?? raw.data).slice(0, 12)
      .map(row => Array.isArray(row) ? row : isRecord(row) ? Object.values(row) : null).filter(Boolean);
    const width = Math.min(6, Math.max(headers.length, ...rows.map(row => row.length), 0));
    if (!width || !rows.length) return null;
    const cells = rows.map(row => Array.from({ length: width }, (_, i) => str(row[i] ?? "", 120)));
    if (cells.every(row => row.every(cell => !cell))) return null;
    const title = str(raw.title ?? raw.caption, 40);
    return {
      step: stepIndex(raw.step ?? raw.afterStep), ...(title ? { title } : {}),
      headers: headers.length ? Array.from({ length: width }, (_, i) => headers[i] || "") : [], rows: cells
    };
  }

  function validateTables(raw) {
    const items = Array.isArray(raw) ? raw : isRecord(raw) ? [raw] : [];
    return items.slice(0, MAX_TABLES * 2).map(validateTable).filter(Boolean).slice(0, MAX_TABLES);
  }

  // The earlier single `diagram` field (function plot from points, plane points and polylines).
  function fromLegacy(diagram) {
    if (!isRecord(diagram)) return null;
    if (diagram.kind === "plot") {
      return validateFigure({ kind: "plot", title: diagram.title, xLabel: diagram.xLabel, yLabel: diagram.yLabel, step: 0,
        series: diagram.series, points: list(diagram.marks).map(([x, y, label]) => ({ x, y, label })) });
    }
    if (diagram.kind === "geometry") {
      return validateFigure({ kind: "geometry", title: diagram.title, points: diagram.points, lines: diagram.lines, step: 0 });
    }
    return null;
  }

  // Use only the two endpoints from TutorDiagram.fromQuestion's constant-acceleration model.
  function fromKnownMotion(diagram, step) {
    if (diagram?.kind !== "plot" || diagram.xLabel !== "t (s)" || diagram.yLabel !== "v (m/s)" || diagram.series.length !== 1) return null;
    const { points } = diagram.series[0];
    if (points.length !== 2 || points[0][0] !== 0 || points[1][0] <= 0) return null;
    const [, initialVelocity] = points[0];
    const [end, finalVelocity] = points[1];
    const acceleration = (finalVelocity - initialVelocity) / end;
    return validateFigure({
      kind: "plot", step, title: diagram.title, variable: "t", xLabel: diagram.xLabel, yLabel: diagram.yLabel,
      x: [0, end], functions: [{ expr: `(${initialVelocity})+(${acceleration})*t`, label: "速度 v" }],
      points: [...points.map(([x, y]) => ({ x, y, label: `(${formatNumber(x)}, ${formatNumber(y)})` })),
        ...diagram.marks.map(([x, y, label]) => ({ x, y, label }))],
      move: { function: 0, from: 0, to: end }
    });
  }

  // Plain text for history, copies and screen readers.
  function figureText(figure) {
    return figure ? `[图：${plainLabel(figure.title)}${figure.note ? "。" + plainLabel(figure.note) : ""}]` : "";
  }

  // ---------------------------------------------------------------- label text

  const LATEX_SYMBOLS = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", varepsilon: "ε",
    theta: "θ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", varphi: "φ",
    omega: "ω", Omega: "Ω", infty: "∞", cdot: "·", times: "×", pm: "±", le: "≤", leq: "≤", ge: "≥", geq: "≥",
    ne: "≠", neq: "≠", approx: "≈", circ: "°", perp: "⊥", parallel: "∥", angle: "∠", triangle: "△", in: "∈",
    cup: "∪", cap: "∩", to: "→", rightarrow: "→", sqrt: "√", prime: "′", ell: "ℓ" };

  function plainLabel(value) {
    let s = String(value ?? "").replace(/\\[()[\]]|\$/g, "");
    for (let guard = 0; guard < 8; guard += 1) {
      const next = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "$1/$2")
        .replace(/\\sqrt\{([^{}]*)\}/g, (_, inner) => "√" + (inner.length > 1 ? `(${inner})` : inner))
        .replace(/\\(?:mathrm|text|mathbf|boldsymbol|operatorname|mathit)\{([^{}]*)\}/g, "$1")
        .replace(/\\(?:vec|overrightarrow)\{([^{}]*)\}/g, "$1⃗");
      if (next === s) break;
      s = next;
    }
    return s.replace(/\\([A-Za-z]+)/g, (_, name) => LATEX_SYMBOLS[name] ?? name).replace(/\\[,;:! ]/g, " ");
  }

  // Runs of normal, subscript and superscript text: F_N, x_{1}, (0,1,0)^T, v_0^2.
  // Vector names (\vec{a}, \overrightarrow{AB}, a⃗) become runs drawn with an arrow above.
  function labelRuns(value) {
    const marked = String(value ?? "").replace(/\\(?:vec|overrightarrow)\{([^{}]*)\}/g, "\u0001$1\u0002")
      .replace(/([^\s\u0001\u0002])\u20d7/g, "\u0001$1\u0002");
    const s = plainLabel(marked), runs = [];
    let buffer = "", vector = false;
    const flush = () => { if (buffer) { runs.push({ text: buffer, shift: 0, ...(vector ? { vector: true } : {}) }); buffer = ""; } };
    for (let i = 0; i < s.length;) {
      const c = s[i];
      if (c === "\u0001" || c === "\u0002") { flush(); vector = c === "\u0001"; i += 1; continue; }
      if ((c === "_" || c === "^") && i + 1 < s.length) {
        let content;
        if (s[i + 1] === "{") {
          const end = s.indexOf("}", i + 2);
          if (end < 0) { buffer += c; i += 1; continue; }
          content = s.slice(i + 2, end);
          i = end + 1;
        } else {
          content = s[i + 1];
          i += 2;
        }
        flush();
        runs.push({ text: content.replace(/[{}]/g, ""), shift: c === "_" ? -1 : 1 });
        continue;
      }
      if (c !== "{" && c !== "}") buffer += c;
      i += 1;
    }
    flush();
    return runs;
  }

  function textWidth(value, size) {
    let width = 0;
    for (const run of labelRuns(value)) {
      for (const ch of run.text) {
        const factor = /[⺀-鿿豈-﫿＀-￯]/.test(ch) ? 1 : /[A-Z0-9mwMW%]/.test(ch) ? 0.64 : 0.52;
        width += factor * size * (run.shift ? 0.72 : 1);
      }
    }
    return width;
  }

  function formatNumber(value) {
    if (!Number.isFinite(value)) return "";
    const abs = Math.abs(value);
    const rounded = abs === 0 ? 0 : abs < 1 ? Number(value.toPrecision(3)) : Number(value.toFixed(abs >= 100 ? 0 : abs >= 10 ? 1 : 2));
    return String(rounded).replace("-", "−");
  }

  // ---------------------------------------------------------------- SVG canvas

  const round = value => Math.round(value * 10) / 10;
  let clipCounter = 0;

  function makeCanvas(doc, width, height) {
    const svg = doc.createElementNS(NS, "svg");
    const node = (tag, attrs = {}, parent = svg, content) => {
      const el = doc.createElementNS(NS, tag);
      for (const [key, value] of Object.entries(attrs)) {
        if (value !== undefined && value !== null && value !== false && value !== "") el.setAttribute(key, String(value));
      }
      if (content !== undefined) el.textContent = content;
      parent.append(el);
      return el;
    };
    const c = { doc, svg, node, width, height, boxes: [], obstacles: [], timeline: [] };
    c.defs = node("defs");
    const layer = name => node("g", { class: `fx-${name}` });
    c.layers = { back: layer("back"), main: layer("main"), aux: layer("aux"), vectors: layer("vectors"),
      points: layer("points"), labels: layer("labels"), overlay: layer("overlay") };
    c.resize = h => { c.height = h; svg.setAttribute("viewBox", `0 0 ${c.width} ${Math.round(h)}`); };
    c.resize(height);
    svg.setAttribute("class", "ai-figure-svg");
    svg.setAttribute("role", "img");
    // The page styles icon SVGs with a default stroke; figure elements set their own paint.
    svg.setAttribute("style", "fill:none;stroke:none;stroke-width:1");
    return c;
  }

  function animated(c, el, order, mode = "draw") {
    if (mode === "draw") {
      el.setAttribute("pathLength", "1");
      el.classList.add("fx-draw");
    } else el.classList.add("fx-fade");
    c.timeline.push([el, order]);
    return el;
  }

  function finishTimeline(c) {
    const orders = [...new Set(c.timeline.map(([, order]) => order))].sort((a, b) => a - b);
    const rank = new Map(orders.map((order, i) => [order, i]));
    const step = orders.length > 1 ? Math.min(0.17, 1.4 / (orders.length - 1)) : 0;
    for (const [el, order] of c.timeline) el.style.setProperty("--fx-delay", (rank.get(order) * step).toFixed(2) + "s");
  }

  // Grow (or, for free-standing drawings, shrink) the view box to the drawn content.
  function fitContent(c, shrink = false, margin = 10) {
    let minX = shrink ? Infinity : 0, minY = shrink ? Infinity : 0, maxX = shrink ? -Infinity : c.width, maxY = shrink ? -Infinity : c.height;
    const include = (x0, y0, x1, y1) => { minX = Math.min(minX, x0); minY = Math.min(minY, y0); maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1); };
    c.obstacles.forEach(([x, y]) => include(x - 6, y - 6, x + 6, y + 6));
    c.boxes.forEach(box => include(box.x, box.y, box.x + box.w, box.y + box.h));
    (c.extents || []).forEach(([x, y]) => include(x, y, x, y));
    if (!Number.isFinite(minX)) return;
    if (shrink) { minX -= margin; minY -= margin; maxX += margin; maxY += margin; }
    if (shrink || minX < 0 || minY < 0 || maxX > c.width || maxY > c.height) {
      c.svg.setAttribute("viewBox", `${round(minX)} ${round(minY)} ${round(maxX - minX)} ${round(maxY - minY)}`);
    }
  }

  function obstacleLine(c, x1, y1, x2, y2) {
    const steps = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 9));
    for (let i = 0; i <= steps; i += 1) c.obstacles.push([x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps]);
  }

  function drawLine(c, layer, x1, y1, x2, y2, { color = INK, width = 1.8, dashed = false, order = 0, obstacle = true } = {}) {
    const el = c.node("line", { x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2), stroke: color,
      "stroke-width": width, "stroke-linecap": "round", "stroke-dasharray": dashed ? "5 4" : null }, c.layers[layer]);
    animated(c, el, order, dashed ? "fade" : "draw");
    if (obstacle) obstacleLine(c, x1, y1, x2, y2);
    return el;
  }

  function drawPath(c, layer, points, { color = INK, width = 2, dashed = false, order = 0, closed = false, fill = "none", fillOpacity, obstacle = true } = {}) {
    if (points.length < 2) return null;
    const d = points.map(([x, y], i) => `${i ? "L" : "M"}${round(x)} ${round(y)}`).join("") + (closed ? "Z" : "");
    const el = c.node("path", { d, stroke: color, "stroke-width": width, fill, "fill-opacity": fillOpacity,
      "stroke-linejoin": "round", "stroke-linecap": "round", "stroke-dasharray": dashed ? "5 4" : null }, c.layers[layer]);
    animated(c, el, order, dashed || fill !== "none" ? "fade" : "draw");
    if (obstacle) {
      const stride = Math.max(1, Math.floor(points.length / 60));
      for (let i = 0; i < points.length; i += stride) c.obstacles.push(points[i]);
    }
    return el;
  }

  function drawArrowHead(c, layer, x, y, angle, color, order, size = 10) {
    const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux;
    const points = [[x, y], [x - ux * size + nx * size * 0.42, y - uy * size + ny * size * 0.42],
      [x - ux * size - nx * size * 0.42, y - uy * size - ny * size * 0.42]];
    const el = c.node("polygon", { points: points.map(([px, py]) => `${round(px)},${round(py)}`).join(" "), fill: color }, c.layers[layer]);
    return animated(c, el, order + 0.5, "fade");
  }

  function drawArrow(c, layer, x1, y1, x2, y2, { color = PALETTE[0], width = 2.4, order = 0, dashed = false, head = 11 } = {}) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < 2) return;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const trim = Math.min(head * 0.7, length * 0.4);
    drawLine(c, layer, x1, y1, x2 - Math.cos(angle) * trim, y2 - Math.sin(angle) * trim, { color, width, order, dashed });
    drawArrowHead(c, layer, x2, y2, angle, color, order, head);
  }

  function drawDot(c, x, y, { r = 3.4, color = INK, open = false, order = 0 } = {}) {
    const el = c.node("circle", { cx: round(x), cy: round(y), r, fill: open ? "#fff" : color, stroke: open ? color : "#fff",
      "stroke-width": open ? 1.8 : 1.2 }, c.layers.points);
    c.obstacles.push([x, y]);
    return animated(c, el, order, "fade");
  }

  function drawText(c, x, y, value, { anchor = "middle", color = INK, size = 15, weight = 500, order = 0, halo = true, layer = "labels" } = {}) {
    const el = c.node("text", { x: round(x), y: round(y + size * 0.35), "text-anchor": anchor, fill: color,
      "font-size": size, "font-weight": weight, class: "fx-label" }, c.layers[layer]);
    if (halo) {
      el.setAttribute("stroke", "#ffffff");
      el.setAttribute("stroke-width", "4");
      el.setAttribute("paint-order", "stroke");
      el.setAttribute("stroke-linejoin", "round");
    }
    let offset = 0;
    const runs = labelRuns(value);
    for (const run of runs) {
      const span = c.doc.createElementNS(NS, "tspan");
      const target = run.shift === -1 ? size * 0.3 : run.shift === 1 ? -size * 0.42 : 0;
      if (target !== offset) span.setAttribute("dy", round(target - offset));
      if (run.shift) span.setAttribute("font-size", round(size * 0.72));
      span.textContent = run.text;
      offset = target;
      el.append(span);
    }
    if (runs.some(run => run.vector)) {
      const total = runs.reduce((sum, run) => sum + runWidth(run, size), 0);
      let cursor = anchor === "start" ? x : anchor === "end" ? x - total : x - total / 2;
      for (const run of runs) {
        const width = runWidth(run, size);
        if (run.vector) {
          const ay = y - size * 0.78, ax1 = cursor + 1, ax2 = cursor + Math.max(width, size * 0.5) - 1;
          const arrow = c.node("path", { d: `M${round(ax1)} ${round(ay)}H${round(ax2)}M${round(ax2 - 3.2)} ${round(ay - 2.4)}L${round(ax2)} ${round(ay)}L${round(ax2 - 3.2)} ${round(ay + 2.4)}`,
            fill: "none", stroke: color, "stroke-width": 1.3, "stroke-linecap": "round", "stroke-linejoin": "round" }, c.layers[layer]);
          animated(c, arrow, order, "fade");
        }
        cursor += width;
      }
    }
    return animated(c, el, order, "fade");
  }

  function runWidth(run, size) {
    let width = 0;
    for (const ch of run.text) {
      const factor = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch) ? 1 : /[A-Z0-9mwMW%]/.test(ch) ? 0.64 : 0.52;
      width += factor * size * (run.shift ? 0.72 : 1);
    }
    return width;
  }

  function labelBox(x, y, value, size, anchor) {
    const width = textWidth(value, size);
    const left = anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;
    return { x: left - 2, y: y - size * 0.62, w: width + 4, h: size * 1.24 };
  }

  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  // Try candidate offsets around an anchor; keep labels apart from each other and off the lines.
  function placeLabel(c, x, y, value, candidates, options = {}) {
    return placeLabelAt(c, candidates.map(([dx, dy, anchor]) => [x + dx, y + dy, anchor]), value, options);
  }

  function placeLabelAt(c, candidates, value, options = {}) {
    if (!value || !candidates.length) return null;
    const size = options.size || 15;
    let best = null;
    candidates.forEach(([lx, ly, anchor], i) => {
      const box = labelBox(lx, ly, value, size, anchor);
      let score = i * 0.05;
      if (box.x < 1 || box.y < 1 || box.x + box.w > c.width - 1 || box.y + box.h > c.height - 1) score += 40;
      for (const other of c.boxes) if (overlaps(box, other)) score += 25;
      for (const [ox, oy] of c.obstacles) if (ox > box.x && ox < box.x + box.w && oy > box.y && oy < box.y + box.h) score += 2.5;
      if (!best || score < best.score) best = { lx, ly, anchor, box, score };
    });
    c.boxes.push(best.box);
    return drawText(c, best.lx, best.ly, value, { ...options, anchor: best.anchor });
  }

  function aroundCandidates(preferred, distance = 13) {
    const out = [];
    for (let i = 0; i < 8; i += 1) {
      const angle = preferred + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 4;
      const dx = Math.cos(angle) * distance, dy = Math.sin(angle) * distance;
      out.push([dx, dy, dx > 4 ? "start" : dx < -4 ? "end" : "middle"]);
    }
    return out;
  }

  function niceTicks(lo, hi, maximum = 7) {
    const span = hi - lo;
    if (!(span > 0)) return [lo];
    const raw = span / maximum, power = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= raw) || 10 * power;
    const ticks = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9 && ticks.length < 16; v += step) ticks.push(Number(v.toFixed(10)));
    return ticks;
  }

  function piTicks(lo, hi) {
    const span = hi - lo;
    const unit = span > 4 * Math.PI ? Math.PI : Math.PI / 2;
    const ticks = [];
    for (let k = Math.ceil(lo / unit); k * unit <= hi + 1e-9 && ticks.length < 14; k += 1) {
      const halves = unit === Math.PI ? 2 * k : k;
      if (!halves) continue;
      const whole = halves % 2 === 0, n = whole ? halves / 2 : halves;
      const sign = n < 0 ? "−" : "", m = Math.abs(n);
      const label = whole ? `${sign}${m === 1 ? "" : m}π` : `${sign}${m === 1 ? "" : m}π/2`;
      ticks.push([k * unit, label]);
    }
    return ticks;
  }

  function robustRange(values, include = []) {
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!sorted.length && !include.length) return [-1, 1];
    let lo, hi;
    if (sorted.length) {
      const q = p => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))];
      lo = q(0.03); hi = q(0.97);
      const spread = hi - lo || 1;
      if (sorted[0] >= lo - spread * 0.8) lo = sorted[0];
      if (sorted[sorted.length - 1] <= hi + spread * 0.8) hi = sorted[sorted.length - 1];
    } else { lo = include[0]; hi = include[0]; }
    for (const v of include) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (lo > 0 && lo <= (hi - lo) * 0.7) lo = 0;
    if (hi < 0 && -hi <= (hi - lo) * 0.7) hi = 0;
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.1;
    return [lo - pad, hi + pad];
  }

  function axisName(label) {
    const match = /^\s*([^/（(]+?)\s*(?:\/\s*\(?([^)）]*)\)?|[（(]\s*([^)）]*)\s*[)）])\s*$/.exec(label || "");
    if (!match) return { name: (label || "").trim(), unit: "" };
    return { name: match[1].trim(), unit: (match[2] || match[3] || "").trim() };
  }

  // ---------------------------------------------------------------- renderers

  function renderPlot(fig, c) {
    const variable = fig.variable || "x";
    const curves = fig.functions.map(spec => compileCurve(spec, variable)).filter(Boolean);
    let window = fig.x || plotWindow(fig.functions, fig.series, fig.points, variable);
    const sampled = curves.map(curve => sampleCurve(curve, window));
    const xs = [], ys = [];
    sampled.forEach((runs, i) => runs.forEach(run => run.forEach(([x, y]) => {
      if (curves[i].parametric) xs.push(x);
      ys.push(y);
    })));
    fig.series.forEach(item => item.points.forEach(([x, y]) => { xs.push(x); ys.push(y); }));
    fig.points.forEach(point => { xs.push(point.x); ys.push(point.y); });
    if (!fig.x && curves.length && curves.every(curve => curve.parametric) && xs.length) {
      const lo = Math.min(...xs), hi = Math.max(...xs), pad = (hi - lo || 1) * 0.12;
      window = [lo - pad, hi + pad];
    }
    let [y0, y1] = fig.y || robustRange(ys, [...fig.points.map(point => point.y), ...fig.hlines.map(line => line.y)]);
    let [x0, x1] = window;
    const height = 290;
    c.resize(height);
    const box = { left: 46, right: c.width - 24, top: 22, bottom: height - 36 };
    if (fig.equal) {
      const sx = (box.right - box.left) / (x1 - x0), sy = (box.bottom - box.top) / (y1 - y0);
      if (sx > sy) { const extra = ((box.right - box.left) / sy - (x1 - x0)) / 2; x0 -= extra; x1 += extra; }
      else { const extra = ((box.bottom - box.top) / sx - (y1 - y0)) / 2; y0 -= extra; y1 += extra; }
    }
    const X = x => box.left + (x - x0) / (x1 - x0) * (box.right - box.left);
    const Y = y => box.bottom - (y - y0) / (y1 - y0) * (box.bottom - box.top);
    const clipId = `ai-fx-clip-${++clipCounter}`;
    const clip = c.node("clipPath", { id: clipId }, c.defs);
    c.node("rect", { x: box.left - 2, y: box.top - 4, width: box.right - box.left + 4, height: box.bottom - box.top + 8 }, clip);

    // axes through the origin when it is in view, otherwise along the plot edge
    const axisY = Math.max(box.top, Math.min(box.bottom, Y(0)));
    const axisX = Math.max(box.left, Math.min(box.right, X(0)));
    drawLine(c, "back", box.left - 8, axisY, box.right + 10, axisY, { color: AXIS, width: 1.2, order: 0, obstacle: false });
    drawArrowHead(c, "back", box.right + 14, axisY, 0, AXIS, 0, 8);
    drawLine(c, "back", axisX, box.bottom + 8, axisX, box.top - 8, { color: AXIS, width: 1.2, order: 0, obstacle: false });
    drawArrowHead(c, "back", axisX, box.top - 12, -Math.PI / 2, AXIS, 0, 8);
    const trig = fig.functions.some(curve => /sin|cos|tan/.test(curve.expr || "")) && x1 - x0 >= Math.PI;
    const xTicks = trig ? piTicks(x0, x1) : niceTicks(x0, x1).filter(v => Math.abs(v) > 1e-9).map(v => [v, formatNumber(v)]);
    for (const [v, text] of xTicks) {
      if (X(v) < box.left + 4 || X(v) > box.right - 4) continue;
      drawLine(c, "back", X(v), axisY, X(v), axisY + 4, { color: AXIS, width: 1, order: 0, obstacle: false });
      drawText(c, X(v), axisY + 15, text, { size: 12, color: MUTED, weight: 400, order: 0 });
      c.boxes.push(labelBox(X(v), axisY + 15, text, 12, "middle"));
    }
    for (const v of niceTicks(y0, y1, 6).filter(v => Math.abs(v) > 1e-9)) {
      if (Y(v) < box.top + 4 || Y(v) > box.bottom - 4) continue;
      drawLine(c, "back", axisX - 4, Y(v), axisX, Y(v), { color: AXIS, width: 1, order: 0, obstacle: false });
      drawText(c, axisX - 7, Y(v), formatNumber(v), { size: 12, color: MUTED, weight: 400, anchor: "end", order: 0 });
      c.boxes.push(labelBox(axisX - 7, Y(v), formatNumber(v), 12, "end"));
    }
    if (Math.abs(axisX - X(0)) < 1 && Math.abs(axisY - Y(0)) < 1) drawText(c, axisX - 9, axisY + 13, "O", { size: 13, color: MUTED, weight: 400, order: 0 });
    drawText(c, box.right + 12, axisY + 17, fig.xLabel, { size: 13, color: MUTED, anchor: "end", order: 0 });
    drawText(c, axisX + 8, box.top - 10, fig.yLabel, { size: 13, color: MUTED, anchor: "start", order: 0 });

    const clipped = el => { if (el) el.setAttribute("clip-path", `url(#${clipId})`); return el; };
    // Clipped curves may run far past the plot (asymptotes, steep growth); only their visible part
    // may steer label placement and the view box, or the drawing shrinks to a sliver.
    const inView = ([px, py]) => px >= box.left - 2 && px <= box.right + 2 && py >= box.top - 4 && py <= box.bottom + 4;
    const clippedPath = (points, options) => {
      const el = clipped(drawPath(c, "main", points, { ...options, obstacle: false }));
      const inside = el ? points.filter(inView) : [];
      const stride = Math.max(1, Math.floor(inside.length / 60));
      for (let i = 0; i < inside.length; i += stride) c.obstacles.push(inside[i]);
      return el;
    };
    const span = y1 - y0;
    const visibleRuns = runs => runs.flatMap(run => {
      const pieces = [];
      let piece = [];
      run.forEach((point, i) => {
        const previous = run[i - 1];
        if (previous && Math.abs(point[1] - previous[1]) > span * 1.5) { if (piece.length > 1) pieces.push(piece); piece = []; }
        if (Math.abs(point[1] - (y0 + y1) / 2) > span * 40) { if (piece.length > 1) pieces.push(piece); piece = []; return; }
        piece.push(point);
      });
      if (piece.length > 1) pieces.push(piece);
      return pieces;
    });

    if (fig.shade) {
      const { from, to } = fig.shade;
      const upper = curves[fig.shade.between ? fig.shade.between[0] : fig.shade.function];
      const lower = fig.shade.between ? curves[fig.shade.between[1]] : null;
      if (upper && !upper.parametric && (!lower || !lower.parametric)) {
        const top = [], bottom = [];
        for (let i = 0; i <= 120; i += 1) {
          const x = from + (to - from) * i / 120, a = upper.f(x), b = lower ? lower.f(x) : 0;
          if (Number.isFinite(a) && Number.isFinite(b)) { top.push([X(x), Y(a)]); bottom.push([X(x), Y(b)]); }
        }
        if (top.length > 2) clipped(drawPath(c, "back", [...top, ...bottom.reverse()], { color: "none", width: 0,
          fill: PALETTE[fig.shade.between ? 0 : fig.shade.function % PALETTE.length], fillOpacity: 0.14, closed: true, order: 1, obstacle: false }));
      }
    }

    const labelled = [];
    curves.forEach((curve, i) => {
      const color = PALETTE[i % PALETTE.length];
      const pieces = visibleRuns(sampled[i]).map(run => run.map(([x, y]) => [X(x), Y(y)]));
      pieces.forEach(piece => clippedPath(piece, { color, width: 2.4, dashed: curve.dashed, order: 2 + i }));
      if (curve.label) labelled.push({ pieces, label: curve.label, color, order: 2 + i });
    });
    // Curve names go where they collide least: try several points along each curve.
    labelled.forEach(({ pieces, label, color, order }) => {
      const inside = pieces.flat().filter(([px, py]) => px > box.left + 10 && px < box.right - 10 && py > box.top + 8 && py < box.bottom - 8);
      const candidates = [];
      for (const fraction of [0.84, 0.7, 0.93, 0.56, 0.4, 0.25, 0.12]) {
        const point = inside[Math.floor((inside.length - 1) * fraction)];
        if (!point) continue;
        for (const [dx, dy, anchor] of [[0, -16, "middle"], [10, -12, "start"], [-10, -12, "end"], [0, 18, "middle"], [10, 14, "start"], [-10, 14, "end"]]) {
          candidates.push([point[0] + dx, point[1] + dy, anchor]);
        }
      }
      placeLabelAt(c, candidates, label, { color, size: 14, order });
    });
    fig.series.forEach((item, i) => {
      const color = PALETTE[(curves.length + i) % PALETTE.length];
      const points = item.points.map(([x, y]) => [X(x), Y(y)]);
      clippedPath(points, { color, width: 2.2, dashed: item.dashed, order: 2 + curves.length + i });
      const shown = points.filter(inView);
      if (points.length <= 24) shown.forEach(([px, py]) => drawDot(c, px, py, { r: 2.6, color, order: 3 + curves.length + i }));
      if (item.label && shown.length) {
        const end = shown.at(-1);
        placeLabel(c, end[0], end[1], item.label, [[-6, -14, "end"], [6, -14, "start"], [-6, 16, "end"]], { color, size: 14, order: 3 + i });
      }
    });
    const refOrder = 3 + curves.length + fig.series.length;
    fig.vlines.forEach(line => {
      if (X(line.x) < box.left || X(line.x) > box.right) return;
      drawLine(c, "aux", X(line.x), box.bottom, X(line.x), box.top, { color: AUX, width: 1.3, dashed: true, order: refOrder });
      if (line.label) placeLabel(c, X(line.x), box.top, line.label, [[6, 6, "start"], [-6, 6, "end"]], { size: 13, color: MUTED, order: refOrder });
    });
    fig.hlines.forEach(line => {
      if (Y(line.y) < box.top || Y(line.y) > box.bottom) return;
      drawLine(c, "aux", box.left, Y(line.y), box.right, Y(line.y), { color: AUX, width: 1.3, dashed: true, order: refOrder });
      if (line.label) placeLabel(c, box.right, Y(line.y), line.label, [[-4, -11, "end"], [-4, 12, "end"]], { size: 13, color: MUTED, order: refOrder });
    });
    fig.points.forEach(point => {
      const px = X(point.x), py = Y(point.y);
      if (px < box.left - 2 || px > box.right + 2 || py < box.top - 2 || py > box.bottom + 2) return;
      drawDot(c, px, py, { r: 4, color: "#b4532a", open: point.open, order: refOrder + 1 });
      if (point.label) placeLabel(c, px, py, point.label, aroundCandidates(-Math.PI / 4, 15), { size: 14, order: refOrder + 1 });
    });

    if (!fig.move) return null;
    const curve = curves[fig.move.function];
    if (!curve || curve.parametric) return null;
    const color = PALETTE[fig.move.function % PALETTE.length];
    const group = c.node("g", { class: "fx-mover" }, c.layers.overlay);
    const vGuide = c.node("line", { stroke: color, "stroke-width": 1.2, "stroke-dasharray": "3 3", opacity: 0.8 }, group);
    const hGuide = c.node("line", { stroke: color, "stroke-width": 1.2, "stroke-dasharray": "3 3", opacity: 0.8 }, group);
    const marker = c.node("circle", { r: 6, fill: color, stroke: "#fff", "stroke-width": 2 }, group);
    const tag = fig.move.label ? c.node("text", { "font-size": 14, "font-weight": 600, fill: color, stroke: "#fff",
      "stroke-width": 4, "paint-order": "stroke", "text-anchor": "start" }, group, plainLabel(fig.move.label)) : null;
    const xAxis = axisName(fig.xLabel), yAxis = axisName(fig.yLabel);
    const describe = (x, y) => `${xAxis.name || variable} = ${formatNumber(x)}${xAxis.unit ? " " + xAxis.unit : ""}，${yAxis.name || "y"} = ${formatNumber(y)}${yAxis.unit ? " " + yAxis.unit : ""}`;
    return {
      from: fig.move.from, to: fig.move.to,
      set(x) {
        const y = curve.f(x);
        const visible = Number.isFinite(y) && y >= y0 && y <= y1;
        group.setAttribute("opacity", visible ? "1" : "0");
        if (!visible) return Number.isFinite(y) ? describe(x, y) : "";
        const px = round(X(x)), py = round(Y(y));
        for (const [line, attrs] of [[vGuide, { x1: px, y1: py, x2: px, y2: round(axisY) }], [hGuide, { x1: px, y1: py, x2: round(axisX), y2: py }]]) {
          for (const [key, value] of Object.entries(attrs)) line.setAttribute(key, String(value));
        }
        marker.setAttribute("cx", px);
        marker.setAttribute("cy", py);
        if (tag) { tag.setAttribute("x", px + 9); tag.setAttribute("y", py - 9); }
        return describe(x, y);
      },
      fromPointer(svgX) {
        const x = x0 + (svgX - box.left) / (box.right - box.left) * (x1 - x0);
        return Math.max(fig.move.from, Math.min(fig.move.to, x));
      }
    };
  }

  function fitPoints(points, width, margin, minHeight, maxHeight) {
    const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
    let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    if (maxX - minX < 1e-9) { minX -= 1; maxX += 1; }
    if (maxY - minY < 1e-9) { minY -= 1; maxY += 1; }
    const innerWidth = width - margin * 2;
    const natural = innerWidth * (maxY - minY) / (maxX - minX) + margin * 2;
    const height = Math.max(minHeight, Math.min(maxHeight, natural));
    const scale = Math.min(innerWidth / (maxX - minX), (height - margin * 2) / (maxY - minY));
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    return { height, scale, X: x => width / 2 + (x - cx) * scale, Y: y => height / 2 - (y - cy) * scale };
  }

  function centroid(points) {
    const n = points.length || 1;
    return [points.reduce((sum, [x]) => sum + x, 0) / n, points.reduce((sum, [, y]) => sum + y, 0) / n];
  }

  function renderGeometry(fig, c) {
    const pts = fig.points.map(([, x, y]) => [x, y]);
    const extents = pts.slice();
    fig.circles.forEach(circle => {
      const [cx, cy] = pts[circle.center];
      const r = circle.through !== undefined ? Math.hypot(pts[circle.through][0] - cx, pts[circle.through][1] - cy) : circle.radius;
      extents.push([cx - r, cy - r], [cx + r, cy + r]);
    });
    let window = [-5, 5];
    if (pts.length) {
      const xs = pts.map(([x]) => x), lo = Math.min(...xs), hi = Math.max(...xs), pad = Math.max(1, (hi - lo) * 0.25);
      window = [lo - pad, hi + pad];
    }
    const curves = fig.curves.map(spec => compileCurve(spec, "x")).filter(Boolean);
    const curveRuns = curves.map(curve => sampleCurve(curve, window, 240));
    if (pts.length) {
      const ys = pts.map(([, y]) => y), lo = Math.min(...ys), hi = Math.max(...ys), pad = Math.max(1, (hi - lo) * 0.6);
      curveRuns.forEach(runs => runs.forEach(run => run.forEach(([x, y]) => { if (y > lo - pad && y < hi + pad) extents.push([x, y]); })));
    } else curveRuns.forEach(runs => runs.forEach(run => extents.push(...run)));
    if (fig.axes) extents.push([0, 0]);
    const fit = fitPoints(extents, c.width, 34, 190, 330);
    c.resize(fit.height);
    const P = i => [fit.X(pts[i][0]), fit.Y(pts[i][1])];
    if (fig.axes) {
      const [ox, oy] = [fit.X(0), fit.Y(0)];
      drawLine(c, "back", 12, oy, c.width - 16, oy, { color: AXIS, width: 1.2, order: 0, obstacle: false });
      drawArrowHead(c, "back", c.width - 10, oy, 0, AXIS, 0, 8);
      drawLine(c, "back", ox, fit.height - 10, ox, 14, { color: AXIS, width: 1.2, order: 0, obstacle: false });
      drawArrowHead(c, "back", ox, 8, -Math.PI / 2, AXIS, 0, 8);
      drawText(c, c.width - 14, oy + 15, "x", { size: 13, color: MUTED, order: 0 });
      drawText(c, ox + 10, 12, "y", { size: 13, color: MUTED, order: 0, anchor: "start" });
      drawText(c, ox - 9, oy + 13, "O", { size: 13, color: MUTED, weight: 400, order: 0 });
    }
    fig.polygons.forEach((poly, i) => drawPath(c, "back", poly.map(P), { color: INK, width: 1.9, closed: true, order: 1 + i,
      fill: i === 0 ? "#f3f6fa" : PALETTE[i % PALETTE.length], fillOpacity: i === 0 ? 1 : 0.08 }));
    fig.polygons.forEach((poly, i) => drawPath(c, "main", poly.map(P), { color: INK, width: 1.9, closed: true, order: 1 + i }));
    fig.lines.forEach(line => drawPath(c, "main", line.map(P), { color: INK, width: 1.9, order: 2 }));
    curveRuns.forEach((runs, i) => runs.forEach(run => drawPath(c, "main", run.map(([x, y]) => [fit.X(x), fit.Y(y)]),
      { color: PALETTE[(i + 1) % PALETTE.length], width: 2.2, dashed: curves[i].dashed, order: 3 + i })));
    fig.circles.forEach(circle => {
      const [cx, cy] = P(circle.center);
      const r = circle.through !== undefined ? Math.hypot(P(circle.through)[0] - cx, P(circle.through)[1] - cy) : circle.radius * fit.scale;
      const el = c.node("circle", { cx: round(cx), cy: round(cy), r: round(r), fill: "none", stroke: INK, "stroke-width": 1.8 }, c.layers.main);
      animated(c, el, 3, "draw");
      for (let k = 0; k < 24; k += 1) c.obstacles.push([cx + r * Math.cos(k * Math.PI / 12), cy + r * Math.sin(k * Math.PI / 12)]);
    });
    const [gx, gy] = centroid(pts.map((_, i) => P(i)));
    fig.segments.forEach(seg => {
      const [x1, y1] = P(seg.from), [x2, y2] = P(seg.to);
      const dashed = seg.style === "dashed";
      drawLine(c, dashed ? "aux" : "main", x1, y1, x2, y2, { color: dashed ? AUX : INK, width: seg.style === "bold" ? 2.6 : dashed ? 1.5 : 1.8,
        dashed, order: dashed ? 5 : 4 });
      if (seg.label) {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, length = Math.hypot(x2 - x1, y2 - y1) || 1;
        let nx = -(y2 - y1) / length, ny = (x2 - x1) / length;
        if ((mx - gx) * nx + (my - gy) * ny < 0) { nx = -nx; ny = -ny; }
        placeLabel(c, mx, my, seg.label, [[nx * 13, ny * 13, Math.abs(nx) < 0.3 ? "middle" : nx > 0 ? "start" : "end"],
          [-nx * 13, -ny * 13, Math.abs(nx) < 0.3 ? "middle" : nx > 0 ? "end" : "start"]], { size: 13, color: MUTED, order: 5 });
      }
    });
    fig.arrows.forEach((arrow, i) => {
      const [x1, y1] = P(arrow.from), [x2, y2] = P(arrow.to), color = PALETTE[i % PALETTE.length];
      drawArrow(c, "vectors", x1, y1, x2, y2, { color, width: 2.6, order: 6 + i });
      if (arrow.label) {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        placeLabel(c, x2, y2, arrow.label, aroundCandidates(angle, 15), { color, size: 15, weight: 600, order: 6 + i });
      }
    });
    const radiusAt = new Map();
    fig.angles.forEach(angle => {
      const [vx, vy] = P(angle.at), [ax, ay] = P(angle.from), [bx, by] = P(angle.to);
      let a1 = Math.atan2(ay - vy, ax - vx), a2 = Math.atan2(by - vy, bx - vx);
      let delta = a2 - a1;
      while (delta <= -Math.PI) delta += 2 * Math.PI;
      while (delta > Math.PI) delta -= 2 * Math.PI;
      const r = radiusAt.get(angle.at) || 19;
      radiusAt.set(angle.at, r + 8);
      const mid = a1 + delta / 2;
      if (angle.right) {
        const s = 10, u1 = [Math.cos(a1), Math.sin(a1)], u2 = [Math.cos(a2), Math.sin(a2)];
        drawPath(c, "aux", [[vx + u1[0] * s, vy + u1[1] * s], [vx + (u1[0] + u2[0]) * s, vy + (u1[1] + u2[1]) * s], [vx + u2[0] * s, vy + u2[1] * s]],
          { color: MUTED, width: 1.3, order: 7 });
      } else {
        const sx = vx + r * Math.cos(a1), sy = vy + r * Math.sin(a1), ex = vx + r * Math.cos(a1 + delta), ey = vy + r * Math.sin(a1 + delta);
        const el = c.node("path", { d: `M${round(sx)} ${round(sy)}A${r} ${r} 0 0 ${delta > 0 ? 1 : 0} ${round(ex)} ${round(ey)}`,
          fill: "none", stroke: MUTED, "stroke-width": 1.4 }, c.layers.aux);
        animated(c, el, 7, "draw");
      }
      if (angle.label) placeLabel(c, vx, vy, angle.label, [[Math.cos(mid) * (r + 12), Math.sin(mid) * (r + 12), "middle"],
        [Math.cos(mid) * (r + 20), Math.sin(mid) * (r + 20), "middle"]], { size: 14, color: "#475569", order: 7 });
    });
    fig.points.forEach(([name], i) => {
      const [x, y] = P(i);
      drawDot(c, x, y, { r: 3.1, order: 8 });
      if (name) {
        const away = Math.hypot(x - gx, y - gy) > 1 ? Math.atan2(y - gy, x - gx) : -Math.PI * 0.75;
        placeLabel(c, x, y, name, aroundCandidates(away, 14), { size: 15, order: 8 });
      }
    });
    return null;
  }

  // Oblique (斜二测) by default: x right, y receding up-right at 45° and half length, z up.
  function projector(kind) {
    // Cylinders, cones and spheres keep their circles as level ellipses, as textbooks draw them.
    if (kind === "flat") return { project: ([x, y, z]) => [x, z + 0.32 * y], view: [0, 1, -0.32] };
    if (kind === "iso") {
      const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
      return { project: ([x, y, z]) => [(x - y) * c30, z - (x + y) * s30], view: [-1, -1, -1] };
    }
    const k = 0.5, c45 = Math.SQRT1_2;
    return { project: ([x, y, z]) => [x + k * y * c45, z + k * y * c45], view: [-k * c45, 1, -k * c45] };
  }

  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function renderSpace(fig, c) {
    const solid = fig.solid || null;
    const points = spacePoints(solid, fig.points);
    const coords = points.map(([, x, y, z]) => [x, y, z]);
    const curved = solid && ["cylinder", "cone", "sphere"].includes(solid.type);
    const { project, view } = projector(fig.projection || (curved ? "flat" : "oblique"));
    const model = solid ? solidModel(solid) : { faces: [] };
    const solidFaces = model.faces.map(face => ({ points: face, solid: true }));
    const allFaces = [...solidFaces, ...fig.faces.map(face => ({ ...face, solid: false }))];
    const ring = (radius, z, n = 72) => Array.from({ length: n + 1 }, (_, i) => {
      const a = 2 * Math.PI * i / n;
      return [radius * Math.cos(a), radius * Math.sin(a), z];
    });
    const extents3 = coords.slice();
    if (curved) {
      extents3.push(...ring(solid.radius, 0));
      if (solid.type === "cylinder") extents3.push(...ring(solid.radius, solid.height));
      if (solid.type === "sphere") extents3.push([0, 0, solid.radius], [0, 0, -solid.radius], [solid.radius, 0, 0], [-solid.radius, 0, 0]);
    }
    let axisLength = 0;
    if (fig.axes) {
      axisLength = Math.max(1, ...coords.map(p => Math.max(...p.map(Math.abs)))) * 1.3;
      extents3.push([0, 0, 0], [axisLength, 0, 0], [0, axisLength, 0], [0, 0, axisLength], [-axisLength * 0.35, 0, 0], [0, 0, -axisLength * 0.25]);
    }
    const flat = extents3.map(project);
    const fit = fitPoints(flat, c.width, 36, 220, 340);
    c.resize(fit.height);
    const S = p => { const [px, py] = project(p); return [fit.X(px), fit.Y(py)]; };
    const P = i => S(coords[i]);

    if (fig.axes) {
      const labels = fig.axes;
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach((unit, i) => {
        const neg = S(unit.map(v => -v * axisLength * (i === 1 ? 0.25 : 0.35)));
        const pos = S(unit.map(v => v * axisLength));
        drawLine(c, "back", neg[0], neg[1], pos[0], pos[1], { color: AXIS, width: 1.3, dashed: true, order: 0 });
        drawArrowHead(c, "back", pos[0], pos[1], Math.atan2(pos[1] - neg[1], pos[0] - neg[0]), AXIS, 0, 8);
        placeLabel(c, pos[0], pos[1], labels[i], aroundCandidates(Math.atan2(pos[1] - neg[1], pos[0] - neg[0]), 13), { size: 14, color: MUTED, order: 0 });
      });
    }

    // Face visibility for closed convex solids; open planes are drawn filled and never hide edges.
    const center3 = coords.length ? coords.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map(v => v / coords.length) : [0, 0, 0];
    const faceInfo = allFaces.map(face => {
      const vertices = face.points.map(i => coords[i]);
      let normal = [0, 0, 0];
      for (let i = 0; i < vertices.length; i += 1) {
        const a = vertices[i], b = vertices[(i + 1) % vertices.length];
        normal = [normal[0] + (a[1] - b[1]) * (a[2] + b[2]), normal[1] + (a[2] - b[2]) * (a[0] + b[0]), normal[2] + (a[0] - b[0]) * (a[1] + b[1])];
      }
      const middle = vertices.reduce((s, p) => [s[0] + p[0], s[1] + p[1], s[2] + p[2]], [0, 0, 0]).map(v => v / vertices.length);
      if (dot3(normal, sub3(middle, center3)) < 0) normal = normal.map(v => -v);
      return { ...face, normal, middle, visible: dot3(normal, view) < 0 };
    });
    const closedFaces = faceInfo.filter(face => face.solid || !face.label);
    const edgeFaces = new Map();
    const edgeKey = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`;
    closedFaces.forEach((face, f) => face.points.forEach((a, i) => {
      const b = face.points[(i + 1) % face.points.length], key = edgeKey(a, b);
      if (!edgeFaces.has(key)) edgeFaces.set(key, []);
      edgeFaces.get(key).push(f);
    }));
    const closed = closedFaces.length >= 4 && [...edgeFaces.values()].every(faces => faces.length === 2);
    const scale = Math.max(1e-6, ...coords.map(p => Math.hypot(...sub3(p, center3))));
    const onFace = (a, b) => closedFaces.find(face => {
      const n = face.normal, length = Math.hypot(...n) || 1;
      return [a, b].every(i => Math.abs(dot3(n, sub3(coords[i], face.middle))) / length < scale * 1e-3);
    });

    faceInfo.filter(face => !face.solid && (face.label || !closed)).forEach((face, i) => {
      const outline = face.points.map(P);
      drawPath(c, "back", outline, { color: "#c5cdd8", width: 1.2, closed: true, fill: "#eef1f5", fillOpacity: 0.9, order: 1 + i, obstacle: false });
      if (face.label) {
        const xs = outline.map(([x]) => x), ys = outline.map(([, y]) => y);
        placeLabel(c, Math.min(...xs) + 6, Math.max(...ys) + 4, face.label, [[0, 14, "start"], [0, -10, "start"], [40, 18, "start"]], { size: 13, color: INK, order: 1 + i });
      }
    });

    const drawnEdges = new Set();
    const drawEdge = (a, b, hidden, order, style) => {
      const key = edgeKey(a, b);
      if (drawnEdges.has(key)) return;
      drawnEdges.add(key);
      const [x1, y1] = P(a), [x2, y2] = P(b);
      const dashed = style === "dashed" || (style !== "solid" && hidden);
      drawLine(c, dashed ? "aux" : "main", x1, y1, x2, y2, { color: dashed ? AUX : INK, width: dashed ? 1.4 : style === "bold" ? 2.6 : 1.9, dashed, order });
    };
    for (const [key, faces] of edgeFaces) {
      const [a, b] = key.split("-").map(Number);
      const hidden = closed ? faces.every(f => !closedFaces[f].visible) : false;
      drawEdge(a, b, hidden, hidden ? 3 : 2);
    }
    fig.edges.forEach(edge => {
      let hidden = false;
      if (closed) {
        const face = onFace(edge.from, edge.to);
        hidden = face ? !face.visible : true;
      }
      drawEdge(edge.from, edge.to, hidden, 4, edge.style);
    });

    if (curved) {
      const r = solid.radius;
      const sideVisible = a => dot3([Math.cos(a), Math.sin(a), solid.type === "cone" ? r / solid.height : 0], view) < 0;
      const rimPieces = (z, visibleAt) => {
        const pieces = [];
        let current = null;
        for (let i = 0; i <= 144; i += 1) {
          const a = 2 * Math.PI * i / 144, visible = visibleAt(a), point = S([r * Math.cos(a), r * Math.sin(a), z]);
          if (!current || current.visible !== visible) {
            if (current) current.points.push(point);
            current = { visible, points: [point] };
            pieces.push(current);
          } else current.points.push(point);
        }
        return pieces;
      };
      if (solid.type === "sphere") {
        const [ox, oy] = S([0, 0, 0]), radius = r * fit.scale;
        const outline = c.node("circle", { cx: round(ox), cy: round(oy), r: round(radius), fill: "none", stroke: INK, "stroke-width": 1.9 }, c.layers.main);
        animated(c, outline, 2, "draw");
        rimPieces(0, a => Math.sin(a) < 0).forEach(piece => drawPath(c, piece.visible ? "main" : "aux", piece.points,
          { color: piece.visible ? INK : AUX, width: piece.visible ? 1.6 : 1.3, dashed: !piece.visible, order: piece.visible ? 3 : 4 }));
      } else {
        const bottom = rimPieces(0, sideVisible);
        bottom.forEach(piece => drawPath(c, piece.visible ? "main" : "aux", piece.points,
          { color: piece.visible ? INK : AUX, width: piece.visible ? 1.9 : 1.4, dashed: !piece.visible, order: piece.visible ? 2 : 3 }));
        const flips = [];
        for (let i = 0; i < 720; i += 1) {
          const a = 2 * Math.PI * i / 720, b = 2 * Math.PI * (i + 1) / 720;
          if (sideVisible(a) !== sideVisible(b)) flips.push((a + b) / 2);
        }
        if (solid.type === "cylinder") {
          drawPath(c, "main", ring(r, solid.height, 96).map(S), { color: INK, width: 1.9, order: 2 });
          flips.forEach(a => {
            const [x1, y1] = S([r * Math.cos(a), r * Math.sin(a), 0]), [x2, y2] = S([r * Math.cos(a), r * Math.sin(a), solid.height]);
            drawLine(c, "main", x1, y1, x2, y2, { order: 2 });
          });
        } else {
          const [ax, ay] = S([0, 0, solid.height]);
          flips.forEach(a => {
            const [x1, y1] = S([r * Math.cos(a), r * Math.sin(a), 0]);
            drawLine(c, "main", x1, y1, ax, ay, { order: 2 });
          });
        }
      }
    }

    fig.arrows.forEach((arrow, i) => {
      const [x1, y1] = P(arrow.from), [x2, y2] = P(arrow.to), color = PALETTE[i % PALETTE.length];
      drawArrow(c, "vectors", x1, y1, x2, y2, { color, width: 3, order: 5 + i, head: 12 });
      if (arrow.label) placeLabel(c, x2, y2, arrow.label, aroundCandidates(Math.atan2(y2 - y1, x2 - x1), 16),
        { color, size: 15, weight: 600, order: 5 + i });
    });

    // Dots mark named points and vector tails; an arrowhead already marks a tip.
    const screen = coords.map((_, i) => P(i));
    const [gx, gy] = centroid(screen);
    points.forEach(([name], i) => {
      const [x, y] = screen[i];
      const tail = fig.arrows.some(arrow => arrow.from === i);
      const tip = fig.arrows.find(arrow => arrow.to === i);
      if ((name && !tip) || tail) drawDot(c, x, y, { r: tail ? 3.6 : 2.6, order: 8 });
      if (name && !(tip && tip.label)) {
        const away = Math.hypot(x - gx, y - gy) > 1 ? Math.atan2(y - gy, x - gx) : -Math.PI * 0.75;
        placeLabel(c, x, y, name, aroundCandidates(away, 13), { size: 15, order: 8 });
      }
    });
    return null;
  }

  function renderNumberline(fig, c) {
    c.resize(116);
    const values = [...fig.points.map(point => point.x), ...fig.intervals.flatMap(item => [item.from, item.to]).filter(v => v !== null)];
    let lo = fig.min ?? Math.min(...values), hi = fig.max ?? Math.max(...values);
    if (fig.min === undefined) {
      const span = Math.max(hi - lo, 2);
      lo -= span * 0.3; hi += span * 0.3;
      if (lo > 0 && lo < span) lo = -0.5;
      if (hi < 0 && -hi < span) hi = 0.5;
    }
    const left = 24, right = c.width - 30, axisY = 66;
    const X = v => left + (v - lo) / (hi - lo) * (right - left);
    drawLine(c, "back", left - 8, axisY, right + 12, axisY, { color: INK, width: 1.4, order: 0, obstacle: false });
    drawArrowHead(c, "back", right + 18, axisY, 0, INK, 0, 9);
    const ticks = hi - lo <= 16 ? Array.from({ length: Math.floor(hi) - Math.ceil(lo) + 1 }, (_, i) => Math.ceil(lo) + i) : niceTicks(lo, hi, 8);
    const special = new Set(fig.points.map(point => formatNumber(point.x)));
    ticks.forEach(v => {
      drawLine(c, "back", X(v), axisY - 4, X(v), axisY + 4, { color: INK, width: 1.1, order: 0, obstacle: false });
      if (!special.has(formatNumber(v))) drawText(c, X(v), axisY + 18, formatNumber(v), { size: 12, color: MUTED, weight: 400, order: 0 });
    });
    fig.intervals.forEach((item, i) => {
      const a = item.from === null ? left - 6 : X(item.from), b = item.to === null ? right + 6 : X(item.to);
      const y = axisY - 12 - (i % 2) * 6;
      const color = PALETTE[0];
      drawLine(c, "main", a, y, b, y, { color, width: 4, order: 1 + i, obstacle: false });
      if (item.from !== null) {
        drawLine(c, "aux", a, y, a, axisY, { color, width: 1.2, dashed: true, order: 1 + i, obstacle: false });
        drawDot(c, a, y, { r: 4.4, color, open: item.open[0], order: 1 + i });
      } else drawArrowHead(c, "main", a - 4, y, Math.PI, color, 1 + i, 9);
      if (item.to !== null) {
        drawLine(c, "aux", b, y, b, axisY, { color, width: 1.2, dashed: true, order: 1 + i, obstacle: false });
        drawDot(c, b, y, { r: 4.4, color, open: item.open[1], order: 1 + i });
      } else drawArrowHead(c, "main", b + 4, y, 0, color, 1 + i, 9);
    });
    fig.points.forEach(point => {
      drawDot(c, X(point.x), axisY, { r: 4.4, color: "#b4532a", open: point.open, order: 5 });
      placeLabel(c, X(point.x), axisY, point.label || formatNumber(point.x), [[0, 20, "middle"], [0, 34, "middle"]], { size: 13, order: 5 });
    });
    return null;
  }

  function renderForces(fig, c) {
    const height = 300;
    c.resize(height);
    const surface = fig.surface;
    const theta = surface ? surface.angle * Math.PI / 180 : 0;
    let center = [c.width / 2, height / 2 + 6];
    let bodyAngle = 0;
    const blockW = 58, blockH = 38;
    if (surface) {
      const baseY = height - 46;
      if (Math.abs(theta) < 1e-6) {
        const groundY = 196;
        drawLine(c, "back", 70, groundY, c.width - 70, groundY, { color: INK, width: 1.8, order: 0, obstacle: false });
        for (let x = 76; x < c.width - 70; x += 14) drawLine(c, "back", x, groundY + 1, x - 8, groundY + 9, { color: AXIS, width: 1, order: 0, obstacle: false });
        c.extents = [[60, groundY - 4], [c.width - 60, groundY + 12]];
        center = [c.width / 2, groundY - (fig.body === "point" ? 0 : fig.body === "ball" ? 20 : blockH / 2)];
      } else {
        const rise = Math.tan(Math.abs(theta));
        const run = Math.min(300, (baseY - 40) / rise);
        const left = (c.width - run) / 2, right = left + run;
        const low = theta > 0 ? [left, baseY] : [right, baseY];
        const high = theta > 0 ? [right, baseY - run * rise] : [left, baseY - run * rise];
        const corner = theta > 0 ? [right, baseY] : [left, baseY];
        drawPath(c, "back", [low, high, corner], { color: INK, width: 1.8, closed: true, fill: "#f3f6fa", fillOpacity: 1, order: 0, obstacle: false });
        drawPath(c, "back", [low, high, corner], { color: INK, width: 1.8, closed: true, order: 0, obstacle: false });
        c.extents = [low, high, corner];
        const r = 26, start = theta > 0 ? 0 : Math.PI, end = theta > 0 ? -Math.abs(theta) : Math.PI + Math.abs(theta);
        const arc = c.node("path", { d: `M${round(low[0] + r * Math.cos(start))} ${round(low[1] + r * Math.sin(start))}A${r} ${r} 0 0 ${theta > 0 ? 0 : 1} ${round(low[0] + r * Math.cos(end))} ${round(low[1] + r * Math.sin(end))}`,
          fill: "none", stroke: MUTED, "stroke-width": 1.3 }, c.layers.aux);
        animated(c, arc, 0, "draw");
        const mid = (start + end) / 2;
        drawText(c, low[0] + 40 * Math.cos(mid), low[1] + 40 * Math.sin(mid) + 2, surface.label || `${formatNumber(Math.abs(surface.angle))}°`, { size: 13, color: MUTED, order: 0 });
        const t = 0.55, contact = [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t];
        const normal = [-Math.sin(theta), -Math.cos(theta)];
        const lift = fig.body === "point" ? 0 : fig.body === "ball" ? 20 : blockH / 2;
        center = [contact[0] + normal[0] * lift, contact[1] + normal[1] * lift];
        bodyAngle = -surface.angle;
      }
    }
    if (fig.body === "block") {
      const rect = c.node("rect", { x: round(center[0] - blockW / 2), y: round(center[1] - blockH / 2), width: blockW, height: blockH, rx: 3,
        fill: "#e8eef6", stroke: INK, "stroke-width": 1.8, transform: bodyAngle ? `rotate(${round(bodyAngle)} ${round(center[0])} ${round(center[1])})` : null }, c.layers.main);
      animated(c, rect, 1, "fade");
    } else if (fig.body === "ball") {
      animated(c, c.node("circle", { cx: round(center[0]), cy: round(center[1]), r: 20, fill: "#e8eef6", stroke: INK, "stroke-width": 1.8 }, c.layers.main), 1, "fade");
    }
    drawDot(c, center[0], center[1], { r: 3.2, order: 1 });
    const slope = surface ? surface.angle : 0;
    const upSlope = slope >= 0 ? slope : 180 + slope;
    const directions = { up: 90, down: -90, left: 180, right: 0, normal: surface ? 90 + slope : 90, "up-slope": upSlope, "down-slope": upSlope + 180 };
    const sized = fig.forces.some(force => force.size !== undefined);
    fig.forces.forEach((force, i) => {
      const degrees = force.dir ? directions[force.dir] : force.angle;
      const a = degrees * Math.PI / 180, length = 82 * (force.size || 1);
      const ex = center[0] + Math.cos(a) * length, ey = center[1] - Math.sin(a) * length;
      const color = PALETTE[i % PALETTE.length];
      drawArrow(c, "vectors", center[0], center[1], ex, ey, { color, width: 2.6, order: 2 + i, dashed: force.dashed });
      placeLabel(c, ex, ey, force.label, aroundCandidates(Math.atan2(ey - center[1], ex - center[0]), 14), { color, size: 15, weight: 600, order: 2 + i });
    });
    if (fig.body === "block") c.extents = [...(c.extents || []), [center[0] - blockW, center[1] - blockW], [center[0] + blockW, center[1] + blockW]];
    fitContent(c, true, 14);
    if (!sized && fig.forces.length > 1) {
      const [vx, vy, vw, vh] = c.svg.getAttribute("viewBox").split(" ").map(Number);
      c.svg.setAttribute("viewBox", `${vx} ${vy} ${vw} ${vh + 16}`);
      drawText(c, vx + vw - 2, vy + vh + 6, "箭头长度不表示力的大小", { size: 11, color: MUTED, anchor: "end", weight: 400, halo: false, order: 9 });
    }
    return null;
  }

  function wrapNode(label) {
    const text = plainLabel(label);
    if (textWidth(text, 14) <= 150) return [text];
    const half = Math.ceil(text.length / 2);
    let cut = text.slice(0, half + 3).search(/[，,、；;\s](?=[^，,、；;\s]*$)/);
    if (cut < half - 4) cut = half;
    return [text.slice(0, cut + 1).trim(), text.slice(cut + 1).trim()].filter(Boolean);
  }

  function renderFlow(fig, c) {
    const n = fig.nodes.length;
    const level = new Array(n).fill(0);
    for (let pass = 0; pass < n; pass += 1) {
      let changed = false;
      fig.edges.forEach(edge => {
        if (level[edge.to] < level[edge.from] + 1 && level[edge.from] + 1 < n) { level[edge.to] = level[edge.from] + 1; changed = true; }
      });
      if (!changed) break;
    }
    const layers = [];
    level.forEach((l, i) => (layers[l] ||= []).push(i));
    const compact = layers.filter(Boolean);
    const order = new Map();
    compact.forEach((layer, l) => {
      if (l > 0) {
        const parentRank = i => {
          const parents = fig.edges.filter(edge => edge.to === i).map(edge => order.get(edge.from) ?? 0);
          return parents.length ? parents.reduce((a, b) => a + b, 0) / parents.length : 0;
        };
        layer.sort((a, b) => parentRank(a) - parentRank(b));
      }
      layer.forEach((node, i) => order.set(node, i));
    });
    const sizes = fig.nodes.map(label => {
      const lines = wrapNode(label);
      return { lines, w: Math.max(54, ...lines.map(line => textWidth(line, 14))) + 22, h: lines.length * 18 + 16 };
    });
    // Columns leave room for the edge labels between them.
    const gapAfter = (layerIndex, minimum) => Math.max(minimum, ...fig.edges
      .filter(edge => edge.label && compact[layerIndex]?.includes(edge.from)).map(edge => textWidth(edge.label, 12) + 26));
    const layout = direction => {
      const positions = new Array(n);
      let cursor = 18, crossMax = 0;
      compact.forEach((layer, l) => {
        const mainSize = Math.max(...layer.map(i => direction === "right" ? sizes[i].w : sizes[i].h));
        const crossTotal = layer.reduce((sum, i) => sum + (direction === "right" ? sizes[i].h : sizes[i].w), 0) +
          (direction === "right" ? 16 : 22) * (layer.length - 1);
        crossMax = Math.max(crossMax, crossTotal);
        layer.forEach(i => { positions[i] = { main: cursor + mainSize / 2 }; });
        layer.crossTotal = crossTotal;
        cursor += mainSize + (l < compact.length - 1 ? gapAfter(l, direction === "right" ? 46 : 34) : 0);
      });
      return { positions, mainTotal: cursor + 18, crossMax };
    };
    // A wide left-to-right chain turns top-to-bottom so its text stays readable on a phone.
    const narrow = typeof window !== "undefined" && window.innerWidth > 0 && window.innerWidth < 640;
    let direction = fig.direction;
    let plan = layout(direction);
    if (direction === "right" && plan.mainTotal > (narrow ? 430 : 760)) { direction = "down"; plan = layout(direction); }
    const { positions, mainTotal, crossMax } = plan;
    c.width = Math.max(direction === "right" ? mainTotal : crossMax + 40, narrow ? 300 : 360);
    c.resize(Math.max(110, direction === "right" ? crossMax + 40 : mainTotal));
    compact.forEach(layer => {
      let offset = (direction === "right" ? c.height : c.width) / 2 - layer.crossTotal / 2;
      layer.forEach(i => {
        const size = direction === "right" ? sizes[i].h : sizes[i].w;
        positions[i].cross = offset + size / 2;
        offset += size + (direction === "right" ? 16 : 22);
      });
    });
    const xy = i => direction === "right" ? [positions[i].main, positions[i].cross] : [positions[i].cross, positions[i].main];
    const edgeLabels = [];
    // Boxes are obstacles for edge labels.
    fig.nodes.forEach((_, i) => { const [x, y] = xy(i), size = sizes[i]; c.boxes.push({ x: x - size.w / 2, y: y - size.h / 2, w: size.w, h: size.h }); });
    fig.edges.forEach(edge => {
      const [x1, y1] = xy(edge.from), [x2, y2] = xy(edge.to), a = sizes[edge.from], b = sizes[edge.to];
      const start = direction === "right" ? [x1 + a.w / 2, y1] : [x1, y1 + a.h / 2];
      const end = direction === "right" ? [x2 - b.w / 2 - 2, y2] : [x2, y2 - b.h / 2 - 2];
      const order = 1 + level[edge.from] * 2;
      const mid = direction === "right" ? [(start[0] + end[0]) / 2, start[1]] : [start[0], (start[1] + end[1]) / 2];
      const stop = direction === "right" ? [end[0] - 8, end[1]] : [end[0], end[1] - 8];
      const c1 = direction === "right" ? [mid[0], start[1]] : [start[0], mid[1]];
      const c2 = direction === "right" ? [mid[0], end[1]] : [end[0], mid[1]];
      const path = c.node("path", { d: `M${round(start[0])} ${round(start[1])}C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(stop[0])} ${round(stop[1])}`,
        fill: "none", stroke: "#8a9bb0", "stroke-width": 1.6 }, c.layers.aux);
      animated(c, path, order, "draw");
      drawArrowHead(c, "aux", end[0], end[1], direction === "right" ? 0 : Math.PI / 2, "#8a9bb0", order, 9);
      const curvePoint = t => {
        const u = 1 - t;
        return [0, 1].map(k => u * u * u * start[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * stop[k]);
      };
      for (let t = 0; t <= 1; t += 0.05) c.obstacles.push(curvePoint(t));
      edgeLabels.push({ edge, order, curvePoint });
    });
    edgeLabels.forEach(({ edge, order, curvePoint }) => {
      if (!edge.label) return;
      const candidates = [];
      for (const t of [0.5, 0.62, 0.38, 0.75]) {
        const [px, py] = curvePoint(t);
        if (direction === "right") candidates.push([px, py - 11, "middle"], [px, py + 13, "middle"], [px - 6, py - 9, "end"], [px + 6, py - 9, "start"]);
        else candidates.push([px + 8, py, "start"], [px - 8, py, "end"], [px + 8, py - 8, "start"]);
      }
      placeLabelAt(c, candidates, edge.label, { size: 12, color: "#4a5b70", order: order + 0.4 });
    });
    fig.nodes.forEach((label, i) => {
      const [x, y] = xy(i), size = sizes[i];
      const source = !fig.edges.some(edge => edge.to === i), sink = !fig.edges.some(edge => edge.from === i);
      const rect = c.node("rect", { x: round(x - size.w / 2), y: round(y - size.h / 2), width: round(size.w), height: round(size.h), rx: 9,
        fill: sink ? "#eef4ff" : "#f6f8fb", stroke: sink ? "#9bb8ea" : source ? "#b9c6d6" : "#ccd6e2", "stroke-width": 1.4 }, c.layers.main);
      animated(c, rect, level[i] * 2, "fade");
      size.lines.forEach((line, k) => drawText(c, x, y + (k - (size.lines.length - 1) / 2) * 18, line,
        { size: 14, color: INK, halo: false, order: level[i] * 2 }));
    });
    return null;
  }

  function renderBars(fig, c) {
    const height = 270;
    c.resize(height);
    const box = { left: 48, right: c.width - 18, top: 24, bottom: height - 46 };
    const max = Math.max(0, ...fig.values), min = Math.min(0, ...fig.values);
    const ticks = niceTicks(min, max, 5);
    const top = Math.max(max, ticks.at(-1) || max) || 1, bottom = Math.min(min, ticks[0] || 0);
    const Y = v => box.bottom - (v - bottom) / (top - bottom) * (box.bottom - box.top);
    drawLine(c, "back", box.left, box.bottom, box.right, box.bottom, { color: AXIS, width: 1.2, order: 0, obstacle: false });
    drawLine(c, "back", box.left, box.bottom, box.left, box.top - 6, { color: AXIS, width: 1.2, order: 0, obstacle: false });
    ticks.forEach(v => {
      if (Y(v) < box.top - 1) return;
      drawLine(c, "back", box.left - 4, Y(v), box.right, Y(v), { color: "#e5e9ef", width: 1, order: 0, obstacle: false });
      drawText(c, box.left - 7, Y(v), formatNumber(v), { size: 12, color: MUTED, anchor: "end", weight: 400, order: 0, halo: false });
    });
    const n = fig.values.length, slot = (box.right - box.left) / n, barWidth = fig.histogram ? slot : Math.min(54, slot * 0.62);
    fig.values.forEach((value, i) => {
      const x = box.left + slot * i + (slot - barWidth) / 2, y = Y(Math.max(0, value)), h = Math.abs(Y(value) - Y(0));
      const rect = c.node("rect", { x: round(x), y: round(y), width: round(barWidth), height: round(Math.max(h, 0.5)),
        fill: PALETTE[0], "fill-opacity": 0.82, stroke: fig.histogram ? "#fff" : "none", "stroke-width": 1 }, c.layers.main);
      animated(c, rect, 1 + i * 0.4, "fade");
      drawText(c, x + barWidth / 2, y - 10, formatNumber(value), { size: 12, color: INK, order: 1 + i * 0.4 });
      drawText(c, box.left + slot * i + slot / 2, box.bottom + 15, fig.labels[i], { size: 12, color: MUTED, weight: 400, order: 0, halo: false });
    });
    if (fig.xLabel) drawText(c, box.right, box.bottom + 33, fig.xLabel, { size: 12, color: MUTED, anchor: "end", order: 0 });
    if (fig.yLabel) drawText(c, box.left + 6, box.top - 12, fig.yLabel, { size: 12, color: MUTED, anchor: "start", order: 0 });
    return null;
  }

  const RENDERERS = { plot: renderPlot, geometry: renderGeometry, space: renderSpace, numberline: renderNumberline,
    forces: renderForces, flow: renderFlow, bars: renderBars };

  // ---------------------------------------------------------------- figure element

  function reducedMotion() {
    try { return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches); }
    catch { return false; }
  }

  function setupPlayer(doc, root, svg, controller) {
    const player = doc.createElement("div");
    player.className = "ai-figure-player";
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "ai-figure-play";
    const slider = doc.createElement("input");
    slider.type = "range";
    slider.min = "0";
    slider.max = "1000";
    slider.value = "0";
    slider.setAttribute("aria-label", "拖动动点");
    const readout = doc.createElement("output");
    readout.className = "ai-figure-readout";
    player.append(button, slider, readout);
    let frame = 0, playing = false, startedAt = 0, startFraction = 0;
    const duration = 3600;
    const show = fraction => {
      const f = Math.max(0, Math.min(1, fraction));
      slider.value = String(Math.round(f * 1000));
      readout.textContent = controller.set(controller.from + (controller.to - controller.from) * f) || "";
    };
    const label = () => {
      button.textContent = playing ? "暂停" : "播放";
      button.setAttribute("aria-label", playing ? "暂停动点" : "播放动点");
    };
    const stop = () => { playing = false; cancelAnimationFrame(frame); label(); };
    const tick = now => {
      const fraction = startFraction + (now - startedAt) / duration;
      show(fraction);
      if (fraction >= 1) { stop(); return; }
      frame = requestAnimationFrame(tick);
    };
    const play = () => {
      if (playing) return;
      startFraction = Number(slider.value) >= 1000 ? 0 : Number(slider.value) / 1000;
      startedAt = performance.now();
      playing = true;
      label();
      frame = requestAnimationFrame(tick);
    };
    button.addEventListener("click", () => playing ? stop() : play());
    slider.addEventListener("input", () => { stop(); show(Number(slider.value) / 1000); });
    const scrub = event => {
      const matrix = svg.getScreenCTM?.();
      if (!matrix) return;
      const point = svg.createSVGPoint();
      point.x = event.clientX;
      point.y = event.clientY;
      const local = point.matrixTransform(matrix.inverse());
      const x = controller.fromPointer(local.x);
      stop();
      show((x - controller.from) / (controller.to - controller.from));
    };
    svg.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      svg.setPointerCapture?.(event.pointerId);
      scrub(event);
      const move = next => scrub(next);
      const end = () => { svg.removeEventListener("pointermove", move); svg.removeEventListener("pointerup", end); svg.removeEventListener("pointercancel", end); };
      svg.addEventListener("pointermove", move);
      svg.addEventListener("pointerup", end);
      svg.addEventListener("pointercancel", end);
    });
    show(0);
    label();
    root.append(player);
    return { play, reset: () => { stop(); show(0); } };
  }

  function startAnimation(root, player, delayMs) {
    root.classList.remove("is-pending", "is-animating");
    void root.getBoundingClientRect();
    root.classList.add("is-animating");
    if (player && !reducedMotion()) {
      player.reset();
      window.setTimeout(() => { if (root.isConnected) player.play(); }, delayMs);
    }
  }

  // options.appendText(node, text) renders captions with the page's formula renderer.
  function render(raw, options = {}) {
    if (typeof document === "undefined") return null;
    const fig = validateFigure(raw);
    if (!fig) return null;
    try {
      const doc = document;
      const c = makeCanvas(doc, WIDTH, 280);
      const controller = RENDERERS[fig.kind](fig, c);
      if (fig.kind !== "forces") fitContent(c);
      finishTimeline(c);
      // Never enlarge a drawing past its natural size: labels stay near 15 px on wide screens.
      const viewWidth = Number((c.svg.getAttribute("viewBox") || "").split(" ")[2]) || c.width;
      c.svg.style.maxWidth = `${Math.round(viewWidth * 1.07)}px`;
      c.svg.setAttribute("aria-label", plainLabel(fig.title));
      const root = doc.createElement("figure");
      root.className = "ai-figure";
      root.dataset.kind = fig.kind;
      const stage = doc.createElement("div");
      stage.className = "ai-figure-stage";
      stage.append(c.svg);
      root.append(stage);
      const player = controller ? setupPlayer(doc, root, c.svg, controller) : null;
      const caption = doc.createElement("figcaption");
      const title = doc.createElement("span");
      title.className = "ai-figure-title";
      const note = fig.note ? doc.createElement("span") : null;
      if (note) note.className = "ai-figure-note";
      const write = (node, value) => {
        try { if (options.appendText) { options.appendText(node, value); return; } }
        catch { node.replaceChildren(); }
        node.textContent = plainLabel(value);
      };
      write(title, fig.title);
      caption.append(title);
      if (note) { write(note, fig.note); caption.append(note); }
      root.append(caption);
      const totalDelay = c.timeline.length ? 700 + Math.max(...c.timeline.map(([el]) => parseFloat(el.style.getPropertyValue("--fx-delay")) || 0)) * 1000 : 0;
      const replay = doc.createElement("button");
      replay.type = "button";
      replay.className = "ai-figure-replay";
      replay.textContent = "↻";
      replay.title = "重播";
      replay.setAttribute("aria-label", "重播图示");
      replay.addEventListener("click", () => startAnimation(root, player, totalDelay));
      caption.append(replay);
      if (options.animate && fig.animate !== false && !reducedMotion()) {
        root.classList.add("is-pending");
        let started = false;
        const begin = () => { if (!started) { started = true; startAnimation(root, player, totalDelay); } };
        if (typeof IntersectionObserver === "function") {
          const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); begin(); }
          }, { threshold: 0.3 });
          window.setTimeout(() => observer.observe(root), 0);
          window.setTimeout(() => { observer.disconnect(); begin(); }, 8000);
        } else window.setTimeout(begin, 30);
      }
      return root;
    } catch {
      return null;
    }
  }

  // ---------------------------------------------------------------- prompt text

  const scopePrompt = "【回答范围】数学、物理、化学、生物，以及地理、天文、信息科技、工程技术和生活中的科学现象，不论小学、初中、高中、大学还是竞赛，都是学习问题，必须正常解答；学习方法、复习备考、实验操作和本应用的使用问题也要回答；问候、致谢用一句话回应并邀请提问（mode=explain）。只有明显与学习无关（如娱乐八卦、游戏攻略、与学习无关的代写）或有害的请求才用 refusal，并用一句话说明你能帮什么。拿不准时按学习问题作答，不要拒绝。";

  const stylePrompt = [
    "【解题式呈现】",
    "1. 像老师在黑板上解题：直接进入解答，不复述题目，不写开场白、客套话和收尾套话，不写与本题无关的延伸；每句话都要推进解题。研究对象沿用题目中的名称和符号。",
    "2. 完整解答（responseLevel 为 steps、check、variant）：每个步骤字符串第一行写“第N步：这一步做什么”（目的不超过 12 字，如“第一步：求特征值”“第三步：回到熟悉的流程”），换行后写 1 至 3 句正文；决定答案的关键算式单独成行并用 \\[ … \\] 包围，其余公式用 \\( … \\)；简单题 2 至 3 步，复杂题按小问最多 6 步，不凑步数；最后一步写出各小问的结论。整篇只用 **加粗** 标出一两处关键结论。summary 只在需要先点明思路时写一句（不超过 40 字），否则为空字符串；finalAnswer 逐字复制最后一步中的结论；formulas 返回空数组。",
    "3. 概念讲解（explain）：summary 写 1 至 3 个短段落，段落之间换行，可加粗一处关键句；需要时同样配图或配表；steps 为空数组。",
    "4. 需要并列比较多组结果时（如特征值与特征向量、分布列、遗传棋盘、实验数据、方案对比）用 tables：[{\"step\":3,\"title\":\"…\",\"headers\":[\"…\"],\"rows\":[[\"…\"]]}]，step 是放在第几步之后，每格可写行内公式；不要在正文里用竖线或空格拼表格。",
    "5. suggestedQuestions 最多 2 个。"
  ].join("\n");

  const prompt = [
    "【图示】能用图让关键关系一目了然时，主动在 figures 中配图，学生没要求也要配：函数图像、方程的根、不等式 → plot 或 numberline；平面几何、折叠、动点 → geometry；立体几何、空间向量 → space；受力分析 → forces；v-t、x-t 等运动图像 → plot；流程、推理链、概率树、物质转化 → flow；统计数据 → bars。纯计算、概念记忆、学生要求只要文字、或画不出确定内容时不配图。每张图都要表达正文需要的信息，一次最多 3 张；hint、clarification、refusal 不配图。",
    "只给描述数据，不写 SVG、HTML 或代码，坐标和形状由页面计算。每张图写 kind、step（放在第几步之后，从 1 起；放在开头写 0；概念讲解写段落序号）、title（图名，不超过 30 字）和 note（一句话说明从图中看出什么，可省略）。引用点时写点名（如 \"A\"、\"B₁\"）。",
    "- plot：{\"kind\":\"plot\",\"step\":2,\"title\":\"y=|x²−4| 与 y=4 的交点\",\"xLabel\":\"x\",\"yLabel\":\"y\",\"x\":[-4,4],\"functions\":[{\"expr\":\"abs(x^2-4)\",\"label\":\"y=|x²−4|\"},{\"expr\":\"4\",\"label\":\"y=4\",\"dashed\":true}],\"points\":[{\"x\":0,\"y\":4,\"label\":\"(0,4)\"}]}。expr 只写等号右边，可用 + - * / ^、abs、sqrt、sin、cos、tan、ln（自然对数）、lg、exp、pi，以 a 为底的对数写 log(a,x)；自变量默认 x，运动图像写 \"variable\":\"t\"；xLabel、yLabel 写量和单位，如 \"t/s\"、\"v/(m·s⁻¹)\"；分段函数写成几条带 \"domain\":[a,b] 的函数；参数方程写 {\"x\":\"2*cos(t)\",\"y\":\"sin(t)\",\"t\":[0,6.2832]}。可选：\"vlines\":[{\"x\":3,\"label\":\"t=3 s\"}]、\"hlines\":[{\"y\":0}]、\"shade\":{\"function\":0,\"from\":0,\"to\":2}（与横轴围成的区域）。运动或动点问题加 \"move\":{\"function\":0,\"from\":0,\"to\":8}，页面会播放可拖动的动点。",
    "- geometry：{\"kind\":\"geometry\",\"step\":1,\"title\":\"…\",\"points\":[[\"A\",0,0],[\"B\",8,0],[\"C\",8,6],[\"D\",0,6],[\"E\",3,0]],\"polygons\":[[\"A\",\"B\",\"C\",\"D\"]],\"segments\":[[\"D\",\"B\"],[\"D\",\"E\",\"dashed\"],[\"A\",\"E\",\"solid\",\"3\"]],\"angles\":[{\"at\":\"D\",\"from\":\"A\",\"to\":\"E\",\"label\":\"α\"},{\"at\":\"A\",\"from\":\"B\",\"to\":\"D\",\"right\":true}]}。坐标按真实比例，y 轴向上；segments 第三项写 dashed 表示辅助线或折痕，第四项是线段标注；还可用 \"arrows\":[[\"O\",\"P\",\"F₁\"]]（向量）、\"circles\":[{\"center\":\"O\",\"radius\":2}]、\"curves\":[{\"expr\":\"x^2/4\"}]，坐标系问题加 \"axes\":true。",
    "- space（x 向右、y 向纵深、z 向上，页面按斜二测画法绘制）：常见几何体写 \"solid\"：{\"type\":\"cube\",\"size\":2}、{\"type\":\"cuboid\",\"size\":[3,2,2]}（顶点依次 A B C D A₁ B₁ C₁ D₁，ABCD 是底面）、{\"type\":\"pyramid\",\"base\":4,\"size\":2,\"height\":3}（顶点依次 P A B C D）、{\"type\":\"prism\",\"base\":3,\"size\":2,\"height\":3}（A B C A₁ B₁ C₁）、{\"type\":\"tetrahedron\",\"size\":2}（A B C 为底面，D 为顶点）、{\"type\":\"cylinder\" 或 \"cone\",\"radius\":1,\"height\":2}、{\"type\":\"sphere\",\"radius\":1}，可用 \"labels\" 按顺序改点名；加点写 \"points\":[[\"M\",1,0,1]]，连线写 \"edges\":[[\"A₁\",\"C\"]]，看不见的棱和内部连线由页面自动画成虚线。其他图形用 points、\"faces\":[[\"A\",\"B\",\"C\"]] 和 edges 描述；空间向量写 \"axes\":[\"x\",\"y\",\"z\"] 和 \"arrows\":[[\"O\",\"A\",\"ξ₁\"]]，平面写 {\"points\":[\"P\",\"Q\",\"R\",\"S\"],\"label\":\"平面 α\"}。",
    "- numberline：{\"kind\":\"numberline\",\"title\":\"…\",\"points\":[{\"x\":-2.83,\"label\":\"−2√2\",\"open\":true}],\"intervals\":[{\"from\":-2.83,\"to\":0,\"open\":[true,true]}]}，from 或 to 写 null 表示无穷。",
    "- forces：{\"kind\":\"forces\",\"title\":\"…\",\"body\":\"block\",\"surface\":{\"angle\":30},\"forces\":[{\"label\":\"G\",\"dir\":\"down\"},{\"label\":\"F_N\",\"dir\":\"normal\"},{\"label\":\"f\",\"dir\":\"up-slope\"}]}。angle 是接触面倾角：正数左低右高，负数左高右低，0 为水平面；不画接触面就省略 surface。dir 可写 up、down、left、right、normal（垂直接触面向外）、up-slope、down-slope；其他方向写 \"angle\":30（与水平向右的夹角，逆时针为正）。只有需要比较大小时才写 \"size\"（相对长度）。",
    "- flow：{\"kind\":\"flow\",\"title\":\"…\",\"nodes\":[\"…\",\"…\"],\"edges\":[[0,1,\"加热\"]]}，节点不超过 10 个、每个不超过 16 字；概率树把概率写在边上。",
    "- bars：{\"kind\":\"bars\",\"title\":\"…\",\"labels\":[\"…\"],\"values\":[3,5],\"xLabel\":\"…\",\"yLabel\":\"…\"}，频率分布直方图加 \"histogram\":true。"
  ].join("\n");

  const schemaPrompt = "返回结构：{\"mode\":\"hint|explain|steps|answer|clarification|refusal\",\"summary\":\"\",\"steps\":[\"第一步：…\\n…\"],\"tables\":[],\"figures\":[],\"formulas\":[],\"finalAnswer\":\"最后一步的结论或 null\",\"checks\":[\"实际复核\"],\"followUp\":\"\",\"suggestedQuestions\":[],\"parameterPatch\":null,\"warnings\":[]}";

  const api = Object.freeze({
    MAX_FIGURES, MAX_TABLES, compileExpression, normalizeExpression, validateFigure, validateFigures, validateTable,
    validateTables, fromLegacy, fromKnownMotion, figureText, plainLabel, labelRuns, render, scopePrompt, stylePrompt, prompt, schemaPrompt
  });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MasterLabTutorFigures = api;
})();
