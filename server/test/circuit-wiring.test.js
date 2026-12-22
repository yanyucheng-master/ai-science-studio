// 连接串联、并联电路（2026-12-22）：接线判断、错因、操作顺序。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

function load() { const { registry, sandbox } = loadTemplateRegistry(); return { registry, Reading: sandbox.MasterLabReading, W: sandbox.MasterLabWiring }; }
const w = text => text.split(' ').map(item => item.split('~'));
const SERIES = [
  w('E.+~S.a S.b~L1.a L1.b~L2.a L2.b~E.-'),
  w('E.+~L1.a L1.b~S.a S.b~L2.a L2.b~E.-'),
  w('E.+~L2.b L2.a~L1.a L1.b~S.b S.a~E.-') // 灯的先后、左右端都不影响
];
const PARALLEL = [
  w('E.+~S.a S.b~S1.a S.b~S2.a S1.b~L1.a S2.b~L2.a L1.b~E.- L2.b~E.-'),
  w('E.+~S1.a S1.a~S2.b S1.b~L1.b S2.a~L2.a L1.a~L2.b L2.b~E.-')
];

test('正确接法都通过；灯和开关的左右端、连线顺序不影响判断', () => {
  const { W } = load();
  SERIES.forEach((wires, index) => assert.equal(W.inspect(W.TARGETS.series(), index + 1, wires).ok, true, String(index)));
  PARALLEL.forEach((wires, index) => assert.equal(W.inspect(W.TARGETS.parallel(index + 1), index + 1, wires).ok, true, String(index)));
  // S1 接在 L1 的另一侧，仍在同一条支路上
  assert.equal(W.inspect(W.TARGETS.parallel(1), 1, w('E.+~S.a S.b~L1.a S.b~S2.a L1.b~S1.a S2.b~L2.a S1.b~E.- L2.b~E.-')).ok, true);
  // 干路开关接在负极一侧也可以
  assert.equal(W.inspect(W.TARGETS.parallel(1), 1, w('E.+~S1.a E.+~S2.a S1.b~L1.a S2.b~L2.a L1.b~S.a L2.b~S.a S.b~E.-')).ok, true);
});

test('随机接线：程序的判断和逐一试遍开关的结果一致', () => {
  const { W, Reading } = load();
  const random = Reading.series('wiring-test', 1);
  const subsets = names => names.reduce((list, name) => list.flatMap(item => [item, { ...item, [name]: true }]), [{}]);
  let right = 0;
  for (const [kind, choice, base] of [['series', 1, SERIES[0]], ['series', 2, SERIES[1]], ['parallel', 1, PARALLEL[0]], ['parallel', 2, PARALLEL[1]]]) {
    const target = W.TARGETS[kind](choice), names = [...W.terminalsOf(target.parts)], switches = [...target.parts].filter(name => name[0] === 'S');
    for (let round = 0; round < 700; round++) {
      // 从正确接法出发随意改 0～3 处，再加上完全随机的接法
      let wires = round % 3 ? base.map(wire => [...wire]) : [];
      const edits = round % 3 ? Reading.between(random, 0, 3) : Reading.between(random, 3, 8);
      for (let i = 0; i < edits; i++) {
        const a = names[Reading.between(random, 0, names.length - 1)], b = names[Reading.between(random, 0, names.length - 1)];
        if (a === b) continue;
        if (round % 3 && random() < 0.6) wires[Reading.between(random, 0, wires.length - 1)] = [a, b]; else wires.push([a, b]);
      }
      const expected = subsets(switches).every(closed => {
        const result = W.solve(target.parts, wires, closed);
        if (result.short) return false;
        const lamp = name => Math.abs(result.lamps[name]);
        if (kind === 'series') return near(lamp('L1'), closed.S ? 0.15 : 0) && near(lamp('L2'), closed.S ? 0.15 : 0);
        const main = target.parts.includes('S') ? closed.S : true;
        return near(lamp('L1'), main && closed.S1 ? 0.3 : 0) && near(lamp('L2'), main && closed.S2 ? 0.3 : 0);
      }) && (kind === 'parallel' || W.order(target.parts, wires).indexOf('S') === choice - 1);
      const got = W.inspect(target, choice, wires);
      assert.equal(got.ok, expected, `${kind} ${choice} ${JSON.stringify(wires)} → ${got.text}`);
      assert.ok(got.text && !/undefined|NaN/.test(got.text));
      if (expected) right += 1;
    }
  }
  assert.ok(right > 200, `正确的样本太少：${right}`);
});
const near = (a, b) => Math.abs(a - b) < 1e-3;

