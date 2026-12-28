// 2026-12-21 初中物理学生实验（9 个）：数值按课本公式独立手算，不从模板代码里抄。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTemplateRegistry } from '../scripts/helpers/template-registry.js';

const { registry, sandbox } = loadTemplateRegistry();
const parse = (id, q) => registry[id].parseQuestion(q, { gradeLevel: 'junior' });
const run = (id, q) => { const p = parse(id, q); assert.equal(p.ok, true, `${q}：${p.message}`); return registry[id].model(p.p1, p.p2, p.fixed); };
const near = (actual, expected, label = '') => assert.ok(Math.abs(actual - expected) < 1e-9 * Math.max(1, Math.abs(expected)), `${label} ${actual} ≠ ${expected}`);
const IDS = ['cartSpeed', 'gravityMass', 'buoyancyFactors', 'massVolume', 'solidDensity', 'brineDensity', 'seriesLaws', 'parallelLaws', 'lightReflection'];

test('九个实验都已登记，只给初中用，并写明教材出处', () => {
  for (const id of IDS) {
    const t = registry[id];
    assert.ok(t, id);
    assert.equal(t.subject, '物理'); assert.equal(t.level, 'junior');
    for (const ref of t.textbook) { assert.match(ref.book, /^人教版 物理 (八年级上册|八年级下册|九年级全一册)$/); assert.match(ref.edition, /2024/); assert.ok(ref.pages.length); }
  }
});

test('小车平均速度：全程、上半段、下半段', () => {
  const m = run('cartSpeed', '小车从斜面顶端由静止滑下，通过全程的路程为 80cm，用时 2.5s；通过上半段的路程为 40cm，用时 1.6s。求小车通过全程和上半段的平均速度。');
  near(m.v1, 0.32); near(m.v2, 0.25);
  assert.match(JSON.stringify(m.facts), /≈0\.444 m\/s/); // 下半段 0.4m ÷ 0.9s
  assert.equal(m.given, true);
  // 只有一组数据：全程速度是答案，半段的数值标明是模拟；匀加速时上半段用时是全程的 1/√2
  const one = run('cartSpeed', '小车从斜面顶端由静止滑下，通过 90cm 的路程用时 3s，求小车的平均速度。');
  near(one.v1, 0.3); near(one.t2, 3 / Math.sqrt(2)); assert.equal(one.given, false);
  assert.match(one.facts[1].label ?? one.facts[1][0], /模拟/);
  assert.match(one.conclusion, /题目没有给/);
  for (const q of ['小车从斜面顶端由静止滑下，通过 90cm 的路程用时 3s，求小车通过上半段路程的平均速度。', '小车从斜面顶端滑下，全程 90cm 用时 3s，下半段路程 45cm 用时 1s，求小车上半段的平均速度。', '小车以 2m/s 的速度匀速行驶了 10s，求平均速度。']) assert.equal(parse('cartSpeed', q).ok, false, q);
});

test('重力跟质量：G = mg，两种 g 都能算；反求和变化量不接', () => {
  near(run('gravityMass', '质量为 0.2kg 的钩码静止挂在弹簧测力计下，g 取 9.8N/kg，求它所受的重力。').metrics[2], 1.96);
  near(run('gravityMass', '质量为 0.3kg 的物体静止挂在弹簧测力计下，g 取 10N/kg，求物体受到的重力。').metrics[2], 3);
  near(run('gravityMass', '一个苹果的质量为 150g，g 取 10N/kg，它所受的重力是多少？').metrics[2], 1.5);
  for (const q of ['一个物体所受的重力为 4.9N，g 取 9.8N/kg，求它的质量。', '物体的质量增加200g，重力增加多少？g取10N/kg', '质量为 0.2kg 的物体在月球上所受的重力是多少？月球上 g 约为 1.6N/kg。', '质量为 0.2kg 的物体受到的重力是多少？']) assert.equal(parse('gravityMass', q).ok, false, q);
});

test('浮力的影响因素：浸没前随深度增大，浸没后不变；液体密度越大浮力越大', () => {
  const t = registry.buoyancyFactors;
  // 底面积 20cm²、g=10：水中每深 1cm 浮力 0.2N；高 10cm，浸没后 2N
  for (const [h, F] of [[0, 0], [1, 0.2], [5, 1], [10, 2], [11, 2], [15, 2]]) near(t.model(h, 1, {}).metrics[2], F, `h=${h}`);
  near(t.model(10, 2, {}).metrics[2], 2.2); near(t.model(10, 3, {}).metrics[2], 1.6);
  assert.match(t.model(15, 1, {}).conclusion, /浮力不变/);
  assert.equal(parse('buoyancyFactors', '物体浸没在水中后，继续增大深度，浮力的大小怎样变化？用实验探究。').p1, 12);
  for (const q of ['探究浮力的大小与物体排开液体所受重力的关系。', '探究浮力的大小与物体的形状是否有关。', '浮力的大小与物体的重力有什么关系？']) assert.equal(parse('buoyancyFactors', q).ok, false, q);
});

