import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { readAppSource } from '../scripts/helpers/app-source.js';

const [physicsSource, conditionsSource, tutorSource] = await Promise.all([
  'physics-extra.js', 'question-conditions.js', 'ai-tutor.js'
].map(file => readFile(new URL(`../../web/${file}`, import.meta.url), 'utf8')));
const appSource = await readAppSource();
const original = '一辆汽车以20m/s的速度行驶，紧急刹车后加速度大小为5m/s²，摩擦系数0.4，求刹车距离。';

function load() {
  class Element extends EventTarget {
    constructor(tagName) { super(); this.tagName = tagName; this.children = []; this.open = false; this.isConnected = true; }
    setAttribute() {}
    append(...nodes) { this.children.push(...nodes); }
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event('close')); }
    remove() { this.isConnected = false; }
    focus() {}
    click() { this.dispatchEvent(new Event('click')); }
  }
  const events = new EventTarget();
  const body = new Element('body');
  const sandbox = { Event, EventTarget, ScienceMotion: { circuitMarkup: () => '' },
    document: { body, activeElement: null, createElement: tag => new Element(tag) },
    addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(physicsSource, sandbox);
  vm.runInContext(conditionsSource, sandbox);
  return { sandbox, guard: sandbox.MasterLabQuestionGuard, conditions: sandbox.MasterLabQuestionConditions,
    dialog: () => body.children.findLast(node => node.isConnected && node.tagName === 'dialog'), events };
}
const buttons = fixture => fixture.dialog().children.find(node => node.tagName === 'div').children;

test('missing g is unknown; invalid or contradictory g values are never rounded or defaulted', () => {
  const { guard } = load();
  assert.equal(guard.gravityOf('求浮力').stated, false);
  assert(Number.isNaN(guard.gravityOf('求浮力').value));
  for (const value of [9.8, 9.81, 10]) assert.equal(guard.gravityOf(`取g=${value}m/s²`).value, value);
  assert.equal(guard.gravityOf('月球表面g=1.6m/s²', { allowAny: true }).value, 1.6);
  for (const question of ['g=9.8001m/s²', 'g=9.8m/s²，g=10N/kg', '重力加速度未知']) {
    assert(Number.isNaN(guard.gravityOf(question).value), question);
  }
});

test('calculations needing gravity stop, while known acceleration, normal force and direction-only diagrams proceed', () => {
  const { conditions } = load();
  for (const question of [original,
    '小球以12m/s从20m高的平台水平抛出，求落地时间。',
    '木板质量1kg，滑块质量1kg，长度2m，初速度4m/s，动摩擦因数0.2，求加速度。',
    '排开200cm³的水，求浮力。', '酒精中深0.5m处的压强是多少？',
    '质量2kg的物体，求它受到的重力。', '摆长1m的单摆，求周期。',
    '汽车刹车加速度大小5m/s²，求轮胎与路面的摩擦系数。']) {
    assert.equal(conditions.inspect(question)?.code, 'MISSING_GRAVITY', question);
  }
  for (const question of [
    '汽车初速度20m/s，刹车加速度大小5m/s²，求刹车距离。',
    '压力为10N，动摩擦因数0.4，求滑动摩擦力。',
    '电阻5Ω，电压10V，求电流。', '求函数y=x²的导数。',
    '物体重5N，浸水后测力计示数3N，求浮力。',
    '物块质量2kg，在倾角30°的粗糙斜面上静止。请画受力示意图，标出重力、支持力和摩擦力的方向。',
    '为什么浮力与排开液体的体积有关？',
    '月球表面g=1.6m/s²，小球自由落体2s，求速度。']) assert.equal(conditions.inspect(question), null, question);
});

test('an experiment needing g also stops when the question only requests an animation', () => {
  const { conditions } = load();
  const question = '小球以12m/s从20m高的平台水平抛出，观察运动轨迹。';
  assert.equal(conditions.inspect(question), null, 'a conceptual tutor request needs no numeric g');
  assert.equal(conditions.inspect(question, { forExperiment: true }).code, 'MISSING_GRAVITY');
});

test('the screenshot problem is settled without a dialog: g defaults to 10, then the given acceleration is used', async () => {
  const fixture = load();
  const result = await fixture.conditions.resolve(original, { forExperiment: true });
  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  assert.equal(fixture.dialog(), undefined);
  assert(result.question.startsWith(original));
  assert.match(result.question, /默认取 g = 10m\/s²/);
  assert.equal(fixture.guard.brakingOf(result.question).backgroundConfirmed, true);
  assert.equal(fixture.conditions.inspect(result.question, { forExperiment: true }), null);
});

