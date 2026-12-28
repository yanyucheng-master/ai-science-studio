// 模板规范（docs/template-contributing.md）与两个检查脚本的单元测试。
// 文档里的示例模板、菜单按钮、评测题和候选文件直接从文档取出来运行：文档示例必须能通过检查，
// 再把示例逐项改坏，确认每类问题都会被对应编号的检查报出来。页面路由（--browser）由浏览器脚本另行核对。
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkTemplates, EXEMPT, EXISTING_AT_1_4 } from '../scripts/check-templates.js';
import { checkCandidates, fromV1, appendToBank, toBankEntry } from '../scripts/check-candidates.js';
import { loadTemplateRegistry, repoRoot } from '../scripts/helpers/template-registry.js';

const doc = readFileSync(join(repoRoot, 'docs/template-contributing.md'), 'utf8').replace(/\r\n/g, '\n');
function docBlock(name) {
  const match = doc.match(new RegExp(`<!-- ${name} 开始 -->\\s*\`\`\`\\w*\\n([\\s\\S]*?)\\n\`\`\`\\s*<!-- ${name} 结束 -->`));
  assert.ok(match, `文档里找不到“${name}”代码块`);
  return match[1];
}
const exampleTemplate = docBlock('示例模板');
const exampleButton = docBlock('示例菜单按钮');
const exampleBank = JSON.parse(docBlock('示例评测题'));
const exampleCandidates = JSON.parse(docBlock('示例候选文件'));

