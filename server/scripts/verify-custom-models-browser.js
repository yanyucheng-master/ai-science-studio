// 2026-12-11 个人模型（“添加其他模型”）浏览器回归：
// 模型弹窗分组与入口、添加弹窗（供应商 / API Key / 测试连接 / 模型名称）、保存后问答直连所选平台、
// 编辑与删除、旧版个人密钥迁移、自定义地址被跨域拦截时的提示、手机端只保留公益模型。
// 只用本地静态服务；平台接口由 Playwright 拦截并返回固定内容，不调用真实 AI，不使用真实密钥。
// 用法（server 目录）：node scripts/verify-custom-models-browser.js
//   PLAYWRIGHT_MODULE 指向已安装的 Playwright；BROWSER_CHANNEL 默认 msedge；CUSTOM_QA_OUTPUT 指定截图目录。
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
const web = resolve(root, 'web');
const output = resolve(process.env.CUSTOM_QA_OUTPUT || resolve(root, 'outputs/custom-models'));
await mkdir(output, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  if (path === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"ok":true,"aiConfigured":true,"publicKimiModel":"kimi-k3.1-pro-highspeed","publicMinimaxModel":"MiniMax-M4"}');
    return;
  }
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

const answer = {
  mode: 'steps', summary: '先判断末速度为零，再用匀变速公式求刹车距离。',
  steps: ['已知初速度 v0 = 20 m/s，减速度大小 a = 5 m/s²。', '由 v² − v0² = −2as，代入求得 s = 40 m。'],
  formulas: ['s = \\frac{v_{0}^{2}}{2a}'], finalAnswer: '刹车距离为 40 m。',
  checks: ['代入后末速度为零，距离单位是 m。'], followUp: '', parameterPatch: null, warnings: []
};
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
const json = (body, status = 200) => ({ status, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

async function fresh({ width, height, mobile }, { legacyKey = '' } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const platform = [];
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === base) {
      if (/\/api\//.test(url.pathname)) await route.fulfill({ status: 503, body: 'blocked' });
      else await route.continue();
      return;
    }
    if (url.host === 'api.siliconflow.cn') {
      if (request.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: cors }); return; }
      const body = request.postData() ? JSON.parse(request.postData()) : null;
      platform.push({ path: url.pathname, method: request.method(), auth: request.headers().authorization, body });
      if (url.pathname.endsWith('/models')) {
        await route.fulfill(json({ data: [{ id: 'Qwen/Qwen3-8B' }, { id: 'deepseek-ai/DeepSeek-V3' }, { id: 'THUDM/GLM-4-9B' }] }));
      } else {
        const probe = JSON.stringify(body?.messages || []).includes('连接测试');
        await route.fulfill(json({ choices: [{ message: { content: JSON.stringify(probe ? { ok: true } : answer) }, finish_reason: 'stop' }] }));
      }
      return;
    }
    if (url.host === 'blocked.example') { await route.abort('failed'); return; }
    await route.fulfill({ status: 204, body: '' });
  });
  await context.addInitScript(({ base, legacyKey }) => {
    window.MASTER_LAB_API_URL = base;
    if (legacyKey && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('masterLab.deepseekApiKey', legacyKey);
    }
  }, { base, legacyKey });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });
  await page.goto(base);
  await page.waitForSelector('.mentor-mark', { state: 'attached' });
  return { context, page, errors, platform };
}

const nativeOptions = page => page.evaluate(() => [...document.querySelector('#publicAiModel').options].filter(option => !option.hidden).map(option => ({
  value: option.value, text: option.textContent, group: option.parentElement.tagName === 'OPTGROUP' ? option.parentElement.label : '' })));
const storage = page => page.evaluate(() => ({ list: JSON.parse(localStorage.getItem('masterLab.customAiModels.v1') || '[]'),
  active: localStorage.getItem('masterLab.activeAiModel.v1'), legacy: localStorage.getItem('masterLab.deepseekApiKey') }));
