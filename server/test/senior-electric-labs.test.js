// 高中必修第三册 6 个电学学生实验（2027-01-01），共 7 个模板：游标卡尺、螺旋测微器、多用电表，电容器、导体电阻、电阻率、电动势和内阻。
// 示数由题号固定、读对前不露出；没做够不能作答；模拟数据符合规律；常见的错法各有提示。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

function load() {
  const { registry, sandbox } = loadTemplateRegistry();
  return { registry, Reading: sandbox.MasterLabReading, Graph: sandbox.MasterLabGraph, Precision: sandbox.MasterLabPrecision, Multi: sandbox.MasterLabMultimeter, Cap: sandbox.MasterLabCapacitorWire, Meter: sandbox.MasterLabMeterLabs };
}
const READ = ['caliperReading', 'micrometerReading', 'multimeterReading'], LABS = ['capacitorCharge', 'wireFactors', 'resistivityLab', 'batteryEmf'];
const near = (a, b, gap) => Math.abs(a - b) <= gap;
const seat = ({ registry, Reading }, id, p1, p2) => {
  const lab = Reading.labs[id], c = () => registry[id].model(p1, p2);
  c();
  const act = (action, value = '') => { const out = lab.act(action, value, p1, p2); return out?.later ? lab.act(out.later, '', p1, p2) : out; };
  return { act, begin: (action, value = '') => lab.act(action, value, p1, p2) || {}, at: ms => lab.frame(p1, p2, ms), c, s: () => c().s, note: () => c().s.note?.text || '' };
};
const specOf = (kit, id) => ({ caliperReading: kit.Precision.caliper, micrometerReading: kit.Precision.micrometer, multimeterReading: kit.Multi.lab, capacitorCharge: kit.Cap.capacitor, wireFactors: kit.Cap.wire, resistivityLab: kit.Meter.wire, batteryEmf: kit.Meter.cell })[id];
const eachChoice = (template, run) => { for (let p1 = 1; p1 <= template.params[0].max; p1++) for (let p2 = 1; p2 <= template.params[1].max; p2++) run(p1, p2); };

const operateReading = {
  caliperReading(act, q) { act('jaw', q.thing.jaw); act('slide', q.thing.jaw === 'outer' ? 0 : 50); act('lock'); return { text: String(q.truth), unit: 'mm' }; },
  micrometerReading(act, q) { act('zero'); act('coarse'); act('fine'); return { text: q.truth.toFixed(3), unit: 'mm' }; },
  multimeterReading(act, q) {
    act('screw'); act('dial', q.fits);
    if (q.choice === 3) act('short'); else { act('link', q.choice === 1 ? 'parallel' : 'series'); act('red', 'high'); }
    act('probe');
    return { text: String(q.truth), unit: ['V', 'mA', 'Ω'][q.choice - 1] };
  }
};

test('三种读数练习：示数由题号固定，操作对了才能填；读对以前文字里没有示数', () => {
  for (const id of READ) {
    const kit = load(), t = kit.registry[id], spec = specOf(kit, id);
    assert.equal(t.level, 'senior'); assert.ok(t.textbook.every(item => item.edition === '2019 版' && /必修第三册/.test(item.book)));
    for (let p2 = 1; p2 <= t.params[1].max; p2++) for (let number = 1; number <= 40; number++) {
      const q = spec.puzzle(number, p2), place = seat(kit, id, number, p2);
      const parsed = t.parseQuestion(t.question(number, p2), { gradeLevel: 'senior' }); assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, number, p2]);
      place.act('answer', { text: String(q.truth), unit: ['mm', 'mm', ['V', 'mA', 'Ω'][p2 - 1]][READ.indexOf(id)] }); assert.equal(place.s().tries, 0, `${id} 没操作就能提交`);
      const value = operateReading[id](place.act, q), shown = spec.describe(place.s(), q).value;
      const words = () => { const c = t.content(number, p2); return JSON.stringify([c.conclusion, c.formulaHtml, c.steps, c.model.readout, c.model.facts, c.model.contextParameters]) + (c.visualHtml.match(/aria-label="[^"]*"/g) || []).join() + place.note(); };
      assert.ok(!words().includes(shown), `${id} ${number} ${p2} 提前露出 ${shown}`);
      place.act('answer', value); assert.equal(place.s().solved, true, `${id} ${number} ${p2} ${JSON.stringify(place.s().feedback)}`);
      assert.ok(words().includes(shown)); assert.doesNotMatch(words() + t.content(number, p2).visualHtml, /NaN|undefined|Infinity/);
    }
  }
});

