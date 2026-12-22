// 高中必修第一册 4 个学生必做实验（2026-12-23）：打点计时器测速度、弹簧弹力、力的合成、加速度与力和质量。
// 看够了才能作答；作答前不露结论；模拟数据符合物理规律；常见的算错各有对应提示。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const IDS = ['tapeVelocity', 'springForce', 'forceComposition', 'accelerationLab'];
function load() {
  const { registry, sandbox } = loadTemplateRegistry();
  return { registry, sandbox, Reading: sandbox.MasterLabReading, Graph: sandbox.MasterLabGraph, Tape: sandbox.MasterLabTape, Forces: sandbox.MasterLabForces };
}
const seat = ({ registry, Reading }, id, p1, p2) => {
  const lab = Reading.labs[id];
  registry[id].model(p1, p2);
  // 有 later 的操作（拉纸带、等弹簧静止、小车停下）在页面里由计时器接着做，这里直接接上
  const act = (action, value = '') => { const out = lab.act(action, value, p1, p2); return out?.later ? lab.act(out.later, '', p1, p2) : out; };
  return { act, s: () => registry[id].model(p1, p2).s, c: () => registry[id].model(p1, p2), note: () => registry[id].model(p1, p2).s.note?.text || '' };
};
const eachChoice = (template, run) => { for (let p1 = 1; p1 <= template.params[0].max; p1++) for (let p2 = 1; p2 <= template.params[1].max; p2++) run(p1, p2); };
const near = (a, b, gap) => Math.abs(a - b) <= gap;
const labOf = (kit, id) => ({ tapeVelocity: kit.Tape.speed, accelerationLab: kit.Tape.accel, springForce: kit.Forces.spring, forceComposition: kit.Forces.force })[id];

// 转动直线，直到页面认为画好了；返回用到的格数
function turnUntilFit(kit, place, plot) {
  for (let turn = kit.Graph.TURN.min; turn <= kit.Graph.TURN.max; turn++) { place.act('turn', turn); if (plot(place.c()).fit.ok) return turn; }
  assert.fail('没有哪一格能让直线画好');
}
const operate = {
  tapeVelocity(kit, place) {
    const { act, c } = place, { gap, count, from, dots, step } = c().setup;
    act('under', 'yes'); act('power', 'on'); act('pull'); act('power', 'off');
    for (let k = 1; k <= count; k++) { act('dot', k * gap); act('mark'); }
    act('speed', { text: ((dots[(from + 1) * gap] - dots[from * gap]) / 100 / step).toFixed(2) });
    act('span', 'G'); act('span', 'F'); act('curve');
  },
  springForce(kit, place) {
    const { act, s } = place;
    act('record'); for (let i = 0; i < 5; i++) { act('count', 'more'); act('record'); }
    act('axis', 'x'); turnUntilFit(kit, place, kit.Forces.springPlot);
    const rows = s().rows.filter(item => item.count);
    act('stiff', { text: String(Math.round(rows.reduce((sum, item) => sum + item.force / (item.x / 100), 0) / rows.length)) });
  },
  forceComposition(kit, place) {
    const { act, c, s } = place, half = c().setup.angle / 2;
    act('a', half === 45 ? 45 : half); act('b', half === 45 ? 45 : half); act('pull', 80); act('record');
    act('mode', 'one'); act('pull', 80); act('record'); act('draw');
    const { a, b, f1, f2 } = s().rows[0], angle = (a + b) * Math.PI / 180;
    act('size', { text: Math.sqrt(f1 * f1 + f2 * f2 + 2 * f1 * f2 * Math.cos(angle)).toFixed(1) });
    act('mode', 'two'); act('a', half === 30 ? 50 : 20); act('b', half === 30 ? 45 : 35); act('pull', 80); act('record');
  },
  accelerationLab(kit, place) {
    const { act, c, s } = place, { p1, setup } = c();
    act('tilt', setup.level); act('push'); act('run');
    const [x1, , , x4] = s().last.parts;
    act('accel', { text: ((x4 - x1) / 3 / 100 / 0.01).toFixed(2) });
    for (let i = 0; i < 4; i++) { act(p1 === 1 ? 'hooks' : 'plus', 'more'); act('run'); }
    if (p1 === 2) act('axis', '1/m');
    turnUntilFit(kit, place, kit.Tape.plot);
  }
};
const answer = (kit, id, place) => { for (const item of labOf(kit, id).questions(place.c())) place.act(`say-${item.key}`, item.answer); return place.act('answer'); };

