// 人教版教材实验覆盖表：由 server/eval/textbook-coverage-<学科>.json 生成 docs/textbook-coverage-<学科>.md。
// 用法（不需要浏览器）：
//   npm run list:coverage              检查数据并重新生成 docs/textbook-coverage-physics.md
//   npm run list:coverage -- --check   只检查数据和文档是否一致，不写文件
// 加了模板以后：在 JSON 里改对应条目的 state（gap 缺口 / partial 部分 / covered 已覆盖）、by（实验编号）、note，再重新生成。
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { repoRoot, loadTemplateRegistry, DEDICATED } from './helpers/template-registry.js';

// 教材栏目 → 层级（2026-12-15 定的分层口径）
export const TIERS = Object.freeze([
  { id: 1, name: '第一层 学生实验与探究实验', columns: ['实验', '实验（整节）'] },
  { id: 2, name: '第二层 演示实验', columns: ['演示'] },
  { id: 3, name: '第三层 做一做与拓展活动', columns: ['想想做做', '做一做', '拓展实验', '拓展学习', '跨学科实践'] }
]);
const TYPES = { calc: '计算模板', steps: '步骤动画', model: '交互模型' };
const STATES = { covered: '已覆盖', partial: '部分', gap: '缺口' };
const FILES = { physics: { data: 'server/eval/textbook-coverage-physics.json', doc: 'docs/textbook-coverage-physics.md' } };

const tierOf = item => TIERS.find(tier => tier.columns.includes(item.column))?.id || 0;
const place = item => { const [, book, page] = item.id.match(/^([0-9A-Z]+)-(\d+)[a-z]?$/) || []; return { book, page: Number(page) }; };
const sectionOf = (book, page) => [...book.sections].reverse().find(([start]) => start <= page);
const percent = (part, all) => all ? `${(part / all * 100).toFixed(1)}%` : '—';

export function readCoverage(root = repoRoot, subject = 'physics') {
  return JSON.parse(readFileSync(resolve(root, FILES[subject].data), 'utf8'));
}

// 必做实验的状态：对应的教材实验全部覆盖才算已覆盖，覆盖了一部分算部分
export function requiredState(entry, items) {
  const states = entry.items.map(id => items.get(id)?.state);
  if (states.every(state => state === 'covered')) return 'covered';
  return states.some(state => state === 'covered' || state === 'partial') ? 'partial' : 'gap';
}

export function checkCoverage(data, root = repoRoot) {
  const problems = [];
  const { registry } = loadTemplateRegistry(root);
  const books = new Map(data.books.map(book => [book.id, book]));
  const seen = new Set();
  let last = null;
  for (const item of data.items) {
    const { book: bookId, page } = place(item);
    const book = books.get(bookId);
    if (!book || !page) { problems.push(`${item.id}：编号要写成“册-页码”，如 8B-28`); continue; }
    if (seen.has(item.id)) problems.push(`${item.id}：编号重复`);
    seen.add(item.id);
    if (last && last.book === bookId && last.page > page) problems.push(`${item.id}：要按页码顺序排`);
    if (last && last.book !== bookId && [...books.keys()].indexOf(last.book) > [...books.keys()].indexOf(bookId)) problems.push(`${item.id}：要按册的顺序排`);
    last = { book: bookId, page };
    if (!sectionOf(book, page)) problems.push(`${item.id}：页码不在任何一节里`);
    if (!tierOf(item)) problems.push(`${item.id}：栏目“${item.column}”没有对应的层级`);
    if (!item.name) problems.push(`${item.id}：缺少名称`);
    if (item.skip) {
      if (item.state || item.type || item.by) problems.push(`${item.id}：不计入的条目只写 skip 原因`);
      continue;
    }
    if (!TYPES[item.type]) problems.push(`${item.id}：type 要是 ${Object.keys(TYPES).join('、')} 之一`);
    if (!STATES[item.state]) { problems.push(`${item.id}：state 要是 ${Object.keys(STATES).join('、')} 之一`); continue; }
    if (item.state === 'gap' && item.by) problems.push(`${item.id}：缺口不写 by`);
    if (item.state !== 'gap' && !item.by?.length) problems.push(`${item.id}：已覆盖或部分要写 by（实验编号）`);
    if (item.state === 'partial' && !item.note) problems.push(`${item.id}：部分覆盖要写清差在哪里（note）`);
    for (const id of item.by || []) {
      if (!registry[id] && !DEDICATED[id]) { problems.push(`${item.id}：没有编号为 ${id} 的实验`); continue; }
      // 通用模板自己写的人教版出处要包含这一页，两边互相核对
      const refs = registry[id]?.textbook;
      if (refs && !refs.some(ref => ref.book === book.title && ref.pages.includes(page))) {
        problems.push(`${item.id}：模板 ${id} 的 textbook 里没有《${book.title}》第 ${page} 页`);
      }
    }
  }
  const items = new Map(data.items.map(item => [item.id, item]));
  for (const entry of data.required) {
    for (const id of entry.items) {
      const item = items.get(id);
      if (!item || item.skip) problems.push(`必做实验 ${entry.id}：没有条目 ${id}`);
      else if (tierOf(item) !== 1) problems.push(`必做实验 ${entry.id}：${id} 不是学生实验`);
    }
  }
  return problems;
}