test('default g: 10 unless the braking data match 9.8; follow-ups keep the g of their problem; other planets still need a value', async () => {
  const { conditions, guard, dialog } = load();
  const projectile = conditions.settle('小球以12m/s从20m高的平台水平抛出，求落地时间。');
  assert.equal(projectile.issue, null);
  assert.equal(guard.gravityOf(projectile.question).value, 10);
  const matched = conditions.settle('汽车以20m/s行驶，刹车加速度大小4.9m/s²，摩擦因数0.5，求刹车距离。');
  assert.equal(guard.gravityOf(matched.question).value, 9.8);
  assert.equal(guard.brakingOf(matched.question).backgroundConfirmed, false);
  const given = '小球从20m高处平抛，取g=9.8m/s²，求落地时间。';
  assert.equal(conditions.settle(given).question, given);
  const followUp = '质量2kg的物体，求它受到的重力。';
  assert.deepEqual({ ...conditions.settle(followUp, { contextQuestion: given }) }, { question: followUp, issue: null });
  const pending = conditions.resolve('月球表面有一个质量2kg的物体，求它受到的重力。');
  assert.match(dialog().children[1].textContent, /当地重力加速度/);
  dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
  assert.equal((await pending).ok, false);
});

test('old problems carrying the previous confirmation wording are still recognised', () => {
  const { conditions, guard } = load();
  const old = original + '\n（用户确认：g = 10m/s²。）\n（用户确认：本题采用已给加速度；摩擦因数为背景信息，不能据此反推加速度。）';
  assert.equal(guard.brakingOf(old).backgroundConfirmed, true);
  assert.equal(conditions.settle(old, { forExperiment: true }).question, old);
});

test('contradictions no default can settle still stop, and closing the notice never counts as approval', async () => {
  const contradiction = original + '汽车仅受滑动摩擦力制动，取g=10m/s²。';
  for (const action of ['button', 'escape', 'route']) {
    const fixture = load();
    const pending = fixture.conditions.resolve(contradiction);
    assert.equal(fixture.conditions.pending, true);
    assert.equal((await fixture.conditions.resolve(original)).ok, false, 'no second request while the notice is open');
    if (action === 'button') buttons(fixture)[0].click();
    if (action === 'escape') fixture.dialog().dispatchEvent(new Event('cancel', { cancelable: true }));
    if (action === 'route') fixture.events.dispatchEvent(new Event('hashchange'));
    const result = await pending;
    assert.equal(result.ok, false, action);
    assert.equal(result.cancelled, true, action);
    assert.equal(fixture.conditions.pending, false, action);
  }
  assert.equal((await load().conditions.resolve(original, { isCurrent: () => false })).ok, false);
});

test('friction-only contradictions cannot be bypassed by the background-data choice', () => {
  const { conditions, guard } = load();
  const question = original + '汽车仅受滑动摩擦力制动，取g=10m/s²。';
  assert.equal(conditions.inspect(question).allowBackground, false);
  assert.equal(conditions.inspect(question + guard.BRAKE_BACKGROUND_CONFIRMATION).allowBackground, false);
});

test('inclines and multiple braking phases are not judged using the simple horizontal a=μg relation', () => {
  const { conditions } = load();
  assert.equal(conditions.inspect('汽车在斜坡上刹车，加速度大小5m/s²，摩擦因数0.4，g=10m/s²，求刹车距离。'), null);
  assert.equal(conditions.inspect('汽车分段刹车，第一段加速度大小5m/s²，第二段加速度大小2m/s²，求刹车距离。'), null);
});

// Exercise the actual parser functions with only DOM presentation replaced.
// No UI, provider, browser, or project-wide application initialization is used.
function loadBrakeParser() {
  const fixture = load(), sandbox = fixture.sandbox;
  const source = appSource.replaceAll('\r\n', '\n');
  function declaration(name) {
    const start = source.indexOf(`function ${name}(`);
    assert(start >= 0, `missing function ${name}`);
    const end = source.indexOf('\n}', start + 1);
    assert(end > start, `unterminated function ${name}`);
    return source.slice(start, end + 2);
  }
  for (const name of ['PHYSICS_BRAKE_LIMITS', 'PHYSICS_FRICTION_BRAKE_LIMITS', 'PHYSICS_LINEAR_DRAG_LIMITS', 'QUESTION_SPECS']) {
    const match = source.match(new RegExp(`const ${name} = \\{[\\s\\S]*?\\n\\};`));
    assert(match, name);
    vm.runInContext(match[0], sandbox);
  }
  Object.assign(sandbox, { state: {}, smartNumber: value => String(value),
    buildPhysicsBrakeContent: () => ({ recognitionText: 'parser fixture' }) });
  for (const name of ['normalizeQuestionText', 'firstNumberByPatterns', 'physicsBrakeModel', 'questionGuard',
    'exactNumber', 'strictTemplateCheck', 'convertSpeedUnits', 'brakeStrictCheck', 'brakeAskOf',
    'parsePhysicsBrakeCore', 'parsePhysicsBrakeQuestion']) vm.runInContext(declaration(name), sandbox);
  return { ...fixture, parse: sandbox.parsePhysicsBrakeQuestion };
}