test('常见错误各有说明，并标出相关接线柱', () => {
  const { W } = load();
  const series = (text, position = 1) => W.inspect(W.TARGETS.series(), position, text ? w(text) : []);
  const parallel = (text, choice = 1) => W.inspect(W.TARGETS.parallel(choice), choice, w(text));
  assert.match(series('').text, /还没有连导线/);
  assert.match(series('E.+~E.- S.a~L1.a').text, /短路.*直接连在一起/);
  const free = series('E.+~S.a S.b~L1.a L1.b~L2.a');
  assert.match(free.text, /电源负极、L2 右端/); assert.deepEqual([...free.mark], ['E.-', 'L2.b']);
  assert.match(series('E.+~S.a S.b~L1.a L1.b~L2.a L2.b~E.- L1.a~L1.b').text, /L1 被短路/);
  assert.match(series('E.+~S.a S.b~L1.a L1.b~L2.a L2.b~E.- S.a~S.b').text, /S 的两端.*不起作用/);
  assert.match(series('E.+~L1.a L1.b~L2.a L2.b~E.- S.a~E.+ S.b~E.-').text, /闭合 S 会短路/);
  assert.match(series('E.+~L1.a L1.b~L2.a L2.b~E.- S.a~L1.a S.b~L1.b').text, /闭合 S 会把 L1 短路/);
  assert.match(series('E.+~S.a S.b~L1.a S.b~L2.a L1.b~E.- L2.b~E.-').text, /现在是并联/);
  assert.match(series('E.+~S.a S.b~L1.a L1.b~L2.a L2.b~E.-', 3).text, /开关现在接在电源正极和灯泡之间.*灯泡和电源负极之间/);
  assert.match(series('E.+~S.a S.b~E.+ L1.a~L2.a L1.b~L2.b E.-~L1.a').text, /不起作用|没有电流/);
  assert.match(parallel('E.+~S1.a S1.b~L1.a L1.b~L2.a L2.b~S2.a S2.b~E.-', 2).text, /现在是串联/);
  assert.match(parallel('E.+~S1.a E.+~S2.a S1.b~L2.a S2.b~L1.a L1.b~E.- L2.b~E.-', 2).text, /S1 现在控制 L2/);
  assert.match(parallel('E.+~S1.a S1.b~L1.a S1.b~S2.a S2.b~L2.a L1.b~E.- L2.b~E.-', 2).text, /S1 现在控制两盏灯.*L1 的支路上/);
  assert.match(parallel('E.+~S.a S.b~S1.a E.+~S2.a S1.b~L1.a S2.b~L2.a L1.b~E.- L2.b~E.-').text, /S 现在控制 L1.*干路上/);
});

test('电流方向：从正极流出、回到负极，断开时没有电流', () => {
  const { W } = load();
  const parts = W.TARGETS.parallel(1).parts, wires = PARALLEL[0];
  const on = W.solve(parts, wires, { S: true, S1: true, S2: true });
  assert.ok(on.wires.every(current => current > 0)); // 这组导线都按电流方向写的
  assert.ok(near(on.wires[0], 0.6) && near(on.wires[1], 0.3) && near(on.wires[5], 0.3));
  assert.ok(W.solve(parts, wires, { S1: true, S2: true }).wires.every(current => current === 0));
  assert.ok(W.solve(parts, wires, { S: true, S1: true }).wires[2] === 0);
});

