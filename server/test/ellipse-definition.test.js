import test from "node:test";
import assert from "node:assert/strict";
import { loadTemplateRegistry } from "../scripts/helpers/template-registry.js";
const t = loadTemplateRegistry().registry.ellipseDefinition;
const q = t.question(5, 3),
  book = "椭圆的焦点为(−2,0)、(2,0)，经过点(5/2,−3/2)，求标准方程。";
test("教材例1由两段距离平方45/2与5/2得2a=2√10", () => {
  const p = t.parseQuestion(book);
  assert.equal(p.ok, true, p.message);
  const m = t.model(p.p1, p.p2, p.fixed);
  assert.equal(m.equation, "x²/10 + y²/6 = 1");
  assert.equal(m.sum, "2√10");
  assert.equal(t.question(p.p1, p.p2, p.fixed), book);
  const pt = t.geometry({ ...m, probe: 0 });
  assert.ok(Math.abs(pt.x - 2.5) < 1e-10 && Math.abs(pt.y + 1.5) < 1e-10);
  assert.ok(t.strict.checkFixed(p.fixed, 9, 2));
  assert.ok(t.strict.checkFixed(p.fixed, 10, 3));
});
test("端点、独立有理点、换轴及定长绳", () => {
  for (const [a, c, B] of [
    [5, 3, 16],
    [1, 0.01, 0.9999],
    [10, 9.99, 0.1999],
    [3, 1, 8],
  ])
    for (const axis of ["x", "y"]) {
      const text = t.question(a, c, { ...t.fixedWithDefaults(), axis });
      const p = t.parseQuestion(text);
      assert.ok(p.ok, p.message);
      assert.equal(p.fixed.axis, axis);
      const m = t.model(a, c, p.fixed);
      assert.equal(m.B, B);
      for (let i = 0; i <= 100; i++) {
        const g = t.geometry({ ...m, probe: i });
        assert.ok(Math.abs(g.d1 + g.d2 - 2 * a) < 1e-10);
        const [u, v] = axis === "x" ? [g.x, g.y] : [g.y, g.x];
        assert.ok(Math.abs((u * u) / a / a + (v * v) / B - 1) < 1e-10);
      }
    }
  const m = t.model(5, 3);
  const g = t.geometry({ ...m, probe: (Math.acos(0.6) * 50) / Math.PI });
  assert.ok(Math.abs(g.d1 - 6.8) < 1e-9 && Math.abs(g.d2 - 3.2) < 1e-9);
  assert.equal(t.model(5, 3, t.parseQuestion(q.replace("x轴", "y轴")).fixed).equation, "x²/16 + y²/25 = 1");
});
test("仅在明确要求本地椭圆且参数非法时提示，绝不夹取", () => {
  for (const [from, to] of [
    ["c=3", "c=0"],
    ["c=3", "c=5"],
    ["c=3", "c=7"],
    ["a=5", "a=-2"],
    ["a=5", "a=10.01"],
    ["c=3", "c=2.001"],
    ["c=3", "c=2、c=3"],
    ["a=5", "a=4，a=5"],
  ]) {
    const bad = q.replace(from, to);
    assert.equal(t.parseQuestion(bad).ok, false, bad);
    assert.match(t.inputProblem(bad), /c < a|不同数值/, bad);
  }
});
test("合法但题型、数值角色或所问不在支持范围时不截断全站分流", () => {
  const boundary = "已知椭圆两焦点和离心率，如何确定长轴长？";
  for (const text of [
    boundary,
    boundary.replace("确定", "求"),
    "已知椭圆中心在原点，焦点在x轴，长轴长10，短轴长8，求标准方程。",
    "椭圆的中心为原点，焦点在x轴上，半长轴a=5、半焦距c=3，求离心率。",
    q.replace("半焦距c", "焦距2c"),
    q.replace("原点", "(1,1)"),
    q.replace("x轴", "x轴或y轴"),
    q.replace("焦点在x轴上，", ""),
    q.replace("距离和", "距离和与切线"),
    q.replace("轨迹", "轨迹，求周长"),
    q.replace("a=5", "a=√26"),
    book.replace("5/2", "7/2"),
    "椭圆的中心为原点，焦点在x轴上，半长轴a=5、半焦距c=3，求标准方程和离心率。",
  ]) {
    assert.equal(t.parseQuestion(text).ok, false, text);
    assert.equal(t.inputProblem(text), "", text);
  }
  assert.equal(t.inputProblem("求双曲线的标准方程，a=5，c=7。"), "");
  assert.equal(t.inputProblem(q), "");
  assert.equal(t.inputProblem(book), "");
});