test('登记为高中实验，写明 2019 版教材；题目能原样解析回来，“换一题”走遍所有条件', () => {
  const { registry, Reading } = load();
  for (const id of IDS) {
    const t = registry[id], seen = new Set();
    let at = [1, 1];
    assert.equal(t.level, 'senior'); assert.ok(t.textbook.every(item => item.edition === '2019 版' && /必修第一册/.test(item.book)));
    eachChoice(t, (p1, p2) => {
      const parsed = t.parseQuestion(t.question(p1, p2), { gradeLevel: 'senior' });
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
      operate[id](kit, place);
      assert.equal(labOf(kit, id).waiting(place.c()), '', `${id} ${p1},${p2} ${place.note()}`);
      assert.equal(text(), before, `${id} 作答前文字变了`);
      assert.match(place.c().contextParameters, /不要直接告诉他/);
      answer(kit, id, place);
      assert.equal(place.s().solved, true, `${id} ${p1},${p2} ${JSON.stringify(place.s().feedback)}`);
      assert.notEqual(text(), before);
      assert.doesNotMatch(text() + t.content(p1, p2).visualHtml, /undefined|NaN|Infinity|\[object/);
      place.act('redo'); assert.equal(place.s().solved, false);
    });
  }
});

test('坐标纸：直线转到哪一格斜率就是多少；太陡、太平分别说明；上限取整齐的刻度', () => {
  const { slopeOf, fit, bestSlope, roomFor } = load().Graph;
  assert.ok(near(slopeOf(50, 10, 4), 0.2, 1e-9)); assert.ok(near(slopeOf(100, 10, 4), 0.4, 1e-9)); assert.ok(near(slopeOf(150, 10, 4), 0.8, 1e-9));
  const points = [[1, 2.1], [2, 3.9], [3, 6]];
  assert.ok(near(bestSlope(points), (2.1 + 7.8 + 18) / 14, 1e-9));
  assert.equal(fit(points, 2).ok, true); assert.match(fit(points, 2.3).text, /太陡/); assert.match(fit(points, 1.7).text, /太平/);
  assert.deepEqual([roomFor([0.49], 0.1), roomFor([0.31, 0.02], 0.2, 0.4), roomFor([], 0.5, 1.5)], [0.6, 0.4, 1.5]);
});

test('打点计时器：没通电、纸带放在复写纸上面都打不出点；数错间隔不能标；算错各有提示', () => {
  const kit = load(), place = seat(kit, 'tapeVelocity', 1, 1), { act, s, note } = place;
  act('pull'); assert.match(note(), /先把纸带穿过限位孔/);
  act('under', 'yes'); act('pull'); assert.equal(s().pulled, false); assert.match(note(), /没有接通电源/);
  act('under', 'no'); act('power', 'on'); act('pull'); assert.equal(s().pulled, false); assert.match(note(), /复写纸上面/);
  act('under', 'yes'); act('pull'); assert.equal(s().pulled, true); act('power', 'off');
  act('dot', 4); act('mark'); assert.equal(s().taken, 1); assert.match(note(), /只有 4 个间隔，是 0\.08 s。起点本身不算/);
  act('step', 'more'); act('mark'); assert.equal(s().taken, 2);
  act('dot', 5); act('mark'); assert.match(note(), /往后数/);
  for (let k = 2; k <= 5; k++) { act('dot', k * 5); act('mark'); }
  // 纸带甲：x = 0.5 × (20u + 22u²) cm，计数点 2、3 在 u = 0.4、0.6
  const x2 = 0.5 * (8 + 22 * 0.16), x3 = 0.5 * (12 + 22 * 0.36);
  assert.ok(near(place.c().setup.dots[10], x2, 0.0051) && near(place.c().setup.dots[15], x3, 0.0051));
  const wrong = value => { act('speed', { text: String(value) }); assert.equal(s().speed, false); return note(); };
  assert.match(wrong(((x3 - x2) / 0.1).toFixed(1)), /换成米/); assert.match(wrong((x3 / 100 / 0.1).toFixed(3)), /到起始点的距离/); assert.match(wrong(((x3 - x2) / 100 / 0.02).toFixed(2)), /相邻两个点的时间/); assert.match(wrong('快'), /只填数字/);
  act('speed', { text: ((x3 - x2) / 100 / 0.1).toFixed(2) }); assert.equal(s().speed, true);
});

test('打点计时器：每条纸带上 D–F 的平均速度都比 D–G 更接近 E 点的瞬时速度；快慢变化和结论一致', () => {
  const { Tape } = load();
  // 三条纸带在 u 时刻的瞬时速度（cm/s），由位移公式手工求导
  const speed = [u => 20 + 44 * u, u => 62 - 42 * u, u => 26 + 229.5 * u * u * (1 - u)];
  for (const p1 of [1, 2, 3]) for (const p2 of [1, 2]) {
    const { gap, count, dots, mark, trend, step } = Tape.speed.setup(p1, p2), total = gap * count, truth = speed[p1 - 1]((mark + 1) / total);
    const average = size => (dots[mark + size] - dots[mark]) / (size * 0.02);
    assert.ok(Math.abs(average(3) - truth) < Math.abs(average(5) - truth), `纸带${p1} 间隔${gap}：${average(3)} ${average(5)} ${truth}`);
    const parts = Array.from({ length: count }, (_, k) => (dots[(k + 1) * gap] - dots[k * gap]) / 100 / step), top = parts.indexOf(Math.max(...parts));
    assert.equal(trend, top === count - 1 ? 'up' : top === 0 ? 'down' : 'both');
    assert.ok(parts.every(value => value > 0.15 && value < 0.8)); // 图像纵轴到 0.8 m/s
    assert.ok(mark + 5 < dots.length && dots.every(value => near(value * 100, Math.round(value * 100), 1e-6)));
  }
});

test('弹簧：长度符合 F = kx；先量原长；超过弹性限度要换弹簧；用总长度作横轴不能作答', () => {
  const kit = load(), { lengthAt } = kit.Forces;
  for (const [p1, k, long] of [[1, 40, 8], [2, 60, 9.2], [3, 80, 10.4]]) for (const [p2, weight] of [[1, 0.5], [2, 1]]) for (let count = 0; count <= 6; count++) assert.ok(near(lengthAt(p1, p2, count), long + count * weight / k * 100, 0.046), `${p1} ${p2} ${count}`);
  const place = seat(kit, 'springForce', 1, 2), { act, s, note } = place;
  act('count', 'more'); act('record'); assert.equal(s().rows.length, 0); assert.match(note(), /先取下全部钩码/);
  act('count', 'less'); act('record'); act('record'); assert.equal(s().rows.length, 1);
  for (let i = 0; i < 7; i++) { act('count', 'more'); if (i < 6) act('record'); }
  assert.equal(s().spoiled, true); act('record'); assert.equal(s().rows.length, 7); act('swap'); assert.deepEqual([s().spoiled, s().count, s().rows.length], [false, 0, 7]);
  act('axis', 'l'); assert.equal(kit.Forces.springPlot(place.c()).fit, null); assert.match(kit.Forces.spring.waiting(place.c()), /不过原点/);
  act('axis', 'x'); act('stiff', { text: '40' }); assert.equal(s().k, false); // 直线没画好以前不能算
  turnUntilFit(kit, place, kit.Forces.springPlot);
  const wrong = value => { act('stiff', { text: String(value) }); assert.equal(s().k, false); return note(); };
  assert.match(wrong(0.4), /换成米/); assert.match(wrong(2.5), /除反/); assert.match(wrong(26), /不是弹簧的总长度/); assert.match(wrong(55), /取一个离原点远的点/);
  act('stiff', { text: '40' }); assert.equal(s().k, true);
  for (let i = 0, light = seat(kit, 'springForce', 1, 1); i < 8; i++) { light.act('count', 'more'); assert.equal(light.s().spoiled, false); } // 50 g 的钩码全挂上也不超过
});

test('力的合成：两个拉力与橡皮条平衡；没拉回 O 点不能记；对角线和一个力在误差范围内相等', () => {
  const kit = load(), { share, diagonal, bandForce } = kit.Forces, deg = Math.PI / 180;
  for (const a of [15, 40, 75]) for (const b of [15, 30, 75]) {
    const [f1, f2] = share(3, a, b);
    assert.ok(near(f1 * Math.sin(a * deg), f2 * Math.sin(b * deg), 1e-9)); assert.ok(near(f1 * Math.cos(a * deg) + f2 * Math.cos(b * deg), 3, 1e-9));
  }
  const place = seat(kit, 'forceComposition', 3, 2), { act, s, note } = place;
  act('mode', 'one'); assert.equal(s().mode, 'two'); assert.match(note(), /先用两个测力计/);
  act('pull', 80); act('record'); assert.match(note(), /要调到 120°/);
  act('a', 75); act('b', 75); act('record'); assert.match(note(), /超过了测力计的最大刻度/);
  act('a', 60); act('b', 60); act('pull', 30); act('record'); assert.match(note(), /拉力太小/);
  act('pull', 80); act('record'); assert.equal(s().rows.length, 1);
  act('mode', 'one'); assert.equal(s().pull, 0); act('pull', 70); act('record'); assert.equal(s().single, null); assert.match(note(), /还没有拉到/);
  act('pull', 85); act('record'); assert.match(note(), /拉过了/); act('pull', 80); act('record');
  const shown = kit.registry.forceComposition.content(3, 2).visualHtml.match(/F = (\d+\.\d+) N/); assert.equal(Number(shown[1]), s().single); // 画面和记录是同一个数
  assert.ok(near(s().single, bandForce(2, 80), 0.04) && near(diagonal(s().rows[0]).size, s().single, 0.08));
  act('draw'); act('size', { text: (s().rows[0].f1 + s().rows[0].f2).toFixed(2) }); assert.equal(s().measured, false); assert.match(note(), /不能直接相加/);
  act('size', { text: '3.5' }); assert.equal(s().measured, true);
  act('mode', 'two'); act('pull', 80); act('a', 55); act('record'); assert.equal(s().rows.length, 1); assert.match(note(), /太接近/);
  act('a', 25); act('b', 20); act('record'); assert.equal(s().rows.length, 2);
  for (const { a, b, f1, f2 } of s().rows) { assert.ok(near(diagonal({ a, b, f1, f2 }).size, s().single, 0.1)); assert.ok(f1 + f2 > s().single + 0.05); }
});

test('加速度：符合 mg = (M + m)a；没平衡阻力、槽码太重、同时改两个量都不能测', () => {
  const kit = load(), { runOnce, plot } = kit.Tape;
  for (const [p2, cart] of [[1, 0.5], [2, 0.8]]) for (let hooks = 1; hooks <= 8; hooks++) for (let plus = 0; plus <= 5; plus++) {
    const { a, parts, mass, force } = runOnce(1, p2, hooks, plus), truth = hooks * 0.01 * 9.8 / (cart + plus * 0.2 + hooks * 0.01);
    assert.ok(near(a, truth, truth * 0.01 + 0.006), `${p2} ${hooks} ${plus}：${a} ${truth}`);
    assert.ok(near(mass, cart + plus * 0.2, 1e-9) && near(force, hooks * 0.098, 0.0051)); assert.ok(parts.every((item, i) => !i || item > parts[i - 1]));
  }
  const place = seat(kit, 'accelerationLab', 1, 1), { act, s, note } = place, level = place.c().setup.level;
  act('run'); assert.equal(s().last, null); assert.match(note(), /还没有平衡阻力/);
  act('tilt', level - 2); act('push'); assert.match(note(), /越走越慢/); act('tilt', level + 2); act('push'); assert.match(note(), /越走越快/);
  act('tilt', level); act('push'); act('run'); const { parts } = s().last, a = s().last.a;
  const wrong = value => { act('accel', { text: String(value) }); assert.equal(s().first, false); return note(); };
  assert.match(wrong((a * 100).toFixed(1)), /换成米/); assert.match(wrong((a / 10).toFixed(4)), /T²/);
  act('accel', { text: ((parts[1] - parts[0]) / 100 / 0.01).toFixed(2) }); assert.equal(s().rows.length, 1); // 只用相邻两段算也认
  act('plus', 'more'); act('run'); assert.equal(s().rows.length, 1); assert.match(note(), /小车的质量要保持不变/); act('plus', 'less');
  for (let i = 0; i < 4; i++) { act('hooks', 'more'); act('run'); }
  act('hooks', 'more'); act('run'); assert.equal(s().rows.length, 5); assert.match(note(), /和小车相比不算小/);
  assert.equal(plot(place.c()).points.length, 5);
  const mass = seat(kit, 'accelerationLab', 2, 1); operate.accelerationLab(kit, mass);
  mass.act('hooks', 'less'); mass.act('run'); assert.match(mass.note(), /拉力要保持不变/);
  mass.act('axis', 'm'); assert.equal(plot(mass.c()).fit, null); assert.match(kit.Tape.accel.waiting(mass.c()), /换成 1\/m/);
});

test('两个关系都做完以后，结论才把 F 和 m 合起来说', () => {
  const kit = load(), first = seat(kit, 'accelerationLab', 1, 1), second = seat(kit, 'accelerationLab', 2, 1);
  operate.accelerationLab(kit, first); answer(kit, 'accelerationLab', first); assert.doesNotMatch(first.c().conclusion, /两个实验合起来/);
  operate.accelerationLab(kit, second); answer(kit, 'accelerationLab', second); assert.match(second.c().conclusion, /两个实验合起来看：a 与 F 成正比，与 m 成反比/);
});
