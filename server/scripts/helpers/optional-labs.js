// 选择性必修实验的测试共用：加载模板，像学生那样逐步操作。operateOptional 按课本步骤做完一个实验（不作答）。
import { loadTemplateRegistry } from './template-registry.js';

export function load() {
  const { registry, sandbox } = loadTemplateRegistry();
  return { registry, Reading: sandbox.MasterLabReading, Graph: sandbox.MasterLabGraph, Collision: sandbox.MasterLabCollision, Optics: sandbox.MasterLabOptics, GasFilm: sandbox.MasterLabGasFilm, Induction: sandbox.MasterLabInduction, Sensor: sandbox.MasterLabSensor };
}
export const near = (a, b, gap) => Math.abs(a - b) <= gap;
export const eachChoice = (template, run) => { for (let p1 = 1; p1 <= template.params[0].max; p1++) for (let p2 = 1; p2 <= template.params[1].max; p2++) run(p1, p2); };
export const specOf = (kit, id) => ({
  momentumLab: kit.Collision?.lab, refractiveIndex: kit.Optics?.glass, doubleSlit: kit.Optics?.wave, oilFilm: kit.GasFilm?.film, boyleLab: kit.GasFilm?.gas,
  lenzLab: kit.Induction?.lenz, transformerLab: kit.Induction?.transformer, sensorResistor: kit.Sensor?.resistor, doorAlarm: kit.Sensor?.door, lightSwitch: kit.Sensor?.light
})[id];
// act 直接走到过程的结果；begin 只开始，at 看过程中某一时刻的画面
export function seat({ registry, Reading }, id, p1, p2) {
  const lab = Reading.labs[id], c = () => registry[id].model(p1, p2);
  c();
  const act = (action, value = '') => { const out = lab.act(action, value, p1, p2); return out?.later ? lab.act(out.later, '', p1, p2) : out; };
  return { act, begin: (action, value = '') => lab.act(action, value, p1, p2) || {}, at: ms => lab.frame(p1, p2, ms), c, s: () => c().s, note: () => c().s.note?.text || '' };
}
const turnUntil = (act, kit, good) => { for (let turn = kit.Graph.TURN.min; turn <= kit.Graph.TURN.max; turn++) { act('turn', turn); if (good()) return; } };

