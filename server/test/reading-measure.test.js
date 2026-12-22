// 刻度尺、秒表、温度计、托盘天平、弹簧测力计的读数练习（2026-12-22）：题目固定、操作没做对不能填、错因、不露答案。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

function load() {
  const { registry, sandbox } = loadTemplateRegistry();
  const labs = { ...sandbox.MasterLabLengthTime, thermo: sandbox.MasterLabThermometer.lab, balance: sandbox.MasterLabMassForce.balance, spring: sandbox.MasterLabMassForce.spring };
  return { registry, sandbox, Reading: sandbox.MasterLabReading, specs: Object.fromEntries(Object.values(labs).map(lab => [lab.id, lab])) };
}
const IDS = ['rulerReading', 'stopwatchReading', 'thermometerReading', 'balanceReading', 'springScaleReading'];
const near = (a, b) => Math.abs(a - b) < 1e-6;

// 按正确做法操作到可以填数；返回正确示数（基准单位）
const operate = {
  rulerReading(act, q) { act('straight'); act('shift', 0); act('view', 'front'); return q.truth; },
  stopwatchReading(act, q) {
    if (q.choice === 2) { act('start', 1000); act('stop', 1000 + 41234); }
    act('big', '30'); act('small', '0.5');
    return q.choice === 2 ? 41.2 : q.truth;
  },
  thermometerReading(act, q) { act('known', '1'); act('put', String(q.place.cold ? 0 : q.kinds.indexOf('good'))); act('steady'); act('view', 'level'); return q.truth; },
  balanceReading(act, q) {
    act('zero');
    for (let i = 0; i < Math.abs(q.nut); i++) act('nut', q.nut > 0 ? 'right' : 'left');
    act('object', 'left');
    let rest = q.cells;
    [100, 50, 20, 20, 10, 5].forEach((weight, index) => { if (rest >= weight * 5) { act('weight', String(index)); rest -= weight * 5; } });
    act('rider', rest);
    return q.truth;
  },
  springScaleReading(act, q) { act('known', '0.2'); for (let i = 0; i < Math.abs(q.offset); i++) act('adjust', q.offset > 0 ? 'up' : 'down'); act('load'); return q.truth; }
};
const typed = (id, value) => id === 'stopwatchReading'
  ? { values: { min: String(Math.floor(value / 60)), s: String(Number((value % 60).toFixed(1))) } }
  : { text: String(value), unit: { rulerReading: 'cm', thermometerReading: '℃', balanceReading: 'g', springScaleReading: 'N' }[id] };

test('每题示数固定，落在小格上，不超出仪器能测的范围', () => {
  const one = load(), two = load();
  const rule = {
    rulerReading: q => q.mm % 10 !== 0 && q.mm > 30 && q.mm < 70,
    stopwatchReading: q => q.choice === 2 || (near(q.truth * 10, Math.round(q.truth * 10)) && q.truth > 60 && q.truth < 900),
    thermometerReading: q => Number.isInteger(q.truth) && q.truth % 10 !== 0 && q.truth > q.low && q.truth < q.low + 30 && q.truth >= -30 && q.truth <= 110 && (q.place.cold ? q.truth < 0 : q.truth > 0),
    balanceReading: q => near(q.truth, q.cells * 0.2) && q.cells % 5 !== 0 && q.truth < 200 && q.nut !== 0 && q.rider > 0,
    springScaleReading: q => near(q.truth, q.cells * 0.2) && q.cells % 5 !== 0 && q.truth > 0 && q.truth < 5 && q.offset !== 0
  };
  for (const id of IDS) for (let p2 = 1; p2 <= one.registry[id].params[1].max; p2++) {
    const seen = new Set();
    for (let number = 1; number <= one.Reading.COUNT; number++) {
      const q = one.specs[id].puzzle(number, p2);
      assert.equal(q.truth, two.specs[id].puzzle(number, p2).truth);
      assert.ok(rule[id](q), `${id} ${number} ${p2} ${JSON.stringify(q)}`);
      seen.add(q.truth);
    }
    if (!(id === 'stopwatchReading' && p2 === 2)) assert.ok(seen.size >= 6, `${id} ${p2} 只有 ${seen.size} 种示数`);
  }
});