test('游标卡尺：对齐的只有一条；选错量爪、没夹住不能读；常见错法各有提示', () => {
  const kit = load(), spec = kit.Precision.caliper;
  for (const p2 of [1, 2, 3]) for (let number = 1; number <= 40; number++) {
    const { truth, kind, line } = spec.puzzle(number, p2), unit = 1 - kind.step, offs = Array.from({ length: kind.lines }, (_, k) => { const at = truth + k * unit; return Math.abs(at - Math.round(at)); });
    assert.equal(offs.filter(off => off < 1e-6).length, 1, `${p2} ${number}`); assert.ok(offs[line] < 1e-6);
  }
  const at = (() => { for (let n = 1; n <= 40; n++) { const q = spec.puzzle(n, 2); if (q.thing.jaw === 'outer' && q.line > 2) return n; } })(), q = spec.puzzle(at, 2), { act, s, note } = seat(kit, 'caliperReading', at, 2);
  act('lock'); assert.equal(s().lock, false); act('jaw', 'inner'); assert.match(note(), /用外测量爪/); act('jaw', 'outer'); act('lock'); assert.match(note(), /还没有接触/);
  act('slide', 0); act('lock'); assert.equal(s().lock, true); act('slide', 30); assert.equal(s().slide, q.truth);
  const wrong = value => { act('answer', { text: String(value), unit: 'mm' }); assert.equal(s().solved, false); return s().feedback.text; };
  assert.match(wrong(q.main), /加上游标尺/); assert.match(wrong(Number((q.main + q.line / 10).toFixed(2))), /每条刻度线代表 0\.05 mm/); assert.match(wrong(Number((q.truth + 0.02).toFixed(2))), /不用估读/); assert.match(wrong(Number((q.truth + 1).toFixed(2))), /差了 1 mm/);
});

test('螺旋测微器：快靠近时要改用微调；半毫米刻度线看得清；最后一位估读允许差一点', () => {
  const kit = load(), spec = kit.Precision.micrometer;
  let seen = null;
  for (const p2 of [1, 2]) for (let number = 1; number <= 40; number++) {
    const q = spec.puzzle(number, p2); assert.ok(near(q.truth, q.whole + (q.half ? 0.5 : 0) + (q.cells + q.tenth / 10) / 100, 1e-9) && q.truth > 0.3 && q.truth < 10);
    if (p2 === 2 && q.half && q.cells !== 25) seen ??= [number, q];
  }
  const [number, q] = seen, { act, s, note } = seat(kit, 'micrometerReading', number, 2);
  act('fine'); assert.match(note(), /先用旋钮 D/); act('coarse'); act('coarse'); assert.match(note(), /改用微调旋钮/); act('fine'); act('answer', { text: '1', unit: 'mm' }); assert.equal(s().tries, 0, '没检查零点就能读'); act('zero');
  const wrong = value => { act('answer', { text: String(value), unit: 'mm' }); assert.equal(s().solved, false); return s().feedback.text; };
  assert.match(wrong((q.truth - 0.5).toFixed(3)), /再加 0\.5 mm/); assert.match(wrong(((q.cells + q.tenth / 10) / 100).toFixed(3)), /加上固定刻度/); assert.match(wrong((q.truth + 0.006).toFixed(3)), /估读/);
  act('answer', { text: (q.truth + 0.002).toFixed(3), unit: 'mm' }); assert.equal(s().solved, true);
});

