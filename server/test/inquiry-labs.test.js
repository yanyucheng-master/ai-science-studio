// 初中“探究……”题的动手版（2026-12-28）：重力、质量与体积、浮力、反射定律、串并联规律。
// 看够了才能作答，作答前不露结论；模拟数据符合物理规律；没有数据的题走这里，给了数据的题仍直接计算。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const IDS = ['gravityMassLab', 'massVolumeLab', 'buoyancyLab', 'reflectionLab', 'seriesLawsLab', 'parallelLawsLab'];
const near = (a, b, gap) => Math.abs(a - b) <= gap;
function load() {
  const { registry, sandbox } = loadTemplateRegistry(), { gravity, mass, buoyancy, reflection } = sandbox.MasterLabInquiry, { series, parallel } = sandbox.MasterLabCircuitLaws;
  return { registry, sandbox, Reading: sandbox.MasterLabReading, Graph: sandbox.MasterLabGraph, defs: { gravityMassLab: gravity, massVolumeLab: mass, buoyancyLab: buoyancy, reflectionLab: reflection, seriesLawsLab: series, parallelLawsLab: parallel } };
}
function seat({ registry, Reading }, id, p1, p2) {
  registry[id].model(p1, p2);
  const act = (action, value = '') => { const out = Reading.labs[id].act(action, value, p1, p2); return out?.later ? Reading.labs[id].act(out.later, '', p1, p2) : out; };
  return { act, s: () => Reading.peek(id, p1, p2), c: () => registry[id].model(p1, p2), note: () => Reading.peek(id, p1, p2).note?.text || '', html: () => registry[id].content(p1, p2).visualHtml };
}
const eachChoice = (t, run) => { for (let p1 = 1; p1 <= t.params[0].max; p1++) for (let p2 = 1; p2 <= t.params[1].max; p2++) run(p1, p2); };
function draw(kit, place, plot) {
  for (let turn = kit.Graph.TURN.min; turn <= kit.Graph.TURN.max; turn++) { place.act('turn', turn); if (plot(place.c()).fit.ok) return; }
  assert.fail('没有哪一格能让直线画好');
}
const circuit = (kit, place) => { for (const pair of ['0', '1']) { place.act('pair', pair); for (const at of place.c().p1 === 1 ? ['A', 'B', 'C'] : place.c().p1 === 2 ? ['1', '2', 'U'] : ['A', 'B', 'C', '1', '2', 'U']) { place.act('place', at); place.act('power', 'closed'); } } };
const operate = {
  gravityMassLab(kit, place) { for (let i = 0; i < 5; i++) { place.act('record'); place.act('count', 'more'); } draw(kit, place, kit.sandbox.MasterLabInquiry.gravityPlot); place.act('ratio', { text: '9.8' }); },
  massVolumeLab(kit, place) {
    const first = place.c().setup.first;
    for (let i = 0; i < 4; i++) { place.act('size', String(i)); place.act('weigh'); }
    draw(kit, place, kit.sandbox.MasterLabInquiry.massPlot);
    place.act('kind', String((first + 1) % 3)); for (const size of ['0', '3']) { place.act('size', size); place.act('weigh'); }
  },
  buoyancyLab(kit, place) { place.act('record'); for (const depth of [3, 6, 10, 13]) { place.act('depth', depth); place.act('record'); } place.act('liquid', String((place.s().liquid + 1) % 3)); place.act('depth', 12); place.act('record'); },
  reflectionLab(kit, place) { const { first } = place.c().setup; place.act('angle', first); place.act('record'); place.act('back', { text: String(first) }); for (const angle of [20, 70]) { place.act('angle', angle); place.act('record'); } place.act('fold', 'yes'); },
  seriesLawsLab: circuit, parallelLawsLab: circuit
};
const answer = (kit, id, place) => { for (const item of kit.defs[id].questions(place.c())) place.act(`say-${item.key}`, item.answer); return place.act('answer'); };

