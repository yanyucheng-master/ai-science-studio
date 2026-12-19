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

test("数值先于字符兼容处理，幂或无定义下标均不得拼接到数值末尾", () => {
  for (const mark of [..."⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉", "⁻²", "^2", "＾２"]) {
    const reason = /[₀-₉]/.test(mark) ? /下标/ : /上标/;
    for (const text of [
      q(2, "10" + mark, 10),
      q(2, 1, "10" + mark),
      q("1" + mark, 10, 10),
      "电压１０" + mark + "V加在5Ω纯电阻两端，通电10s，求热量。",
      Q.question(2, 5, { ...Q.defaults(), view: "current" }).replace("60s", "10" + mark + "s"),
    ]) {
      const p = Q.parse(text),
        plan = Q.plan(text);
      assert.equal(p.ok, false, text);
      assert.match(p.message, reason);
      assert.match(p.message, /十进制/);
      assert.equal(plan.owned, true);
      assert.equal(plan.ok, false);
      assert.equal(plan.parse.message, p.message);
      assert.equal("p2" in plan.parse, false);
      assert.equal(
        Q.comparison(text, { params: [2, 102], mode: { constraint: "I", time: 10, unit: "s" } }),
        null,
      );
    }
  }
});

test("十进制与全角等价，显式 102 保留；超限、带圈数字、空格拼数均拒绝", () => {
  for (const [text, heat] of [
    ["电流2A，电阻100Ω，通电10s，求热量。", 4000],
    ["电流２Ａ，电阻１００Ω，通电１０ｓ，求热量。", 4000],
    [q(2, 102, 10), 4080],
    [q(2, 1, 102), 408],
    [q(2, 1, "１００"), 400],
    [q(2, "１０．５", 10), 420],
    [q(2, 1, "１０．５"), 42],
    [q(1, 2000, 3600), 7200000],
  ]) {
    const parsed = Q.parse(text);
    assert.equal(parsed.ok, true, text);
    assert.equal(C.model(parsed.p1, parsed.p2, parsed.fixed).Q, heat);
  }
  for (const text of [
    q(2, "１ ０", 1),
    q(2, "10②", 10),
    q(2, "１０₋²", 1),
    q(2, "10⁴", 1),
    q(2, 1, "１０⁴"),
    q(2, 10000, 1),
    q(2, 1, 10000),
  ]) {
    assert.equal(Q.parse(text).ok, false, text);
  }
});

test("工具包统一注册，原题核对、反馈、单位折算和固定条件一致", async () => {
  const { registry, loadFailures } = (
    await import("../scripts/helpers/template-registry.js")
  ).loadTemplateRegistry();
  const j = registry.jouleHeating;
  assert.ok(j);
  assert.ok(!loadFailures.some((e) => e.file.includes("joule-heating")));
  for (const [text, heat] of [
    [q(".5", 5, 10), 12.5],
    [q(2, ".5", 10), 20],
    [q(2, 1, ".5"), 2],
  ]) {
    const value = j.parseQuestion(text);
    assert.equal(value.ok, true, text);
    assert.equal(j.model(value.p1, value.p2, value.fixed).Q, heat);
  }
  assert.equal(j.parseQuestion(q(2, "..5", 10)).ok, false);
  assert.equal(j.parseQuestion(q(2, ".5", 10) + "另有5Ω。").ok, false);
  const good = "电流2000mA，电阻10Ω，通电1min，求热量。";
  const p = j.parseQuestion(good);
  assert.equal(p.ok, true, p.message);
  assert.equal(j.checkQuestion(good, 2, 10, p.fixed).ok, true);
  assert.equal(j.checkQuestion(good, 2, 10, { ...p.fixed, time: 60 }).ok, false);
  assert.equal(j.checkQuestion(good, 2, 10, { ...p.fixed, constraint: "U" }).ok, false);
  const values = Array.from(j.strict.used(2, 10, p.fixed), (x) => [x.cls, x.value]);
  assert.deepEqual(values, [
    ["current", 2],
    ["resistance", 10],
    ["time", 60],
  ]);
  for (const q of ["电流2A，电阻10²Ω，通电10s，求热量。", "电流2A，电阻１Ω，通电10₂s，求热量。"]) {
    assert.equal(j.parseQuestion(q).ok, false);
    assert.equal(j.checkQuestion(q, 2, 102, { ...Q.defaults(), time: 10 }).ok, false);
    assert.match(j.inputProblem(q), /十进制/);
  }
  assert.match(j.inputProblem("R₁=5Ω与R₂=10Ω串联，电流2A，通电10s，求R₂产生的热量。"), /多个电阻/);
  assert.equal(j.inputProblem("一台电炉接在220V电源两端，电阻44Ω，求电流。"), "");
  assert.equal(j.inputProblem("使用10² cm²的受力面积，压力20N，求压强。"), "");
});

test("电器背景不能把吸热、放热、热平衡温度等问题变成电阻发热", () => {
  const water = "将 0.2kg、75℃ 的热水与 0.3kg、25℃ 的冷水混合，不计热量损失，";
  for (const intro of ["", "电炉已断电，", "电流表和电阻放在桌边。", "教室原有两台220V电炉。"])
    for (const ask of [
      "求冷水吸收的热量。",
      "求热水放出的热量。",
      "求热平衡温度和冷水吸收的热量。",
      "热水放出的热量是多少焦耳？",
      "求放出的热量。",
    ]) {
      for (const q of [intro + water + ask, water + ask + intro]) {
        assert.equal(Q.plan(q).owned, false, q);
        assert.equal(Q.parse(q).ok, false, q);
      }
    }
});

