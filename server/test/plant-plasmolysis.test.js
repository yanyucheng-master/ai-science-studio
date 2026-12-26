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