async function pick(page, dialog, text) {
  await page.locator(`${dialog} .menu-select-trigger`).first().click();
  await page.locator(`${dialog} .menu-select-option`, { hasText: text }).first().click();
}
const shot = (page, name, locator) => (locator ? page.locator(locator) : page).screenshot({ path: resolve(output, `${name}.png`) });

// ---------- 桌面：添加、测试、保存、问答、编辑、删除 ----------
{
  const { context, page, errors, platform } = await fresh({ width: 1366, height: 900, mobile: false });
  await page.locator('.mentor-mark').first().click();
  await page.waitForSelector('#publicAiDialog[open]');
  await page.waitForFunction(() => !document.querySelector('#publicAiModel option[value="kimi-k3.1-pro-highspeed"]').disabled);
  const options = await nativeOptions(page);
  check(JSON.stringify(options.map(item => item.text)) === JSON.stringify(['DeepSeek V4.1 Flash', 'Kimi K3.1 Pro Highspeed', 'MiniMax M4', '＋ 添加其他模型…']),
    '模型下拉：三个公益模型之后是“添加其他模型”', options);
  check(options[0].group === '公益 AI · 免费' && options[3].group === '我的模型 · 个人 API Key', '模型下拉分为公益与我的模型两组', options);
  check((await page.locator('#publicAiTitle').textContent()).startsWith('AI 模型'), '桌面端标题为“AI 模型”');
  check(await page.locator('#publicAiCancel').isVisible(), '桌面端有“取消”按钮');
  await page.locator('#publicAiDialog .menu-select-trigger').click();
  check(await page.locator('#publicAiDialog .menu-select-group').count() === 2, '展开的列表显示两个分组标题');
  await page.waitForTimeout(300);
  await shot(page, 'desktop-1-model-menu');
  await page.locator('#publicAiDialog .menu-select-option', { hasText: '添加其他模型' }).click();
  await page.waitForSelector('#customModelDialog[open]');
  check(await page.locator('#publicAiDialog[open]').count() === 1, '添加弹窗叠在模型弹窗上');
  check(await page.locator('#publicAiModel').inputValue() === 'deepseek-flash', '“添加其他模型”不会成为当前选择');
  await shot(page, 'desktop-2-add-model');

  await page.locator('#customModelSave').click();
  check((await page.locator('#customModelStatus').textContent()).includes('请选择供应商'), '未选供应商时保存给出提示');
  const providers = await page.evaluate(() => [...document.querySelector('#customModelProvider').options].map(option => option.textContent));
  check(providers.length === 14 && providers[0] === '请选择提供商' && providers.at(-1) === '自定义（填写 Base URL）', '供应商列表含占位、12 个平台与自定义', providers);
  await page.locator('#customModelDialog .menu-select-trigger').click();
  await page.waitForTimeout(300);
  check(await page.locator('#customModelDialog .menu-select-option', { hasText: '自定义' }).isVisible(), '供应商列表完整显示到“自定义”');
  check(await page.locator('#customModelDialog .menu-select-option', { hasText: '请选择提供商' }).isHidden(), '占位项不出现在展开的列表里');
  await shot(page, 'desktop-2b-provider-menu');
  await page.locator('#customModelDialog .menu-select-option', { hasText: '硅基流动' }).click();
  check(await page.locator('#customModelBaseUrlField').isHidden(), '预设平台不显示 Base URL');
  await page.locator('#customModelKey').fill('sk-fixture-never-valid');
  check(await page.locator('#customModelKey').getAttribute('type') === 'password', '密钥默认隐藏');
  await page.locator('#customModelKeyToggle').click();
  check(await page.locator('#customModelKey').getAttribute('type') === 'text', '眼睛按钮可显示密钥');
  await page.locator('#customModelKeyToggle').click();
  await page.locator('#customModelTest').click();
  await page.waitForFunction(() => /可用 3 个模型/.test(document.querySelector('#customModelStatus').textContent));
  check(await page.locator('#customModelOptions option').count() === 3, '测试连接后模型名称可从列表选择');
  check(platform.some(call => call.path === '/v1/models' && call.auth === 'Bearer sk-fixture-never-valid'), '测试连接带着密钥请求 /models');
  await page.locator('#customModelName').fill('Qwen/Qwen3-8B');
  await page.locator('#customModelTest').click();
  await page.waitForFunction(() => /测试通过/.test(document.querySelector('#customModelStatus').textContent));
  check(await page.locator('#customModelStatus.is-ready').count() === 1, '填了模型名称后测试通过');
  await shot(page, 'desktop-3-test-passed', '#customModelDialog');
  await page.locator('#customModelSave').click();
  await page.waitForSelector('#customModelDialog:not([open])', { state: 'attached' });
  check(await page.locator('#publicAiDialog[open]').count() === 0, '保存后两个弹窗都关闭');
  const saved = await storage(page);
  check(saved.list.length === 1 && saved.active === saved.list[0].id && saved.list[0].model === 'Qwen/Qwen3-8B', '保存并启用了新模型', saved);
  check((await page.locator('.mentor-card .online').first().textContent()).includes('个人 AI'), '导师卡片显示“个人 AI”');

  await page.locator('#mentorOpenPageButton').click();
  await page.waitForURL('**/#/ai-tutor');
  await page.locator('#aiTutorInput').fill('汽车以 20 m/s 刹车，减速度 5 m/s²，请完整解答刹车距离。');
  const before = platform.length;
  await page.locator('#aiTutorSendButton').click();
  await page.waitForFunction(() => /回答完成/.test(document.querySelector('#aiTutorStatus')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
  const chat = platform.slice(before).find(call => call.path === '/v1/chat/completions');
  check(chat?.body?.model === 'Qwen/Qwen3-8B' && chat.auth === 'Bearer sk-fixture-never-valid', '问答直连所选平台和模型', chat && { model: chat.body.model });
  check(chat && !('thinking' in chat.body) && !('reasoning_effort' in chat.body), '自定义模型只发通用字段', chat && Object.keys(chat.body));
  check((await page.locator('.ai-message.assistant').last().textContent()).includes('40 m'), '回答正常显示', await page.locator('#aiTutorStatus').textContent());
  await page.locator('#aiTutorBackButton').click().catch(() => {});

  await page.locator('.mentor-mark').first().click();
  await page.waitForSelector('#publicAiDialog[open]');
  check(await page.locator('#publicAiModel').inputValue() === saved.active, '再次打开时选中当前个人模型');
  check((await page.locator('#publicAiDialog .menu-select-value').textContent()) === 'Qwen/Qwen3-8B · 硅基流动', '当前选择显示模型与平台');
  check((await page.locator('#publicAiCustomInfo').textContent()).includes('密钥 sk-fix…alid'), '显示平台与密钥尾号（不显示完整密钥）');
  await shot(page, 'desktop-4-selected-custom', '#publicAiDialog');
  await page.locator('#publicAiCustomEdit').click();
  await page.waitForSelector('#customModelDialog[open]');
  check((await page.locator('#customModelTitle').textContent()) === '编辑模型', '编辑弹窗标题');
  check(await page.locator('#customModelName').inputValue() === 'Qwen/Qwen3-8B' && await page.locator('#customModelKey').inputValue() === '',
    '编辑时带出模型名称，密钥输入框留空');
  check((await page.locator('#customModelKey').getAttribute('placeholder')).includes('留空沿用'), '密钥留空沿用已保存的密钥');
  await pick(page, '#customModelDialog', '自定义');
  check(await page.locator('#customModelBaseUrlField').isVisible(), '自定义平台显示 Base URL');
  await page.locator('#customModelBaseUrl').fill('http://insecure.example/v1');
  await page.locator('#customModelSave').click();
  check((await page.locator('#customModelStatus').textContent()).includes('https://'), '拒绝非 https 地址');
  await page.locator('#customModelBaseUrl').fill('https://blocked.example/v1');
  await page.locator('#customModelSave').click();
  check((await page.locator('#customModelStatus').textContent()).includes('重新填写 API Key'), '换了地址必须重填密钥');
  await page.locator('#customModelKey').fill('sk-fixture-other-never-valid');
  await page.locator('#customModelTest').click();
  await page.waitForFunction(() => /跨域/.test(document.querySelector('#customModelStatus').textContent));
  check(await page.locator('#customModelStatus.is-error').count() === 1, '平台拦截网页调用时提示跨域或网络问题');
  await page.locator('#customModelCancel').click();
  await page.waitForSelector('#customModelDialog:not([open])', { state: 'attached' });
  check(await page.locator('#publicAiDialog[open]').count() === 1, '取消编辑回到模型弹窗');
  check((await storage(page)).list[0].baseUrl === 'https://api.siliconflow.cn/v1', '取消不改动已保存的模型');

  await page.locator('#publicAiCustomDelete').click();
  check((await page.locator('#publicAiCustomDelete').textContent()) === '确认删除', '删除需要再点一次确认');
  await page.locator('#publicAiCustomDelete').click();
  const removed = await storage(page);
  check(removed.list.length === 0 && removed.active === null, '删除后列表与当前模型都清空', removed);
  check(await page.locator('#publicAiModel').inputValue() === 'deepseek-flash' && await page.locator('#publicAiCustomTools').isHidden(), '删除后回到公益 DeepSeek');
  await page.locator('#publicAiApply').click();
  check(await page.locator('.mentor-card .online').first().isHidden(), '回到公益 AI 后不再显示“个人 AI”');
  check(!errors.length, '桌面流程无控制台错误', errors);
  await context.close();
}

// ---------- 旧版个人密钥迁移 ----------
{
  const { context, page, errors } = await fresh({ width: 1366, height: 900, mobile: false }, { legacyKey: 'sk-legacy-fixture-never-valid' });
  await page.locator('.mentor-mark').first().click();
  await page.waitForSelector('#publicAiDialog[open]');
  const migrated = await storage(page);
  check(migrated.legacy === null && migrated.list.length === 1 && migrated.list[0].model === 'deepseek-flash' && migrated.active === migrated.list[0].id,
    '旧 DeepSeek 密钥迁移为当前个人模型，旧键删除', migrated);
  check((await page.locator('#publicAiDialog .menu-select-value').textContent()) === 'DeepSeek V4.1 Flash（个人密钥）', '迁移来的模型与公益 DeepSeek 名称可区分');
  await pick(page, '#publicAiDialog', /^DeepSeek V4\.1 Flash$/);
  await page.locator('#publicAiApply').click();
  const after = await storage(page);
  check(after.active === null && after.list.length === 1, '改选公益模型即停用个人模型，模型仍保留在列表', after);
  await page.reload();
  check((await storage(page)).active === null, '刷新后仍是公益模型');
  check(!errors.length, '迁移流程无控制台错误', errors);
  await context.close();
}

// ---------- 手机端：只保留公益模型 ----------
{
  const { context, page, errors } = await fresh({ width: 390, height: 844, mobile: true });
  await page.evaluate(() => document.querySelector('.mentor-mark').click());
  await page.waitForSelector('#publicAiDialog[open]');
  const options = await nativeOptions(page);
  check(options.length === 3 && options.every(item => !item.group), '手机端下拉只有三个公益模型、不分组', options);
  check((await page.locator('#publicAiTitle').textContent()).startsWith('公益 AI'), '手机端标题仍为“公益 AI”');
  check(await page.locator('#publicAiCancel').isHidden(), '手机端仍只有一个按钮');
  await shot(page, 'mobile-1-public-only');
  check(!errors.length, '手机端无控制台错误', errors);
  await context.close();
}

await browser.close();
server.close();
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exitCode = failures ? 1 : 0;
