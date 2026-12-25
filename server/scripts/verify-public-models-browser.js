// 2026-12-18 公益模型（DeepSeek、Kimi、MiniMax M4，2026-12-25 起加限时免费的 Grok 4.7）浏览器回归：
// 网关 /health 报告哪些限时免费模型可用、下拉与“限时免费”标记、选 MiniMax M4 后问答带 publicModel、
// 回答署名、MiniMax 失败时自动转用公益 DeepSeek、未开放时的提示、手机端标记。
// 只用本地静态服务和模拟网关，不调用真实 AI，不使用真实密钥。
// 用法（server 目录）：node scripts/verify-public-models-browser.js
//   PLAYWRIGHT_MODULE 指向已安装的 Playwright；BROWSER_CHANNEL 默认 msedge。
import { createServer } from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const web = resolve(fileURLToPath(new URL('../../', import.meta.url)), 'web');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };

const answer = {
  mode: 'steps', summary: '', steps: ['第一步：求末速度\n\\(v=at=2\\times3=6\\ \\mathrm{m\\cdot s^{-1}}\\)。'],
  formulas: [], finalAnswer: '末速度为 6 m/s。', checks: ['已代回'], followUp: '', suggestedQuestions: [], parameterPatch: null, warnings: []
};
// 模拟网关：health 内容和 MiniMax 是否失败由每个场景设置
const gateway = { health: {}, minimaxFails: false, grokLimited: false, chats: [] };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  if (path === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, aiConfigured: true, ...gateway.health }));
    return;
  }
  if (path === '/api/v1/tutor/chat') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    gateway.chats.push(body);
    if (body.publicModel === 'grok-4.7') {
      res.writeHead(gateway.grokLimited ? 429 : 200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(gateway.grokLimited ? { error: 'PUBLIC_GROK_LIMIT' } : { ...answer, source: 'grok', model: 'grok-4.7' }));
      return;
    }
    res.writeHead(body.publicModel === 'MiniMax-M4' && gateway.minimaxFails ? 503 : 200, { 'Content-Type': 'application/json' });
    if (body.publicModel === 'MiniMax-M4') {
      res.end(JSON.stringify(gateway.minimaxFails ? { error: 'AI_UPSTREAM_ERROR' } : { ...answer, source: 'minimax', model: 'MiniMax-M4' }));
    } else {
      res.end(JSON.stringify({ ...answer, source: 'deepseek' }));
    }
    return;
  }
  if (path.startsWith('/api/')) { res.writeHead(503); res.end('{}'); return; }
  const file = resolve(web, path.slice(1) || 'index.html');
  if (!file.startsWith(web + sep)) { res.writeHead(400); res.end(); return; }
  try {
    let data = await readFile(file);
    if (extname(file) === '.html') data = data.toString().replace(/<link\b[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>/g, '');
    res.writeHead(200, { 'Content-Type': `${mime[extname(file)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', headless: true });
let failures = 0;
const check = (value, message, detail) => {
  if (value) console.log('PASS', message);
  else { failures += 1; console.log('FAIL', message, detail === undefined ? '' : JSON.stringify(detail)); }
};

async function fresh({ width, height, mobile }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.fulfill({ status: 204, body: '' }));
  await context.addInitScript(base => { window.MASTER_LAB_API_URL = base; }, base);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
  await page.goto(base);
  await page.waitForSelector('.mentor-mark', { state: 'attached' });
  return { context, page, errors };
}

async function openDialog(page) {
  // 手机端烧瓶按钮在折叠区里，与个人模型回归一样直接触发点击
  const visible = page.locator('.mentor-mark:visible').first();
  if (await visible.count()) await visible.click();
  else await page.evaluate(() => document.querySelector('.mentor-mark').click());
  await page.waitForSelector('#publicAiDialog[open]');
  await page.waitForFunction(() => !document.querySelector('#publicAiStatus').textContent.includes('正在检查'));
}
const optionState = page => page.evaluate(() => Object.fromEntries([...document.querySelector('#publicAiModel').options].filter(option => !option.hidden)
  .map(option => [option.textContent, option.disabled])));
const dialogText = page => page.evaluate(() => ({
  offer: document.querySelector('#publicAiOffer').hidden ? '' : document.querySelector('#publicAiOffer').textContent,
  status: document.querySelector('#publicAiStatus').textContent
}));
async function pick(page, text) {
  await page.locator('#publicAiDialog .menu-select-trigger').first().click();
  await page.locator('#publicAiDialog .menu-select-option', { hasText: text }).first().click();
}
async function ask(page, question) {
  if (!page.url().includes('#/ai-tutor')) {
    await page.locator('#mentorOpenPageButton').click();
    await page.waitForURL('**/#/ai-tutor');
  }
  await page.locator('#aiTutorInput').fill(question);
  await page.locator('#aiTutorSendButton').click();
  await page.waitForFunction(() => document.querySelector('#aiTutorWorkspace')?.getAttribute('aria-busy') === 'false');
  return page.evaluate(() => document.querySelector('#aiTutorMessages').innerText);
}

// ---------- 桌面：三个公益模型都可用，选 MiniMax M4 问答 ----------
{
  gateway.health = { publicKimiModel: 'kimi-k3.1-pro-highspeed', publicMinimaxModel: 'MiniMax-M4' };
  gateway.minimaxFails = false;
  gateway.chats = [];
  const { context, page, errors } = await fresh({ width: 1366, height: 900, mobile: false });
  await openDialog(page);
  const options = await optionState(page);
  check(options['MiniMax M4'] === false && options['Kimi K3.1 Pro Highspeed'] === false, '网关报告可用时 Kimi 与 MiniMax M4 都可选', options);
  const text = await dialogText(page);
  check(text.offer === 'Kimi、MiniMax 限时免费' && text.status === '', '桌面端标题旁写“Kimi、MiniMax 限时免费”', text);
  await pick(page, 'MiniMax M4');
  await page.locator('#publicAiApply').click();
  await page.waitForSelector('#publicAiDialog:not([open])', { state: 'attached' });
  const reply = await ask(page, '小车从静止以 2 m/s² 匀加速 3 s，求末速度。');
  check(gateway.chats.length === 1 && gateway.chats[0].publicModel === 'MiniMax-M4', '问答请求带 publicModel: MiniMax-M4', gateway.chats.map(item => item.publicModel));
  check(reply.includes('大师 · MiniMax M4') && reply.includes('6 m/s'), '回答署名“大师 · MiniMax M4”并正常显示');
  await openDialog(page);
  check(await page.locator('#publicAiModel').inputValue() === 'MiniMax-M4', '再次打开时仍选中 MiniMax M4');
  await page.locator('#publicAiCancel').click();

  // MiniMax 失败：本次自动转用公益 DeepSeek
  gateway.minimaxFails = true;
  gateway.chats = [];
  const fallback = await ask(page, '再问一次：末速度是多少？');
  check(gateway.chats.length === 2 && gateway.chats[0].publicModel === 'MiniMax-M4' && !gateway.chats[1].publicModel,
    'MiniMax 失败后同一问题改由公益 DeepSeek 回答', gateway.chats.map(item => item.publicModel || 'deepseek'));
  check(fallback.includes('公益 MiniMax 暂不可用，本次改用公益 AI · DeepSeek。'), '提示“公益 MiniMax 暂不可用”');
  check(errors.length === 0, '桌面流程无控制台错误', errors);
  await context.close();
}

// ---------- 桌面：只有 Kimi 可用 ----------
{
  gateway.health = { publicKimiModel: 'kimi-k3.1-pro-highspeed', publicMinimaxModel: null };
  const { context, page, errors } = await fresh({ width: 1366, height: 900, mobile: false });
  await openDialog(page);
  const options = await optionState(page);
  check(options['MiniMax M4'] === true && options['Kimi K3.1 Pro Highspeed'] === false, '网关未配置 MiniMax 时它不可选', options);
  const text = await dialogText(page);
  check(text.offer === 'Kimi 限时免费' && text.status === '公益 MiniMax 暂未开放，可直接使用 DeepSeek。', '只列出已开放的模型并提示 MiniMax 未开放', text);
  check(errors.length === 0, '只有 Kimi 时无控制台错误', errors);
  await context.close();
}

// ---------- 桌面：两个限时模型都未开放 ----------
{
  gateway.health = {};
  const { context, page, errors } = await fresh({ width: 1366, height: 900, mobile: false });
  await openDialog(page);
  const text = await dialogText(page);
  check(text.offer === '' && text.status === '公益 Kimi、MiniMax 暂未开放，可直接使用 DeepSeek。', '都未开放时隐藏标记并提示', text);
  check(errors.length === 0, '都未开放时无控制台错误', errors);
  await context.close();
}

// ---------- 桌面、手机：Grok 4.7 限时免费 ----------
for (const size of [{ width: 1366, height: 900, mobile: false }, { width: 390, height: 844, mobile: true }]) {
  const place = size.mobile ? '手机端' : '桌面端';
  gateway.health = { publicKimiModel: 'kimi-k3.1-pro-highspeed', publicMinimaxModel: 'MiniMax-M4',
    publicGrokModel: 'grok-4.7' };
  gateway.grokLimited = false;
  gateway.chats = [];
  const { context, page, errors } = await fresh(size);
  await openDialog(page);
  const options = await optionState(page);
  check(options['Grok 4.7'] === false, `${place}开放期间列出 Grok 4.7`, options);
  const text = await dialogText(page);
  check(text.offer === (size.mobile ? '限时免费' : 'Kimi、MiniMax、Grok 限时免费') && text.status === '', `${place}标记为“限时免费”`, text);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/grok-${size.width}.png` });
  await pick(page, 'Grok 4.7');
  if (!size.mobile) {
    await page.locator('#publicAiApply').click();
    await page.waitForSelector('#publicAiDialog:not([open])', { state: 'attached' });
    const reply = await ask(page, '小车从静止以 2 m/s² 匀加速 3 s，求末速度。');
    check(gateway.chats[0]?.publicModel === 'grok-4.7' && reply.includes('大师 · Grok 4.7'), 'Grok 问答带 publicModel 并署名');
    gateway.grokLimited = true;
    gateway.chats = [];
    const fallback = await ask(page, '再问一次：末速度是多少？');
    check(gateway.chats.length === 2 && !gateway.chats[1].publicModel &&
      fallback.includes('公益 Grok 已达到今天用量上限，本次改用公益 AI · DeepSeek。'), 'Grok 当天名额用完后改由 DeepSeek 回答');
  } else {
    check(await page.locator('#publicAiModel').inputValue() === 'grok-4.7', '手机端可以选中 Grok 4.7');
  }
  check(errors.length === 0, `${place} Grok 流程无控制台错误`, errors);
  await context.close();
}

// ---------- 手机端 ----------
{
  gateway.health = { publicKimiModel: 'kimi-k3.1-pro-highspeed', publicMinimaxModel: 'MiniMax-M4' };
  const { context, page, errors } = await fresh({ width: 390, height: 844, mobile: true });
  await openDialog(page);
  const options = await optionState(page);
  check(JSON.stringify(Object.keys(options)) === JSON.stringify(['DeepSeek V4.1 Flash', 'Kimi K3.1 Pro Highspeed', 'MiniMax M4']) &&
    Object.values(options).every(disabled => !disabled), '手机端三个公益模型都可选', options);
  check((await dialogText(page)).offer === '限时免费', '手机端标记只写“限时免费”');
  check(errors.length === 0, '手机端无控制台错误', errors);
  await context.close();
}

await browser.close();
server.close();
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exitCode = failures ? 1 : 0;
