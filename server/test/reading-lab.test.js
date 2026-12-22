// 仪器读数练习（2026-12-22）：示数由题号决定、作答前不露答案、判断对错和错因。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const load = () => { const { registry, sandbox } = loadTemplateRegistry(); return { registry, Reading: sandbox.MasterLabReading, Meters: sandbox.MasterLabMeters }; };
const plain = value => JSON.parse(JSON.stringify(value));
const IDS = { ammeter: 'ammeterReading', voltmeter: 'voltmeterReading' };

test('同一题号的示数固定，都落在小格上，并且只有一个接线柱合适', () => {
  const first = load(), second = load();
  for (const name of ['ammeter', 'voltmeter']) {
    const meter = first.Meters.METERS[name];
    const used = new Set();
    for (let number = 1; number <= first.Reading.COUNT; number++) {
      const q = first.Meters.puzzle(meter, number);
      assert.equal(q.truth, second.Meters.puzzle(second.Meters.METERS[name], number).truth);
      const [small, large] = meter.ranges;
      assert.ok(Math.abs(q.truth / q.range.division - q.ticks) < 1e-9, `${name} ${number}`);
      assert.ok(q.truth > 0 && q.truth < q.range.max);
      // 小量程能测的一律用小量程；大量程的题一定超出小量程
      assert.equal(q.range === small, q.truth <= small.max, `${name} ${number} ${q.truth}`);
      assert.equal(first.Meters.wiring(meter, q, { input: q.range.terminal, output: '-' }).code, 'ok');
      assert.equal(first.Meters.wiring(meter, q, { input: q.range === small ? large.terminal : small.terminal, output: '-' }).code, q.range === small ? 'coarse' : 'over');
      used.add(q.range.terminal);
    }
    assert.deepEqual([...used].sort(), plain(meter.ranges.map(range => range.terminal)).sort());
  }
});

test('分度值按课本：电流表 0.02A、0.1A，电压表 0.1V、0.5V，共 30 小格', () => {
  const { Meters } = load();
  const facts = name => Meters.METERS[name].ranges.map(range => [range.max, range.division, Math.round(range.max / range.division)]);
  assert.deepEqual(plain(facts('ammeter')), [[0.6, 0.02, 30], [3, 0.1, 30]]);
  assert.deepEqual(plain(facts('voltmeter')), [[3, 0.1, 30], [15, 0.5, 30]]);
});

test('接线错误各有说明：反接、没接负接线柱、只接一根', () => {
  const { Meters } = load();
  const meter = Meters.METERS.ammeter, q = Meters.puzzle(meter, 1);
  const code = (input, output) => Meters.wiring(meter, q, { input, output }).code;
  assert.equal(code('-', '0.6'), 'reversed'); assert.equal(code('0.6', '3'), 'noNegative'); assert.equal(code('0.6', ''), 'missing');
  assert.ok(Meters.wiring(meter, q, { input: '-', output: '3' }).turn < 0);
});

test('读对以前，实验卡的任何文字里都没有示数；读对以后才写出', () => {
  for (const id of Object.values(IDS)) {
    const { registry, Reading, Meters } = load();
    const t = registry[id], meter = Object.values(Meters.METERS).find(item => item.id === id), lab = Reading.labs[id];
    for (const number of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const q = Meters.puzzle(meter, number);
      const text = () => { const content = t.content(number, 1); return JSON.stringify({ ...content, model: { ...content.model, question: null, link: null, s: null } }) + t.question(number, 1); };
      const shown = new RegExp(`(?<![\\d.])${String(q.truth).replace('.', '\\.')} ?${meter.unit}(?![a-z])`);
      lab.act('input', q.range.terminal, number, 1); lab.act('output', '-', number, 1);
      // 开关断开时不能提交
      lab.act('answer', { text: String(q.truth), unit: meter.unit }, number, 1);
      assert.equal(t.model(number, 1).s.solved, false);
      lab.act('power', '', number, 1);
      assert.doesNotMatch(text(), shown, `${id} ${number} 示数 ${q.truth}`);
      assert.match(t.model(number, 1).contextParameters, /不要猜测或代答/);
      lab.act('answer', { text: String(q.truth), unit: meter.unit }, number, 1);
      assert.equal(t.model(number, 1).s.solved, true);
      assert.match(text(), shown);
    }
    // 另一个位置要自己再读一次；读对以后给出课本的结论
    const q = Meters.puzzle(meter, 1);
    assert.equal(t.model(1, 2).s.solved, false);
    assert.equal(t.model(1, 2).s.input, q.range.terminal); // 沿用已接好的接线柱
    lab.act('power', '', 1, 2); lab.act('answer', { text: String(q.truth), unit: meter.unit }, 1, 2);
    assert.ok(t.model(1, 2).conclusion.includes(meter.same));
  }
});