const roots = [];
after(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

// 临时副本：web 下的脚本和 index.html、评测集；按需放入示例模板、菜单按钮和评测题
function makeRoot({ template = exampleTemplate, button = exampleButton, bank = exampleBank, script = 'before-app', file = 'physics-pressure.js' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'template-spec-'));
  roots.push(root);
  mkdirSync(join(root, 'web'), { recursive: true });
  mkdirSync(join(root, 'server/eval'), { recursive: true });
  for (const name of readdirSync(join(repoRoot, 'web'))) {
    if (name.endsWith('.js') || name === 'index.html') cpSync(join(repoRoot, 'web', name), join(root, 'web', name));
  }
  let html = readFileSync(join(root, 'web/index.html'), 'utf8');
  if (template !== null) writeFileSync(join(root, 'web', file), template);
  const tag = `<script src="${file}?v=20261215-test-1"></script>`;
  if (template !== null && script === 'before-app') html = html.replace(/(\s*)<script src="app-format\.js/, `$1${tag}$1<script src="app-format.js`);
  if (template !== null && script === 'after-app') html = html.replace(/(<script src="app\.js[^>]*><\/script>)/, `$1\n  ${tag}`);
  if (template !== null && script === 'no-version') html = html.replace(/(\s*)<script src="app-format\.js/, `$1<script src="${file}"></script>$1<script src="app-format.js`);
  if (button) html = html.replace(/(\s*)(<button class="preset-option" type="button" data-preset="efficiency")/, `$1${button}$1$2`);
  writeFileSync(join(root, 'web/index.html'), html);
  const original = JSON.parse(readFileSync(join(repoRoot, 'server/eval/local-template-bank.json'), 'utf8'));
  writeFileSync(join(root, 'server/eval/local-template-bank.json'), JSON.stringify([...original, ...bank], null, 1));
  return root;
}
const rulesOf = (report, id) => {
  const item = report.templates.find(entry => entry.id === id);
  return { errors: item ? item.errors.map(entry => entry.rule) : [], warnings: item ? item.warnings.map(entry => entry.rule) : [], global: report.global.errors.map(entry => entry.rule) };
};
const focus = (...ids) => new Set(ids);

test('the 1.4 inventory and jouleHeating all pass; exemptions match the remaining gaps', () => {
  const report = checkTemplates();
  // 新模板会不断加进来，这里只要求登记过的模板都被检查到、原有的一个不少，不写死总数
  const ids = report.templates.map(item => item.id);
  assert.deepEqual([...ids].sort(), Object.keys(loadTemplateRegistry().registry).sort());
  assert.deepEqual([...EXISTING_AT_1_4, 'jouleHeating'].filter(id => !ids.includes(id)), []);
  assert.deepEqual(report.global.errors, []);
  for (const item of report.templates) assert.deepEqual(item.errors, [], `${item.id}: ${item.errors.map(entry => entry.message).join('；')}`);
  assert.equal(report.summary.errors, 0);
  assert.equal(EXISTING_AT_1_4.length, 31);
  // 物理 12 个模板的人教版出处已在 2026-12-21 补齐，其余 19 个（化学、数学、生物）做各科覆盖表时补
  const physics = report.templates.map(item => item.id).filter(id => loadTemplateRegistry().registry[id].subject === '物理' && EXISTING_AT_1_4.includes(id));
  assert.equal(physics.length, 12);
  assert.deepEqual([...EXEMPT.textbook].sort(), EXISTING_AT_1_4.filter(id => !physics.includes(id)).sort());
  assert.deepEqual([...EXEMPT.bankLocal].sort(), ['geneticsFamily', 'geneticsPeas']);
  assert.deepEqual(EXEMPT.bankBoundary, [
    'geneticsFamily', 'geneticsXR', 'geneticsAuto', 'geneticsXD', 'geneticsPeas', 'geneticsCombined'
  ]);
  // 豁免只针对确有缺口的模板：补齐后检查会提示删掉，所以现在不应有“可以删”的警告
  assert.equal(report.summary.warnings, 0);
});

test('the example template in the guide passes every static check and joins the physics view', () => {
  const root = makeRoot();
  const report = checkTemplates({ root, focus: focus('solidPressure') });
  const rules = rulesOf(report, 'solidPressure');
  assert.deepEqual(rules.global, []);
  assert.deepEqual(rules.errors, [], report.templates.find(entry => entry.id === 'solidPressure')?.errors.map(entry => entry.message).join('；'));
  // 只缺可选的图标
  assert.deepEqual(rules.warnings, ['W1']);
  const { registry, sandbox } = loadTemplateRegistry(root);
  assert.equal(registry.solidPressure.subject, '物理');
  // 工具包登记的物理模板也进物理表，物理调度才会尝试它；排在已有物理模板之后
  assert.equal(sandbox.EXTRA_PHYSICS_TEMPLATES.solidPressure, registry.solidPressure);
  assert.equal(Object.keys(sandbox.EXTRA_PHYSICS_TEMPLATES).at(-1), 'solidPressure');
  const content = registry.solidPressure.content(50, 200);
  assert.match(content.resultTitle, /p = 2500 Pa/);
  assert.equal(content.metrics[2][0], '压强 p');
});

test('loading rules: the file must be loaded before app-format.js with a version (L1)', () => {
  for (const script of [null, 'after-app', 'no-version']) {
    const report = checkTemplates({ root: makeRoot({ script }), focus: focus('solidPressure') });
    assert.ok(report.global.errors.some(entry => entry.rule === 'L1' && entry.message.includes('physics-pressure.js')), String(script));
  }
});

test('structure rules: id, params count and the textbook source are enforced (S1, S5, S7)', () => {
  const noTextbook = exampleTemplate.replace(/\n\s*textbook: \[.*\],/, '');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: noTextbook }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('S7'));
  const noPages = exampleTemplate.replace(/, pages: \[[^\]]*\]/, '');
  assert.notEqual(noPages, exampleTemplate);
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: noPages }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('S7'));
  const threeParams = exampleTemplate.replace(/(\{ label: "受力面积 S"[^\n]*\})/, '$1,\n      { label: "温度 t", desc: "", unit: "℃", min: 0, max: 50, step: 1, value: 20 }');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: threeParams }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('S5'));
  const clash = exampleTemplate.replace('id: "solidPressure"', 'id: "circuit"').replace('kit.register({ solidPressure })', 'kit.register({ circuit: solidPressure })');
  const report = checkTemplates({ root: makeRoot({ template: clash, button: null, bank: [] }), focus: focus('circuit') });
  assert.ok(rulesOf(report, 'circuit').errors.includes('S1'));
});

test('consistency rules: generated questions must parse back; model fields are required (C1, C2)', () => {
  const brokenRoundTrip = exampleTemplate.replace('${fmtInput(p2)}cm²，求物体', '${fmtInput(p2)}mm²，求物体');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: brokenRoundTrip }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('C1'));
  const noBadge = exampleTemplate.replace(/,\n\s*badge: "固体压强"/, '');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: noBadge }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('C2'));
  const nanText = exampleTemplate.replace('`${fmt(p1)} N`', '`${p1 / 0 * 0} N`');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: nanText }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('C2'));
});

