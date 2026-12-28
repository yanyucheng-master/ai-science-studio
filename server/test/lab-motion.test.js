// 实验里的运动必须由这道题的数据算出（2026-12-28）：力不同快慢就不同，匀速就是等距，演示结束前不给出结果。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const near = (a, b, gap) => Math.abs(a - b) <= gap;
function open(id, p1, p2) {
  const { registry, sandbox } = loadTemplateRegistry(), Reading = sandbox.MasterLabReading, lab = Reading.labs[id];
  registry[id].model(p1, p2);
  return {
    sandbox, lab, s: () => Reading.peek(id, p1, p2), c: () => registry[id].model(p1, p2), html: () => registry[id].content(p1, p2).visualHtml,
    act: (action, value = '') => lab.act(action, value, p1, p2) || {}, at: ms => lab.frame(p1, p2, ms),
    finish(out) { assert.ok(out.later && out.motion, '应当先演示，再给结果'); lab.act(out.later, '', p1, p2); }
  };
}
const shiftOf = (style, axis = 0) => Number(style.match(/translate\((-?[\d.]+)(?:px)?, (-?[\d.]+)/)[axis + 1]);
// 从放手到走完全程的毫秒数
function arrival(place, part, end, axis = 0) {
  for (let ms = 0; ms < 12000; ms += 5) if (Math.abs(shiftOf(place.at(ms)[part], axis)) >= end - 0.05) return ms;
  return assert.fail('没有走到头');
}

test('加速度实验：走同样的路，用时与加速度的平方根成反比；小车、槽码、纸带同一组数', () => {
  const place = open('accelerationLab', 1, 1), { act, s, at, finish } = place, { level } = place.c().setup;
  act('tilt', level); finish(act('push'));
  const times = [];
  for (const hooks of [1, 5]) {
    while (s().hooks < hooks) act('hooks', 'more');
    const out = act('run'), a = s().next.a;
    assert.equal(s().rows.length, times.length); assert.equal(s().last?.hooks === hooks, false, '车还没停就给出了数据');
    const time = arrival(place, 'cart', 110); times.push([time, a]);
    assert.ok(out.delay >= time, '计时器比动画先结束');
    // 匀加速：半程时间是全程的 1/√2，且越走越快，不减速
    for (let ms = 60, before = 0; ms <= time; ms += 60) { const step = Math.abs(shiftOf(at(ms).cart)) - Math.abs(shiftOf(at(ms - 60).cart)); assert.ok(step >= before - 0.03, `${hooks} 个槽码在 ${ms} ms 变慢了`); before = step; }
    assert.ok(near(Math.abs(shiftOf(at(time / Math.SQRT2).cart)), 55, 1));
    assert.equal(shiftOf(at(500).hang, 1), -shiftOf(at(500).cart));
    // 打点期间纸带逐渐变长，打完不再变
    const widths = Array.from({ length: 200 }, (_, i) => at(i * time / 200).reveal.width);
    assert.equal(widths[0], 0); assert.ok(widths.every((w, i) => !i || w >= widths[i - 1])); assert.ok(new Set(widths).size > 15);
    act('hooks', 'more'); assert.equal(s().hooks, hooks, '车在走的时候不能改条件');
    finish(out);
    if (!s().first) { const { parts } = s().last; act('accel', { text: ((parts[3] - parts[0]) / 3).toFixed(2) }); }
  }
  assert.ok(near(times[0][0] / times[1][0], Math.sqrt(times[1][1] / times[0][1]), 0.02), JSON.stringify(times));
  assert.ok(times[0][0] > times[1][0] * 1.8);
});

test('平衡阻力：垫得合适时匀速、点等距；垫低了越来越慢并停下，垫高了越来越快', () => {
  for (const p2 of [1, 2]) for (let tilt = 0; tilt <= 10; tilt++) {
    const place = open('accelerationLab', 1, p2), { act, s, at } = place, { level } = place.c().setup;
    act('tilt', tilt); const out = act('push');
    assert.equal(s().push, ''); assert.equal(s().note, null, '车还没停就说出了结论');
    const gaps = s().trial.slice(1).map((value, i) => value - s().trial[i]), end = Math.abs(shiftOf(at(1e5).cart));
    const total = arrival(place, 'cart', end); assert.ok(out.delay >= total - 5);
    if (tilt === level) { assert.ok(gaps.length > 20 && gaps.every(gap => near(gap, gaps[0], 1e-9))); assert.ok(near(Math.abs(shiftOf(at(total / 2).cart)), end / 2, 0.5)); }
    else assert.ok(gaps.every((gap, i) => !i || (tilt < level ? gap < gaps[i - 1] : gap > gaps[i - 1])));
    if (tilt < level) assert.ok(end < 110, '垫低了应当停在半路');
    else assert.ok(near(end, 110, 0.01));
    place.finish(out); assert.equal(s().push, tilt === level ? 'even' : tilt < level ? 'slow' : 'fast');
  }
});

test('加速度实验：中途换题就停下，不留下半截数据；再放车先回到起点', () => {
  const place = open('accelerationLab', 1, 1), { act, s, at, lab } = place;
  act('tilt', place.c().setup.level); place.finish(act('push'));
  act('run'); lab.leave(1, 1); assert.equal(s().rolling, ''); assert.equal(s().last, null); assert.equal(at(100), null);
  place.finish(act('run')); assert.equal(s().rest, 110);
  s().first = true; act('run'); assert.equal(shiftOf(at(0).cart), -110); assert.ok(near(shiftOf(at(350).cart), 0, 0.01)); assert.ok(shiftOf(at(900).cart) < 0);
});

test('打点计时器：三条纸带拉动的快慢各不相同，和打出的点一致；拉完才标计数点', () => {
  const half = [1, 2, 3].map(p1 => {
    const place = open('tapeVelocity', p1, 1), { act, s, at } = place;
    act('under', 'yes'); act('power', 'on'); const out = act('pull');
    assert.equal(s().pulled, false); assert.doesNotMatch(place.html(), /class="rl-mark"/); assert.match(place.html(), /慢放/);
    act('power', 'off'); assert.equal(s().power, true, '拉动时不能关电源');
    assert.equal(shiftOf(at(0).pull), 0); assert.ok(near(shiftOf(at(out.delay).pull), 92, 0.01));
    const widths = Array.from({ length: 60 }, (_, i) => at(i * out.delay / 60).printed.width); assert.ok(widths.every((w, i) => !i || w >= widths[i - 1]) && new Set(widths).size >= 25);
    const middle = shiftOf(at((out.delay - 250) / 2).pull);
    place.finish(out); assert.equal(s().pulled, true); assert.match(place.html(), /class="rl-mark"/);
    return middle;
  });
  assert.ok(half[0] < 46 && half[1] > 46 && new Set(half).size === 3, half.join());
});

test('二力平衡：拉力差越大走得越快，一直加速，两盘和小车移动的距离相等；停下以后才记录', () => {
  const run = right => {
    const place = open('twoForceBalance', 1, 1), { act, s, at } = place;
    act('right', String(right)); const out = act('release');
    assert.equal(s().rows.length, 0); assert.equal(s().note, null);
    const from = at(0), time = arrival({ at: ms => ({ x: `translate(${shiftOf(at(ms).cartSide) - 280}px, 0px` }) }, 'x', 50);
    const mid = at(time / Math.SQRT2), moved = Math.abs(shiftOf(mid.cartSide) - 280);
    assert.ok(near(moved, 25, 0.6)); assert.ok(near(shiftOf(mid.panRight, 1) - shiftOf(from.panRight, 1), shiftOf(from.panLeft, 1) - shiftOf(mid.panLeft, 1), 0.02) && near(Math.abs(shiftOf(mid.panRight, 1) - shiftOf(from.panRight, 1)), moved, 0.02));
    place.finish(out); assert.equal(s().result, right > 2 ? 'right' : 'left'); assert.equal(s().rows.length, 1);
    return time;
  };
  const [one, two, three] = [run(3), run(4), run(5)];
  assert.ok(one > two && two > three && one > three * 1.4, [one, two, three].join());
  const still = open('twoForceBalance', 1, 1); still.act('right', '2'); still.act('release'); assert.deepEqual(still.at(0), still.at(500));
  const twist = open('twoForceBalance', 1, 2); twist.act('right', '2'); twist.act('twist', 'yes'); twist.act('release');
  const angle = ms => Number(twist.at(ms).cartTop.match(/rotate\((-?[\d.]+)deg/)[1]); assert.ok(near(angle(0), -32, 0.01)); assert.equal(angle(5000), 0); assert.ok([200, 400, 600].some(ms => angle(ms) > 5), '应当摆过平衡位置');
});
