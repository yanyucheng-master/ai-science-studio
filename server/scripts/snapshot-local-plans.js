// 本地方案快照：重构时证明“行为不变”。
// 对 server/eval/local-template-bank.json 的每道题：
//   1. 规划层：planLocalExperiment 的完整结果（去掉函数、DOM 后规范化）取哈希，并记录是否匹配、匹配到哪个模板；
//   2. 页面层：能匹配本地模板的题真正点“生成实验”，记录学科、模板、滑块数值和实验卡、推理卡上的文字。
// 用法（需要 Playwright；BROWSER_CHANNEL 默认 msedge，云端可设为 chrome 或 chromium）：
//   npm run check:plans                 与 server/eval/baselines/local-plans.json 逐题比较，有差异时列出并以非零退出
//   npm run check:plans -- --write      重新生成基线（只在有意改变行为、并核对过差异后使用）
//   npm run check:plans -- --out <文件>  把本次结果写到别处，便于和基线逐题对比
// 本脚本不调用任何外部服务：页面里除本机地址外的请求一律返回 503。
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, extname, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const baselinePath = resolve(root, 'server/eval/baselines/local-plans.json');
const args = process.argv.slice(2);
const writeBaseline = args.includes('--write');
const outIndex = args.indexOf('--out');
const outPath = outIndex >= 0 ? resolve(process.cwd(), args[outIndex + 1] || '') : '';
const concurrency = Math.max(1, Math.min(6, Number(process.env.SNAPSHOT_CONCURRENCY) || 2));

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
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });

// clock：生成实验时用 Playwright 的虚拟时钟。页面里的计时器（生成动画、逐步讲解）只随虚拟时间推进，
// 结果与机器快慢无关；固定日期也让问候语等随时间变化的文字保持不变。
async function freshPage({ clock = false } = {}) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: 'reduce' });
  await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1'
    ? route.continue() : route.fulfill({ status: 503, body: '' }));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  if (clock) await page.clock.install({ time: new Date('2026-12-10T10:00:00+08:00') });
  await page.goto(base + '/');
  if (clock) {
    await page.clock.runFor(5000);
    if (!await page.evaluate(() => typeof window.planLocalExperiment === 'function')) throw new Error('页面脚本未加载');
  } else {
    await page.waitForFunction(() => typeof window.planLocalExperiment === 'function');
  }
  await page.evaluate(() => { if (window.state?.autoDemoTimer) clearTimeout(state.autoDemoTimer); });
  return { context, page, errors };
}

const sha = value => createHash('sha256').update(value).digest('hex').slice(0, 16);
const normalizeText = value => String(value || '').replace(/\s+/g, ' ').trim();

// 1. 规划层（同一页面内逐题规划，和 verify-question-bank-browser.js 的调用方式一致）
const { context: planContext, page: planPage, errors: planErrors } = await freshPage();
const plans = await planPage.evaluate(items => {
  const canon = (value, seen = new WeakSet(), depth = 0) => {
    if (value === null || value === undefined) return value ?? null;
    if (typeof value === 'number') return Number.isFinite(value) ? Number(value.toPrecision(12)) : String(value);
    if (typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'function' || typeof value === 'symbol') return undefined;
    if (value instanceof RegExp) return String(value);
    if (typeof Node !== 'undefined' && value instanceof Node) return '[node]';
    if (depth > 14) return '[depth]';
    if (typeof value !== 'object') return String(value);
    if (seen.has(value)) return '[cycle]';
    seen.add(value);
    let out;
    if (Array.isArray(value)) out = value.map(item => { const c = canon(item, seen, depth + 1); return c === undefined ? null : c; });
    else if (value instanceof Map) out = canon([...value.entries()], seen, depth + 1);
    else if (value instanceof Set) out = canon([...value.values()], seen, depth + 1);
    else {
      out = {};
      for (const key of Object.keys(value).sort()) {
        const c = canon(value[key], seen, depth + 1);
        if (c !== undefined) out[key] = c;
      }
    }
    seen.delete(value);
    return out;
  };
  return items.map(item => {
    let plan;
    try {
      plan = planLocalExperiment(item.q, { subject: '物理', physicsTemplate: 'brake', presetQuestion: '', gradeLevel: item.level || 'senior' });
    } catch (error) {
      return { ok: false, threw: String(error?.message || error), json: '' };
    }
    return {
      ok: Boolean(plan?.ok),
      kind: plan?.kind || '',
      templateId: plan?.templateId || '',
      message: plan?.ok ? '' : String(plan?.parse?.message || ''),
      json: JSON.stringify(canon(plan))
    };
  });
}, bank);
if (planErrors.length) console.warn(`规划页面错误：${planErrors[0]}`);
await planContext.close();

