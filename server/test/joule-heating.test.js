import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
const box = { console };
box.window = box;
for (const name of ["physics-extra", "joule-heating-core", "joule-heating-questions"])
  vm.runInNewContext(await readFile(new URL("../../web/" + name + ".js", import.meta.url), "utf8"), box);
const C = box.MasterLabJouleCore,
  Q = box.MasterLabJouleQuestions,
  q = (I, R, t) => `恒定${I}A通过${R}Ω电阻，通电${t}s，求该电阻产生的热量。`;
test("independent heat controls and textbook exercise", () => {
  for (const [a, r, t, want] of [
    [2, 5, 60, 1200],
    [1, 5, 60, 300],
    [2, 5, 120, 2400],
    [2, 2, 60, 480],
  ]) {
    const p = Q.parse(q(a, r, t));
    assert.equal(p.ok, true, p.message);
    assert.equal(C.model(p.p1, p.p2, p.fixed).Q, want);
  }
});
test("fixed current and voltage, resistance proportionality versus reciprocal", () => {
  const f = Q.defaults();
  assert.equal(C.model(2, 10, { ...f, time: 10 }).Q, 400);
  assert.equal(C.model(10, 10, { ...f, time: 10, constraint: "U" }).Q, 100);
  assert.equal(C.model(10, 5, { ...f, time: 10, constraint: "U" }).Q, 200);
});
test("unchanged bank stove, minutes and current", () => {
  const p = Q.parse("一只电炉接在 220V 电路中，电阻为 44Ω，通电 10 分钟产生多少热量？");
  assert.equal(p.ok, true, p.message);
  const m = C.model(p.p1, p.p2, p.fixed);
  assert.equal(m.I, 5);
  assert.equal(m.seconds, 600);
  assert.equal(m.Q, 660000);
});
test("whole text: question first, reordered conditions, separators and equivalent mA/min", () => {
  for (const sep of ["，", " ", "、", "", "\n；"]) {
    const p = Q.parse(["求该电阻产生的热量", "通电1min", "电阻5Ω", "恒定电流2000mA"].join(sep));
    assert.equal(p.ok, true, p.message);
    assert.equal(C.model(p.p1, p.p2, p.fixed).Q, 1200);
  }
});
test("all canonical questions and comparison domains roundtrip", () => {
  for (const f of [
    Q.defaults(),
    { ...Q.defaults(), constraint: "U", time: 10, unit: "min" },
    { ...Q.defaults(), view: "current" },
    { ...Q.defaults(), view: "resistance" },
  ]) {
    const p = Q.parse(Q.question(2, 5, f));
    assert.equal(p.ok, true, p.message);
    assert.equal(JSON.stringify(p.fixed), JSON.stringify(f));
  }
});
test("missing, motor and unsupported asks remain local without default answers", () => {
  for (const text of [
    "电动机两端10V，电流2A，通电60s，求绕组产生的热量。",
    "恒定2A通过5Ω电阻，求热量。",
    q(2, 5, 60) + "求温度。",
    q(2, 5, 60) + "电阻为10Ω。",
    q(2, 5, 60) + "<b>标记</b>",
    q(2, 5, 60).replace("60s", "60"),
    q(2, 5, 60).replace("5Ω", "5Ω（反应后）"),
    q(2, 5, 60).replace("恒定2A", "电阻为2A"),
  ]) {
    assert.equal(Q.parse(text).ok, false, text);
    assert.equal(Q.plan(text).owned, true, text);
    assert.equal(Q.plan(text).localOnly, true);
  }
});
test("ordinary concepts and existing physical goals are not owned", () => {
  for (const text of [
    "焦耳定律是什么？",
    "一个5Ω电阻两端电压10V，求电流。",
    "小灯泡电压2V，电流0.5A，求电功率。",
    "平面镜成像，物距20cm物高5cm，求像距。背景讲焦耳定律和发热。",
  ])
    assert.equal(Q.plan(text).owned, false, text);
});
test("heat in a background sentence cannot extend a different actual ask", () => {
  for (const text of [
    "平面镜成像，物体距镜面20cm，物高5cm，求像距和物像距离及像高。背景介绍电炉的热量。",
    "电炉的热量关系在展板上。平面镜成像，物体距镜面20cm，物高5cm，求像距和物像距离及像高。",
  ])
    assert.equal(Q.plan(text).owned, false, text);
});
test("raw decimal precision is checked before floating conversion, including underflow", () => {
  for (const a of ["0." + "0".repeat(400) + "1", "0000000000000000000000000000002", ".0001"])
    assert.equal(Q.parse(q(a, 5, 60)).ok, false);
  assert.equal(Q.parse("恒定0.5mA通过5Ω电阻，通电60s，求热量。").ok, false);
});
test("unsupported joint asks cannot disappear during condition-word consumption", () => {
  for (const join of ["和", "与", "及", "、"])
    for (const noun of ["电流", "电压", "温度", "功率"])
      assert.equal(Q.parse(q(2, 5, 60).replace("热量。", "热量" + join + noun + "。")).ok, false);
});
test("reject negative, nonfinite, zero resistance and excess precision; known zeros exact", () => {
  for (const text of [q(-1, 5, 60), q(2, 0, 60), q(2, 5, -1), q(2.0001, 5, 60), q(2, 5, 3601)])
    assert.equal(Q.parse(text).ok, false, text);
  assert.equal(C.model(0, 5, Q.defaults()).Q, 0);
  assert.equal(C.model(2, 5, { ...Q.defaults(), time: 0 }).Q, 0);
  assert.notEqual(C.fmt(C.model(0.001, 0.1, { ...Q.defaults(), time: 0.01 }).Q).text, "0");
});
test("right outside resistor is not container heat", () => {
  const g = C.pair(C.model(2, 5, { ...Q.defaults(), time: 10, view: "current" }));
  assert.equal(g.I2, 1);
  assert.equal(g.Q1, 200);
  assert.equal(g.Q2, 50);
  assert.equal(g.external, true);
});
test("comparison restore validates a whitelist without changing original conditions", () => {
  const text = q(2, 5, 60),
    c = { params: [10, 10], mode: { constraint: "U", time: 10, unit: "s" } };
  assert.ok(Q.comparison(text, c));
  assert.equal(Q.parse(text).fixed.constraint, "I");
  assert.equal(Q.comparison(text, { ...c, mode: { ...c.mode, x: 1 } }), null);
  assert.equal(Q.comparison(text, { ...c, params: [10, 0] }), null);
  assert.equal(Q.comparison(text, { ...c, params: ["10", 10] }), null);
});

