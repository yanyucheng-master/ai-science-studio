// 现有本地实验模板清单：从页面里实际登记的模板和评测集生成 docs/template-inventory.md，给补题的同学查“哪些题能本地算”。
// 用法（需要 Playwright；BROWSER_CHANNEL 默认 msedge，云端可设为 chrome 或 chromium）：
//   npm run list:templates                 重新生成 docs/template-inventory.md
//   npm run list:templates -- --out <文件>  写到别处
// 只读页面，不改代码；页面里除本机地址外的请求一律返回 503。
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outPath = outIndex >= 0 ? resolve(process.cwd(), args[outIndex + 1] || '') : resolve(root, 'docs/template-inventory.md');
const bank = JSON.parse(await readFile(resolve(root, 'server/eval/local-template-bank.json'), 'utf8'));

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webm': 'video/webm', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const name = path === '/' ? 'index.html' : path.slice(1);
  if (name.includes('..')) { res.writeHead(400); res.end(); return; }
  try {
    const body = await readFile(resolve(root, 'web', name));
    res.writeHead(200, { 'Content-Type': `${mime[extname(name)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end();
  }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
let data;
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
    ? route.continue() : route.fulfill({ status: 503, body: '' }));
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(() => typeof window.planLocalExperiment === 'function');
  data = await page.evaluate(() => {
    const text = node => node?.textContent.replace(/\s+/g, ' ').trim() || '';
    const menu = Object.fromEntries(PRESET_OPTIONS.map(option => [option.dataset.preset, {
      subject: option.dataset.subject, level: option.dataset.level, block: option.dataset.block,
      title: text(option.querySelector(':scope > strong, :scope > span')), meta: text(option.querySelector(':scope > small'))
    }]));
    const range = p => ({ label: p.label, unit: p.unit || '', min: p.min, max: p.max });
    const generic = Object.values(GENERIC_TEMPLATES).map(t => ({
      id: t.id, subject: t.subject, level: t.level, block: t.block, title: t.menuTitle || t.title,
      params: (t.params || []).map(range),
      examples: (t.examples || []).map(e => e.question).filter(Boolean).slice(0, 2),
      failMessage: t.failMessage || '',
      steps: t.manualSteps || t.protocolSteps || 0
    }));
    const subjectParams = subject => (SUBJECTS[subject]?.params || []).map(range);
    return {
      menu, generic,
      dedicatedParams: { 化学: subjectParams('化学'), 数学: subjectParams('数学') },
      dedicatedQuestions: Object.fromEntries(Object.entries(SUBJECTS).map(([subject, value]) => [subject, value.question])),
      limits: { PHYSICS_BRAKE_LIMITS, PHYSICS_FRICTION_BRAKE_LIMITS, PHYSICS_LINEAR_DRAG_LIMITS, BOARD_SLIDER_LIMITS, PROJECTILE_LIMITS, SOLENOID_LIMITS, CIRCUIT_LIMITS }
    };
  });
} finally {
  await browser.close();
  server.close();
}

// 专用实验：参数范围取自各实验的取值范围常量（与页面滑块和题目解析用的是同一份）
const L = data.limits;
const r = (label, min, max, unit = '') => ({ label, min, max, unit });
const dedicated = [
  { key: 'brake', kind: 'brake', subject: '物理', params: [r('初速度 v₀', L.PHYSICS_BRAKE_LIMITS.speedMin, L.PHYSICS_BRAKE_LIMITS.speedMax, 'm/s'), r('加速度大小 a', L.PHYSICS_BRAKE_LIMITS.accelMin, L.PHYSICS_BRAKE_LIMITS.accelMax, 'm/s²')],
    extra: `另有两种问法：按动摩擦因数 μ 求刹车（μ ${L.PHYSICS_FRICTION_BRAKE_LIMITS.muMin}–${L.PHYSICS_FRICTION_BRAKE_LIMITS.muMax}，g 取 9.8 或 10）；线性阻力 f = kv 减速（k ${L.PHYSICS_LINEAR_DRAG_LIMITS.kMin}–${L.PHYSICS_LINEAR_DRAG_LIMITS.kMax} N·s/m，质量 ${L.PHYSICS_LINEAR_DRAG_LIMITS.massMin}–${L.PHYSICS_LINEAR_DRAG_LIMITS.massMax} kg）。`,
    example: data.dedicatedQuestions['物理'] },
  { key: 'boardSlider', kind: 'boardSlider', subject: '物理', params: [r('滑块质量', L.BOARD_SLIDER_LIMITS.blockMassMin, L.BOARD_SLIDER_LIMITS.blockMassMax, 'kg'), r('木板质量', L.BOARD_SLIDER_LIMITS.boardMassMin, L.BOARD_SLIDER_LIMITS.boardMassMax, 'kg'), r('木板长度', L.BOARD_SLIDER_LIMITS.boardLengthMin, L.BOARD_SLIDER_LIMITS.boardLengthMax, 'm'), r('动摩擦因数 μ', L.BOARD_SLIDER_LIMITS.frictionMin, L.BOARD_SLIDER_LIMITS.frictionMax), r('滑块初速度', L.BOARD_SLIDER_LIMITS.speedMin, L.BOARD_SLIDER_LIMITS.speedMax, 'm/s')] },
  { key: 'projectile', kind: 'projectile', subject: '物理', params: [r('水平初速度', L.PROJECTILE_LIMITS.speedMin, L.PROJECTILE_LIMITS.speedMax, 'm/s'), r('抛出高度', L.PROJECTILE_LIMITS.heightMin, L.PROJECTILE_LIMITS.heightMax, 'm')] },
  { key: 'circuit', kind: 'circuit', subject: '物理', params: [r('电源电压 U', L.CIRCUIT_LIMITS.voltageMin, L.CIRCUIT_LIMITS.voltageMax, 'V'), r('电阻 R', L.CIRCUIT_LIMITS.resistanceMin, L.CIRCUIT_LIMITS.resistanceMax, 'Ω')] },
  { key: 'solenoid', kind: 'solenoid', subject: '物理', params: [r('电流 I', L.SOLENOID_LIMITS.currentMin, L.SOLENOID_LIMITS.currentMax, 'A'), r('匝数 N', L.SOLENOID_LIMITS.turnsMin, L.SOLENOID_LIMITS.turnsMax, '匝')] },
  { key: 'feCuSO4', kind: 'chemistry', subject: '化学', params: data.dedicatedParams['化学'], example: data.dedicatedQuestions['化学'] },
  { key: 'tangent', kind: 'math', subject: '数学', params: data.dedicatedParams['数学'].filter(p => p.min !== p.max), example: data.dedicatedQuestions['数学'] },
  { key: 'cellPlant', kind: 'biology', subject: '生物', params: [], extra: '植物细胞、动物细胞两个入口共用一个实验，识别结构、说明功能，不做数值计算；评测集按“细胞结构”合计。', example: data.dedicatedQuestions['生物'] },
  { key: 'cellAnimal', kind: null, subject: '生物', params: [], extra: '见植物细胞。' }
];

const localCount = new Map();
const nearCount = new Map();
for (const item of bank) {
  if (item.expect === 'local') {
    const key = item.kind === 'extra' ? item.templateId : item.kind;
    localCount.set(key, (localCount.get(key) || 0) + 1);
  } else if (item.target) nearCount.set(item.target, (nearCount.get(item.target) || 0) + 1);
}
const levelText = level => ({ junior: '初中', senior: '高中', both: '初中、高中' })[level] || level || '';
const num = value => String(value);
// 不是数值条件的参数照实说明：上下限相同的是固定的教材流程或常量；遗传模板的基因型是选项编号；模拟种子只为复现随机结果，不算题目条件
const paramText = params => {
  const parts = params.filter(p => p.label !== '模拟种子').map(p => {
    if (p.min === p.max) return /固定/.test(p.label) ? p.label : `固定：${p.label}`;
    if (/基因型/.test(p.label) && !p.unit) return `选择${p.label}`;
    return `${p.label} ${num(p.min)}–${num(p.max)}${p.unit ? ' ' + p.unit : ''}`;
  });
  return parts.length ? parts.join('；') : '—';
};
const cell = value => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const subjects = ['物理', '化学', '数学', '生物'];

const rows = [];
for (const d of dedicated) {
  const m = data.menu[d.key] || {};
  rows.push({ subject: d.subject, type: '专用', id: d.key, title: m.title || d.key, level: m.level, block: m.block, params: d.params,
    local: d.kind ? localCount.get(d.kind) || 0 : '', near: d.kind ? nearCount.get(d.key) || 0 : '',
    // 没有内置示例题的专用实验，用评测集里它应走本地的第一题作示例
    examples: d.example ? [d.example] : bank.filter(item => item.expect === 'local' && d.kind && item.kind === d.kind).slice(0, 1).map(item => item.q),
    extra: d.extra || '', failMessage: '', steps: 0 });
}
for (const t of data.generic) {
  const m = data.menu[t.id] || {};
  rows.push({ subject: t.subject, type: '通用', id: t.id, title: m.title || t.title, level: m.level || t.level, block: m.block || t.block, params: t.params,
    local: localCount.get(t.id) || 0, near: nearCount.get(t.id) || 0, examples: t.examples, extra: '', failMessage: t.failMessage, steps: t.steps });
}
const blockOrder = ['力学', '电学', '电磁学', '光学', '热学', '声学', '化学计算', '几何', '函数', '方程（组）', '三角函数', '导数', '细胞', '植物生理', '遗传', '观察工具', '种群'];
const levelOrder = { junior: 0, both: 1, senior: 2 };
rows.sort((a, b) => subjects.indexOf(a.subject) - subjects.indexOf(b.subject)
  || (blockOrder.indexOf(a.block) + 1 || 99) - (blockOrder.indexOf(b.block) + 1 || 99)
  || (levelOrder[a.level] ?? 3) - (levelOrder[b.level] ?? 3)
  || (a.type === b.type ? 0 : a.type === '专用' ? -1 : 1));

const totalLocal = bank.filter(item => item.expect === 'local').length;
const totalAi = bank.length - totalLocal;
const totalNear = bank.filter(item => item.expect !== 'local' && item.target).length;
const lines = [];
lines.push('# 现有本地实验模板清单', '');
lines.push('由 `server/scripts/list-templates.js` 从页面里实际登记的模板和评测集 `server/eval/local-template-bank.json` 生成，不要手改。加了模板或评测题以后重新生成：`cd server && npm run list:templates`（需要 Playwright）。', '');
lines.push(`现有 ${dedicated.length - 1} 个专用实验（细胞的植物、动物两个入口算一个）和 ${data.generic.length} 个通用模板。评测集 ${bank.length} 题：应走本地 ${totalLocal} 题，应交给 AI ${totalAi} 题，其中 ${totalNear} 题是专门放在某个模板边界外的近似题。`, '');
lines.push('## 怎样用这份清单补题', '');
lines.push('- **一道题能不能本地算**：属于下表某个实验，问的正是这个实验能算的量（对照“示例题”的问法），条件给全，数值在参数范围内，就应走本地；缺一样就应交给 AI。程序不会把超出范围的数夹到范围内。');
lines.push('- **边界题很有用**：和某个模板只差一点的题（问的量不同、多一个条件、数值超范围、换了情境），标“交给 AI”，并在 `target` 写它靠近的模板编号。下表“边界 AI”一栏就是这类题的数量，少的模板最需要补。');
lines.push('- **没有模板的知识点**：直接写成“交给 AI”的题，`target` 留空；以后定新模板时按这些题挑。');
lines.push('- **先放候选文件**：大更新第一步完成前，新题不直接改 `local-template-bank.json`，单独放候选文件，格式、检查命令（`npm run check:candidates`）和并入流程见 [template-contributing.md](template-contributing.md) 第 5 节；PR #20 的旧格式脚本也认。维护方审核后用 `--merge` 并入评测集，同时更新 `check:plans` 基线。');
lines.push('- **写新模板**：第一步完成后按 [template-contributing.md](template-contributing.md) 第 1–4 节，`npm run check:templates` 检查。');
lines.push('- **评测集字段**：`q` 题目；`expect` 为 `local` 或 `ai`；`kind` 为专用实验名（`brake`、`chemistry`、`math`、`biology` 等）或 `extra`（通用模板）；`templateId` 通用模板编号；`level` 学段；`answer` / `values` 标准答案；`show` 实验卡上应出现的文字；`target` 边界题靠近的模板；`note` 说明；由候选题并入的题另有 `textbook` 人教版出处、`from` 来源（候选文件#题号）、`future` 计划接它的模板。', '');
lines.push('## 总表', '');
lines.push('“评测集”一栏：应走本地的题数 / 靠近该模板、应交给 AI 的边界题数。', '');
for (const subject of subjects) {
  lines.push(`### ${subject}`, '');
  lines.push('| 实验 | 编号 | 类型 | 学段 | 板块 | 参数范围 | 评测集 |', '|---|---|---|---|---|---|---|');
  for (const row of rows.filter(item => item.subject === subject)) {
    const bankText = row.local === '' ? '—' : `${row.local} / ${row.near}`;
    lines.push(`| ${cell(row.title)} | \`${row.id}\` | ${row.type} | ${levelText(row.level)} | ${cell(row.block)} | ${cell(paramText(row.params))} | ${bankText} |`);
  }
  lines.push('');
}
lines.push('## 各实验的示例题与条件', '');
lines.push('示例题是程序能完整接住的问法；“条件不全时的提示”说明这个模板必须给出的条件。', '');
for (const subject of subjects) {
  lines.push(`### ${subject}`, '');
  for (const row of rows.filter(item => item.subject === subject)) {
    lines.push(`**${row.title}**（\`${row.id}\`，${row.type}，${levelText(row.level)}）`, '');
    for (const example of row.examples) lines.push(`- 示例题：${example}`);
    if (row.failMessage) lines.push(`- 条件不全时的提示：${row.failMessage}`);
    if (row.steps) lines.push(`- 讲解方式：分 ${row.steps} 步，按步骤查看操作和现象。`);
    if (row.extra) lines.push(`- ${row.extra}`);
    lines.push('');
  }
}
await writeFile(outPath, lines.join('\n').replace(/\n+$/, '\n'));
console.log(`${rows.length} 行（专用实验 ${dedicated.length} 个入口、通用模板 ${data.generic.length} 个），评测集 ${bank.length} 题 → ${outPath}`);