// 2. 页面层：只对能匹配本地模板的题点“生成实验”
async function renderItem(item) {
  const { context, page, errors } = await freshPage({ clock: true });
  try {
    // 字体加载会影响图上标注的排布；最多等 3 秒真实时间（外网字体被拦截时很快结束）
    await Promise.race([page.evaluate(() => document.fonts?.ready.then(() => true)), new Promise(done => setTimeout(done, 3000))]);
    if (item.level) await page.evaluate(level => setGradeLevel(level, { persist: false, announce: false }), item.level);
    await page.locator('#questionInput').fill(item.q);
    await page.locator('#generateButton').click();
    // 虚拟时间推进 60 秒：生成动画、逐步讲解和实验播放都走完，停在最终状态
    const done = () => page.evaluate(() => state.hasGenerated && !document.querySelector('#generateButton').classList.contains('loading')
      && !document.querySelector('#generationOverlay')?.classList.contains('show'));
    for (let round = 0; round < 6 && !await done(); round += 1) await page.clock.runFor(10000);
    if (!await done()) throw new Error('虚拟时间 60 秒内没有完成生成');
    await page.clock.runFor(60000);
    const after = await page.evaluate(() => {
      const sliders = [...document.querySelectorAll('.parameters input[type=range]')].map(input => Number(input.value));
      // 细胞立体模型异步载入，载入中、已载入、无 WebGL 时回退平面图的文字和标注顺序各不相同，与题目逻辑无关，不计入快照
      for (const node of document.querySelectorAll('#cellRenderStatus, .cell-interaction-hint, #plantCellViewport')) node.style.setProperty('display', 'none', 'important');
      const text = selector => document.querySelector(selector)?.innerText || '';
      return { subject: state.subject, template: state.physicsTemplate || '', p1: state.p1, p2: state.p2, sliders,
        experiment: text('.experiment-card'), reasoning: text('.reasoning-card') };
    });
    return {
      subject: after.subject, template: after.template, p1: after.p1, p2: after.p2, sliders: after.sliders,
      textHash: sha(normalizeText(after.experiment) + '\n' + normalizeText(after.reasoning)),
      reasoning: normalizeText(after.reasoning).slice(0, 600),
      ...(process.env.SNAPSHOT_FULLTEXT ? { experiment: normalizeText(after.experiment) } : {}),
      errors: errors.slice(0, 2)
    };
  } catch (error) {
    return { failed: String(error?.message || error).split('\n')[0], errors: errors.slice(0, 2) };
  } finally {
    await context.close();
  }
}

const results = bank.map((item, index) => ({
  index: index + 1,
  q: item.q,
  level: item.level || '',
  expect: item.expect || '',
  ok: plans[index].ok,
  kind: plans[index].kind,
  templateId: plans[index].templateId,
  message: plans[index].message || plans[index].threw || '',
  planHash: plans[index].json ? sha(plans[index].json) : ''
}));
// 调试：SNAPSHOT_ONLY=151,228 只生成这几题（规划层仍跑全部题）；完整核对不要设置
const only = new Set(String(process.env.SNAPSHOT_ONLY || '').split(',').map(Number).filter(Boolean));
const queue = results.filter(entry => entry.ok && (!only.size || only.has(entry.index)));
let cursor = 0;
async function worker() {
  while (cursor < queue.length) {
    const entry = queue[cursor++];
    entry.render = await renderItem(bank[entry.index - 1]);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));