test('质量与体积、固体密度、盐水密度', () => {
  near(run('massVolume', '探究质量与体积的关系，取体积为 40cm³ 的铝块，求它的质量。').metrics[2], 108);
  near(run('massVolume', '探究质量与体积的关系，取体积为 40cm³ 的铁块，求它的质量。').metrics[2], 316);
  const stone = run('solidDensity', '用天平测得小石块的质量为 52g，量筒中原有 60mL 水，放入小石块浸没后水面升到 80mL，求小石块的密度。');
  near(stone.volume, 20); near(stone.rho, 2.6);
  near(run('solidDensity', '一个实心物体的质量为 5.4kg，体积为 2dm³，求这个物体的密度。').rho, 2.7);
  const brine = run('brineDensity', '烧杯和盐水的总质量为 128g，倒入量筒中一些盐水后，烧杯和剩余盐水的质量为 62g，量筒中盐水的体积为 60mL，求盐水的密度。');
  near(brine.mass, 66); near(brine.rho, 1.1);
  // 数据不合实际时要提醒，不改数据
  assert.match(registry.brineDensity.model(145, 100, { m1: 150 }).conclusion, /不符合实际/);
  for (const [id, q] of [['solidDensity', '小石块质量为52g，浸入水中后水面升高了20mL，求小石块的密度。'], ['solidDensity', '用天平测得蜡块质量为 18g，用细针把蜡块压入水中，水面从 40mL 升到 60mL，求蜡块的密度。'], ['solidDensity', '小石块质量为 52g，放入量筒后水面升到 80mL，求小石块的密度。'], ['brineDensity', '空烧杯的质量为 30g，烧杯和盐水的总质量为 140g，盐水的体积为 100mL，求盐水的密度。']]) assert.equal(parse(id, q).ok, false, q);
});

test('串联、并联规律：电流电压关系成立，且不出现“总电阻”', () => {
  const s = run('seriesLaws', '把 8Ω 的小灯泡 L1 和 4Ω 的小灯泡 L2 串联接在 6V 电源上，比较各处的电流以及两只灯泡两端的电压。');
  near(s.current, 0.5); near(s.v1, 4); near(s.v2, 2); near(s.v1 + s.v2, 6);
  const p = run('parallelLaws', '把 10Ω 的小灯泡 L1 和 20Ω 的小灯泡 L2 并联接在 6V 电源上，比较干路电流与各支路电流的关系。');
  near(p.i1, 0.6); near(p.i2, 0.3); near(p.current, 0.9);
  // L1、L2 写反顺序也要认对
  const swapped = parse('parallelLaws', '把 20Ω 的小灯泡 L2 和 10Ω 的小灯泡 L1 并联接在 6V 电源上，比较干路电流与各支路电流的关系。');
  assert.deepEqual([swapped.p1, swapped.p2], [10, 20]);
  for (const id of ['seriesLaws', 'parallelLaws']) {
    const t = registry[id];
    const m = t.model(7, 20, { u: 12, focus: 'both' });
    const text = JSON.stringify([m, t.visual(m), t.copy(m), t.menuTitle, t.title]);
    assert.doesNotMatch(text, /总电阻/, id);
  }
  // 数值计算题仍由原来的串联、并联实验接
  assert.equal(parse('seriesLaws', '两个电阻 R1=10Ω 和 R2=20Ω 串联接在 6V 电源上，求电路中的电流。').ok, false);
  assert.equal(parse('parallelLaws', '两个电阻 R1=10Ω 和 R2=20Ω 并联接在 6V 电源上，求干路电流。').ok, false);
});

test('反射定律：反射角等于入射角；镜面夹角先换算；纸板后折看不到反射光', () => {
  near(run('lightReflection', '一束光射到平面镜上，入射角为 45°，求反射角。').metrics[2], 45);
  near(run('lightReflection', '入射光线与平面镜镜面的夹角为 30°，求反射角。').metrics[2], 60);
  assert.equal(run('lightReflection', '探究光的反射定律时，把右半纸板向后折，在纸板上还能看到反射光吗？').folded, true);
  for (const q of ['反射光线与入射光线的夹角为 80°，求入射角。', '入射角增大10°，反射光线与入射光线的夹角增大多少？', '光从玻璃射向空气，入射角为30°，发生反射，反射角为多少？', '反射角为40°，求入射角。', '膝跳反射的反射弧由哪几部分组成？']) assert.equal(parse('lightReflection', q).ok, false, q);
});

test('滑块两端都能出图，画面里没有 NaN 或 undefined', () => {
  for (const id of IDS) {
    const t = registry[id];
    for (const a of [t.params[0].min, t.params[0].max]) for (const b of [t.params[1].min, t.params[1].max]) {
      const p = parse(id, t.question(a, b, {}));
      const m = t.model(a, b, p.fixed || {});
      assert.doesNotMatch(t.visual(m) + JSON.stringify(m), /NaN|undefined|Infinity/, `${id} ${a},${b}`);
    }
  }
  assert.ok(sandbox.MasterLabTemplateKit.helpers.diagram);
});