test('多用电表：挡位、接法、表笔、欧姆调零错了都不能读，并说明后果；只有一个合适的挡位', () => {
  const kit = load(), { lab, state, DIAL, ohmShare } = kit.Multi;
  assert.ok(near(ohmShare(15, 1), 0.5, 1e-9) && ohmShare(0, 1) === 1);
  for (const p2 of [1, 2, 3]) for (let number = 1; number <= 40; number++) {
    const q = lab.puzzle(number, p2), good = DIAL.filter(item => state({ screw: true, dial: item.id, link: p2 === 1 ? 'parallel' : 'series', red: 'high', probes: 'on', ohmZero: item.id }, q).code === 'ok');
    assert.equal(good.map(item => item.id).join(), q.fits); const { share } = state({ screw: true, dial: q.fits, link: p2 === 1 ? 'parallel' : 'series', red: 'high', probes: 'on', ohmZero: q.fits }, q); assert.ok(share > 0.3 && share < 0.95, `${p2} ${number} ${share}`);
  }
  const number = Array.from({ length: 40 }, (_, i) => i + 1).find(n => lab.puzzle(n, 3).fits === 'r100'), ohm = seat(kit, 'multimeterReading', number, 3), q = lab.puzzle(number, 3), other = DIAL.find(item => item.type === 'r' && item.id !== q.fits).id;
  ohm.act('dial', q.fits); ohm.act('probe'); assert.match(ohm.note(), /指针定位螺丝/); ohm.act('screw'); ohm.act('probe'); assert.match(ohm.note(), /重新欧姆调零/);
  ohm.act('dial', other); ohm.act('short'); ohm.act('dial', q.fits); ohm.act('probe'); assert.match(ohm.note(), /重新欧姆调零/); ohm.act('short'); ohm.act('probe'); assert.match(ohm.note(), /可以读数/);
  ohm.act('answer', { text: String(q.scale), unit: 'Ω' }); assert.match(ohm.s().feedback.text, /乘以倍率/);
  const volt = seat(kit, 'multimeterReading', 2, 1), v = lab.puzzle(2, 1);
  volt.act('screw'); volt.act('dial', v.fits); volt.act('link', 'series'); volt.act('red', 'high'); volt.act('probe'); assert.match(volt.note(), /并联在灯泡两端/); volt.act('link', 'parallel'); volt.act('red', 'low'); volt.act('probe'); assert.match(volt.note(), /反向偏转/);
  const amp = seat(kit, 'multimeterReading', 2, 2); amp.act('screw'); amp.act('dial', lab.puzzle(2, 2).fits); amp.act('link', 'parallel'); amp.act('red', 'high'); amp.act('probe'); assert.match(amp.note(), /烧坏/);
  amp.act('dial', 'i5'); amp.act('link', 'series'); amp.act('probe'); assert.match(amp.note(), /量程选小了/);
});

const operate = {
  capacitorCharge(kit, { act }) { act('switch', '1'); act('switch', 'open'); act('switch', '2'); },
  wireFactors(kit, { act, c, s }) {
    act('power', 'on');
    for (const slide of [30, 80]) { act('slide', slide); for (const name of 'abcd') { act('probe', name); act('record'); } }
    act('ratioB', { text: kit.Cap.ratioMean(s(), 'b').toFixed(2) }); act('ratioC', { text: kit.Cap.ratioMean(s(), 'c').toFixed(2) });
  },
  resistivityLab(kit, { act, c }) {
    const { p1, p2 } = c();
    act('span', 'between'); for (let i = 0; i < 3; i++) act('long'); for (let i = 0; i < 3; i++) act('sized');
    act('diameter', { text: kit.Meter.diameterOf(p1, p2).toFixed(3) });
    act('slide', 0); act('power', 'on'); for (const slide of [0, 40, 60, 72, 80, 88]) { act('slide', slide); act('record'); }
    for (let turn = kit.Graph.TURN.min; turn <= kit.Graph.TURN.max; turn++) { act('turn', turn); if (kit.Meter.wirePlot(c()).fit.ok) break; }
    act('ohm', { text: kit.Meter.wirePlot(c()).best.toFixed(2) }); act('rho', { text: kit.Meter.rhoOf(p1, p2, kit.Meter.wirePlot(c()).best).toFixed(2) });
  },
  batteryEmf(kit, { act, c, s }) {
    const { p2 } = c();
    act('slide', 0); act('power', 'on');
    for (let slide = 0; slide <= 100 && s().rows.length < 6 && s().closed; slide++) { act('slide', slide); if (!s().closed) break; const now = kit.Meter.cellNow(c().p1, s()); if (!s().rows.some(row => Math.abs(row.i - now.i) < 0.08)) act('record'); }
    if (p2 === 1) {
      act('axis', 'near');
      for (const [side, x] of [['left', 0], ['right', 0.6]]) for (let value = 0; value <= 100; value++) { act(side, value); const { line, best } = kit.Meter.cellPlot(c()); if (Math.abs(line.start + line.slope * x - best.start - best.slope * x) <= 0.006) break; }
    }
    const first = p2 === 1 ? kit.Meter.resultOf(c()) : kit.Meter.pairs(s())[0];
    act('inner', { text: first.r.toFixed(2) }); act('emf', { text: first.e.toFixed(2) });
  }
};
const answer = (kit, id, place) => { for (const item of specOf(kit, id).questions(place.c())) place.act(`say-${item.key}`, item.answer); return place.act('answer'); };

