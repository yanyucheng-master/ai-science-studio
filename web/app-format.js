/* 大师实验室 · 数值与公式的显示格式（2026-12-13 从 app.js 拆出，代码逐字未改）。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；这里的函数在全局共享，app.js 和其他脚本照常直接调用。
   拆分规则见 docs/app-split.md。 */

function fractionHtml(numerator, denominator) {
  return `<span class="vfrac"><span class="vfrac-num">${numerator}</span><span class="vfrac-den">${denominator}</span></span>`;
}

function verticalizeFormulaHtml(value) {
  return window.ScienceFormula.html(value);
}

function setFormulaHtml(element, html) {
  if (!element) return;
  window.ScienceFormula.setHtml(element, html);
}

function observeFormulaContainer(element) {
  return window.ScienceFormula.observe(element);
}

// 能用 maxPlaces 位以内小数精确写出的数返回小数位数（31.25 → 2），除不尽的返回 null
function exactPlaces(value, maxPlaces = 4) {
  const number = Number(value);
  if (!Number.isFinite(number)) return null;
  for (let places = 0; places <= maxPlaces; places += 1) {
    if (Math.abs(number - Number(number.toFixed(places))) <= 1e-9 * Math.max(1, Math.abs(number))) return places;
  }
  return null;
}

// 结果被近似时写“≈ / 约”，能精确写出时写“=”
function eqSign(value, maxPlaces = 4) {
  return exactPlaces(value, maxPlaces) === null ? "≈" : "=";
}

function aboutText(value, maxPlaces = 4) {
  return exactPlaces(value, maxPlaces) === null ? "约 " : "";
}

// 显示数值：能精确写出的（≤3 位小数，如 31.25、0.125）不四舍五入；除不尽的保留 decimals 位
function smartNumber(value, decimals = 1) {
  const number = Number(value);
  const places = exactPlaces(number, 4);
  const digits = places !== null && places > decimals ? places : decimals;
  const rounded = Number(number.toFixed(digits));
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits);
}

function plainNumber(value, decimals = 2) {
  return String(Number(smartNumber(value, decimals)));
}

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

// 精确显示题目给出的数值（最多 4 位小数），避免 12.25 被显示成 12.3
function exactNumber(value, maxDecimals = 4) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "--";
  return String(Number(number.toFixed(maxDecimals)));
}

function formatNumber(value) {
  return Number(value).toFixed(1);
}

function formatTime(seconds) {
  const rounded = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(rounded / 60)).padStart(2, "0")}:${String(rounded % 60).padStart(2, "0")}`;
}

function decimalPlaces(value) {
  const text = String(Number(value));
  if (/e-/i.test(text)) return Number(text.split(/e-/i)[1]) || 0;
  return text.includes(".") ? text.split(".")[1].length : 0;
}
