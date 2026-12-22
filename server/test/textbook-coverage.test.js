// 教材实验覆盖表：数据合法、和模板的人教版出处对得上、文档与数据一致。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { repoRoot } from '../scripts/helpers/template-registry.js';
import { readCoverage, checkCoverage, summarize, renderCoverage, requiredState } from '../scripts/list-coverage.js';

const data = readCoverage();
const copy = () => structuredClone(data);
const find = (source, id) => source.items.find(item => item.id === id);

test('the physics coverage data is valid and agrees with the templates’ own textbook pages', () => {
  assert.deepEqual(checkCoverage(data), []);
});

test('the generated document matches the data', () => {
  const doc = readFileSync(resolve(repoRoot, 'docs/textbook-coverage-physics.md'), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(doc, renderCoverage(data), '请运行 npm run list:coverage 重新生成');
});

test('every column marker found in the nine textbooks is listed', () => {
  // 逐页检索教材栏目标记得到的条数（2026-12-21）。整节实验按节标题数，必修三 11.3 和选必二 5.3 各含两个实验
  const expected = {
    '8A': { 实验: 12, 演示: 13, 想想做做: 14, 拓展实验: 1, 跨学科实践: 3 },
    '8B': { 实验: 9, 演示: 9, 想想做做: 7, 拓展实验: 1, 跨学科实践: 3 },
    9: { 实验: 14, 演示: 19, 想想做做: 8, 拓展实验: 3, 跨学科实践: 6 },
    S1: { 实验: 6, '实验（整节）': 2, 演示: 3, 做一做: 3, 拓展学习: 5 },
    S2: { 实验: 1, '实验（整节）': 2, 演示: 3, 做一做: 4, 拓展学习: 4 },
    S3: { 实验: 4, '实验（整节）': 4, 演示: 6, 做一做: 3, 拓展学习: 6 },
    X1: { 实验: 3, '实验（整节）': 3, 演示: 14, 做一做: 15, 拓展学习: 1 },
    X2: { 实验: 4, '实验（整节）': 2, 演示: 8, 做一做: 5, 拓展学习: 2 },
    X3: { 实验: 4, '实验（整节）': 1, 演示: 2, 做一做: 3, 拓展学习: 5 }
  };
  const actual = {};
  for (const item of data.items) {
    const book = item.id.split('-')[0];
    actual[book] ||= {};
    actual[book][item.column] = (actual[book][item.column] || 0) + 1;
  }
  assert.deepEqual(actual, expected);
});

test('the curriculum’s 21 + 21 required experiments are all mapped', () => {
  assert.equal(data.required.filter(entry => entry.stage === '初中').length, 21);
  assert.equal(data.required.filter(entry => entry.stage === '高中').length, 21);
  const { requiredCounts, total } = summarize(data);
  assert.equal(requiredCounts.all.covered + requiredCounts.all.partial + requiredCounts.all.gap, 42);
  assert.equal(total.covered + total.partial + total.gap, total.all);
  // 对应几个教材实验的必做实验：全部覆盖才算已覆盖
  const items = new Map([['a', { state: 'covered' }], ['b', { state: 'partial' }], ['c', { state: 'gap' }]]);
  assert.equal(requiredState({ items: ['a'] }, items), 'covered');
  assert.equal(requiredState({ items: ['a', 'c'] }, items), 'partial');
  assert.equal(requiredState({ items: ['b'] }, items), 'partial');
  assert.equal(requiredState({ items: ['c'] }, items), 'gap');
});

test('mistakes in the data are reported', () => {
  const cases = [
    [d => { find(d, '8B-28').by = ['noSuchTemplate']; }, /没有编号为 noSuchTemplate/],
    [d => { find(d, '8B-28').by = ['lever']; }, /模板 lever 的 textbook 里没有/],
    [d => { delete find(d, '8B-28').by; }, /要写 by/],
    [d => { delete d.items.find(item => item.state === 'partial').note; }, /要写清差在哪里/],
    [d => { d.items.find(item => item.state === 'gap').by = ['lens']; }, /缺口不写 by/],
    [d => { find(d, '8A-13').state = 'done'; }, /state 要是/],
    [d => { find(d, '8A-13').column = '实 验'; }, /没有对应的层级/],
    [d => { d.items.push({ ...d.items[0] }); }, /编号重复/],
    [d => { d.required[0].items = ['8A-999']; }, /没有条目 8A-999/],
    [d => { d.required[0].items = ['8A-2']; }, /不是学生实验/]
  ];
  for (const [change, message] of cases) {
    const changed = copy();
    change(changed);
    assert.ok(checkCoverage(changed).some(problem => message.test(problem)), String(message));
  }
});