test("unit-bearing resistance and circuit component numbers have different roles", () => {
  for (const [q, expected] of [
    ["电流2A，电阻10Ω，通电10s，求热量。", 400],
    ["电流2A，电阻为10Ω，通电10s，求热量。", 400],
    ["电流2A，电阻2Ω，通电1min，求热量。", 480],
    ["电流2A，电阻1.25欧姆，通电10s，求热量。", 50],
    ["求产生的热量？电压=12V，电阻16Ω，通电20s。", 180],
    ["求热量。电阻2欧，电流2000mA，时间1分钟。", 480],
  ]) {
    const result = Q.plan(q);
    assert.equal(result.ok, true, q);
    const { p1, p2, fixed } = result.parse;
    assert.equal(C.model(p1, p2, fixed).Q, expected, q);
  }
  for (const question of [
    "电阻1为10Ω，电阻2为5Ω，电流2A，通电10s，求热量。",
    "R₁=5Ω与R₂=10Ω串联，电流2A，通电10s，求R₂产生的热量。",
    "R1=5Ω、R2=10Ω，电压10V，通电10s，求热量。",
    "电阻5Ω和10Ω并联，电压10V，通电10s，求热量。",
  ]) {
    const plan = Q.plan(question);
    assert.equal(plan.ok, false, question);
    assert.equal(plan.localOnly, true);
    assert.match(plan.parse.message, /多个电阻|编号/);
  }
});

test("a second requested quantity is not a given, even across sentence boundaries", () => {
  for (const tail of [
    "、电压？",
    "，电压？",
    "。电压=？",
    "；电压是多少？",
    "。U＝？",
    "？再求电压。",
    "。电流？",
    "，求电阻？",
  ]) {
    const plan = Q.plan("电流2A通过5Ω电阻，通电60s，求热量" + tail);
    assert.equal(plan.ok, false, tail);
    assert.equal(plan.localOnly, true);
    assert.match(plan.parse.message, /联合所问/, tail);
  }
  for (const given of ["电压10V", "电压为10V", "电压=10V"]) {
    const p = Q.parse("求热量。" + given + "，电阻5Ω，通电60s。");
    assert.equal(p.ok, true, given);
    assert.equal(C.model(p.p1, p.p2, p.fixed).Q, 1200);
  }
});

test("distinguish unsupported operating conditions from missing winding resistance", () => {
  const missing = Q.plan("电动机端电压10V，电流2A，通电60s，求绕组产生的热量。");
  assert.equal(missing.ok, false);
  assert.match(missing.parse.message, /缺绕组电阻/);
  for (const text of [
    "电动机绕组电阻为5Ω，电流2A，通电60s，求绕组产生的热量。",
    "通过电动机绕组的电流为2.5A，通电40s，绕组电阻3.2欧姆，求绕组热量。",
  ]) {
    const plan = Q.plan(text);
    assert.equal(plan.ok, false);
    assert.match(plan.parse.message, /暂不处理电动机绕组/);
    assert.doesNotMatch(plan.parse.message, /还缺|缺少|未给/);
  }
  const change = Q.plan("保持12V，将8Ω电阻换为16Ω，通电20s，求换入电阻产生的热量。");
  assert.equal(change.ok, false);
  assert.match(change.parse.message, /换阻/);
  assert.doesNotMatch(change.parse.message, /其他子问|联合所问/);
});
