// 高中选择性必修第二册 5 个实验模板（2027-01-02）：感应电流的方向、变压器、光敏电阻和热敏电阻、门窗防盗报警、光控开关。
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, near, seat } from '../scripts/helpers/optional-labs.js';
import { checkOptionalLab } from '../scripts/helpers/optional-labs-check.js';

test('登记为高中实验，写明 2019 版教材；题目能原样解析；每种条件都能做完；作答前不写出结论', () => {
  for (const id of ['lenzLab', 'transformerLab', 'sensorResistor', 'doorAlarm', 'lightSwitch']) checkOptionalLab(id, /选择性必修第二册/);
});

test('感应电流方向：符合课本的四种情况；绕向反过来，指针反偏，磁场的规律不变', () => {
  const { induced, poleField, turnOf, swingOf } = load().Induction;
  // 课本 25 页表 1：N 极插入，磁体磁场向下，电流俯视逆时针，感应磁场向上；S 极插入，向上、顺时针、向下
  assert.deepEqual([poleField('N'), turnOf(induced('N', 'in')), induced('N', 'in')], ['down', 'ccw', 'up']); assert.deepEqual([poleField('S'), turnOf(induced('S', 'in')), induced('S', 'in')], ['up', 'cw', 'down']);
  for (const pole of ['N', 'S']) { assert.notEqual(induced(pole, 'in'), poleField(pole)); assert.equal(induced(pole, 'out'), poleField(pole)); for (const move of ['in', 'out']) assert.notEqual(swingOf(1, pole, move), swingOf(2, pole, move)); assert.notEqual(swingOf(1, pole, 'in'), swingOf(1, pole, 'out')); }
});