test('dropdown parameters: options match the slider ticks and stay on them when a question is precise (C4)', () => {
  const select = options => exampleTemplate.replace('min: 10, max: 1000, step: 10, value: 100 }',
    `min: 100, max: 200, step: 100, value: 100, control: "select", options: [${options.map(value => `{ value: ${value}, label: "${value} cm²" }`).join(', ')}] }`);
  assert.notEqual(select([100, 200]), exampleTemplate);
  const errors = template => rulesOf(checkTemplates({ root: makeRoot({ template }), focus: focus('solidPressure') }), 'solidPressure').errors;
  assert.ok(!errors(select([100, 200])).includes('C4'));
  assert.ok(errors(select([100])).includes('C4'));
  assert.ok(errors(select([100, 150, 200])).includes('C4'));
  // 2026-12-22：preciseParams 曾把“g 的取值”的刻度从 0.2 细分成 0.1，会停在 9.9 上
  const { registry } = loadTemplateRegistry();
  assert.equal(registry.gravityMass.content(0.25, 9.8, {}).params[1].step, 0.2);
  assert.equal(registry.gravityMass.content(0.25, 9.8, {}).params[0].step, 0.01);
});

test('routing rules: keywords must reach the template; templates must not take each other’s questions (K1, X1, B3)', () => {
  const narrow = exampleTemplate.replace('keywords: /压强|受力面积/', 'keywords: /固体压强/');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: narrow }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('K1'));
  const copy = exampleTemplate.replace('kit.register({ solidPressure });', 'kit.register({ solidPressure });\n  kit.register({ leverCopy: { ...window.MASTER_LAB_TEMPLATES.lever, id: "leverCopy" } });');
  const report = checkTemplates({ root: makeRoot({ template: copy }), focus: focus('leverCopy') });
  const rules = rulesOf(report, 'leverCopy');
  assert.ok(rules.errors.includes('X1'));
  assert.ok(rules.errors.includes('B3'));
  assert.ok(rulesOf(report, 'lever').errors.includes('X1'));
});

test('menu and eval bank rules (M1, B1, B2, B4)', () => {
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ button: null }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('M1'));
  const wrongBlock = exampleButton.replace('data-block="力学"', 'data-block="热学"');
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ button: wrongBlock }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('M1'));
  const noBank = rulesOf(checkTemplates({ root: makeRoot({ bank: [] }), focus: focus('solidPressure') }), 'solidPressure');
  assert.equal(noBank.errors.filter(rule => rule === 'B4').length, 2);
  const unparseable = exampleBank.map((item, index) => index === 0 ? { ...item, q: '一个木箱对地面的压强为 2500Pa，受力面积为 200cm²，求压力。' } : item);
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ bank: unparseable }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('B1'));
  const accepted = exampleBank.map((item, index) => index === 2 ? { ...item, q: '一个物体静止在桌面上，对桌面的压力为 40N，受力面积为 400cm²，求物体对桌面的压强。' } : item);
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ bank: accepted }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('B2'));
});

test('a regenerated question keeps the conditions of the original one (B6)', () => {
  // 示例模板没有固定条件；加一个“地面 / 桌面”的条件，但重新出题时漏掉它
  const surface = exampleTemplate
    .replace('return { ok: true, p1: forces[0].value, p2: areas[0].value * 1e4 };',
      "return { ok: true, p1: forces[0].value, p2: areas[0].value * 1e4, fixed: { ground: /地面/.test(source) } };");
  assert.notEqual(surface, exampleTemplate);
  assert.ok(rulesOf(checkTemplates({ root: makeRoot({ template: surface }), focus: focus('solidPressure') }), 'solidPressure').errors.includes('B6'));
});