function operator(Reading, id, p1, p2) {
  const lab = Reading.labs[id], act = (action, value = '') => lab.act(action, value, p1, p2);
  return { act, connect: wires => wires.forEach(([a, b]) => { act('terminal', a); act('terminal', b); }), s: () => Reading.peek(id, p1, p2) };
}

test('先检查、再闭合开关；看过每个开关的作用才能作答；改动接线要重新检查', () => {
  const { registry, Reading } = load();
  const t = registry.parallelWiring; t.model(1, 1);
  const { act, connect, s } = operator(Reading, 'parallelWiring', 1, 1);
  act('S', 'closed'); assert.equal(Boolean(s().closed.S), false); assert.match(s().note.text, /开关要断开/);
  connect(PARALLEL[0]); act('check'); assert.equal(s().checked, true);
  for (const [name, value] of [['S', '两盏灯'], ['S1', 'L1'], ['S2', 'L2']]) act(`say-${name}`, value);
  act('answer'); assert.equal(s().solved, false); assert.equal(s().tries, 0); // 还没观察
  act('S1', 'closed'); assert.equal(Boolean(s().seen.S1), false); // S 还断开，S1 看不出作用
  act('S', 'closed'); act('S2', 'closed'); act('S1', 'open');
  assert.deepEqual(Object.keys(s().seen).sort(), ['S', 'S1', 'S2']);
  act('wire', '0'); assert.equal(s().wires.length, 7); act('wire', '0'); assert.equal(s().wires.length, 6);
  assert.equal(s().checked, false); assert.deepEqual({ ...s().closed }, {}); // 拆线后开关回到断开
  connect([['E.+', 'S.a']]); act('check'); for (const name of ['S1', 'S2', 'S']) act(name, 'closed'); act('S1', 'open'); act('S1', 'closed'); act('S2', 'open');
  act('say-S', 'L1'); act('say-S1', 'L1'); act('answer'); assert.match(s().feedback.text, /每个开关都要选/); assert.equal(s().tries, 0);
  act('say-S2', 'L2'); act('answer'); assert.match(s().feedback.text, /S 不对/); assert.equal(s().tries, 1);
  assert.match(t.model(1, 1).contextParameters, /不要直接告诉他/); assert.doesNotMatch(t.model(1, 1).conclusion, /只控制/);
  act('say-S', '两盏灯'); act('answer'); assert.equal(s().solved, true);
  assert.match(t.model(1, 1).conclusion, /S1 只控制 L1，S2 只控制 L2/); assert.match(t.content(1, 1).visualHtml, /class="rl-flow"/);
  act('redo'); assert.equal(s().wires.length, 0);
});

test('串联换过三个开关位置以后，才给出课本的结论', () => {
  const { registry, Reading } = load();
  const lines = [SERIES[0], SERIES[1], SERIES[2]];
  lines.forEach((wires, index) => {
    registry.seriesWiring.model(index + 1, 1);
    const { act, connect } = operator(Reading, 'seriesWiring', index + 1, 1);
    connect(wires); act('check'); act('S', 'closed'); act('S', 'open'); act('say-S', '两盏灯'); act('answer');
    const text = registry.seriesWiring.model(index + 1, 1).conclusion;
    assert.equal(/开关位置的改变并不影响/.test(text), index === 2, text);
  });
});

test('题目能原样解析回来；“换一题”依次走遍所有电路和摆法', () => {
  const { registry, Reading } = load();
  for (const [id, total] of [['seriesWiring', 12], ['parallelWiring', 8]]) {
    const t = registry[id], seen = new Set();
    let at = [1, 1];
    for (let i = 0; i < total; i++) {
      const parsed = t.parseQuestion(t.question(...at), { gradeLevel: 'junior' });
      assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, ...at], t.question(...at));
      seen.add(at.join()); at = Reading.labs[id].next(...at);
    }
    assert.equal(seen.size, total); assert.deepEqual([...at], [1, 1]);
  }
});
