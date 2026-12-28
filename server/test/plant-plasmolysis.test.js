import test from "node:test";
import assert from "node:assert/strict";
import { loadTemplateRegistry } from "../scripts/helpers/template-registry.js";
const t = loadTemplateRegistry().registry.plantPlasmolysis;
const q = t.question(1, 1);
test("同一装片的三个所问和单位变式可按题面重建", () => {
  for (const ask of ["flow", "layer", "compare"]) {
    const text = t.question(1, 1, { ask });
    for (const unit of ["0.300 g/mL", "300 g/L"]) {
      const p = t.parseQuestion(text.replace("0.3 g/mL", unit).replace("在另一侧用吸水纸引流", "另一侧吸水纸吸引"));
      assert.equal(p.ok, true, p.message);
      assert.equal(p.fixed.ask, ask);
      assert.equal(t.question(p.p1, p.p2, p.fixed), text);
    }
  }
  const first = q.split("。");
  assert.equal(t.parseQuestion(first[3] + "？" + first.slice(0, 3).join("。")).ok, true);
});
test("失水和复原各与前次观察比较", () => {
  const m = t.model(1, 1);
  assert.match(m.conclusion, /变小.*分离.*变大.*靠近/);
  assert.match(t.stepContext(3 / 6), /清水基线/);
  assert.match(t.stepContext(5 / 6), /经历蔗糖/);
  assert.match(t.model(1, 1, { ask: "layer" }).conclusion, /细胞膜.*液泡膜.*细胞质/);
  assert.match(t.model(1, 1, { ask: "flow" }).conclusion, /吸水纸/);
  for (let i = 0; i <= 6; i++) assert.equal(t.protocolFrame(i / 6).step, Math.min(5, i));
});
test("不补充换液观察，不改写额外条件或所问", () => {
  for (const [from, to] of [
    ["再用清水同样引流并观察", ""],
    ["低倍", "高倍"],
    ["新鲜", "煮熟"],
    ["0.3 g/mL", "30%"],
    ["0.3", "0.5"],
    ["蔗糖", "硝酸钾"],
    ["0.3", "0.5和0.3"],
    ["另一侧", "同一侧"],
    ["先用低倍显微镜观察", ""],
    ["复原。", "复原。并求临界浓度。"],
    ["复原。", "复原。计算失水量。"],
  ]) {
    const text = q.replace(from, to);
    assert.equal(t.parseQuestion(text).ok, false, text);
    assert.equal(t.protocolAssessment(text).ownership, "confirmed");
  }
  assert.equal(t.protocolAssessment("平面镜观察装片，求像距。").ownership, "none");
});

const procedure = q.slice(0, q.indexOf("比较中央液泡"));
test("材料、单项操作或礼貌用语不能代替固定流程请求", () => {
  const concept = "怎样测定紫色洋葱细胞发生质壁分离的临界蔗糖浓度？";
  for (const text of [
    concept,
    "请说明" + concept,
    "将洋葱表皮细胞浸入一系列不同浓度的蔗糖溶液中，观察质壁分离比例，怎样估算细胞液浓度？",
    "观察洋葱表皮时，为什么原生质层的伸缩性比细胞壁大？",
    "请比较不同质量分数的蔗糖溶液中洋葱细胞发生质壁分离的比例。",
    "教材中的洋葱质壁分离与复原实验能不能用于测量细胞液浓度？",
    "在盖玻片一侧滴加蔗糖溶液，另一侧用吸水纸引流。如何统计发生质壁分离的细胞比例？",
    procedure + "比较中央液泡、原生质层位置和细胞大小能否估算渗透压？",
    procedure + concept,
    concept + procedure,
  ]) {
    assert.equal(t.parseQuestion(text).ok, false, text);
    assert.equal(t.protocolAssessment(text).ownership, "none", text);
  }
});
test("请求固定操作时缺项或附加子问只作本地澄清", () => {
  for (const [text, hint] of [
    [procedure, /请单独提出/],
    ["请演示洋葱表皮的质壁分离与复原实验。", /活细胞/],
    [q.replace("0.3", "0.4"), /0.3 g\/mL/],
    [q.replace("再用清水同样引流并观察。", ""), /换回清水/],
    [q + "还需多久才能复原？", /速率/],
    ["再求失水体积。" + q, /失水体积/],
  ]) {
    const a = t.protocolAssessment(text);
    assert.equal(a.ownership, "confirmed", text);
    assert.equal(a.parsed.ok, false);
    assert.match(a.parsed.message, hint);
  }
  for (const ask of ["compare", "flow", "layer"]) {
    const a = t.protocolAssessment(t.question(1, 1, { ask }));
    assert.equal(a.ownership, "complete");
    assert.equal(a.parsed.fixed.ask, ask);
  }
});
test("解题路径只给操作提示，不在学生作答前给出观察表的答案", () => {
  const rows = t.copy(t.model(1, 1)).steps;
  assert.equal(rows.length, 6);
  for (const [title, prompt] of rows) {
    assert.ok(prompt.length < 22);
    assert.doesNotMatch(title + prompt, /变大|变小|与细胞壁分离|逐渐靠近细胞壁|净失水|净吸水/);
  }
  assert.match(t.stepContext(2 / 6), /0\.3 g\/mL.*另一侧.*吸水纸.*重复/);
  assert.match(t.stepContext(4 / 6), /清水.*吸水纸/);
  assert.match(t.stepContext(3 / 6), /渗透作用/);
});
test("共用装片、低倍视野和六个入口，动态记录不写入题干", () => {
  const html = t.visual();
  assert.equal((html.match(/data-experiment-step=/g) || []).length, 6);
  assert.equal((html.match(/data-slide\b/g) || []).length, 1);
  assert.equal((html.match(/data-cell="/g) || []).length, 12);
  for (const marker of ["data-paper", "data-wick", "data-drop", "data-liquid", "data-replay", "data-experiment-reset"])
    assert.ok(html.includes(marker));
  assert.doesNotMatch(html, /data-bio-record=|data-verdict=/);
  assert.doesNotMatch(t.question(1, 1), /变小|变大|净失水|净吸水/);
  // 步骤名从第一步起就和预测题一起显示，不能提前写出结果
  const names = [...html.matchAll(/data-experiment-step="\d">([^<]+)</g)].map((match) => match[1]);
  assert.equal(names.length, 6);
  assert.doesNotMatch(names.join(), /失水|吸水|复原|分离|变小|变大/);
});