test('sliders keep the numbers and wording of named objects consistent (2026-12-22)', () => {
  const { registry } = loadTemplateRegistry();
  const again = (id, q, p1, p2) => {
    const template = registry[id];
    const parsed = template.parseQuestion(q, { gradeLevel: 'junior' });
    assert.equal(parsed.ok, true, parsed.message);
    const question = template.question(p1, p2, template.fixedWithDefaults(parsed.fixed));
    const reparsed = template.parseQuestion(question, { gradeLevel: 'junior' });
    assert.equal(reparsed.ok, true, `${question}：${reparsed.message}`);
    return { template, question, fixed: template.fixedWithDefaults(parsed.fixed), refixed: template.fixedWithDefaults(reparsed.fixed) };
  };
  // 铁块的物重随体积变：800cm³ 时 7900×10×800×10⁻⁶ = 63.2N（原来停在原题的 39.5N）
  const iron = again('buoyancy', '体积为 500cm³ 的铁块浸没在酒精中，g 取 10N/kg，求铁块受到的浮力。（ρ酒精=0.8×10³kg/m³）', 800, 800);
  assert.match(iron.question, /800cm³ 的铁块浸没/);
  assert.deepEqual({ ...iron.refixed }, { ...iron.fixed });
  const buoyancy = iron.template.model(800, 800, iron.fixed);
  assert.ok(Math.abs(buoyancy.objectWeight - 63.2) < 1e-9);
  assert.match(buoyancy.conclusion, /铁块重 G = ρ铁gV = 63\.2N.*示数 F示 = 56\.8N/);
  // 铭牌只在额定电压下等于当前读数
  const lamp = again('lampPower', '标有“2.5V 0.3A”字样的小灯泡正常发光时，它的电功率是多少？', 3.5, 0.35);
  assert.doesNotMatch(lamp.template.given(3.5, 0.35, lamp.fixed), /铭牌/);
  assert.match(lamp.template.given(2.5, 0.35, lamp.fixed), /铭牌：额定电压 2\.5V、额定电流 0\.35A/);
  assert.match(again('lampPower', '标有“2.5V 0.3A”字样的小灯泡正常发光时，它的电功率是多少？', 2.5, 0.35).question, /标有“2\.5V 0\.35A”/);
  assert.doesNotMatch(again('lampPower', '小灯泡两端电压为 3V，通过的电流为 0.32A，求小灯泡的实际功率。', 3.5, 0.35).question, /额定/);
  const pulley = again('efficiency', '用滑轮组把重 500N 的物体提升 2m，拉力为 200N，绳子自由端移动 6m，求机械效率。', 510, 201);
  assert.deepEqual({ ...pulley.refixed }, { ...pulley.fixed });
  for (const id of ['seriesLaws', 'parallelLaws']) {
    const word = id === 'seriesLaws' ? '串联' : '并联';
    const law = again(id, `把 10Ω 的小灯泡 L1 和 5Ω 的小灯泡 L2 ${word}接在 3V 电源上，比较${id === 'seriesLaws' ? '各处的电流' : '干路电流与各支路电流的关系'}。`, 11, 6);
    assert.equal(law.refixed.focus, 'current');
  }
});

test('the example candidate file in the guide passes the static candidate checks', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'candidates-'));
  roots.push(dir);
  const file = join(dir, 'example-candidates.json');
  writeFileSync(file, JSON.stringify(exampleCandidates, null, 2));
  const result = await checkCandidates({ files: [file], browser: false });
  assert.equal(result.rows.length, 2);
  for (const row of result.rows) {
    assert.deepEqual(row.errors, [], `${row.item.id}: ${row.errors.join('；')}`);
    assert.deepEqual(row.warnings, [], `${row.item.id}: ${row.warnings.join('；')}`);
  }
  assert.deepEqual(result.rows[0].vm, ['lampPower']);
  assert.deepEqual(result.rows[1].vm, []);
});

