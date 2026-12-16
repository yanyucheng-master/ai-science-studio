// 用 Playwright 打开本机的网页副本：只服务 web/ 下的文件，页面里除本机地址外的请求一律返回 503，不调用任何外部服务。
// 与 snapshot-local-plans.js、verify-question-bank-browser.js 的打开方式相同（1366×900、减少动画、虚拟时钟可选）。
// 需要 Playwright；BROWSER_CHANNEL 默认 msedge，云端可设为 chrome 或 chromium；PLAYWRIGHT_MODULE 可指向别处安装的 playwright。
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve } from 'node:path';

const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webm': 'video/webm', '.woff2': 'font/woff2' };

export async function openSite(root) {
  const require = createRequire(import.meta.url);
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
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

  async function close() {
    await browser.close();
    server.close();
  }

  return { base, browser, freshPage, close };
}

// 与评测集核对脚本相同的规划调用：同一页面内逐题规划
export async function planQuestions(page, items) {
  return page.evaluate(list => list.map(item => {
    try {
      const plan = planLocalExperiment(item.q, { subject: '物理', physicsTemplate: 'brake', presetQuestion: '', gradeLevel: item.level || 'senior' });
      const extra = plan?.ok && plan.kind === 'extra' && plan.parse;
      return { ok: Boolean(plan?.ok), kind: plan?.kind || '', templateId: plan?.templateId || '', message: plan?.ok ? '' : String(plan?.parse?.message || plan?.message || ''),
        // 通用模板的两个参数（评测集核对脚本按同样的键读取）；专用实验的参数名各不相同，不取
        p1: extra ? plan.parse.p1 : null, p2: extra ? plan.parse.p2 : null };
    } catch (error) {
      return { ok: false, kind: '', templateId: '', message: `规划出错：${error?.message || error}` };
    }
  }), items);
}

// 点“生成实验”，虚拟时间走完生成动画和播放，返回实验卡、推理卡、导师卡上的文字（公式按无障碍源文字取，和评测集核对相同）
export async function renderQuestion(freshPage, item) {
  const { context, page, errors } = await freshPage({ clock: true });
  try {
    if (item.level) await page.evaluate(level => setGradeLevel(level, { persist: false, announce: false }), item.level);
    await page.locator('#questionInput').fill(item.q);
    await page.locator('#generateButton').click();
    const done = () => page.evaluate(() => state.hasGenerated && !document.querySelector('#generateButton').classList.contains('loading')
      && !document.querySelector('#generationOverlay')?.classList.contains('show'));
    for (let round = 0; round < 6 && !await done(); round += 1) await page.clock.runFor(10000);
    if (!await done()) return { ok: false, message: '虚拟时间 60 秒内没有完成生成', errors };
    await page.clock.runFor(60000);
    const result = await page.evaluate(() => {
      if (typeof duration === 'function') { state.time = duration(); updateScene(); }
      const cards = [...document.querySelectorAll('.experiment-card, .reasoning-card, .mentor-card')];
      const source = node => (window.ScienceFormula?.sourceText ? ScienceFormula.sourceText(node) : node.innerText);
      return { subject: state.subject, template: state.physicsTemplate || '', p1: state.p1, p2: state.p2, text: cards.map(source).join('\n') };
    });
    return { ok: true, ...result, errors };
  } finally {
    await context.close();
  }
}