test('不给数据的“探究……”走动手实验，给了数据的仍直接计算；题目能原样解析回来', () => {
  const { registry, Reading } = load();
  for (const id of IDS) {
    const t = registry[id], seen = new Set(); let at = [1, 1];
    eachChoice(t, (p1, p2) => {
      const parsed = t.parseQuestion(t.question(p1, p2), { gradeLevel: 'junior' });
      assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, p1, p2], `${t.question(p1, p2)} ${parsed.message || ''}`);
      seen.add(at.join()); at = Reading.labs[id].next(...at);
    });
    assert.equal(seen.size, t.params[0].max * t.params[1].max);
  }
  const takes = (id, text) => registry[id].parseQuestion(text, { gradeLevel: 'junior' }).ok;
  for (const [lab, calc, bare, full] of [
    ['gravityMassLab', 'gravityMass', '探究重力的大小跟质量的关系。', '质量为 0.3kg 的物体静止挂在弹簧测力计下，g 取 10N/kg，求物体受到的重力。'],
    ['massVolumeLab', 'massVolume', '探究同种物质的质量与体积的关系。', '探究同种物质的质量与体积的关系：取体积为 60cm³ 的干松木块，求它的质量以及质量与体积之比。'],
    ['buoyancyLab', 'buoyancyFactors', '探究浮力的大小与哪些因素有关。', '物体浸没在水中后，继续增大深度，浮力的大小怎样变化？用实验探究。'],
    ['reflectionLab', 'lightReflection', '探究光的反射定律。', '一束光射到平面镜上，入射角为 45°，求反射角。'],
    ['seriesLawsLab', 'seriesLaws', '探究串联电路中各处电流的关系。', '把 8Ω 的小灯泡 L1 和 4Ω 的小灯泡 L2 串联接在 6V 电源上，比较各处的电流以及两只灯泡两端的电压。'],
    ['parallelLawsLab', 'parallelLaws', '探究并联电路中干路电流与各支路电流的关系。', '把 10Ω 的小灯泡 L1 和 20Ω 的小灯泡 L2 并联接在 6V 电源上，比较干路电流与各支路电流的关系。']
  ]) assert.deepEqual([takes(lab, bare), takes(calc, bare), takes(lab, full), takes(calc, full)], [true, false, false, true], lab);
});

