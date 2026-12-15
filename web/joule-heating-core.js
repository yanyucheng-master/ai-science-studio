// Local ideal constant-resistance model; no temperature or liquid-column calibration.
((scope) => {
  "use strict";
  const exact = (n, places) =>
    Number.isFinite(n) && Math.abs(n * 10 ** places - Math.round(n * 10 ** places)) < 1e-7;
  function issue(a, r, f) {
    if (
      !f ||
      !["I", "U"].includes(f.constraint) ||
      !["s", "min"].includes(f.unit) ||
      !["calculation", "resistance", "current"].includes(f.view)
    )
      return "固定约束、时间单位或对照模式无效。";
    if (!exact(a, 3) || a < 0 || a > (f.constraint === "I" ? 10 : 500))
      return "电流须为0–10A或电压0–500V，最多三位小数；不夹取或舍入。";
    if (!exact(r, 2) || r < 0.1 || r > 2000) return "电阻须为0.1–2000Ω，最多两位小数。";
    if (!exact(f.time, 2) || f.time < 0 || f.time * (f.unit === "min" ? 60 : 1) > 3600)
      return "通电时间须明确，最多两位小数，换算后0–3600s。";
    if (f.view !== "calculation" && (f.constraint !== "I" || r !== 5))
      return "教材对照固定容器内左电阻5Ω，按总电流比较；不能混入固定电压模式。";
    return "";
  }
  function model(a, r, f) {
    const error = issue(a, r, f);
    if (error) throw new RangeError(error);
    const seconds = f.time * (f.unit === "min" ? 60 : 1),
      I = f.constraint === "I" ? a : a / r,
      U = f.constraint === "U" ? a : a * r,
      Q = I * I * r * seconds;
    return { drive: a, R: r, I, U, Q, seconds, ...f };
  }
  function pair(m) {
    const R1 = 5,
      R2 = m.view === "resistance" ? 10 : 5,
      I1 = m.I,
      I2 = m.view === "resistance" ? m.I : m.I / 2;
    return {
      R1,
      R2,
      I1,
      I2,
      Q1: I1 * I1 * R1 * m.seconds,
      Q2: I2 * I2 * R2 * m.seconds,
      external: m.view === "current",
    };
  }
  const fmt = (n) => {
    const scientific = n !== 0 && (Math.abs(n) < 1e-4 || Math.abs(n) >= 1e9),
      rounded = scientific ? Number(n.toPrecision(6)) : Number(n.toFixed(6));
    return {
      text: scientific
        ? rounded.toExponential().replace(
            /e\+?(-?\d+)/,
            (_, v) =>
              "×10" +
              v.replace(
                /[-\d]/g,
                (c) =>
                  ({
                    "-": "⁻",
                    0: "⁰",
                    1: "¹",
                    2: "²",
                    3: "³",
                    4: "⁴",
                    5: "⁵",
                    6: "⁶",
                    7: "⁷",
                    8: "⁸",
                    9: "⁹",
                  })[c],
              ),
          )
        : String(rounded),
      approx: Math.abs(rounded - n) > Math.max(1e-15, Math.abs(n) * 1e-12),
    };
  };
  const api = { issue, model, pair, fmt };
  scope.MasterLabJouleCore = Object.freeze(api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