const snapshot = {
  note: '本地方案快照：由 server/scripts/snapshot-local-plans.js 生成；只在有意改变行为并核对差异后用 --write 更新。',
  bank: 'server/eval/local-template-bank.json',
  bankHash: sha(JSON.stringify(bank)),
  total: results.length,
  local: results.filter(entry => entry.ok).length,
  items: results
};

if (outPath) {
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(snapshot, null, 1) + '\n');
  console.log(`已写出本次快照：${outPath}`);
}
async function finish(code) {
  await browser.close();
  server.close();
  process.exit(code);
}
if (writeBaseline) {
  await mkdir(dirname(baselinePath), { recursive: true });
  await writeFile(baselinePath, JSON.stringify(snapshot, null, 1) + '\n');
  console.log(`已更新基线：${results.length} 题，本地模板 ${snapshot.local} 题。`);
  await finish(0);
}

let baseline;
try {
  baseline = JSON.parse(await readFile(baselinePath, 'utf8'));
} catch {
  console.error('没有找到基线 server/eval/baselines/local-plans.json，请先用 --write 生成。');
  await finish(1);
}
const differences = [];
if (baseline.bankHash !== snapshot.bankHash) {
  differences.push('评测题库已改动：新增或修改的题没有基线，请核对后用 --write 更新基线。');
}
const byQuestion = new Map(baseline.items.map(entry => [`${entry.level}|${entry.q}`, entry]));
const label = entry => `#${entry.index} ${entry.q.slice(0, 40)}`;
function renderDifferences(entry, old) {
  const out = [];
  const a = old.render || {};
  const b = entry.render || {};
  if (b.failed) return [`${label(entry)}：生成失败（${b.failed}）`];
  for (const key of ['subject', 'template', 'p1', 'p2']) {
    if (a[key] !== b[key]) out.push(`${label(entry)}：${key} ${a[key]} → ${b[key]}`);
  }
  if (JSON.stringify(a.sliders) !== JSON.stringify(b.sliders)) out.push(`${label(entry)}：滑块 ${JSON.stringify(a.sliders)} → ${JSON.stringify(b.sliders)}`);
  if (a.textHash !== b.textHash) out.push(`${label(entry)}：实验卡或推理卡文字有变化`);
  if ((b.errors || []).length && !(a.errors || []).length) out.push(`${label(entry)}：页面报错 ${b.errors[0]}`);
  return out;
}
let retried = 0;
for (const entry of results) {
  const old = byQuestion.get(`${entry.level}|${entry.q}`);
  if (!old) continue;
  if (old.ok !== entry.ok || old.kind !== entry.kind || old.templateId !== entry.templateId) {
    differences.push(`${label(entry)}：匹配结果 ${old.ok ? `${old.kind}/${old.templateId}` : '未匹配'} → ${entry.ok ? `${entry.kind}/${entry.templateId}` : `未匹配（${entry.message}）`}`);
    continue;
  }
  if (old.planHash !== entry.planHash) differences.push(`${label(entry)}：规划结果的内容有变化`);
  if (!entry.ok || !entry.render) continue;
  let found = renderDifferences(entry, old);
  if (found.length) {
    // 页面层偶尔受机器负载影响（并行生成时字体、绘图时机），单独重试一次；重试仍不同才算差异
    retried += 1;
    entry.render = await renderItem(bank[entry.index - 1]);
    found = renderDifferences(entry, old);
  }
  differences.push(...found);
}
if (differences.length) {
  console.error(`本地方案与基线不一致：${differences.length} 处`);
  for (const line of differences.slice(0, 80)) console.error(`  ${line}`);
  if (differences.length > 80) console.error(`  ……其余 ${differences.length - 80} 处省略；可用 --out 写出本次结果逐题对比`);
  await finish(1);
}
console.log(`本地方案与基线一致：${results.length} 题，本地模板 ${snapshot.local} 题（规划结果、生成后的数值与文字均相同${retried ? `；${retried} 题重试一次后一致` : ''}）。`);
await finish(0);