test('the local brake parser rejects unresolved conditions, then computes from the confirmed model', () => {
  const { parse, guard } = loadBrakeParser();
  assert.equal(parse(original).ok, false);
  const clarified = original + '\n（用户确认：g=10m/s²。）\n（' + guard.BRAKE_BACKGROUND_CONFIRMATION + '）';
  const result = parse(clarified);
  assert.equal(result.ok, true, result.message);
  assert.equal(result.mode, 'constant');
  assert.equal(result.stopDistance, 40);
  assert.equal(result.givenMu, 0.4);
  assert.match(result.brakeAsk.conditionNote, /按题给加速度计算/);
  assert.equal(parse(original + '取g=10m/s²。').ok, false, 'g alone must not discard the model conflict');
});

test('consistent acceleration and friction data use the local template, including coefficient aliases and km/h', () => {
  const { parse } = loadBrakeParser();
  for (const label of ['动摩擦因数', '滑动摩擦因数', '动摩擦系数', '滑动摩擦系数', '摩擦因数', '摩擦系数', 'μ=']) {
    const question = `汽车以72km/h行驶，刹车加速度大小4m/s²，${label}0.4，g=10m/s²，求刹车距离。`;
    const result = parse(question);
    assert.equal(result.ok, true, `${label}: ${result.message}`);
    assert.equal(result.mode, 'friction');
    assert.equal(result.stopDistance, 50);
  }
  assert.equal(parse('汽车以20m/s行驶，刹车减速度5m/s²，求刹车距离。').stopDistance, 40);
});

test('AI template reconstruction preserves original g and explicit background-data confirmation', () => {
  const { sandbox, guard } = load();
  const source = tutorSource.replaceAll('\r\n', '\n');
  const start = source.indexOf('  function planToQuestion(');
  const end = source.indexOf('\n  // acceptPlan', start);
  assert(start >= 0 && end > start);
  sandbox.smartNumber = value => String(value);
  vm.runInContext(source.slice(start, end), sandbox);
  const plan = (templateId, parameters) => ({ modules: [{ templateId, parameters }] });
  for (const [id, parameters] of [
    ['projectile', { horizontalSpeed: 12, height: 20 }],
    ['board_slider', { initialSpeed: 4, boardLength: 2 }],
    ['buoyancy', { displacedVolume: 300, density: 1000 }],
    ['liquid_pressure', { depthCm: 30, density: 1000 }]
  ]) {
    const mapped = sandbox.planToQuestion(plan(id, parameters), '原题明确取g=9.81m/s²。');
    assert(mapped, id);
    assert.equal(guard.gravityOf(mapped.question).value, 9.81, id);
    assert.equal(sandbox.planToQuestion(plan(id, parameters), '原题未给出重力加速度。'), null, id);
  }
  const clarified = original + 'g=10m/s²。' + guard.BRAKE_BACKGROUND_CONFIRMATION;
  const mapped = sandbox.planToQuestion(plan('brake', { initialSpeed: 20, deceleration: 5 }), clarified);
  assert.equal(guard.brakingOf(mapped.question).backgroundConfirmed, true);
  assert.equal(guard.gravityOf(mapped.question).value, 10);
});

test('the 水 in 水平 is not a liquid: solid pressure questions are not asked for g', () => {
  const { conditions } = load();
  // 固体压强：只有“水平地面 / 水平桌面”里的“水”，不需要 g
  for (const question of [
    '一个木箱放在水平地面上，对地面的压力为 50N，受力面积为 200cm²，求木箱对地面的压强。',
    '一块砖平放在水平桌面上，压力为 24N，受力面积为 0.03m²，求压强。'
  ]) {
    assert.equal(conditions.gravityReason(question, { forExperiment: true }), '', question);
    assert.equal(conditions.inspect(question, { forExperiment: true }), null, question);
  }
  // 真正的液体压强仍要 g，即使题里也有“水平”
  for (const question of [
    '容器放在水平桌面上，容器中水深 10cm，求水对容器底部的压强。',
    '水中深度为 12cm 处的压强是多少？',
    '将压强计探头放入液体中，深度为 30cm，液体密度为 1000kg/m³，求该处液体压强。'
  ]) {
    assert.equal(conditions.gravityReason(question, { forExperiment: true }), '计算液体压强', question);
    assert.equal(conditions.inspect(question, { forExperiment: true })?.code, 'MISSING_GRAVITY', question);
  }
});

test('experiments that measure the acceleration from a tape are not given a default g', () => {
  const { conditions } = load();
  for (const question of [
    '用打点计时器测量自由落体加速度，重物质量为 200g',
    '验证机械能守恒定律，重物质量为 200g，比较动能的增加量和重力势能的减少量'
  ]) assert.equal(conditions.settle(question, { forExperiment: true }).question, question);
  // 计算题照旧补上 g
  const sum = '重物质量为 2kg，从 5m 高处自由下落，求落地时的动能。';
  assert.match(conditions.settle(sum, { forExperiment: true }).question, /默认取 g = 10m\/s²/);
});
