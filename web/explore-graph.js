/* 坐标纸（2026-12-22）：把记录的数据描成点，学生转动过原点的直线去拟合，或看平滑曲线。
   高中实验共用：physics-tape-labs.js、physics-force-labs.js、physics-motion-labs.js。只负责画图和判断直线，不管流程。
   直线有两种画法：过原点的用一个滑杆转动（TURN、slopeOf、fit）；不过原点的用两个滑杆分别调左右两端（lineOf、fitEnds）。 */
(() => {
  "use strict";
  const LEFT = 52, RIGHT = 346, TOP = 34, BOTTOM = 230;
  const n2 = value => Number(value.toFixed(2));
  const range = count => Array.from({ length: count }, (_, index) => index);

  // 直线从原点出发，另一端落在坐标纸的边框上：turn 0～100 沿右边框往上，100～200 沿上边框往左
  const TURN = Object.freeze({ min: 5, max: 190, start: 30 });
  const slopeOf = (turn, xMax, yMax) => yMax / xMax * (turn <= 100 ? turn / 100 : 100 / (200 - turn));
  // 过原点的最佳直线的斜率（最小二乘法）
  const bestSlope = points => points.reduce((sum, [x, y]) => sum + x * y, 0) / points.reduce((sum, [x]) => sum + x * x, 0);
  // 画的直线和数据点差多少：正数太陡，负数太平；2.5% 以内算画好了
  function fit(points, slope) {
    const off = slope / bestSlope(points) - 1;
    return { ok: Math.abs(off) <= 0.025, text: Math.abs(off) <= 0.025 ? "数据点大致均匀地分布在直线两侧，画好了。" : off > 0 ? "数据点大多在直线下方，直线太陡了。" : "数据点大多在直线上方，直线太平了。" };
  }

  // 不一定过原点的最佳直线 y = start + slope·x（最小二乘法）
  function bestLine(points) {
    const count = points.length, mx = points.reduce((sum, [x]) => sum + x, 0) / count, my = points.reduce((sum, [, y]) => sum + y, 0) / count;
    const slope = points.reduce((sum, [x, y]) => sum + (x - mx) * (y - my), 0) / points.reduce((sum, [x]) => sum + (x - mx) ** 2, 0);
    return { slope, start: my - slope * mx };
  }
  // 学生用两个滑杆（0～100）调直线左右两端的高低；两端对应横轴的 0 和 xMax
  const ENDS = Object.freeze({ min: 0, max: 100 });
  const lineOf = (left, right, xMax, yMax, yMin = 0) => ({ start: yMin + left / 100 * (yMax - yMin), slope: (right - left) / 100 * (yMax - yMin) / xMax });
  // 两端和最佳直线相差都在纵轴的 1.5% 以内，算画好了；没画好时先说相差大的那一端
  function fitEnds(points, line, xMax, yMax, yMin = 0) {
    const best = bestLine(points), off = [line.start - best.start, line.start + line.slope * xMax - best.start - best.slope * xMax].map(value => value / (yMax - yMin));
    if (off.every(value => Math.abs(value) <= 0.015)) return { ok: true, text: "数据点大致均匀地分布在直线两侧，画好了。" };
    const side = Math.abs(off[0]) >= Math.abs(off[1]) ? 0 : 1;
    return { ok: false, text: `直线的${side ? "右" : "左"}端偏${off[side] > 0 ? "高" : "低"}了，数据点没有均匀地分布在它的两侧。` };
  }

  // 过各点的平滑曲线（Catmull–Rom 样条改写成三次贝塞尔）
  function smooth(points) {
    return points.slice(1).reduce((path, point, index) => {
      const from = points[index], before = points[index - 1] || from, after = points[index + 2] || point;
      return `${path}C${n2(from[0] + (point[0] - before[0]) / 6)} ${n2(from[1] + (point[1] - before[1]) / 6)} ${n2(point[0] - (after[0] - from[0]) / 6)} ${n2(point[1] - (after[1] - from[1]) / 6)} ${n2(point[0])} ${n2(point[1])}`;
    }, `M${n2(points[0][0])} ${n2(points[0][1])}`);
  }

  /* x、y：{ name: 坐标轴名称, max, step, places: 刻度的小数位 }；y 可以写 min，纵轴从 min 开始；points：[[x, y]…]
     slope：过原点直线的斜率，null 表示不画；line：不过原点的直线 { start, slope }；curve：画平滑曲线；
     others：同一张图上另外几组 [{ points, line, name }]，由程序画好，用浅色；label：给读屏软件的说明 */
  function paper({ x, y, points, slope = null, line = null, curve = false, others = [], label }) {
    const px = value => LEFT + value / x.max * (RIGHT - LEFT), low = y.min || 0, py = value => BOTTOM - (value - low) / (y.max - low) * (BOTTOM - TOP);
    const lines = (axis, draw) => range(Math.round((axis.max - (axis.min || 0)) / axis.step * 5) + 1).map(index => draw((axis.min || 0) + index * axis.step / 5, index % 5 === 0)).join("");
    const grid = lines(x, (value, main) => `<path class="${main ? "rl-grid" : "rl-grid-fine"}" d="M${n2(px(value))} ${TOP}V${BOTTOM}"/>${main && value ? `<text class="rl-axis-text" x="${n2(px(value))}" y="${BOTTOM + 18}" text-anchor="middle">${value.toFixed(x.places)}</text>` : ""}`)
      + lines(y, (value, main) => `<path class="${main ? "rl-grid" : "rl-grid-fine"}" d="M${LEFT} ${n2(py(value))}H${RIGHT}"/>${main && value > low ? `<text class="rl-axis-text" x="${LEFT - 6}" y="${n2(py(value) + 5)}" text-anchor="end">${value.toFixed(y.places)}</text>` : ""}`);
    const reach = slope === null ? null : slope * x.max <= y.max ? [x.max, slope * x.max] : [y.max / slope, y.max];
    const placed = points.map(([a, b]) => [px(a), py(b)]);
    const straight = ({ start, slope: rise }) => `M${LEFT} ${n2(py(start))}L${RIGHT} ${n2(py(start + rise * x.max))}`;
    const extra = others.map(item => `<path class="rl-plot-other" d="${straight(item.line)}"/>${item.points.map(([a, b]) => `<circle class="rl-plot-other-dot" cx="${n2(px(a))}" cy="${n2(py(b))}" r="2.6"/>`).join("")}<text class="rl-axis-text" x="${RIGHT - 2}" y="${n2(Math.max(TOP + 10, py(item.line.start + item.line.slope * x.max) - 5))}" text-anchor="end">${item.name}</text>`).join("");
    return `<svg class="rl-paper" viewBox="0 0 360 272" role="img" aria-label="${label}">
      ${grid}<path class="rl-axis" d="M${LEFT} ${TOP - 14}V${BOTTOM}H${RIGHT + 10}M${LEFT - 4} ${TOP - 8}l4 -7 4 7M${RIGHT + 4} ${BOTTOM - 4}l7 4 -7 4"/>
      <text class="rl-axis-text" x="${LEFT + 10}" y="18" data-no-formula>${y.name}</text><text class="rl-axis-text" x="${RIGHT + 10}" y="${BOTTOM + 34}" text-anchor="end" data-no-formula>${x.name}</text><text class="rl-axis-text" x="${LEFT - 6}" y="${BOTTOM + 16}" text-anchor="end">0</text>${low ? `<text class="rl-axis-text" x="${LEFT - 6}" y="${BOTTOM + 1}" text-anchor="end">${low.toFixed(y.places)}</text>` : ""}
      ${extra}${line ? `<path class="rl-plot" d="${straight(line)}"/>` : ""}${reach ? `<path class="rl-plot" d="M${LEFT} ${BOTTOM}L${n2(px(reach[0]))} ${n2(py(reach[1]))}"/>` : ""}${curve && placed.length > 1 ? `<path class="rl-plot" d="${smooth(placed)}"/>` : ""}
      ${placed.map(([a, b]) => `<path class="rl-plot-dot" d="M${n2(a - 4)} ${n2(b - 4)}l8 8m0 -8l-8 8"/>`).join("")}
    </svg>`;
  }
  // 能放下所有数据的整齐上限：step 的整数倍，留一点空
  const roomFor = (values, step, least = step) => Math.max(least, n2(Math.ceil(Math.max(0, ...values) * 1.06 / step) * step));

  window.MasterLabGraph = Object.freeze({ TURN, slopeOf, bestSlope, fit, ENDS, bestLine, lineOf, fitEnds, paper, roomFor });
})();
