// 探究类实验（2026-12-22）：水沸腾、磁场方向、感应电流、二力平衡、杠杆、滑动变阻器、伏安法。
// 看够了才能作答；作答前不露结论；装置给出的现象符合物理规律。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const IDS = ['waterBoiling', 'magneticField', 'inductionCurrent', 'twoForceBalance', 'leverBalance', 'rheostatUse', 'resistanceMeasure'];
function load() {
  const { registry, sandbox } = loadTemplateRegistry();
  return { registry, sandbox, Reading: sandbox.MasterLabReading };
}
const seat = ({ registry, Reading }, id, p1, p2) => {
  const lab = Reading.labs[id];
  registry[id].model(p1, p2);
  // 二力平衡放手后要等小车停下（settle）才记结果，页面里由计时器接着做，这里直接接上
  const act = (action, value = '') => { const out = lab.act(action, value, p1, p2); return out?.later === 'settle' ? lab.act('settle', '', p1, p2) : out; };
  return { act, s: () => registry[id].model(p1, p2).s, c: () => registry[id].model(p1, p2) };
};
const eachChoice = (template, run) => { for (let p1 = 1; p1 <= template.params[0].max; p1++) for (let p2 = 1; p2 <= template.params[1].max; p2++) run(p1, p2); };
const near = (a, b, gap = 1e-6) => Math.abs(a - b) <= gap;
const pairs = product => [1, 2, 3, 4, 5, 6].filter(n => product % n === 0 && product / n <= 6).map(n => [n, product / n]);

// 按课本步骤操作到可以作答
const operate = {
  waterBoiling({ act, s }, c) {
    act('start');
    while (!s().done) { if (s().data.length - 1 >= c.setup.boilAt / 0.5 && s().mark === null) act('boil'); act('tick'); }
    act('lamp');
  },
  magneticField({ act }) { for (let i = 0; i < 6; i++) act('spot', String(i)); act('spot', '3'); act('filings'); act('lines'); },
  inductionCurrent({ act }) { act('move', 'side'); act('rest'); act('circuit', 'closed'); for (const move of ['still', 'vertical', 'along', 'side']) { act('move', move); act('rest'); } },
  twoForceBalance({ act }, c) { const { left } = c.setup; act('right', String(left === 1 ? 2 : 1)); act('release'); act('right', String(left)); act('release'); act('twist', 'yes'); act('release'); },
  leverBalance({ act, s }, c) {
    while (!s().leveled) act('nut', s().nut > 0 ? 'left' : 'right');
    const { ln, lx } = c.setup, options = pairs(ln * lx);
    for (const [n, x] of options.slice(0, 2)) { act('rn', n); act('rx', x); act('record'); }
    const other = options.find(([n]) => n !== ln);
    act('ln', other[0]); act('lx', other[1]); act('record');
  },
  rheostatUse({ act }, c) {
    act('end', 'A'); act('end', 'B'); act('end', 'C'); act('end', 'D');
    act('end', 'C'); act('end', c.setup.right ? 'B' : 'A');
    act('slide', c.setup.right ? 0 : 100); act('power', 'closed'); act('slide', c.setup.right ? 80 : 20);
  },
  resistanceMeasure({ act, s }, c) {
    const top = c.setup.source / c.setup.ohm;
    act('amp', top > 0.6 ? '3' : '0.6'); act('volt', c.setup.source > 3 ? '15' : '3'); act('slide', 0); act('power', 'closed');
    for (let slide = 0; slide <= 100 && s().rows.length < 3; slide += 5) { act('slide', slide); act('record'); }
  }
};
function answer(kit, id, place) {
  const { act, c } = place;
  if (id === 'resistanceMeasure') return act('answer', { text: String(Math.round(kit.sandbox.MasterLabResistance.mean(c().s.rows) * 10) / 10), unit: 'Ω' });
  const lab = { waterBoiling: kit.sandbox.MasterLabBoiling?.lab, magneticField: kit.sandbox.MasterLabMagnetism?.direction, inductionCurrent: kit.sandbox.MasterLabMagnetism?.induction, twoForceBalance: kit.sandbox.MasterLabBalance?.force, leverBalance: kit.sandbox.MasterLabBalance?.lever, rheostatUse: kit.sandbox.MasterLabResistance?.use }[id];
  for (const item of lab.questions(c())) act(`say-${item.key}`, item.answer);
  return act('answer');
}

test('题目能原样解析回来，“换一题”走遍所有条件', () => {
  const { registry, Reading } = load();
  for (const id of IDS) {
    const t = registry[id], seen = new Set();
    let at = [1, 1];
    eachChoice(t, (p1, p2) => {
      const parsed = t.parseQuestion(t.question(p1, p2), { gradeLevel: 'junior' });
      assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, p1, p2], t.question(p1, p2));
      seen.add(at.join()); at = Reading.labs[id].next(...at);
    });
    assert.equal(seen.size, t.params[0].max * t.params[1].max); assert.deepEqual([...at], [1, 1]);
  }
});