test('每一种条件都能做完；没看够不能作答，选项和结论都不提前出现', () => {
  for (const id of IDS) {
    const kit = load(), t = kit.registry[id];
    eachChoice(t, (p1, p2) => {
      const place = seat(kit, id, p1, p2), text = () => { const c = t.content(p1, p2); return JSON.stringify([c.conclusion, c.formulaHtml, c.steps, c.model.formula, c.model.readout]); }, before = text();
      answer(kit, id, place); assert.equal(place.s().solved, false); assert.equal(place.s().tries, 0);
      assert.doesNotMatch(place.html(), /data-reading-action="say-/);
      operate[id](kit, place);
      assert.equal(kit.defs[id].waiting(place.c()), '', `${id} ${p1},${p2} ${place.note()}`);
      assert.equal(text(), before); assert.match(place.html(), /data-reading-action="say-/); assert.match(place.c().contextParameters, /不要直接告诉他/);
      const wrong = kit.defs[id].questions(place.c())[0]; place.act(`say-${wrong.key}`, wrong.options.find(([key]) => key !== wrong.answer)[0]);
      for (const item of kit.defs[id].questions(place.c()).slice(1)) place.act(`say-${item.key}`, item.answer);
      place.act('answer'); assert.equal(place.s().solved, false); assert.equal(place.s().feedback.text, wrong.hint);
      answer(kit, id, place); assert.equal(place.s().solved, true); assert.notEqual(text(), before);
      assert.doesNotMatch(text() + place.html(), /undefined|NaN|Infinity|\[object/);
      place.act('redo'); assert.equal(place.s().solved, false);
    });
  }
});

test('重力：示数等于 9.8 × 质量；超过量程不能记；算反、单位错各有提示', () => {
  const kit = load(), place = seat(kit, 'gravityMassLab', 2, 1), { act, s, note } = place;
  for (let i = 0; i < 6; i++) { if (i) act('count', 'more'); act('record'); }
  assert.equal(s().rows.length, 5); assert.match(note(), /超过了 5 N/);
  for (const item of s().rows) assert.ok(near(item.force, item.mass * 9.8, 0.006));
  act('ratio', { text: '9.8' }); assert.equal(s().ratio, false); // 直线没画好以前不能算
  draw(kit, place, kit.sandbox.MasterLabInquiry.gravityPlot);
  act('ratio', { text: '0.1' }); assert.match(note(), /除反了/); act('ratio', { text: '7' }); assert.match(note(), /任取一组/); act('ratio', { text: '9.8' }); assert.equal(s().ratio, true);
});

test('质量与体积：密度取自教材密度表；横梁停下以后才记数，中途离开不留数据；再换物质才能作答', () => {
  const kit = load(), place = seat(kit, 'massVolumeLab', 1, 1), { act, s } = place, lab = kit.Reading.labs.massVolumeLab;
  lab.act('weigh', '', 1, 1); assert.equal(s().rows.length, 0); assert.doesNotMatch(place.html(), /m = \d/); act('size', '3'); assert.equal(s().size, 0);
  assert.notDeepEqual(lab.frame(1, 1, 300), lab.frame(1, 1, 0)); lab.leave(1, 1); assert.deepEqual([s().on, s().rows.length, lab.frame(1, 1, 100)], [false, 0, null]);
  for (const [kind, rho] of [['0', 2.7], ['1', 7.9], ['2', 0.5]]) { act('kind', kind); for (let i = 0; i < 5; i++) { act('size', String(i)); act('weigh'); } assert.ok(s().rows.filter(item => String(item.kind) === kind).every(item => near(item.mass / item.volume, rho, 1e-9))); }
  assert.equal(s().rows.length, 15);
  const only = seat(kit, 'massVolumeLab', 2, 1); for (let i = 0; i < 4; i++) { only.act('size', String(i)); only.act('weigh'); } draw(kit, only, kit.sandbox.MasterLabInquiry.massPlot);
  assert.match(kit.defs.massVolumeLab.waiting(only.c()), /换一种物质/);
});

test('浮力：等于液体密度 × g × 浸入体积；浸没后不变；先测重力才能记', () => {
  const kit = load(), { buoyancyOf } = kit.sandbox.MasterLabInquiry;
  for (const [liquid, rho] of [[0, 1000], [1, 1100], [2, 800]]) for (const area of [20, 30]) for (let depth = 0; depth <= 14; depth++) assert.ok(near(buoyancyOf(area, liquid, depth), rho * 10 * area * 1e-4 * Math.min(depth, 10) / 100, 1e-9));
  const place = seat(kit, 'buoyancyLab', 1, 2), { act, s, note } = place;
  act('depth', 5); act('record'); assert.equal(s().air, false); assert.match(note(), /先在空气中测出/); act('depth', 0); act('record'); assert.equal(s().air, true); act('record'); assert.match(note(), /还没有浸入/);
  act('depth', 5); act('record'); act('record'); assert.equal(s().rows.length, 1); assert.deepEqual([s().rows[0].volume, s().rows[0].force, s().rows[0].shown], [150, 1.5, 6.5]);
  act('depth', 11); act('record'); assert.match(kit.defs.buoyancyLab.waiting(place.c()), /没有浸没时的两个深度；同种液体，浸没以后的两个深度；在另一种液体/);
});

test('反射：第一次要自己从法线量起；量成与镜面的夹角、两光线夹角都有提示；折起来量不出', () => {
  const kit = load(), place = seat(kit, 'reflectionLab', 1, 1), { act, s, note, html } = place;
  act('record'); assert.match(note(), /调到 30°/); act('angle', 30); act('record'); assert.equal(s().asking, true);
  act('back', { text: '60' }); assert.match(note(), /夹角/); act('angle', 40); assert.equal(s().asking, false); act('angle', 30); act('record');
  act('back', { text: '55' }); assert.match(note(), /每小格 5°/); act('back', { text: '30' }); assert.equal(s().rows.length, 1);
  act('angle', 50); act('record'); assert.equal(s().rows.length, 2); assert.match(html(), /rl-ray-out/);
  act('fold', 'yes'); assert.doesNotMatch(html(), /rl-ray-out/); act('angle', 60); act('record'); assert.equal(s().rows.length, 2); assert.match(note(), /展平/);
});

test('串并联：示数符合欧姆定律；没选接法不能读；改接、换灯泡都会先断开开关', () => {
  const kit = load(), { readings } = kit.sandbox.MasterLabCircuitLaws;
  for (const [r1, r2] of [[10, 5], [5, 20], [10, 20]]) {
    const a = readings('series', [r1, r2]), b = readings('parallel', [r1, r2]);
    assert.ok(a.A === a.B && a.B === a.C && near(a.A * (r1 + r2), 3, 1e-9) && near(a[1] + a[2], a.U, 1e-9));
    assert.ok(near(b.A + b.B, b.C, 1e-9) && near(b.A * r1, 3, 1e-9) && b[1] === b.U && b[2] === b.U);
    for (const value of [a.A, a[1], a[2], b.A, b.B, b.C]) assert.ok(near(value * 100, Math.round(value * 100), 1e-9), '示数要能准确写到两位小数');
  }
  const place = seat(kit, 'parallelLawsLab', 1, 1), { act, s, note } = place;
  act('power', 'closed'); assert.equal(s().closed, false); assert.match(note(), /先选电表/);
  act('place', 'A'); act('power', 'closed'); assert.equal(s().data[0].A, 0.3); act('place', 'C'); assert.equal(s().closed, false); assert.match(note(), /先断开开关/);
  act('power', 'closed'); act('pair', '1'); assert.equal(s().closed, false); assert.equal(s().data[0].C, 0.9);
  assert.match(kit.defs.parallelLawsLab.waiting(place.c()), /支路 A、支路 B、干路 C/);
});