test('错因：看错一排、小数点、差一格、分度值、单位；没填单位不算答错', () => {
  const { Reading, Meters } = load();
  const meter = Meters.METERS.ammeter, [small, large] = meter.ranges;
  const q = { range: small, ticks: 13, truth: 0.26 };
  const say = read => Meters.mistake(meter, q, read);
  assert.match(say(1.3), /另一排刻度/);
  assert.match(say(2.6), /小数点/);
  assert.match(say(0.28), /差一个小格/);
  assert.match(say(0.23), /分度值/); // 0.2 + 3×0.01
  assert.match(say(0.34), /方向反了/); // 到右边大刻度有 7 格，却从 0.2 往上加 7 格
  assert.match(say(0.2), /不是正好指在大刻度/);
  assert.match(say(0.5), /分度值/); // 把每小格当成 0.1A
  assert.match(say(0.55), /对不上/);
  assert.match(Meters.mistake(meter, { range: large, ticks: 13, truth: 1.3 }, 0.26), /另一排刻度/);
  const check = (text, unit) => Reading.check({ text, unit, truth: 0.26, units: meter.units, mistakes: say });
  assert.deepEqual(plain(check('0.26', 'A')), { counted: true, ok: true, message: '' });
  assert.equal(check('０．２６', 'A').ok, true);
  assert.equal(check('260', 'mA').ok, true);
  assert.equal(check('0.260', 'A').ok, true); // 多写一位 0 不算错：新教材不讲估读
  assert.match(check('0.26', 'mA').message, /单位不对/);
  for (const [text, unit] of [['', 'A'], ['0.26A', 'A'], ['0.26', '']]) assert.equal(check(text, unit).counted, false);
});

test('错两次以后才能看解析；看过解析不计入读对的题数', () => {
  const { registry, Reading, Meters } = load();
  const t = registry.ammeterReading, lab = Reading.labs.ammeterReading, q = Meters.puzzle(Meters.METERS.ammeter, 3);
  lab.act('input', q.range.terminal, 3, 1); lab.act('output', '-', 3, 1); lab.act('power', '', 3, 1);
  const html = () => t.content(3, 1).visualHtml;
  lab.act('answer', { text: '9', unit: 'A' }, 3, 1); assert.doesNotMatch(html(), /看解析/);
  lab.act('answer', { text: '9', unit: '' }, 3, 1); assert.equal(t.model(3, 1).s.tries, 1);
  lab.act('answer', { text: '8', unit: 'A' }, 3, 1); assert.match(html(), /看解析/);
  lab.act('reveal', '', 3, 1);
  assert.equal(t.model(3, 1).s.solved, true); assert.equal(Reading.tally.solved, 0);
});

test('题号写进题目，能原样解析回来；问概念和给了指针位置的题不接', () => {
  const { registry } = load();
  for (const id of Object.values(IDS)) for (const number of [1, 17, 40]) for (const place of [1, 2]) {
    const parsed = registry[id].parseQuestion(registry[id].question(number, place), { gradeLevel: 'junior' });
    assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, number, place]);
  }
  for (const q of ['如图所示，电流表的示数是多少？', '电流表的使用规则有哪些？', '练习用电流表测量电流，第 0 题', '用电流表测量电流，指针偏转 12 小格，每小格 0.02A，读出示数']) {
    assert.equal(registry.ammeterReading.parseQuestion(q, { gradeLevel: 'junior' }).ok, false, q);
  }
});