test('每一种条件都能按课本步骤做完；没看够不能作答，作答前不写出结论', () => {
  for (const id of IDS) {
    const kit = load(), t = kit.registry[id];
    eachChoice(t, (p1, p2) => {
      const place = seat(kit, id, p1, p2), text = () => { const c = t.content(p1, p2); return JSON.stringify([c.conclusion, c.formulaHtml, c.steps, c.model.formula, c.model.conclusion, c.model.readout]); };
      const before = text();
      answer(kit, id, place); assert.equal(place.s().solved, false, `${id} 没做实验就能作答`); assert.equal(place.s().tries, 0);
      operate[id](place, place.c());
      assert.equal(text(), before, `${id} 作答前文字变了`);
      assert.match(place.c().contextParameters, /不要直接告诉他/);
      answer(kit, id, place);
      assert.equal(place.s().solved, true, `${id} ${p1},${p2} ${JSON.stringify(place.s().feedback)} ${JSON.stringify(place.s().note)}`);
      assert.notEqual(text(), before);
      assert.doesNotMatch(text() + t.content(p1, p2).visualHtml, /undefined|NaN|Infinity|\[object/);
      place.act('redo'); assert.equal(place.s().solved, false);
    });
  }
});

test('水沸腾：沸腾前升温，沸腾后不变；气压低沸点低，水多不影响沸点；没沸腾时点了会说明', () => {
  const kit = load(), { lab } = kit.sandbox.MasterLabBoiling;
  for (const [p1, p2, point] of [[1, 1, 100], [2, 1, 100], [1, 2, 98], [2, 2, 98]]) {
    const { at, boilAt, count } = lab.setup(p1, p2), data = Array.from({ length: count }, (_, i) => at(i / 2)), k = boilAt * 2;
    assert.equal(data[0], 90); assert.ok(data.every(Number.isInteger));
    for (let i = 1; i <= k; i++) assert.ok(data[i] >= data[i - 1]);
    assert.ok(data[k - 1] < point); assert.ok(data.slice(k).every(value => value === point)); assert.ok(data.length - 1 - k >= 8); // 沸腾后至少记 4min
  }
  const place = seat(kit, 'waterBoiling', 1, 1);
  assert.equal(place.act('start').later, 'tick');
  assert.equal(place.act('boil').later, 'tick'); assert.equal(place.s().mark, null); assert.match(place.s().note.text, /还没有沸腾/); // 计时不中断
  kit.Reading.labs.waterBoiling.leave(1, 1); assert.equal(place.s().data.length, 0); // 中途换题，下次从头记
});

test('磁场：小磁针在 N 极外背向磁体，在 S 极外指向磁体；对调两极后处处反向', () => {
  const { sandbox } = load(), { SHAPES, angleAt, heading } = sandbox.MasterLabMagnetism;
  assert.equal(heading(angleAt(SHAPES.bar, false, 480, 200)), 'right'); assert.equal(heading(angleAt(SHAPES.bar, false, 80, 200)), 'right');
  assert.equal(heading(angleAt(SHAPES.bar, false, 280, 90)), 'left');
  assert.equal(heading(angleAt(SHAPES.horseshoe, false, 330, 200)), 'down'); assert.equal(heading(angleAt(SHAPES.horseshoe, false, 330, 52)), 'up');
  for (const shape of Object.values(SHAPES)) for (const [x, y] of [...shape.spots, ...shape.hidden.map(p => [p.x, p.y])]) {
    assert.equal(shape.inside(x, y), false);
    const turn = Math.abs(angleAt(shape, false, x, y) - angleAt(shape, true, x, y)); assert.ok(near(turn, 180, 1e-6), `${x},${y} ${turn}`);
  }
});

test('感应电流：只有电路闭合且切割磁感线时指针才偏转；磁极对调反向，强磁体偏得多', () => {
  const kit = load();
  const swing = (p1, p2, circuit, move) => { kit.Reading.clear('inductionCurrent', p1, p2); const place = seat(kit, 'inductionCurrent', p1, p2); place.act('circuit', circuit); place.act('move', move); return place.s().swing; };
  for (const move of ['still', 'vertical', 'along']) assert.equal(swing(1, 1, 'closed', move), 0, move);
  for (const move of ['side', 'slant']) { assert.notEqual(swing(1, 1, 'closed', move), 0); assert.equal(swing(1, 1, 'open', move), 0); }
  assert.ok(swing(1, 1, 'closed', 'side') * swing(2, 1, 'closed', 'side') < 0);
  assert.ok(Math.abs(swing(1, 2, 'closed', 'side')) > Math.abs(swing(1, 1, 'closed', 'side')));
  const place = seat(kit, 'inductionCurrent', 1, 1); // 来回运动，偏转方向相反
  place.act('circuit', 'closed'); place.act('move', 'side'); const first = place.s().swing; place.act('rest'); assert.equal(place.s().swing, 0); place.act('move', 'side'); assert.equal(place.s().swing, -first);
});

test('二力平衡：不相等就向力大的一侧运动，相等但扭转就转动，只有等大共线才静止', () => {
  const kit = load(), place = seat(kit, 'twoForceBalance', 2, 1); // 左盘 3 个
  const result = (right, twist) => { place.act('right', String(right)); place.act('twist', twist ? 'yes' : 'no'); place.act('release'); return place.s().result; };
  assert.deepEqual([result(1, false), result(5, false), result(3, true), result(3, false)], ['left', 'right', 'turn', 'still']);
  assert.equal(place.s().rows.length, 4); result(3, false); assert.equal(place.s().rows.length, 4); // 同样的情况不重复记
});

test('杠杆：没调平、没平衡都不能记录；每种搭配都有足够的解；检验题的答案满足平衡条件', () => {
  const kit = load(), { lever } = kit.sandbox.MasterLabBalance, t = kit.registry.leverBalance;
  eachChoice(t, (p1, p2) => {
    const { ln, lx } = lever.setup(p1, p2);
    assert.ok(pairs(ln * lx).length >= 2, `${ln}×${lx}`);
    const quiz = lever.questions({ setup: { ln, lx } }).find(item => item.key === 'use'), [, a, x, n] = quiz.label.match(/左侧 (\d+) 个挂第 (\d+) 格，右侧 (\d+) 个挂/).map(Number);
    assert.equal(a * x, n * Number(quiz.answer)); assert.ok(quiz.options.some(([value]) => value === quiz.answer)); assert.equal(new Set(quiz.options.map(([value]) => value)).size, quiz.options.length);
    assert.ok(quiz.options.every(([value]) => Number(value) >= 1 && Number(value) <= 6));
  });
  const place = seat(kit, 'leverBalance', 1, 1);
  place.act('rn', 2); assert.equal(place.s().rn, 0); // 没调平时挂不上
  while (!place.s().leveled) place.act('nut', place.s().nut > 0 ? 'left' : 'right');
  place.act('rn', 1); place.act('rx', 3); place.act('record'); assert.equal(place.s().rows.length, 0); assert.match(place.s().note.text, /左端下沉/);
  place.act('rx', 4); place.act('record'); place.act('record'); assert.equal(place.s().rows.length, 1); // 同一组不重复记
});

test('滑动变阻器：上面两个、下面两个不能改变电阻；没调到最大不能闭合；接错方向会提醒', () => {
  const kit = load(), { segment } = kit.sandbox.MasterLabResistance;
  assert.deepEqual([segment(['A', 'B'], 30).share, segment(['C', 'D'], 30).share], [1, 0]);
  assert.ok(near(segment(['A', 'D'], 30).share, 0.3) && near(segment(['C', 'B'], 30).share, 0.7));
  const place = seat(kit, 'rheostatUse', 1, 1); // 要求向右移变亮
  place.act('end', 'A'); place.act('end', 'B'); place.act('end', 'C'); place.act('end', 'D');
  place.act('power', 'closed'); assert.equal(place.s().closed, false);
  place.act('end', 'C'); place.act('end', 'A'); place.act('slide', 40); place.act('power', 'closed'); assert.equal(place.s().closed, false); assert.match(place.s().note.text, /电阻最大/);
  assert.match(kit.sandbox.MasterLabResistance.use.waiting(place.c()), /换一个下面的接线柱/);
});

test('伏安法：超过测量范围会断开，范围太大不让记；记的数在刻度上；除反、只算一组各有提示', () => {
  const kit = load(), { mean } = kit.sandbox.MasterLabResistance;
  const big = seat(kit, 'resistanceMeasure', 1, 2); // 5Ω 左右，6V
  big.act('power', 'closed'); assert.match(big.s().note.text, /选好测量范围/);
  big.act('amp', '0.6'); big.act('volt', '3'); big.act('power', 'closed'); assert.match(big.s().note.text, /最左端/);
  big.act('slide', 0); big.act('power', 'closed'); assert.equal(big.s().closed, true);
  big.act('slide', 100); assert.equal(big.s().closed, false); assert.match(big.s().note.text, /超过最大刻度/);
  big.act('amp', '3'); big.act('volt', '15'); big.act('slide', 0); big.act('power', 'closed'); big.act('record'); assert.equal(big.s().rows.length, 0); assert.match(big.s().note.text, /偏转太小/);
  const place = seat(kit, 'resistanceMeasure', 3, 1);
  operate.resistanceMeasure(place, place.c());
  const { rows } = place.s(), truth = mean(rows);
  for (const { u, i } of rows) { assert.ok(near(u * 10, Math.round(u * 10))); assert.ok(near(i * 50, Math.round(i * 50))); }
  assert.ok(near(truth, 10.3, 0.8));
  place.act('answer', { text: (1 / truth).toFixed(3), unit: 'Ω' }); assert.match(place.s().feedback.text, /除反/);
  place.act('answer', { text: '', unit: 'Ω' }); assert.equal(place.s().tries, 1);
  place.act('answer', { text: truth.toFixed(1), unit: 'Ω' }); assert.equal(place.s().solved, true);
});