export const operateOptional = {
  momentumLab(kit, { act, s, c }) {
    const { p1, setup: { m } } = c();
    act('air'); act('level', 0); act('test'); act('go');
    const { v } = s().runs[0];
    act('speed', { text: Math.abs(v[p1 === 3 ? 2 : 0]).toFixed(3) });
    act('total', { text: (p1 === 3 ? m[1] * v[2] : m[0] * v[1] + m[1] * v[2]).toFixed(3) });
    for (const push of ['soft', 'hard']) { act('push', push); act('go'); }
  },
  refractiveIndex(kit, { act, c }) {
    const { p1, setup: { first } } = c(), sin = deg => Math.sin(deg * Math.PI / 180), plot = () => kit.Optics.glassPlot(c());
    act('edges'); act('gap', 'far'); act('pins'); act('eye', 0); act('pinC'); act('dee', 0); act('pinD'); act('lift'); act('which', 'normal');
    act('ratio', { text: (sin(first) / sin(kit.Optics.measured(p1, first))).toFixed(2) });
    for (const angle of [20, 30, 45, 60, 70]) act('more', String(angle));
    act('more', '40');
    turnUntil(act, kit, () => plot().fit.ok); act('index', { text: plot().best.toFixed(2) });
  },
  doubleSlit(kit, { act, s, c }) {
    const { p1, p2, setup: { d } } = c(), { gapOf, originOf, waveGap, LONG } = kit.Optics, at = k => Number((originOf(p1 - 1, p2 - 1) + k * gapOf(p1 - 1, p2 - 1)).toFixed(1));
    act('lamp'); act('height', 0); act('place'); act('filter'); act('tilt', 0); act('span', 'double');
    act('wheel', at(0)); act('mark'); act('wheel', at(5)); act('mark');
    act('gap', { text: waveGap(s()).toFixed(3) }); act('wave', { text: (waveGap(s()) * d / LONG * 1e6).toFixed(0) });
    act('light', String(p1 % 3)); act('light', String(p1 - 1)); act('slit', String(2 - p2));
  },
  oilFilm(kit, { act, c }) {
    const { film } = c().setup, { areaOf, sizeOf } = kit.GasFilm;
    act('drip'); act('volume', { text: (film.volume * 1e5).toFixed(2) }); act('powder', 'thin'); act('drop'); act('trace', 'wait'); act('full');
    act('count', { text: String(film.count) }); act('area', { text: String(areaOf(film)) }); act('size', { text: sizeOf(film).toFixed(1) });
  },
  boyleLab(kit, { act, s, c }) {
    const { start } = c().setup, plot = () => kit.GasFilm.gasPlot(c());
    act('grease'); act('seal'); act('pace', 'slow'); act('record'); act('volume', { text: String(start * 2) });
    for (const share of [0.5, 0.6, 0.75, 1.25, 1.5, 2]) { act('long', start * share); act('record'); }
    act('axis', 'volume'); act('axis', 'inverse'); turnUntil(act, kit, () => plot().ok);
    act('predict', { text: (plot().best / kit.GasFilm.AIM[start]).toFixed(2) });
  },
  lenzLab(kit, { act, s }) {
    const { induced, turnOf } = kit.Induction;
    act('cell', 'left'); act('cell', 'right');
    for (const pole of ['N', 'S']) {
      act('pole', pole);
      for (const move of ['in', 'out']) {
        act('go');
        if (s().judged < 2) { const field = induced(pole, move); act('turn', turnOf(field)); act('field', field); }
        if (pole === 'N' && move === 'in') act('hold');
      }
    }
  },
  transformerLab(kit, { act, s, c }) {
    const { list, volts } = c().setup;
    act('core', 'closed'); act('source', 'ac'); act('power'); act('limit', '50'); act('read');
    const fits = kit.Induction.fitLimit(kit.Induction.outputOf(c().p1, c().p2, list[0]));
    if (fits !== 50) { act('limit', String(fits)); act('read'); }
    act('ratio', { text: (volts / s().rows[0].u2).toFixed(2) });
    for (const n of list.slice(1)) { act('power'); act('turns', String(n)); act('power'); act('read'); }
    act('direct');
  },
  sensorResistor(kit, { act, c }) {
    const { p1, p2, setup: { kind } } = c(), { ohmOf, fitsDial, TIMES } = kit.Sensor;
    const measure = (item, place) => { act('place', place); act('times', String(TIMES.find(times => fitsDial(ohmOf(p1, p2, item, place), times)))); act('read'); };
    measure('sensor', 'room'); act('first', { text: String(ohmOf(p1, p2, 'sensor', 'room')) });
    for (const [place] of kind.where) if (place !== 'room') measure('sensor', place);
    act('item', 'plain'); for (const [place] of kind.where) measure('plain', place);
  },
  doorAlarm(kit, { act, c }) {
    const { led, horn } = kit.Sensor.rightWire(c().p1);
    act('check', 'near'); act('check', 'far'); act('reedAt', 'coil'); act('led', led); act('horn', horn); act('pole', 'plus'); act('guard', 'yes');
    act('power'); act('log'); act('gap', 6); act('log');
  },
  lightSwitch(kit, { act, c }) {
    const { aim } = c().setup, { baseVolts, lightAt, START_R } = kit.Sensor;
    act('place', 'low'); act('guard', 'yes'); act('power'); act('base', { text: baseVolts(START_R, 2, 'low').toFixed(2) });
    act('light', 20); act('light', 100);
    let best = 5; for (let r1 = 5; r1 <= 51; r1++) if (Math.abs(lightAt(r1) / aim - 1) < Math.abs(lightAt(best) / aim - 1)) best = r1;
    for (const r1 of [20, best]) { act('r1', r1); act('light', 20); act('light', 100); }
    act('light', 20);
  }
};