test('按正确步骤操作后都能填、都能读对；读对以前任何文字里都没有示数', () => {
  for (const id of IDS) {
    const { registry, Reading, specs } = load();
    const t = registry[id], lab = Reading.labs[id];
    for (let p2 = 1; p2 <= t.params[1].max; p2++) for (const number of [1, 2, 7, 18, 33, 40]) {
      const q = specs[id].puzzle(number, p2), act = (action, value) => lab.act(action, value, number, p2);
      const words = () => { const c = t.content(number, p2); return JSON.stringify({ ...c, visualHtml: c.visualHtml.replace(/<svg class="rl-meter"[\s\S]*?<\/svg>\s*<\/div>/, m => m.match(/aria-label="[^"]*"/)[0]), model: { ...c.model, question: null, s: null, visual: null } }) + t.question(number, p2); };
      lab.act('answer', typed(id, Math.abs(q.truth || 9.9)), number, p2);
      assert.equal(t.model(number, p2).s.tries, 0, `${id} 没操作就不能提交`);
      const truth = operate[id](act, q);
      const value = specs[id].describe(t.model(number, p2).s, q).value;
      assert.ok(!words().includes(value) && !words().includes(value.replace(/ /g, '')), `${id} ${number} ${p2} 提前露出 ${value}`);
      assert.match(t.model(number, p2).contextParameters, /不要猜测或代答/);
      act('answer', typed(id, truth));
      const model = t.model(number, p2);
      assert.equal(model.s.solved, true, `${id} ${number} ${p2} ${truth} ${JSON.stringify(model.s.feedback)}`);
      assert.ok(words().includes(value), `${id} ${number} ${p2}`);
      assert.doesNotMatch(words(), /NaN|undefined|null cm|Infinity/);
      act('redo'); assert.equal(t.model(number, p2).s.solved, false);
    }
  }
});

test('刻度尺：没放正、斜着看、零刻度线在物体里面都不能填；没对准零刻度线时要相减', () => {
  const { registry, Reading, specs } = load();
  const lab = Reading.labs.rulerReading, s = () => registry.rulerReading.model(3, 1).s, q = specs.rulerReading.puzzle(3, 1);
  const act = (a, v) => lab.act(a, v, 3, 1), ready = () => specs.rulerReading.ready(s(), q);
  act('shift', -10); act('view', 'front'); assert.equal(ready(), false);
  act('straight'); assert.equal(ready(), true);
  act('view', 'left'); assert.equal(ready(), false); act('view', 'front');
  act('shift', 4); assert.equal(ready(), false);
  act('shift', -10);
  act('answer', typed('rulerReading', Number((q.truth + 1).toFixed(1)))); assert.match(s().feedback.text, /没有对准零刻度线/);
  act('answer', typed('rulerReading', q.truth)); assert.equal(s().solved, true);
  assert.match(registry.rulerReading.model(3, 1).conclusion, /相减/);
});

test('秒表：自己计时用真实经过的时间，停表后才能读；看错内外圈、忘了分钟各有提示', () => {
  const { registry, Reading, specs } = load();
  const lab = Reading.labs.stopwatchReading, s = p2 => registry.stopwatchReading.model(2, p2).s;
  const act = (a, v) => lab.act(a, v, 2, 2);
  act('big', '30'); act('small', '0.5');
  assert.equal(act('start').animate, true);
  assert.deepEqual(Object.keys(lab.frame(2, 2)).sort(), ['minute', 'second']); assert.equal(specs.stopwatchReading.ready(s(2)), false);
  lab.leave(2, 2); act('start', 5000); act('stop', 5000 + 1500); assert.equal(s(2).elapsed, 1.5); assert.equal(specs.stopwatchReading.ready(s(2)), false); // 太短
  act('start', 9000); assert.equal(s(2).running, false); // 要先复位
  act('reset'); act('start', 10000); lab.leave(2, 2); assert.equal(s(2).running, false); assert.equal(s(2).elapsed, 0); // 换题就停表
  act('start', 20000); act('stop', 20000 + 8765); assert.equal(s(2).elapsed, 8.7); assert.equal(lab.frame(2, 2), null);
  act('answer', typed('stopwatchReading', 8.7)); assert.equal(s(2).solved, true);
  assert.match(registry.stopwatchReading.model(2, 2).conclusion, /平均每次脉搏约 0\.87s/);
  const say = (truth, read) => specs.stopwatchReading.mistake({ elapsed: truth }, {}, read);
  assert.match(say(101.5, 71.5), /内圈/); assert.match(say(101.5, 41.5), /分钟不对/);
  assert.match(say(101.5, 101.6), /一个小格/); assert.match(say(101.5, 101), /零点几秒/);
  const blank = Reading.checkCompound({ values: { min: '1', s: '' }, truth: 60, units: { min: 60, s: 1 }, mistakes: () => '' });
  assert.equal(blank.counted, false);
});

test('温度计：三种错误放法和三种错误读法都不能填；零下漏写负号、数反方向有提示', () => {
  const { registry, Reading, specs } = load();
  const lab = Reading.labs.thermometerReading, q = specs.thermometerReading.puzzle(5, 2), s = () => registry.thermometerReading.model(5, 2).s;
  const act = (a, v) => lab.act(a, v, 5, 2), ready = () => specs.thermometerReading.ready(s(), q);
  assert.deepEqual([...q.kinds].sort(), ['bottom', 'good', 'shallow', 'wall']);
  act('known', '1');
  for (const kind of ['bottom', 'wall', 'shallow']) { assert.equal(act('put', String(q.kinds.indexOf(kind))).later, undefined); assert.equal(s().note.tone, 'bad'); }
  assert.equal(act('put', String(q.kinds.indexOf('good'))).later, 'steady'); act('view', 'level'); assert.equal(ready(), false); // 还没稳定
  act('steady');
  for (const view of ['out', 'above', 'below']) { act('view', view); assert.equal(ready(), false); }
  act('view', 'level'); assert.equal(ready(), true);
  const say = (truth, read) => specs.thermometerReading.mistake({}, { truth }, read);
  assert.match(say(-13, 13), /负号/); assert.match(say(-13, -27), /方向反了/); assert.match(say(36, 35), /一个小格/); assert.match(say(36, 30), /不是正好在大刻度/); assert.match(say(36, 36.3), /不用再往下估读/);
  assert.match(registry.thermometerReading.content(1, 4).visualHtml, /inputmode="text"/); // 要能输入负号
  assert.match(registry.thermometerReading.content(1, 1).visualHtml, /inputmode="decimal"/);
});

test('天平：先归零、调平才能放物体；放反、没平衡都不能填；读右端、漏加游码有提示', () => {
  const { registry, Reading, specs, sandbox } = load();
  const lab = Reading.labs.balanceReading, q = specs.balanceReading.puzzle(4, 3), s = () => registry.balanceReading.model(4, 3).s;
  const act = (a, v) => lab.act(a, v, 4, 3), ready = () => specs.balanceReading.ready(s(), q);
  act('object', 'left'); assert.equal(s().object, ''); assert.match(s().note.text, /零刻度线/);
  act('zero'); act('object', 'left'); assert.equal(s().object, ''); assert.match(s().note.text, /平衡螺母/);
  for (let i = 0; i < Math.abs(q.nut); i++) act('nut', q.nut > 0 ? 'right' : 'left');
  assert.equal(s().leveled, true); assert.equal(sandbox.MasterLabMassForce.tilt(s(), q), 0);
  act('object', 'right'); assert.equal(s().note.tone, 'bad'); assert.equal(ready(), false);
  act('object', 'left'); assert.equal(ready(), false);
  let rest = q.cells;
  [100, 50, 20, 20, 10, 5].forEach((weight, index) => { if (rest >= weight * 5) { act('weight', String(index)); rest -= weight * 5; } });
  assert.equal(ready(), false); act('rider', rest); assert.equal(ready(), true);
  const sum = (q.cells - rest) / 5, say = read => specs.balanceReading.mistake(s(), q, read);
  assert.match(say(sum), /还要加上游码/); assert.match(say(Number((q.truth + 0.8).toFixed(1))), /游码右端/); assert.match(say(rest * 0.2), /只读了游码/);
});

test('测力计：没调零就测会提醒，指针位置随零点一起偏；调零后才能填', () => {
  const { registry, Reading, specs } = load();
  const lab = Reading.labs.springScaleReading, q = specs.springScaleReading.puzzle(6, 1), s = () => registry.springScaleReading.model(6, 1).s;
  const act = (a, v) => lab.act(a, v, 6, 1), mark = () => registry.springScaleReading.content(6, 1).visualHtml.match(/data-part="mark"[^>]*translate\(0, ([\d.]+)px\)/)[1];
  act('known', '0.2'); act('load'); assert.equal(s().note.tone, 'bad'); assert.equal(specs.springScaleReading.ready(s()), false);
  assert.ok(near(Number(mark()), 64 + (q.cells + q.offset) * 12));
  act('load'); for (let i = 0; i < Math.abs(q.offset); i++) act('adjust', q.offset > 0 ? 'up' : 'down'); act('load');
  assert.ok(near(Number(mark()), 64 + q.cells * 12)); assert.equal(specs.springScaleReading.ready(s()), true);
  assert.match(specs.springScaleReading.mistake(s(), { cells: 13, truth: 2.6 }, 2.3), /分度值/);
});

test('重做本题清空作答，但不重复计数', () => {
  const { registry, Reading, specs } = load();
  const lab = Reading.labs.springScaleReading, q = specs.springScaleReading.puzzle(1, 1), act = (a, v) => lab.act(a, v, 1, 1);
  for (let round = 0; round < 2; round++) {
    operate.springScaleReading(act, q); act('answer', typed('springScaleReading', q.truth));
    assert.equal(registry.springScaleReading.model(1, 1).s.solved, true);
    act('redo');
  }
  assert.deepEqual([Reading.tally.solved, Reading.tally.first], [1, 1]);
});
