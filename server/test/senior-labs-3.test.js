// 高中选择性必修第一、三册 5 个学生实验（2027-01-02）：动量守恒、玻璃折射率、双缝干涉、油膜法、气体等温变化。
// 没做够不能作答；作答前不露结论；模拟数据符合物理规律；操作顺序错、常见的算错各有对应提示；运动由数据算出。
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, near, operateOptional as operate, seat } from '../scripts/helpers/optional-labs.js';
import { checkOptionalLab } from '../scripts/helpers/optional-labs-check.js';

const shiftOf = style => Number(style.match(/translate\((-?[\d.]+)px/)[1]);

test('动量守恒：真实速度满足动量守恒，恢复系数符合每种情况；测得的前后总动量相差不到 2%', () => {
  const { collide, MASSES, PUSH } = load().Collision;
  for (const p1 of [1, 2, 3]) for (const p2 of [1, 2]) for (const push of Object.keys(PUSH)) {
    const run = collide(p1, p2, push), [m1, m2] = MASSES[p2 - 1], [u, a, b] = run.u;
    assert.ok(near(m1 * u, m1 * a + m2 * b, 1e-12), `${p1} ${p2} ${push}`);
    const scale = m2 * Math.abs(run.v[2]); assert.ok(Math.abs(run.before - run.after) <= Math.max(0.0035, scale * 0.02), `${p1} ${p2} ${push} ${run.before} ${run.after}`);
    if (p1 === 1) { assert.ok(near((b - a) / u, 0.97, 1e-9)); assert.ok(run.energy[1] / run.energy[0] > 0.94); assert.equal(a < 0, p2 === 2); }
    if (p1 === 2) { assert.equal(a, b); assert.ok(near(run.energy[1] / run.energy[0], m1 / (m1 + m2), 0.02)); }
    if (p1 === 3) { assert.equal(run.energy[0], 0); assert.ok(a < 0 && b > 0); }
  }
});

test('动量守恒：滑块按算出的速度运动；没开气源、没调平不能做；单位、符号算错各有提示', () => {
  const kit = load(), { act, begin, at, s, note, c } = seat(kit, 'momentumLab', 1, 2);
  act('test'); assert.match(note(), /还没有打开气源/); act('air'); act('level', 1); act('test'); assert.match(note(), /向左滑/); act('level', -2); act('test'); assert.match(note(), /向右滑/); act('level', 0); act('test'); assert.equal(s().flat, 'flat');
  const out = begin('go'); assert.ok(out.motion); assert.equal(s().last, null);
  const px = ms => shiftOf(at(ms).gliderA); assert.ok(near(px(400) - px(200), px(200) - px(0), 0.1), '碰撞前应该匀速');
  const hit = (0.62 - 0.13 - 0.13) / s().run.u[0] * 1000; assert.ok(px(hit + 600) < px(hit), 'A 应该被弹回'); act('push', 'soft'); assert.equal(s().push, 'mid', '运动中不能改力度');
  act('done'); const run = s().runs[0], m = c().setup.m;
  act('go'); assert.match(note(), /先把这一次/);
  const wrong = (name, value) => { act(name, { text: String(value) }); assert.equal(s()[name], false); return note(); };
  assert.match(wrong('speed', (run.v[0] * 100).toFixed(1)), /换成米/); assert.match(wrong('speed', (1 / run.v[0]).toFixed(3)), /除反了/); act('speed', { text: run.v[0].toFixed(3) }); assert.equal(s().speed, true);
  assert.match(wrong('total', (m[1] * run.v[2] - m[0] * run.v[1]).toFixed(3)), /取负值/); assert.match(wrong('total', (m[1] * run.v[2]).toFixed(3)), /只是一个滑块/); act('total', { text: run.after.toFixed(3) }); assert.equal(s().total, true);
  act('go'); assert.equal(s().runs.length, 1); assert.match(note(), /已经做过/);
});

test('折射率：折射角符合折射定律，图像求得的 n 在 2% 以内；没对齐不能插针；角度之比、界面夹角有提示', () => {
  const kit = load(), { GLASS, measured, refracted } = kit.Optics;
  for (const p1 of [1, 2]) for (const angle of [20, 30, 40, 45, 50, 60, 70]) { assert.ok(near(Math.sin(angle * Math.PI / 180) / Math.sin(refracted(p1, angle) * Math.PI / 180), GLASS[p1 - 1].n, 1e-9)); assert.ok(near(measured(p1, angle), refracted(p1, angle), 0.56)); }
  for (const p1 of [1, 2]) for (const p2 of [1, 2, 3]) { const place = seat(kit, 'refractiveIndex', p1, p2); operate.refractiveIndex(kit, place); assert.ok(near(kit.Optics.glassPlot(place.c()).best, GLASS[p1 - 1].n, 0.03), `${p1} ${kit.Optics.glassPlot(place.c()).best}`); }
  const { act, s, note } = seat(load(), 'refractiveIndex', 1, 3);
  act('edges'); act('pins'); assert.match(note(), /隔多远/); act('gap', 'close'); act('pins'); assert.match(note(), /靠得太近/); act('gap', 'far'); act('pins'); act('pinC'); assert.match(note(), /还没有重合/); act('eye', 0); act('pinC'); act('pinD'); assert.match(note(), /没有挡住/); act('dee', 0); act('pinD'); act('lift');
  act('which', 'face'); assert.match(note(), /和法线的夹角/); act('which', 'normal');
  const two = measured(1, 60); for (const [value, hint] of [[60 / two, /不是角度之比/], [Math.sin(two * Math.PI / 180) / Math.sin(Math.PI / 3), /除反了/]]) { act('ratio', { text: value.toFixed(2) }); assert.equal(s().ratio, false); assert.match(note(), hint); }
});

test('双缝干涉：条纹间距符合 Δx = λl/d；没对齐、隔得太近不记；条数、单位错各有提示', () => {
  const kit = load(), { gapOf, LIGHTS, SLITS, originOf, nearest, SPAN } = kit.Optics;
  assert.ok(near(gapOf(0, 0), 650e-6 * 700 / 0.18, 1e-9)); assert.ok(near(gapOf(0, 0) / gapOf(0, 1), 2, 1e-9)); assert.ok(gapOf(0, 0) > gapOf(1, 0) && gapOf(1, 0) > gapOf(2, 0));
  for (let light = 0; light < 3; light++) for (let slit = 0; slit < 2; slit++) assert.ok(originOf(light, slit) > 0.5 && originOf(light, slit) + 5 * gapOf(light, slit) < SPAN, `${light} ${slit}`);
  for (const p1 of [1, 2, 3]) for (const p2 of [1, 2]) { const place = seat(kit, 'doubleSlit', p1, p2); operate.doubleSlit(kit, place); assert.ok(near(place.s().rows[0].nm, LIGHTS[p1 - 1].nm, LIGHTS[p1 - 1].nm * 0.03), `${p1} ${p2} ${place.s().rows[0].nm}`); }
  const { act, s, note } = seat(load(), 'doubleSlit', 1, 1), gap = gapOf(0, 0), start = originOf(0, 0);
  act('place'); assert.equal(s().placed, false); act('lamp'); act('place'); assert.match(note(), /屏还不够亮/); act('height', 0); act('place'); act('filter'); assert.equal(s().span, ''); act('span', 'double'); assert.equal(s().span, '', '条纹没调清楚就能测'); act('tilt', 0);
  act('span', 'single'); assert.match(note(), /双缝到屏/); act('span', 'double'); const to = k => Number((start + k * gap).toFixed(1));
  act('wheel', Number((start + gap / 2).toFixed(1))); act('mark'); assert.match(note(), /没有对齐/); act('wheel', to(0)); act('mark'); act('wheel', to(2)); act('mark'); assert.match(note(), /只隔了很少/); act('wheel', to(5)); act('mark'); assert.equal(s().marks.length, 2); assert.equal(nearest(0, 0, to(5)).index, 5);
  const a = to(5) - to(0); for (const [value, hint] of [[a, /总距离/], [a / 6, /n − 1 个间隔/]]) { act('gap', { text: value.toFixed(2) }); assert.equal(s().gap, false); assert.match(note(), hint); }
  act('gap', { text: (a / 5).toFixed(2) }); const nm = a / 5 * SLITS[0] / 700 * 1e6; act('wave', { text: (nm / 1000).toFixed(3) }); assert.match(note(), /10 的次数/); act('wave', { text: nm.toFixed(0) }); assert.equal(s().wave, true);
});

test('油膜：数出的面积和实际轮廓接近，直径都在 10⁻¹⁰ m 的数量级；没有看不准的方格；错误操作和算错各有提示', () => {
  const kit = load(), { filmOf, areaOf, sizeOf, spreadAt } = kit.GasFilm;
  for (const p1 of [1, 2]) for (const p2 of [1, 2, 3]) {
    const film = filmOf(p1, p2); let twice = 0; film.outline.forEach(([x, y], i) => { const [a, b] = film.outline[(i + 1) % film.outline.length]; twice += x * b - a * y; });
    assert.ok(near(areaOf(film), twice / 2, twice / 2 * 0.04), `${p1} ${p2} ${areaOf(film)} ${twice / 2}`); assert.ok(sizeOf(film) > 7.5 && sizeOf(film) < 9.5, String(sizeOf(film)));
    assert.ok(film.share.every(value => value <= 0.43 || value >= 0.57)); assert.ok(film.outline.every(([x, y]) => Math.abs(x + film.middle[0] - 12) < 12 && Math.abs(y + film.middle[1] - 10) < 10), '油膜碰到了玻璃板的边');
    assert.equal(filmOf(p1, p2), film);
  }
  assert.ok(spreadAt(0) === 0 && spreadAt(0.5) - spreadAt(0) > spreadAt(1) - spreadAt(0.5));
  const { act, begin, at, s, note, c } = seat(kit, 'oilFilm', 1, 1), { film, mix } = c().setup;
  const out = begin('drip'); assert.ok(out.motion); assert.ok(Number.parseInt(at(1000).dripText.text) < film.drops); assert.equal(s().drops, 0); act('dripped');
  act('volume', { text: (1e5 / film.drops).toFixed(0) }); assert.match(note(), /大部分是酒精/); act('volume', { text: (1e5 / mix.total).toFixed(0) }); assert.match(note(), /除以滴数/); act('volume', { text: (film.volume * 1e5).toFixed(2) });
  act('powder', 'thick'); act('drop'); assert.match(note(), /粉太厚/); act('powder', 'none'); act('drop'); assert.match(note(), /看不清/); act('powder', 'thin'); act('amount', 'many'); act('drop'); assert.match(note(), /只滴 1 滴/); act('amount', 'one'); act('drop'); act('trace', 'now'); assert.equal(s().film, 'moving'); act('trace', 'wait');
  act('full'); act('count', { text: String(film.full) }); assert.match(note(), /只是完整的方格/); act('count', { text: String(film.touched) }); assert.match(note(), /不足半个/); act('count', { text: String(film.count + 1) }); assert.equal(s().count, true);
  act('area', { text: String(film.count) }); assert.match(note(), /一个方格的面积/); act('area', { text: String(film.count * 4) }); act('size', { text: (sizeOf(film) / 100).toFixed(3) }); assert.match(note(), /单位没有换算好/); act('size', { text: sizeOf(film).toFixed(1) }); assert.equal(s().size, true);
});

test('等温变化：pV 保持不变；推拉太快、没涂油不能记；两种仪器都能做；推算压强时想反了有提示', () => {
  const kit = load(), { readAt, pressureOf, LONGS, AIM, CROSS } = kit.GasFilm;
  for (const p1 of [1, 2]) for (let long = LONGS[p1 - 1] / 2; long <= LONGS[p1 - 1] * 2; long += 0.5) { assert.ok(near(pressureOf(p1, long) * long, 1.01 * LONGS[p1 - 1], 1e-9)); for (const p2 of [1, 2]) assert.ok(near(readAt(p1, p2, long) / pressureOf(p1, long), 1, 0.016)); assert.ok(readAt(p1, 1, long) < 2.5); }
  const place = seat(kit, 'boyleLab', 1, 1), { act, s, note, c } = place;
  act('seal'); assert.match(note(), /漏气/); act('grease'); act('seal'); act('long', 8); assert.equal(s().long, 10, '没选推拉快慢就能动'); act('pace', 'fast'); act('long', 8); assert.match(note(), /温度升高/); act('record'); assert.equal(s().rows.length, 0); act('long', 15); assert.match(note(), /温度降低/); act('wait'); act('pace', 'slow'); act('record'); assert.equal(s().rows.length, 1);
  act('long', 12); act('record'); assert.match(note(), /先算出第一组/); act('volume', { text: '7.5' }); assert.match(note(), /不是相除/); act('volume', { text: '30' }); act('long', 15.5); act('record'); assert.match(note(), /太近/);
  for (const long of [5, 6.5, 8, 10, 12, 18]) { act('long', long); act('record'); } act('axis', 'volume'); assert.equal(c().s.axis, 'volume'); act('axis', 'inverse');
  for (let turn = 5; turn <= 190; turn++) { act('turn', turn); if (kit.GasFilm.gasPlot(c()).ok) break; }
  const first = s().rows[0]; act('predict', { text: (first.p * AIM[10] / (first.long * CROSS)).toFixed(2) }); assert.match(note(), /应该增大/); act('predict', { text: (1.01 * 20 / 8).toFixed(2) }); assert.equal(s().predict, true);
});

test('登记为高中实验，写明 2019 版教材；题目能原样解析；每种条件都能做完；作答前不写出结论', () => {
  for (const id of ['momentumLab', 'refractiveIndex', 'doubleSlit', 'oilFilm', 'boyleLab']) checkOptionalLab(id, /选择性必修第[一三]册/);
});
