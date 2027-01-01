// 高中必修第一、二册 5 个学生实验（2027-01-01）：小车速度、自由落体、机械能守恒、平抛运动、向心力。
// 看够了才能作答；作答前不露结论；模拟数据符合物理规律；操作顺序错、常见的算错各有对应提示；运动由数据算出。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const IDS = ['cartMotion', 'freeFall', 'energyConservation', 'projectileLab', 'centripetalForce'];
const G = 9.8;
function load() {
  const { registry, sandbox } = loadTemplateRegistry();
  return { registry, sandbox, Reading: sandbox.MasterLabReading, Graph: sandbox.MasterLabGraph, Motion: sandbox.MasterLabMotion, Curve: sandbox.MasterLabCurve };
}
const seat = ({ registry, Reading }, id, p1, p2) => {
  const lab = Reading.labs[id];
  registry[id].model(p1, p2);
  const act = (action, value = '') => { const out = lab.act(action, value, p1, p2); return out?.later ? lab.act(out.later, '', p1, p2) : out; };
  return { act, begin: (action, value = '') => lab.act(action, value, p1, p2) || {}, at: ms => lab.frame(p1, p2, ms), s: () => registry[id].model(p1, p2).s, c: () => registry[id].model(p1, p2), note: () => registry[id].model(p1, p2).s.note?.text || '' };
};
const eachChoice = (template, run) => { for (let p1 = 1; p1 <= template.params[0].max; p1++) for (let p2 = 1; p2 <= template.params[1].max; p2++) run(p1, p2); };
const near = (a, b, gap) => Math.abs(a - b) <= gap;
const labOf = (kit, id) => ({ cartMotion: kit.Motion.cart, freeFall: kit.Motion.fall, energyConservation: kit.Motion.energy, projectileLab: kit.Curve.projectile, centripetalForce: kit.Curve.circle })[id];
const shiftOf = style => style.match(/translate\((-?[\d.]+)(?:px)?, (-?[\d.]+)/).slice(1).map(Number);

// 像学生那样先调直线左端，再调右端，直到页面认为画好了；max：两条坐标轴的上限
function fitEnds(place, plot, max) {
  for (const [side, x] of [['left', 0], ['right', max.x]]) for (let value = 0; value <= 100; value++) {
    place.act(side, value);
    const { best, line } = plot(place.c());
    if (Math.abs(line.start + line.slope * x - best.start - best.slope * x) / max.y <= 0.006) break;
  }
  assert.equal(plot(place.c()).fit.ok, true, plot(place.c()).fit.text);
}
const operate = {
  cartMotion(kit, place) {
    const { act, s, c } = place;
    act('place', 'near'); act('power', 'on'); act('release');
    const { x } = s().last; act('speed', { text: ((x[4] - x[2]) / 100 / 0.2).toFixed(2) });
    const key = c().p2 === 1 ? 'hooks' : 'plus';
    for (let i = 0; i < 2; i++) { act(key, 'more'); act('power', 'on'); act('release'); }
    fitEnds(place, kit.Motion.cartGraph, { x: 0.7, y: 1.4 });
    act('slope', { text: kit.Motion.cartGraph(c()).line.slope.toFixed(2) });
  },
  freeFall(kit, place) {
    const { act, s, c } = place, { target, step } = c().setup;
    act('hold', 'high'); act('power', 'on'); act('drop');
    const { x } = s().last; act('speed', { text: ((x[target + 1] - x[target - 1]) / 100 / (2 * step)).toFixed(2) });
    fitEnds(place, kit.Motion.dropGraph, { x: 0.4, y: 5 });
    act('slope', { text: kit.Motion.dropGraph(c()).line.slope.toFixed(1) });
    for (const which of ['0', '1', '2']) { act('which', which); act('power', 'on'); act('drop'); }
  },
  energyConservation(kit, place) {
    const { act, s, c } = place, { mass, from } = c().setup;
    act('holes', 'on'); act('power', 'on'); act('drop');
    const { h } = s().last, v = Number(((h[7] - h[5]) / 100 / 0.08).toFixed(2)), v0 = from ? (h[from + 1] - h[from - 1]) / 100 / 0.08 : 0;
    act('speed', { text: v.toFixed(2) });
    act('lost', { text: (mass * G * (h[6] - h[from]) / 100).toFixed(3) });
    act('gained', { text: (mass * (v * v - v0 * v0) / 2).toFixed(3) });
    for (const to of ['7', '8', '9']) act('to', to);
  },
  projectileLab(kit, place) {
    const { act, c } = place;
    act('strike'); act('hit', 'hard'); act('strike'); act('height', 'more'); act('strike'); act('slot');
    act('level', 0); act('test'); act('from', 'same');
    for (const y of [4, 8, 12, 16, 20, 25]) { act('board', y); act('release'); }
    act('curve'); act('ratio', 'square');
    const last = c().setup.points.at(-1); act('speed', { text: (last.x / 100 / last.t).toFixed(2) });
  },
  centripetalForce(kit, place) {
    const { act, c } = place, { p1 } = c();
    act('left', 'al'); act('right', 'al'); act('spin');
    const settle = () => { act('spin'); if (place.s().pending) { const { a, b } = place.s().last; act('ratio', { text: (Math.max(a, b) / Math.min(a, b)).toFixed(1) }); } };
    if (p1 === 1) { act('right', 'fe'); settle(); } else if (p1 === 3) { act('seat', '2'); settle(); } else for (const layer of ['2', '3']) { act('layer', layer); settle(); }
  }
};
const answer = (kit, id, place) => { for (const item of labOf(kit, id).questions(place.c())) place.act(`say-${item.key}`, item.answer); return place.act('answer'); };

test('登记为高中实验，写明 2019 版教材；题目能原样解析回来，“换一题”走遍所有条件', () => {
  const { registry, Reading } = load();
  for (const id of IDS) {
    const t = registry[id], seen = new Set();
    let at = [1, 1];
    assert.equal(t.level, 'senior'); assert.ok(t.textbook.every(item => item.edition === '2019 版' && /必修第[一二]册/.test(item.book)));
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

test('坐标纸：不过原点的直线由左右两端确定；先指出相差大的一端', () => {
  const { bestLine, lineOf, fitEnds } = load().Graph, points = [[0.1, 0.3], [0.2, 0.4], [0.3, 0.5]];
  const best = bestLine(points); assert.ok(near(best.slope, 1, 1e-9) && near(best.start, 0.2, 1e-9));
  assert.ok(near(lineOf(20, 60, 0.4, 1).slope, 1, 1e-9));
  assert.equal(fitEnds(points, lineOf(20, 60, 0.4, 1), 0.4, 1).ok, true);
  assert.match(fitEnds(points, lineOf(40, 62, 0.4, 1), 0.4, 1).text, /左端偏高/); assert.match(fitEnds(points, lineOf(19, 30, 0.4, 1), 0.4, 1).text, /右端偏低/);
});

test('小车：加速度符合牛顿第二定律，v–t 均匀增大；槽码越多越陡，重物越多越平', () => {
  const { cartRun, cartRate } = load().Motion;
  for (let hooks = 3; hooks <= 10; hooks++) for (let plus = 0; plus <= 3; plus++) {
    if (hooks < 4 && plus) continue;
    const mass = 0.5 + plus * 0.1, truth = (hooks * 0.01 - 0.02 * mass) * G / (mass + hooks * 0.01), run = cartRun(hooks, plus);
    assert.ok(near(run.a, truth, 1e-9));
    const start = run.v[0];
    run.v.forEach((v, i) => { assert.ok(near(v, start + truth * 0.1 * i, 0.03), `${hooks} ${plus} ${i}`); assert.ok(!i || v > run.v[i - 1]); assert.ok(v < 1.4); });
    assert.ok(run.dots.length > run.marks.at(-1) && run.dots.at(-1) <= 60.5, '要用的点超出了木板'); // 木板上能走 60 cm
  }
  for (let hooks = 4; hooks <= 10; hooks++) assert.ok(cartRate(hooks, 0) > cartRate(hooks - 1, 0));
  for (let plus = 1; plus <= 3; plus++) assert.ok(cartRate(4, plus) < cartRate(4, plus - 1));
});

test('小车：没启动计时器、停得离滑轮近都不能用；算错各有提示；条件重复不重做', () => {
  const kit = load(), place = seat(kit, 'cartMotion', 2, 1), { act, s, note } = place;
  act('release'); assert.match(note(), /先把小车放到木板上/);
  act('place', 'far'); act('power', 'on'); act('release'); assert.match(note(), /离滑轮太近/); assert.equal(s().runs.length, 0);
  act('place', 'near'); act('power', 'off'); act('release'); assert.match(note(), /没有启动/); assert.equal(s().last, null);
  act('power', 'on'); act('release'); const { x } = s().last;
  const wrong = value => { act('speed', { text: String(value) }); assert.equal(s().speed, false); return note(); };
  assert.match(wrong(((x[4] - x[2]) / 0.2).toFixed(1)), /换成米/); assert.match(wrong(((x[4] - x[2]) / 100 / 0.1).toFixed(3)), /两个时间间隔/); assert.match(wrong((x[3] / 100 / 0.3).toFixed(3)), /平均速度/); assert.match(wrong(((x[3] - x[2]) / 100 / 0.1).toFixed(3)), /只用了一侧/);
  act('speed', { text: ((x[4] - x[2]) / 100 / 0.2).toFixed(2) }); assert.equal(s().runs.length, 1);
  act('power', 'on'); act('release'); assert.equal(s().runs.length, 1); assert.match(note(), /已经做过/);
  act('left', 90); assert.equal(s().left, 50, '没做完三次不能画线');
  for (let i = 0; i < 2; i++) { act('hooks', 'more'); act('power', 'on'); act('release'); }
  fitEnds(place, kit.Motion.cartGraph, { x: 0.7, y: 1.4 });
  const last = s().runs[0].v.at(-1); act('slope', { text: (last / 0.6).toFixed(2) }); assert.equal(s().slope, false); assert.match(note(), /不过原点/);
});

test('自由落体：三个重物测得的加速度接近并略小于 9.8；质量相差 3 倍，加速度相差不到 2%', () => {
  const { dropRun, dropRate } = load().Motion;
  for (const p2 of [1, 2]) {
    const step = p2 === 1 ? 0.04 : 0.06, rates = [0, 1, 2].map(index => dropRate(dropRun(index, p2), step));
    assert.ok(rates.every(value => value < 9.8 && value > 9.55), rates.join()); assert.ok(Math.max(...rates) / Math.min(...rates) < 1.02);
    [0.1, 0.2, 0.3].forEach((mass, i) => assert.ok(near(dropRun(i, p2).a, 9.8 - 0.015 / mass, 1e-9)));
    const run = dropRun(0, p2); assert.ok(run.marks.at(-1) < run.dots.length); assert.ok(run.x.every((value, i) => !i || value > run.x[i - 1]));
  }
  const place = seat(load(), 'freeFall', 1, 1), { act, s, note } = place;
  act('drop'); assert.match(note(), /先捏住纸带/); act('hold', 'low'); act('power', 'on'); act('drop'); assert.match(note(), /离计时器太远/); assert.equal(s().last, null);
  act('hold', 'high'); act('power', 'off'); act('drop'); assert.match(note(), /没有启动/); assert.equal(s().last, null);
  act('which', '2'); assert.equal(s().which, 0, '第一个重物没做完不能换');
});

test('机械能守恒：每个终点上动能增加量都略小于势能减少量，相差不超过 3%；用 v = gt 代替测量会被指出', () => {
  const { Motion } = load();
  for (const p1 of [1, 2, 3]) for (const from of [0, 3]) for (const k of [5, 6, 7, 8, 9]) {
    const { lost, gained, h, v } = Motion.energyOf(p1, from, k), mass = p1 / 10, rate = 9.8 - 0.015 / mass;
    assert.ok(near(h, rate * (0.04 * k) ** 2 / 2 * 100, 0.0051)); assert.ok(near(v, rate * 0.04 * k, 0.003));
    assert.ok(gained < lost && gained > lost * 0.97, `${p1} ${from} ${k} ${gained} ${lost}`);
  }
  const place = seat(load(), 'energyConservation', 1, 2), { act, s, note } = place;
  act('drop'); assert.match(note(), /先装好/); act('holes', 'off'); act('power', 'on'); act('drop'); assert.match(note(), /摩擦很大/); assert.equal(s().last, null);
  act('holes', 'on'); act('drop'); assert.match(note(), /没有启动/); act('power', 'on'); act('drop');
  const { h } = s().last, v = (h[7] - h[5]) / 8, v0 = (h[4] - h[2]) / 8;
  const wrong = (name, value) => { act(name, { text: String(value) }); assert.equal(s()[name], false); return note(); };
  assert.match(wrong('speed', (9.8 * 0.24).toFixed(3)), /认定没有阻力/); assert.match(wrong('speed', (h[7] - h[5]) / 4), /两个时间间隔/);
  act('speed', { text: v.toFixed(2) }); assert.equal(s().speed, true);
  assert.match(wrong('lost', (0.1 * 9.8 * h[6] / 100).toFixed(3)), /起始位置是 A 点/); assert.match(wrong('lost', (0.1 * (h[6] - h[3]) / 100).toFixed(4)), /漏乘了 g/);
  act('lost', { text: (0.1 * 9.8 * (h[6] - h[3]) / 100).toFixed(3) });
  assert.match(wrong('gained', (0.05 * v * v).toFixed(3)), /减去 A 点的动能/); assert.match(wrong('gained', (0.05 * (v - v0) ** 2).toFixed(4)), /先各自平方/); assert.match(wrong('gained', (0.1 * (v * v - v0 * v0)).toFixed(3)), /漏乘了 1\/2/);
  act('gained', { text: (0.05 * (v * v - v0 * v0)).toFixed(3) }); assert.equal(s().gained, true);
});

test('平抛：两球下落时间只由高度决定；印迹在同一条抛物线上；取点的时间间隔相等、水平位移相等', () => {
  const kit = load(), { markAt, pointsOf } = kit.Curve;
  for (const [p1, v] of [[1, 0.8], [2, 1], [3, 1.2]]) {
    for (let y = 3; y <= 27; y++) assert.ok(near(markAt(p1, y), v * Math.sqrt(2 * y / 100 / G) * 100, 0.07));
    for (const [p2, step] of [[1, 0.05], [2, 0.04]]) {
      const points = pointsOf(p1, p2), moves = points.slice(1).map((item, i) => item.x - points[i].x);
      assert.ok(moves.every(value => near(value, v * step * 100, 0.21)), moves.join()); points.forEach(({ y, k }) => assert.ok(near(y, 490 * (k * step) ** 2, 0.051))); assert.ok(points.at(-1).y <= 20);
    }
  }
  const place = seat(kit, 'projectileLab', 3, 1), { act, begin, at, s, note } = place;
  act('slot'); assert.equal(s().slot, false);
  const falls = ['soft', 'hard'].map(hit => { act('hit', hit); const out = begin('strike'), end = [at(1e5).ballA, at(1e5).ballB].map(shiftOf), middle = [at(600).ballA, at(600).ballB].map(shiftOf); assert.equal(s().drops.some(item => item.hit === hit), false, '还没落地就记下了结果'); assert.equal(end[0][1], end[1][1]); assert.equal(middle[0][1], middle[1][1]); act('fallen'); return [out.delay, end[0][0]]; });
  assert.equal(falls[0][0], falls[1][0]); assert.ok(falls[1][1] > falls[0][1] * 1.8); // 力度只改变水平距离
  act('height', 'more'); act('strike'); act('slot'); assert.equal(s().slot, true);
  act('release'); assert.match(note(), /还没有调水平/); act('test'); assert.match(note(), /末端翘起来/); act('level', -1); act('test'); assert.match(note(), /向下倾斜/); act('level', 0); act('test'); assert.equal(s().flat, 'flat');
  act('release'); assert.match(note(), /先选好/); act('from', 'any'); act('release'); assert.equal(s().marks.length, 0); assert.match(note(), /同一位置由静止释放/);
  act('from', 'same'); act('release'); act('board', 5); act('release'); assert.equal(s().marks.length, 1); assert.match(note(), /太近/);
  act('curve'); assert.equal(s().curve, false);
  for (const y of [8, 11, 14, 17, 22]) { act('board', y); act('release'); }
  act('curve'); act('ratio', 'line'); assert.match(note(), /匀速运动/); act('ratio', 'odd'); assert.match(note(), /各段位移/); act('ratio', 'square');
  act('speed', { text: '120' }); assert.match(note(), /换成米/); act('speed', { text: '1.2' }); assert.equal(s().speed, true);
});

test('向心力：格数之比等于 mω²r 之比；改了两个量不能做；超量程有提示；两边转角之比等于角速度之比', () => {
  const kit = load(), { unitsOf } = kit.Curve;
  for (const p2 of [1, 2]) for (const left of ['al', 'fe']) for (const right of ['al', 'fe']) for (const seatAt of [1, 2]) for (const layer of [1, 2, 3]) {
    const [a, b] = unitsOf(p2, { left, right, seat: seatAt, layer }), mass = { al: 8, fe: 24 };
    assert.ok(near(a / b, mass[left] * seatAt / (mass[right] * layer ** 2), 1e-9));
  }
  const place = seat(kit, 'centripetalForce', 2, 1), { act, begin, at, s, note } = place;
  act('seat', '2'); act('spin'); assert.equal(s().rows.length, 0); assert.match(note(), /半径要相同/); act('seat', '1');
  act('layer', '3'); act('spin'); assert.match(note(), /超出量程/); act('left', 'al'); act('spin'); assert.match(note(), /质量要相同/); act('right', 'al');
  begin('spin');
  const turned = name => { const [x, y] = shiftOf(at(900)[name]), middle = name === 'ballL' ? 172 : 406; return Math.atan2((y - 246) / 0.24, x - middle); };
  const ratio = ((turned('ballR') + 2 * Math.PI) % (2 * Math.PI)) / turned('ballL'); assert.ok(near(ratio, 3, 0.03), String(ratio));
  assert.ok(near(shiftOf(at(4000).sleeveR)[1] / shiftOf(at(4000).sleeveL)[1], 9, 0.01)); assert.equal(s().last, null, '还在转就给出了读数');
  act('steady'); assert.equal(s().pending, true); assert.equal(s().rows.length, 0);
  act('layer', '1'); assert.equal(s().layer, 3); // 没算完不能改装置
  act('ratio', { text: '8' }); assert.match(note(), /不是相减/); act('ratio', { text: '0.11' }); assert.equal(s().first, false); act('ratio', { text: '9' }); assert.equal(s().rows.length, 1);
});

test('三个量都研究过以后，结论才写出 F = mω²r', () => {
  const kit = load(), done = p1 => { const place = seat(kit, 'centripetalForce', p1, 1); operate.centripetalForce(kit, place); answer(kit, 'centripetalForce', place); return place.c().conclusion; };
  assert.doesNotMatch(done(1), /F = mω²r/); assert.doesNotMatch(done(2), /F = mω²r/); assert.match(done(3), /F = mω²r/);
});

test('运动由数据算出：小车用时与加速度的平方根成反比，越走越快；重物下落按匀加速，打点和下落同步', () => {
  const kit = load(), times = [];
  for (const p1 of [1, 3]) {
    const place = seat(kit, 'cartMotion', p1, 1); place.act('place', 'near'); place.act('power', 'on'); const out = place.begin('release'), { a } = place.s().next;
    let time = 0; while (shiftOf(place.at(time).cart)[0] < 149.95) time += 5;
    assert.ok(out.delay >= time && out.motion); times.push([time, a]);
    assert.ok(near(shiftOf(place.at(time / Math.SQRT2).cart)[0], 75, 1)); assert.equal(place.at(0).reveal.width <= 30, true);
  }
  assert.ok(near(times[0][0] / times[1][0], Math.sqrt(times[1][1] / times[0][1]), 0.02));
  const fall = seat(kit, 'freeFall', 1, 1); fall.act('hold', 'high'); fall.act('power', 'on'); const out = fall.begin('drop');
  const moves = [0, 1, 2, 3, 4].map(i => shiftOf(fall.at(i * 400).fall)[1]), steps = moves.slice(1).map((value, i) => value - moves[i]);
  steps.slice(1).forEach((value, i) => assert.ok(near(value - steps[i], steps[1] - steps[0], 0.1))); assert.ok(near(shiftOf(fall.at(out.delay).fall)[1], 176, 0.1));
});