test('四个探究、测量实验：题目能原样解析；每种条件都能做完；没看够不能作答，作答前不写出结论', () => {
  for (const id of LABS) {
    const kit = load(), t = kit.registry[id];
    assert.equal(t.level, 'senior'); assert.ok(t.textbook.every(item => item.edition === '2019 版' && /必修第三册/.test(item.book)));
    eachChoice(t, (p1, p2) => {
      const parsed = t.parseQuestion(t.question(p1, p2), { gradeLevel: 'senior' }); assert.deepEqual([parsed.ok, parsed.p1, parsed.p2], [true, p1, p2], `${t.question(p1, p2)} ${parsed.message}`);
      const place = seat(kit, id, p1, p2), text = () => { const c = t.content(p1, p2); return JSON.stringify([c.conclusion, c.formulaHtml, c.steps, c.model.formula, c.model.conclusion, c.model.readout]); }, before = text();
      answer(kit, id, place); assert.equal(place.s().solved, false); assert.equal(place.s().tries, 0);
      operate[id](kit, place);
      assert.equal(specOf(kit, id).waiting(place.c()), '', `${id} ${p1},${p2} ${place.note()}`); assert.equal(text(), before, `${id} 作答前文字变了`);
      assert.match(place.c().contextParameters, /不要直接告诉他/);
      answer(kit, id, place); assert.equal(place.s().solved, true, `${id} ${p1},${p2} ${JSON.stringify(place.s().feedback)}`);
      assert.notEqual(text(), before); assert.doesNotMatch(text() + t.content(p1, p2).visualHtml, /undefined|NaN|Infinity|\[object/);
      place.act('redo'); assert.equal(place.s().solved, false);
    });
  }
});

test('电容器：电流、电压按 RC 规律变化，放电电流反向；没充电不能放电；断开后电压不变', () => {
  const kit = load(), { stateAt, TAU } = kit.Cap;
  for (const volt of [6, 9]) for (const tau of TAU) { const one = stateAt({ volt, tau }, 'charge', tau); assert.ok(near(one.u, volt * 0.632, 0.01 * volt) && near(one.i, volt / 2 * 0.368, 0.02)); const back = stateAt({ volt, tau }, 'discharge', 0); assert.equal(back.u, volt); assert.equal(back.i, -volt / 2); }
  const place = seat(kit, 'capacitorCharge', 1, 1), { act, begin, at, s, note } = place;
  act('switch', '2'); assert.match(note(), /还没有带电/); const out = begin('switch', '1');
  assert.ok(out.motion && out.delay >= 5000 * TAU[0]); assert.equal(s().seen.charge, false, '还在充电就给出了结果');
  const volts = [0, 500, 1000, 2000, 5000].map(ms => Number.parseFloat(at(ms).voltText.text)); assert.ok(volts.every((v, i) => !i || v > volts[i - 1])); act('switch', '2'); assert.equal(s().at, '1');
  act('settled'); act('switch', 'open'); assert.match(note(), /仍是 6\.00 V/); begin('switch', '2'); assert.match(at(100).needle, /rotate\(-/);
});

test('导体电阻：同一组里电压之比等于电阻之比；滑片动了要重测；除反了有提示', () => {
  const kit = load(), { wireVolts, ohmOf, GROUPS } = kit.Cap;
  for (const p1 of [1, 2]) for (const p2 of [1, 2]) for (const slide of [0, 30, 60, 90]) { const a = wireVolts(p1, p2, slide, 'a'); for (const name of 'bcd') assert.ok(near(wireVolts(p1, p2, slide, name) / a, ohmOf(GROUPS[p1 - 1].list[name]) / ohmOf(GROUPS[p1 - 1].list.a), 0.09), `${p1} ${p2} ${slide} ${name}`); assert.ok(wireVolts(p1, p2, slide, 'b') <= 3); }
  const { act, s, note } = seat(kit, 'wireFactors', 1, 1);
  act('probe', 'a'); act('record'); assert.match(note(), /先闭合开关/); act('power', 'on'); act('record'); act('slide', 60); assert.equal(s().sets.length, 0); assert.match(note(), /滑片不能动/);
  for (const slide of [30, 80]) { act('slide', slide); for (const name of 'abcd') { act('probe', name); act('record'); } }
  act('ratioB', { text: '0.5' }); assert.equal(s().ratioB, false); assert.match(note(), /除反了/);
});

test('电阻率：三种金属丝都能由结果分辨出来；半径、单位、10 的次数算错各有提示', () => {
  const kit = load(), { rhoOf, ohmOf, WIRES, METALS } = kit.Meter;
  const seen = [];
  for (const p1 of [1, 2, 3]) for (const p2 of [1, 2]) {
    const place = seat(kit, 'resistivityLab', p1, p2); operate.resistivityLab(kit, place);
    const rho = rhoOf(p1, p2, kit.Meter.wirePlot(place.c()).best), gaps = METALS.map(item => Math.abs(rho / item.rho - 1)), best = gaps.indexOf(Math.min(...gaps));
    assert.equal(best, WIRES[p1 - 1].metal, `${p1} ${p2} ${rho}`); assert.ok(gaps[best] < 0.045, `${p1} ${p2} ${rho}`); seen.push(rho);
    assert.ok(near(kit.Meter.wirePlot(place.c()).best, ohmOf(WIRES[p1 - 1]), ohmOf(WIRES[p1 - 1]) * 0.015));
  }
  const { act, s, note, c } = seat(load(), 'resistivityLab', 1, 2);
  act('span', 'whole'); assert.match(note(), /没有电流通过/); act('long'); assert.equal(s().longs, 0); act('span', 'between'); for (let i = 0; i < 3; i++) act('long'); act('sized');
  const d = kit.Meter.diameterOf(1, 2); act('diameter', { text: (1 / d).toFixed(3) }); assert.match(note(), /除反了/); act('diameter', { text: d.toFixed(3) });
  act('slide', 50); act('power', 'on'); assert.equal(s().closed, false); act('slide', 0); act('power', 'on'); act('slide', 100); act('record'); assert.match(note(), /超过了电流表/);
  for (const slide of [0, 40, 60, 72, 80, 88]) { act('slide', slide); act('record'); }
  for (let turn = 5; turn <= 190; turn++) { act('turn', turn); if (kit.Meter.wirePlot(c()).fit.ok) break; }
  const ohm = kit.Meter.wirePlot(c()).best; act('ohm', { text: (1 / ohm).toFixed(3) }); assert.match(note(), /除反了/); act('ohm', { text: ohm.toFixed(2) });
  const rho = rhoOf(1, 2, ohm); for (const [factor, hint] of [[4, /当成了半径/], [1 / Math.PI, /漏乘了 π/], [1e-7 * 1e6, /次数不对/]]) { act('rho', { text: String(Number((rho * factor).toFixed(5))) }); assert.equal(s().rho, false); assert.match(note(), hint); }
});

test('电动势和内阻：结果接近真实值；短路电流用错、外电阻当内阻各有提示；电流过大自动断开', () => {
  const kit = load(), { CELLS, resultOf } = kit.Meter;
  for (const p1 of [1, 2, 3]) for (const p2 of [1, 2]) { const place = seat(kit, 'batteryEmf', p1, p2); operate.batteryEmf(kit, place); const { e, r } = resultOf(place.c()); assert.ok(near(e, CELLS[p1 - 1].e, 0.015) && near(r, CELLS[p1 - 1].r, 0.06), `${p1} ${p2} ${e} ${r}`); }
  const { act, s, note, c } = seat(load(), 'batteryEmf', 1, 1);
  act('power', 'on'); assert.match(note(), /移到最左端/); act('slide', 0); act('power', 'on'); act('slide', 100); assert.equal(s().closed, false); assert.match(note(), /短路/);
  const other = load(), fresh = seat(other, 'batteryEmf', 2, 1);
  operate.batteryEmf(other, { ...fresh, act: (a, v) => a === 'inner' || a === 'emf' ? null : fresh.act(a, v) });
  const { e, r } = other.Meter.resultOf(fresh.c()), wrong = value => { fresh.act('inner', { text: String(value) }); assert.equal(fresh.s().inner, false); return fresh.note(); };
  assert.match(wrong((e / ((e - 0.6) / r)).toFixed(2)), /不是短路电流/); assert.match(wrong((-r).toFixed(2)), /取斜率的绝对值/); assert.match(wrong((fresh.s().rows[2].u / fresh.s().rows[2].i).toFixed(2)), /外电路的电阻/);
  fresh.act('axis', 'zero'); assert.match(fresh.note(), /挤在图的上方/);
});

test('一个画面里的零件名不能重复：局部更新按名字找零件，重名会互相覆盖', () => {
  const kit = load();
  const check = id => {
    const names = [...kit.registry[id].content(1, 1).visualHtml.matchAll(/data-part="([^"]+)"/g)].map(match => match[1]), twice = names.filter((name, i) => names.indexOf(name) !== i);
    assert.equal(twice.join(), '', id);
  };
  for (const id of Object.keys(kit.Reading.labs)) check(id);
  for (const id of LABS) { operate[id](kit, seat(kit, id, 1, 1)); check(id); }
});