const countStates = list => ({
  all: list.length,
  covered: list.filter(item => item.state === 'covered').length,
  partial: list.filter(item => item.state === 'partial').length,
  gap: list.filter(item => item.state === 'gap').length
});

export function summarize(data) {
  const stageOf = item => data.books.find(book => book.id === place(item).book).stage;
  const counted = data.items.filter(item => !item.skip);
  const items = new Map(data.items.map(item => [item.id, item]));
  const required = data.required.map(entry => ({ ...entry, state: requiredState(entry, items) }));
  return {
    total: countStates(counted),
    skipped: data.items.length - counted.length,
    tiers: TIERS.map(tier => {
      const list = counted.filter(item => tierOf(item) === tier.id);
      return { ...tier, 初中: countStates(list.filter(item => stageOf(item) === '初中')), 高中: countStates(list.filter(item => stageOf(item) === '高中')), all: countStates(list) };
    }),
    books: data.books.map(book => ({ book, counts: countStates(counted.filter(item => place(item).book === book.id)) })),
    required,
    requiredCounts: { 初中: countStates(required.filter(entry => entry.stage === '初中')), 高中: countStates(required.filter(entry => entry.stage === '高中')), all: countStates(required) },
    types: Object.keys(TYPES).map(type => ({ type, counts: countStates(counted.filter(item => item.type === type)) }))
  };
}

const cell = value => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const row = values => `| ${values.map(cell).join(' | ')} |`;
const countCells = c => [c.all, c.covered, c.partial, c.gap, percent(c.covered, c.all)];