test("焦耳仅作单位时不推断发热，电动机绕组的真实子问仍需完整核对", () => {
  const motor = "电动机两端电压12V，电流2A，通电10s，";
  for (const ask of [
    "求消耗的电能是多少焦耳？",
    "求电能。",
    "求输入电能（单位：焦耳）。",
    "计算电流做的功是多少焦耳？",
    "电动机消耗的电能是多少焦耳？",
    "求电能和功率。",
    "求做功多少焦耳？",
    "求多少焦耳？",
    "求绕组消耗的电能是多少焦耳？",
  ]) {
    for (const q of [motor + ask, ask + motor]) {
      assert.equal(Q.plan(q).owned, false, q);
      assert.equal(Q.parse(q).ok, false, q);
      assert.doesNotMatch(Q.parse(q).message, /缺绕组|暂不处理电动机/);
    }
  }
  for (const ask of [
    "求绕组产生的热量。",
    "求该绕组产生的热量是多少焦耳？",
    "求电动机线圈的发热量。",
    "绕组产生的热量是多少焦耳？",
  ]) {
    for (const q of [motor + ask, ask + motor]) assert.match(Q.plan(q).parse.message, /缺绕组电阻/, q);
  }
  for (const ask of [
    "求输入电能和绕组产生的热量。",
    "求绕组热量、电能。",
    "求消耗的电能。另求电动机绕组发热量。",
  ]) {
    assert.match(Q.plan(motor + ask).parse.message, /联合所问/, ask);
  }
});

test("公共预检与模板判读保持一致，电能回退不附加绕组提示", async () => {
  const { sandbox, registry } = (
    await import("../scripts/helpers/template-registry.js")
  ).loadTemplateRegistry();
  const c = sandbox.MasterLabQuestionConditions;
  const water = "电炉已断电，将 0.2kg、75℃ 的热水与 0.3kg、25℃ 的冷水混合，不计热量损失，求冷水吸收的热量。";
  const p = registry.heatBalance.parseQuestion(water, { gradeLevel: "junior" });
  assert.equal(p.ok, true, p.message);
  assert.equal(registry.heatBalance.model(p.p1, p.p2, p.fixed).metrics[2], 45);
  assert.equal(0.3 * 4200 * (45 - 25), 25200);
  const motor = "电动机两端电压12V，电流2A，通电10s，";
  for (const q of [water, motor + "求消耗的电能是多少焦耳？", motor + "求输入电能。"]) {
    assert.equal(c.inspect(q, { forExperiment: true }), null, q);
    assert.equal(c.templateInputIssue(q), null, q);
    assert.equal(registry.jouleHeating.parseQuestion(q).ok, false);
  }
  for (const [q, reason] of [
    [motor + "求绕组产生的热量。", /缺绕组电阻/],
    ["求热量。电阻10²Ω，电流2A，通电10s。", /上标/],
    ["电阻10Ω，电流2A，通电10₂s，求热量。", /下标/],
    ["电阻5Ω，电流2A，通电60s，求热量。电压=？", /联合所问/],
  ]) {
    assert.match(c.inspect(q, { forExperiment: true }).message, reason);
    assert.match(c.templateInputIssue(q).message, reason);
  }
});

test("不能用背景电动机冒充所求绕组，倒序联合所问也要拆问", () => {
  const background = "电动机已关闭。电流2A通过5Ω电阻，通电10s，求该电阻产生的热量。";
  const plan = Q.plan(background);
  assert.equal(plan.ok, false);
  assert.doesNotMatch(plan.parse.message, /绕组/);
  assert.match(Q.plan("电流2A，电阻5Ω，通电60s，求电压和热量。").parse.message, /联合所问/);
  assert.equal(Q.plan("电流2A，电阻5Ω，通电10s，求电流做功多少焦耳？").owned, false);
  assert.equal(Q.plan("电流2A，电阻5Ω，通电10s，求电阻的功率和消耗的电能。").owned, false);
});

test("绕组发热的问词与动态助词不改变所问对象或预检缺项", async () => {
  const { sandbox } = (await import("../scripts/helpers/template-registry.js")).loadTemplateRegistry();
  const preflight = sandbox.MasterLabQuestionConditions;
  const motor = "电动机两端电压12V，电流2A，通电10s，";
  for (const ask of [
    "绕组产生多少热量？",
    "绕组产生了多少热量？",
    "问绕组产生多少热量？",
    "问：该线圈放出了多少热量？",
    "请问电动机的绕组产生了多少热量？",
  ]) {
    for (const text of [motor + ask, ask + motor]) {
      const plan = Q.plan(text);
      assert.equal(plan.owned, true, text);
      assert.equal(plan.localOnly, true);
      assert.equal(plan.ok, false);
      assert.match(plan.parse.message, /缺绕组电阻.*确认通过该绕组的电流/);
      assert.equal(preflight.templateInputIssue(text).message, plan.parse.message);
      assert.equal(Q.parse(text).message, plan.parse.message);
    }
  }
  const known = motor + "已知绕组电阻3Ω，问绕组产生了多少热量？";
  assert.match(Q.plan(known).parse.message, /暂不处理电动机绕组/);
  assert.match(Q.plan(motor + "问绕组产生了多少热量和输入电能？").parse.message, /联合所问/);
});

test("问和了不把整机输入、电功或其他对象的热量转成绕组发热", () => {
  const motor = "电动机两端电压12V，电流2A，通电10s，";
  for (const ask of [
    "问电动机消耗了多少电能？",
    "问输入的电能是多少焦耳？",
    "电流做了多少功？",
    "问绕组中的电流是多少？",
    "问水吸收了多少热量？",
    "问冷水吸收了多少焦耳的热量？",
  ]) {
    assert.equal(Q.plan(motor + ask).owned, false, ask);
  }
});