test('candidate checks report missing fields, wrong labels and duplicates', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'candidates-'));
  roots.push(dir);
  const bank = JSON.parse(readFileSync(join(repoRoot, 'server/eval/local-template-bank.json'), 'utf8'));
  const [local, boundary] = exampleCandidates.questions;
  const questions = [
    { ...local, id: 'A-01', show: undefined },
    { ...local, id: 'A-02', q: `${local.q}（另一问）`, answer: { ...local.answer, missing: ['电流'] } },
    { ...local, id: 'A-03', q: '小灯泡两端的电压为 3V，通过它的电流为 0.2A，求小灯泡的实际功率。', textbook: [{ book: '人教版 物理 九年级全一册', chapter: '第十八章 电功率', section: '第2节 电功率' }] },
    { ...local, id: 'A-03', q: '小灯泡两端的电压为 1.5V，通过它的电流为 0.2A，求小灯泡的实际功率。' },
    { ...boundary, id: 'A-05', q: bank[0].q, pairWith: undefined },
    { ...boundary, id: 'A-06', q: bank[0].q.replace('20m/s', '25m/s'), pairWith: 'ZZ-99' },
    { ...local, id: 'A-07', templateId: 'lever' },
    { ...boundary, id: 'A-08', q: local.q.replace('2V', '2.5V'), pairWith: undefined }
  ];
  const file = join(dir, 'bad-candidates.json');
  writeFileSync(file, JSON.stringify({ schemaVersion: 2, author: 'test', topic: '测试', questions }));
  const result = await checkCandidates({ files: [file], browser: false });
  const row = (id, index = 0) => result.rows.filter(entry => entry.item.id === id)[index];
  assert.ok(row('A-01').errors.some(message => message.includes('show')));
  assert.ok(row('A-02').errors.some(message => message.includes('missing')));
  assert.ok(row('A-03').errors.some(message => message.includes('pages')));
  assert.ok(row('A-03', 1).errors.some(message => message.includes('重复')));
  assert.ok(row('A-05').errors.some(message => message.includes('评测集第 1 题')));
  assert.ok(row('A-06').warnings.some(message => message.includes('只差数字')));
  assert.ok(row('A-06').errors.some(message => message.includes('ZZ-99')));
  assert.ok(row('A-07').errors.some(message => message.includes('所标模板 lever')));
  assert.ok(row('A-08').errors.some(message => message.includes('会接住')));
});

test('PR #20 style files (schemaVersion 1) convert to the guide format', () => {
  const converted = fromV1({
    schemaVersion: 1,
    textbooks: { book9: { title: '义务教育教科书 物理 九年级 全一册', edition: '2024审核通过' } },
    questions: [{
      id: 'JH-01', level: 'junior', subject: '物理', q: '一个纯电阻，电阻10Ω，电流恒定为2 A，通电10 s，求产生的热量。',
      answer: { text: '400 J', quantities: [{ symbol: 'Q', value: 400, unit: 'J' }], missing: [], independentReasoning: ['Q=I²Rt=400 J'] },
      textbook: { editionRef: 'book9', references: [{ chapter: '第十八章 电功率', section: '第4节 焦耳定律', printedPages: [121] }] },
      expected: { master: { action: 'ai_fallback', reason: '没有焦耳模板' }, pr18: { action: 'local_calculation', template: 'jouleHeating' } },
      minimalPair: { with: 'JH-02', axis: '只差一个字' }
    }]
  });
  assert.equal(converted.length, 1);
  const [item] = converted;
  assert.equal(item.expect, 'ai');
  assert.equal(item.futureTemplate, 'jouleHeating');
  assert.deepEqual(item.answer.values, { Q: 400 });
  assert.deepEqual(item.textbook[0], { book: '人教版 物理 九年级 全一册', edition: '2024审核通过', chapter: '第十八章 电功率', section: '第4节 焦耳定律', pages: [121], locator: undefined });
  assert.equal(item.pairWith, 'JH-02');
});

test('merging appends to the eval bank without touching existing entries', () => {
  const text = readFileSync(join(repoRoot, 'server/eval/local-template-bank.json'), 'utf8');
  const row = {
    set: { name: 'example-candidates.json' },
    item: { ...exampleCandidates.questions[0] },
    plan: { ok: true, kind: 'extra', templateId: 'lampPower', p1: 2, p2: 0.25 }
  };
  const entry = toBankEntry(row);
  assert.deepEqual(entry.answer, { p1: 2, p2: 0.25 });
  assert.equal(entry.kind, 'extra');
  assert.equal(entry.from, 'example-candidates.json#EP-01');
  const merged = appendToBank(text, [entry]);
  const before = JSON.parse(text);
  const parsed = JSON.parse(merged);
  assert.equal(parsed.length, before.length + 1);
  assert.deepEqual(parsed.slice(0, before.length), before);
  assert.deepEqual(parsed.at(-1), entry);
  // 原文逐字保留（只在最后一个对象后面追加）
  const head = text.slice(0, text.lastIndexOf('}') + 1);
  assert.equal(merged.slice(0, head.length), head);
});