export function renderCoverage(data, root = repoRoot) {
  const { registry } = loadTemplateRegistry(root);
  const s = summarize(data);
  const items = new Map(data.items.map(item => [item.id, item]));
  const bookOf = item => data.books.find(book => book.id === place(item).book);
  const shortBook = book => book.title.replace(/^人教版 物理 /, '');
  const by = item => (item.by || []).map(id => `\`${id}\``).join('、');
  const lines = [];
  const push = (...text) => lines.push(...text);

  push(`# 人教版${data.subject}教材实验覆盖表`, '');
  push('由 `server/scripts/list-coverage.js` 从 `server/eval/textbook-coverage-physics.json` 生成，不要手改。加了模板以后在 JSON 里改对应条目的状态，再运行 `cd server && npm run list:coverage`（不需要浏览器）。', '');
  push(`核对日期：${data.checked}。范围：初中 3 册（2022 年版课标新教材）和高中 6 册（2019 版），教材里带栏目标记的实验共 ${data.items.length} 条，其中 ${s.skipped} 条不是实验（讨论、推导、阅读），计入 ${s.total.all} 条。`, '');

  push('## 1. 覆盖率', '');
  push('覆盖率只算“已覆盖”，“部分”不算。', '');
  push('| 层级 | 学段 | 实验数 | 已覆盖 | 部分 | 缺口 | 覆盖率 |', '|---|---|---|---|---|---|---|');
  for (const tier of s.tiers) for (const stage of ['初中', '高中']) push(row([tier.name, stage, ...countCells(tier[stage])]));
  push(row(['合计', '初中、高中', ...countCells(s.total)]), '');
  push('| 课标规定的学生必做实验 | 实验数 | 已覆盖 | 部分 | 缺口 | 覆盖率 |', '|---|---|---|---|---|---|');
  for (const stage of ['初中', '高中']) push(row([stage, ...countCells(s.requiredCounts[stage])]));
  push(row(['合计', ...countCells(s.requiredCounts.all)]), '');
  push('| 册 | 实验数 | 已覆盖 | 部分 | 缺口 | 覆盖率 |', '|---|---|---|---|---|---|');
  for (const { book, counts } of s.books) push(row([shortBook(book), ...countCells(counts)]));
  push('');
  push('| 适合做成 | 实验数 | 已覆盖 | 部分 | 缺口 | 覆盖率 |', '|---|---|---|---|---|---|');
  for (const { type, counts } of s.types) push(row([TYPES[type], ...countCells(counts)]));
  push('');

  push('## 2. 判断口径', '');
  push('- **哪些算实验**：教材里带“实验、演示、想想做做、做一做、拓展实验、拓展学习、跨学科实践”栏目标记的内容，加上标题为“实验：…”的整节。节首的“问题”、练习题、课题研究不算。拓展学习里只有推导或阅读的、跨学科实践里只有方案设计的，不计入，列在第 5 节。');
  push('- **层级**：“实验”为第一层，“演示”为第二层，其余为第三层。');
  push('- **已覆盖**：课本实验要改的量在现有实验里能改，结果由程序计算，能得出课本的结论。器材外观和操作步骤可以简化，简化了什么写在说明里。');
  push('- **部分**：规律相同，但少了课本要改的量、要做的对比或主要装置，说明里写明差什么。');
  push('- **适合做成**：计算模板（给出数值，按公式算结果）；步骤动画（按步骤看操作和现象，没有要算的量）；交互模型（拖动条件看现象变化，或练习读数、接线）。这是开发前的初步判断。');
  push('- **课标必做**：初中 21 个、高中 21 个。一个必做实验对应教材里几个实验时，全部覆盖才算已覆盖。', '');

  push('## 3. 课标学生必做实验', '');
  push('| 编号 | 学段 | 必做实验 | 教材位置 | 适合做成 | 现状 | 现有实验 |', '|---|---|---|---|---|---|---|');
  for (const entry of s.required) {
    const list = entry.items.map(id => items.get(id));
    const where = list.map(item => `${shortBook(bookOf(item))} p.${place(item).page}`).join('；');
    push(row([entry.id, entry.stage, entry.name, where, [...new Set(list.map(item => TYPES[item.type]))].join('、'), STATES[entry.state], [...new Set(list.flatMap(item => item.by || []))].map(id => `\`${id}\``).join('、')]));
  }
  push('');

  push('## 4. 逐册明细', '');
  push('编号是“册-印刷页码”，同一页有几个时加 a、b。★ 为课标必做实验。', '');
  const requiredIds = new Set(data.required.flatMap(entry => entry.items));
  for (const book of data.books) {
    push(`### ${shortBook(book)}`, '');
    push('| 编号 | 节 | 栏目 | 实验 | 适合做成 | 现状 | 现有实验 | 说明 |', '|---|---|---|---|---|---|---|---|');
    let chapter = '';
    for (const item of data.items.filter(entry => place(entry).book === book.id && !entry.skip)) {
      const [, chapterName, section] = sectionOf(book, place(item).page);
      if (chapterName !== chapter) { chapter = chapterName; push(row(['', `**${chapter}**`, '', '', '', '', '', ''])); }
      push(row([item.id, section, item.column, `${item.name}${requiredIds.has(item.id) ? ' ★' : ''}`, TYPES[item.type], STATES[item.state], by(item), item.note || '']));
    }
    push('');
  }

  push('## 5. 带栏目标记但不计入的内容', '');
  push('| 编号 | 栏目 | 内容 | 原因 |', '|---|---|---|---|');
  for (const item of data.items.filter(entry => entry.skip)) push(row([item.id, item.column, item.name, item.skip]));
  push('');

  push('## 6. 正文里的经典实验（没有栏目标记，不计入）', '');
  push('这些实验写在正文、插图或练习里。要不要做由维护方另定，做了也不计入上面的覆盖率。', '');
  push('| 册 | 页码 | 实验 |', '|---|---|---|');
  for (const entry of data.classics) push(row([shortBook(data.books.find(book => book.id === entry.book)), entry.page, entry.name]));
  push('');

  push('## 7. 现有实验对应教材哪里', '');
  push('| 现有实验 | 已覆盖 | 部分覆盖 |', '|---|---|---|');
  const physicsIds = [...Object.values(registry).filter(t => t.subject === data.subject).map(t => t.id), ...Object.keys(DEDICATED).filter(id => ['brake', 'boardSlider', 'projectile', 'circuit', 'solenoid'].includes(id))];
  const without = [];
  for (const id of physicsIds) {
    const used = data.items.filter(item => item.by?.includes(id));
    if (!used.length) { without.push(id); continue; }
    push(row([`\`${id}\``, used.filter(item => item.state === 'covered').map(item => item.id).join('、') || '—', used.filter(item => item.state === 'partial').map(item => item.id).join('、') || '—']));
  }
  push('', `没有对应教材实验的：${without.map(id => `\`${id}\``).join('、')}。它们对应的是课文讲解或例题类型。`, '');

  push('## 8. 和新教材对不上的地方', '');
  push('核对时发现的，还没有改。', '');
  for (const text of data.findings) push(`- ${text}`);
  push('');

  push('## 9. 来源与限制', '');
  push('- 栏目、页码由程序在下列教材 PDF 的文字层里逐页检索栏目标记得到，页码是印刷页码；检索到的条数与第 4、5 节一致。教材文件不入库。');
  for (const book of data.books) push(`- 《${book.title}》，${book.edition}：<${encodeURI(book.source)}>`);
  push('- 以上是第三方网站上的教材 PDF，没有和人教社官网或纸质教材逐页核对。写新模板时，页码以自己手上的教材为准。');
  push('- 课标必做实验：初中见《义务教育物理课程标准（2022 年版）》测量类 9 个、探究类 12 个（<https://www.classace.io/standards/cn-moe/cn-moe-physics-4>）；高中 21 个与《物理与工程》2024 年第 3 期第 131 页起一文表 2 的 21 个分组实验按名称逐个对得上（<https://www.sciopen.com/local/article_pdf/10.26599/PHYS.2024.9320321.pdf>）。');
  push('- 《物理实验》2021 年第 4 期的统计中，选择性必修三册的演示实验为 14、9、4 个；这里按栏目标记检索到 14、8、2 个，差 3 个，可能是印次不同或该文把没有栏目标记的演示也算在内。');
  return lines.join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const data = readCoverage();
  const problems = checkCoverage(data);
  if (problems.length) {
    console.error(`覆盖表数据有 ${problems.length} 处问题：\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  const text = renderCoverage(data);
  const path = resolve(repoRoot, FILES.physics.doc);
  const s = summarize(data);
  const brief = `${s.total.all} 项：已覆盖 ${s.total.covered}，部分 ${s.total.partial}，缺口 ${s.total.gap}；课标必做 ${s.requiredCounts.all.all} 个：已覆盖 ${s.requiredCounts.all.covered}，部分 ${s.requiredCounts.all.partial}。`;
  if (process.argv.includes('--check')) {
    let current = '';
    try { current = readFileSync(path, 'utf8').replace(/\r\n/g, '\n'); } catch { /* 还没有生成 */ }
    if (current !== text) { console.error('docs/textbook-coverage-physics.md 与数据不一致，请运行 npm run list:coverage 重新生成。'); process.exit(1); }
    console.log(`一致。${brief}`);
  } else {
    writeFileSync(path, text);
    console.log(`已生成 docs/textbook-coverage-physics.md。${brief}`);
  }
}