test('感应电流方向：指针只在磁体运动时偏转，动得快偏得多；没查清指针不能做；判断错了有提示', () => {
  const kit = load(), { act, begin, at, s, note } = seat(kit, 'lenzLab', 1, 1);
  act('go'); assert.equal(s().run, null); act('cell', 'left'); act('go'); assert.equal(s().rows.length, 0); act('cell', 'right');
  const out = begin('go'), angle = ms => Number(at(ms).needle.match(/rotate\((-?[\d.]+)/)[1]), y = ms => Number(at(ms).magnet.match(/, ([\d.]+)px/)[1]);
  assert.ok(out.motion); assert.equal(angle(0), 0); assert.ok(angle(700) < -14); assert.ok(near(angle(1400), 0, 0.01)); assert.ok(near(y(800) - y(400), y(400) - y(0), 0.1), '磁体应该匀速移动'); assert.equal(s().rows.length, 0);
  act('stop'); act('go'); assert.match(note(), /先判断/); act('turn', 'cw'); assert.match(note(), /线圈的上端流出/); act('turn', 'ccw'); act('field', 'down'); assert.match(note(), /拇指/); act('field', 'up'); assert.equal(s().judged, 1);
  act('pole', 'S'); assert.equal(s().pole, 'N', '磁体在线圈里不能换磁极');
  const fast = seat(load(), 'lenzLab', 1, 2); fast.act('cell', 'left'); fast.act('cell', 'right'); fast.begin('go'); assert.ok(Number(fast.at(275).needle.match(/rotate\((-?[\d.]+)/)[1]) < -37);
});

test('变压器：电压之比接近并略大于匝数之比；通电时不能换匝数，先用最大量程试测；直流、铁芯不闭合看得到后果', () => {
  const kit = load(), { outputOf, turnsOf, TURNS, INPUT } = kit.Induction;
  for (const p1 of [1, 2]) for (const p2 of [1, 2]) for (const n of TURNS[p1 - 1]) { const [n1, n2] = turnsOf(p1, n), u2 = outputOf(p1, p2, n), ratio = INPUT[p2 - 1] / u2 / (n1 / n2); assert.ok(ratio > 1.01 && ratio < 1.06, `${p1} ${p2} ${n} ${ratio}`); assert.ok(u2 <= 12); }
  const { act, s, note } = seat(kit, 'transformerLab', 1, 2);
  act('power'); assert.match(note(), /先装好铁芯/); act('core', 'closed'); act('source', 'dc'); act('power'); act('limit', '10'); act('read'); assert.match(note(), /先用最大量程/); act('limit', '50'); act('read'); assert.match(note(), /接直流/); assert.equal(s().rows.length, 0);
  act('power'); act('source', 'ac'); act('core', 'open'); act('power'); act('read'); assert.match(note(), /铁芯没有闭合/); act('turns', '200'); assert.match(note(), /先断开电源/); assert.equal(s().n, 100);
  act('power'); act('core', 'closed'); act('power'); act('read'); assert.match(note(), /量程太大/); act('limit', '2.5'); act('read'); assert.equal(s().rows.length, 1);
  const { u2 } = s().rows[0]; act('ratio', { text: (u2 / 6).toFixed(3) }); assert.match(note(), /除反了/); act('ratio', { text: '4' }); assert.match(note(), /匝数之比/); act('ratio', { text: (6 / u2).toFixed(2) }); assert.equal(s().ratio, true);
});

test('光敏、热敏电阻：阻值变化的方向正确；每种情况只有一个合适的倍率；倍率不对不能记', () => {
  const kit = load(), { KINDS, TIMES, ohmOf, fitsDial } = kit.Sensor;
  KINDS.forEach((kind, i) => { for (const p2 of [1, 2]) { const list = kind.where.map(([key]) => ohmOf(i + 1, p2, 'sensor', key)); assert.ok(list[0] > list[1] && list[1] > list[2], kind.name); for (const item of ['sensor', 'plain']) for (const [key] of kind.where) assert.equal(TIMES.filter(times => fitsDial(ohmOf(i + 1, p2, item, key), times)).length, 1, `${kind.name} ${item} ${key}`); } });
  assert.ok(KINDS[1].plain.cold < KINDS[1].plain.room && KINDS[1].plain.room < KINDS[1].plain.hand); const share = list => Math.abs(list.hand / list.cold - 1); assert.ok(share(KINDS[1].ohm[0]) > share(KINDS[1].plain) * 4);
  const { act, s, note } = seat(kit, 'sensorResistor', 1, 1);
  act('read'); assert.match(note(), /先选欧姆挡/); act('times', '1000'); act('read'); assert.match(note(), /偏转太大/); act('times', '10'); act('read'); assert.match(note(), /偏转太小/); act('times', '100'); act('read'); act('first', { text: '22' }); assert.match(note(), /还要乘以倍率/); act('first', { text: '22000' }); assert.match(note(), /倍率乘错/); act('first', { text: '2200' }); assert.equal(s().rows.length, 1); act('item', 'plain'); assert.equal(s().item, 'sensor');
});

test('报警装置：两种干簧管都只有一种接法符合要求；每种接错都看得到后果', () => {
  for (const p1 of [1, 2]) for (const p2 of [1, 2]) {
    const good = [];
    for (const led of ['a', 'b']) for (const horn of ['a', 'b']) for (const pole of ['plus', 'minus']) {
      const { act, s } = seat(load(), 'doorAlarm', p1, p2);
      act('check', 'near'); act('check', 'far'); act('reedAt', 'coil'); act('led', led); act('horn', horn); act('pole', pole); act('guard', 'yes'); act('power'); act('log'); act('gap', 6); act('log');
      if (s().shut && s().opened) good.push(led + horn + pole);
    }
    assert.deepEqual(good, [p1 === 1 ? 'abplus' : 'baplus'], `${p1} ${p2}`);
  }
  const { act, s, note } = seat(load(), 'doorAlarm', 1, 2);
  act('led', 'a'); assert.equal(s().led, ''); act('check', 'near'); act('check', 'far'); act('reedAt', 'horn'); act('led', 'a'); act('horn', 'b'); act('pole', 'plus'); act('guard', 'no'); act('power'); assert.match(note(), /接在继电器线圈/); act('reedAt', 'coil'); act('power'); assert.match(note(), /限流电阻/); act('guard', 'yes'); act('power'); assert.equal(s().power, true);
  act('led', 'b'); assert.match(note(), /先断开/); act('gap', 3); act('log'); assert.match(note(), /一条缝/); act('gap', 4.5); act('log'); assert.equal(s().opened, true);
});

test('光控开关：天越暗基极电压越高，R₁ 越大亮得越晚；接反、少接保护元件看得到后果；每种要求都调得出来', () => {
  const kit = load(), { lux, photo, baseVolts, lightAt, AIMS, TURN_ON, START_R } = kit.Sensor;
  assert.ok(near(photo(1000), 2, 1e-9) && photo(10) > 10 * photo(1000) && photo(10000) < 1); assert.ok(near(lux(0), 10, 1e-9) && near(lux(100), 10000, 1e-6));
  for (let r1 = 5; r1 <= 51; r1++) { const at = lightAt(r1); assert.ok(near(baseVolts(r1, photo(at), 'low'), TURN_ON, 1e-9)); if (r1 > 5) assert.ok(at < lightAt(r1 - 1)); assert.ok(at > lux(20) && at < lux(100), `${r1} ${at}`); }
  for (const aim of AIMS) assert.ok([...Array(47).keys()].some(i => Math.abs(lightAt(i + 5) / aim - 1) < 0.05));
  const { act, s, note, c } = seat(kit, 'lightSwitch', 1, 1);
  act('place', 'high'); act('guard', 'no'); act('power'); assert.match(note(), /限流电阻/); act('guard', 'yes'); act('power'); assert.match(note(), /位置对调/); act('base', { text: '0.3' }); assert.equal(s().base, false); act('power'); act('place', 'low'); act('power'); assert.match(note(), /灯不亮/); assert.equal(kit.Sensor.lampNow(c()), false);
  act('light', 20); assert.equal(s().light, 70, '没算电压就能调光照'); act('base', { text: '5.70' }); assert.match(note(), /R₁ 两端/); act('base', { text: (6 * 2 / START_R).toFixed(2) }); assert.match(note(), /总电阻/); act('base', { text: '0.30' }); assert.equal(s().base, true);
  act('light', 20); assert.match(note(), /灯亮了.*太晚/); act('light', 90); assert.match(note(), /熄灭/); assert.equal(s().rows.length, 1);
  const relay = seat(load(), 'lightSwitch', 2, 1); relay.act('place', 'low'); relay.act('guard', 'no'); relay.act('power'); assert.match(relay.note(), /自感电动势/);
});
