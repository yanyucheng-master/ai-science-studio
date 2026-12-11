import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import Scene from '../../web/instant-scene.js';

// 个人模型（添加其他模型）：存储、旧密钥迁移、请求参数、兼容重试、测试连接
const source = (await readFile(new URL('../../web/ai-tutor.js', import.meta.url), 'utf8')).replaceAll('\r\n', '\n');
const checksSource = await readFile(new URL('../../web/tutor-checks.js', import.meta.url), 'utf8');
const figuresSource = await readFile(new URL('../../web/tutor-figures.js', import.meta.url), 'utf8');
const LIST = 'masterLab.customAiModels.v1';
const ACTIVE = 'masterLab.activeAiModel.v1';
const answer = {
  mode: 'steps', summary: '用匀变速公式求刹车距离。', steps: ['末速度为零。', '代入得到 40 m。'],
  formulas: ['s = \\frac{v_{0}^{2}}{2a}'], finalAnswer: '刹车距离为 40 m。', checks: ['量纲是长度。'],
  followUp: '', parameterPatch: null, warnings: []
};

function loadTutor(fetchImpl = () => { throw new Error('Unexpected network request'); }, initial = {}) {
  const store = new Map(Object.entries(initial));
  const node = { addEventListener() {}, before() {} };
  const sandbox = {
    document: { body: { append() {} }, querySelector: () => node, querySelectorAll: () => [], createComment: () => ({}), addEventListener() {} },
    localStorage: {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => { store.set(key, String(value)); },
      removeItem: key => { store.delete(key); }
    },
    AbortController, TextDecoder, TextEncoder, Response, URL, fetch: fetchImpl, setTimeout, clearTimeout,
    location: { hostname: 'ai-science-studio.onrender.com' }, addEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.MasterLabInstantScene = Scene;
  vm.runInNewContext(checksSource, sandbox);
  vm.runInNewContext(figuresSource, sandbox);
  vm.runInNewContext(source.replace(/\n  initializeTutor\(\);/, `
    globalThis.tutorTest = { normalizeBaseUrl, cleanModelEntry, loadModelStore, modelConfig, personalRequestBody,
      personalRequestConfig, probeCustomModel, callPersonalModel, apiRequest, state, MODEL_PROVIDERS };`), sandbox);
  return { ...sandbox.tutorTest, store };
}

const entry = (fields = {}) => ({ id: 'm-test01', provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1',
  model: 'Qwen/Qwen3-8B', apiKey: 'sk-fixture-never-valid', ...fields });
const withModels = (list, active = list[0]?.id) => ({ [LIST]: JSON.stringify(list), [ACTIVE]: active });
const chatReply = (content, extra = {}) => new Response(JSON.stringify({
  choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) }, finish_reason: 'stop' }], ...extra
}), { headers: { 'Content-Type': 'application/json' } });
const errorReply = (status, message) => new Response(JSON.stringify({ error: { message } }), { status, headers: { 'Content-Type': 'application/json' } });

test('custom models: base URLs must be https and lose a pasted /chat/completions suffix', () => {
  const { normalizeBaseUrl } = loadTutor();
  assert.equal(normalizeBaseUrl('https://example.com/v1/'), 'https://example.com/v1');
  assert.equal(normalizeBaseUrl(' https://example.com/v1/chat/completions '), 'https://example.com/v1');
  assert.equal(normalizeBaseUrl('https://example.com'), 'https://example.com');
  for (const bad of ['http://example.com/v1', 'https://user:pw@example.com/v1', 'https://example.com/v1?key=1', 'example.com/v1', 'javascript:alert(1)', '']) {
    assert.equal(normalizeBaseUrl(bad), '', bad);
  }
});

test('custom models: stored entries are revalidated and preset providers keep their own address', () => {
  const { cleanModelEntry } = loadTutor();
  assert.equal(cleanModelEntry(entry({ baseUrl: 'https://evil.example/v1' })).baseUrl, 'https://api.siliconflow.cn/v1');
  assert.equal(cleanModelEntry(entry({ provider: 'custom', baseUrl: 'https://my.example/v1/' })).baseUrl, 'https://my.example/v1');
  for (const bad of [entry({ provider: 'custom', baseUrl: 'http://my.example/v1' }), entry({ apiKey: 'sk has space' }),
    entry({ apiKey: '密钥密钥密钥密钥' }), entry({ model: 'two words' }), entry({ provider: 'unknown' }), entry({ id: 'bad id' }), null, 'x']) {
    assert.equal(cleanModelEntry(bad), null, JSON.stringify(bad));
  }
});

test('custom models: the provider list only names platforms verified for browser calls, plus a custom address', () => {
  const { MODEL_PROVIDERS } = loadTutor();
  const ids = [...MODEL_PROVIDERS.map(item => item.id)];
  assert.deepEqual(ids.slice(0, 2), ['deepseek', 'kimi']);
  assert.equal(ids.at(-1), 'custom');
  for (const blocked of ['zhipu', 'volcengine', 'hunyuan', 'openai']) assert.equal(ids.includes(blocked), false, blocked);
  for (const item of MODEL_PROVIDERS.slice(0, -1)) assert.match(item.baseUrl, /^https:\/\/[^/]+/, item.id);
});

test('custom models: old DeepSeek and Kimi keys migrate once, keep the active model and leave no legacy key behind', () => {
  const deepseek = loadTutor(undefined, { 'masterLab.deepseekApiKey': 'sk-old-deepseek-key' });
  const config = deepseek.personalRequestConfig();
  assert.equal(config.apiKey, 'sk-old-deepseek-key');
  assert.equal(config.model.id, 'deepseek-flash');
  assert.equal(config.model.label, 'DeepSeek V4.1 Flash');
  assert.equal(config.model.known, true);
  assert.equal(deepseek.store.has('masterLab.deepseekApiKey'), false);
  assert.equal(JSON.parse(deepseek.store.get(LIST)).length, 1);
  deepseek.personalRequestConfig();
  assert.equal(JSON.parse(deepseek.store.get(LIST)).length, 1, 'no duplicate on later reads');

  const kimi = loadTutor(undefined, { 'masterLab.deepseekApiKey': 'sk-old-deepseek-key', 'masterLab.kimiApiKey': 'sk-old-kimi-key-01',
    'masterLab.personalAiModel': 'kimi-k3.1-pro' });
  const active = kimi.personalRequestConfig();
  assert.equal(active.model.id, 'kimi-k3.1-pro');
  assert.equal(active.model.profile, 'kimi');
  assert.equal(active.apiKey, 'sk-old-kimi-key-01');
  assert.deepEqual(JSON.parse(kimi.store.get(LIST)).map(item => item.model).sort(), ['deepseek-flash', 'kimi-k3.1-pro']);
  for (const key of ['masterLab.deepseekApiKey', 'masterLab.kimiApiKey', 'masterLab.personalAiModel']) assert.equal(kimi.store.has(key), false, key);

  // Old behaviour: a Kimi model selected without a Kimi key stayed on the public service.
  const keyless = loadTutor(undefined, { 'masterLab.deepseekApiKey': 'sk-old-deepseek-key', 'masterLab.personalAiModel': 'kimi-k3.1-pro-highspeed' });
  assert.equal(keyless.personalRequestConfig().apiKey, '');
  assert.equal(JSON.parse(keyless.store.get(LIST)).length, 1, 'the DeepSeek key is kept as an inactive model');
});

test('custom models: other platforms get only standard fields; DeepSeek and Kimi keep their own parameters', () => {
  const { personalRequestBody, modelConfig } = loadTutor();
  const messages = [{ role: 'user', content: 'hi' }];
  const generic = personalRequestBody(modelConfig(entry()), messages, { thinking: true, maxTokens: 16000 }, true, false);
  assert.deepEqual(Object.keys(generic).sort(), ['max_tokens', 'messages', 'model', 'response_format', 'stream']);
  assert.equal(generic.model, 'Qwen/Qwen3-8B');
  const quick = personalRequestBody(modelConfig(entry()), messages, { maxTokens: 2200 }, false, false);
  assert.equal(quick.temperature, 0.2);
  assert.deepEqual(Object.keys(personalRequestBody(modelConfig(entry()), messages, {}, false, true)).sort(), ['messages', 'model', 'stream']);
  const deepseek = personalRequestBody(modelConfig(entry({ provider: 'deepseek', model: 'deepseek-flash' })), messages, { thinking: true }, true, false);
  assert.equal(deepseek.thinking.type, 'enabled');
  assert.equal(deepseek.reasoning_effort, 'high');
  const kimi = personalRequestBody(modelConfig(entry({ provider: 'kimi', model: 'kimi-k3.1-pro-highspeed' })), messages, { maxTokens: 2200 }, true, false);
  assert.equal(kimi.max_completion_tokens, 8192);
  assert.equal(kimi.reasoning_effort, 'low');
  assert.equal(modelConfig(entry({ provider: 'kimi', model: 'moonshot-v1-8k' })).profile, 'generic');
});

test('custom models: a user-added model answers through its own platform and is labelled as a browser answer', async () => {
  const calls = [];
  const tutor = loadTutor(async (url, options) => {
    calls.push({ url, options });
    return chatReply(answer);
  }, withModels([entry()]));
  const payload = await tutor.apiRequest('/api/v1/tutor/chat', { responseLevel: 'steps', message: '刹车距离多少？', context: {} }, 1000, tutor.personalRequestConfig());
  assert.equal(calls[0].url, 'https://api.siliconflow.cn/v1/chat/completions');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer sk-fixture-never-valid');
  assert.equal(JSON.parse(calls[0].options.body).model, 'Qwen/Qwen3-8B');
  assert.equal(payload.source, 'custom-browser');
  assert.equal(payload.model, 'Qwen/Qwen3-8B');
});

test('custom models: a 400 on optional fields retries once with the minimum and remembers it for the page', async () => {
  const bodies = [];
  let first = true;
  const tutor = loadTutor(async (url, options) => {
    bodies.push(JSON.parse(options.body));
    if (first) { first = false; return errorReply(400, 'response_format is not supported'); }
    return chatReply({ ok: true });
  }, withModels([entry()]));
  const config = tutor.personalRequestConfig();
  assert.equal(JSON.stringify(await tutor.callPersonalModel([{ role: 'user', content: 'hi' }], { personalConfig: config })), '{"ok":true}');
  assert.equal(bodies.length, 2);
  assert.ok(bodies[0].response_format);
  assert.deepEqual(Object.keys(bodies[1]).sort(), ['messages', 'model', 'stream']);
  await tutor.callPersonalModel([{ role: 'user', content: 'hi' }], { personalConfig: config });
  assert.equal(bodies.length, 3);
  assert.deepEqual(Object.keys(bodies[2]).sort(), ['messages', 'model', 'stream'], 'later requests skip the failing attempt');
});

test('custom models: the three original models never change their request after a 400', async () => {
  let calls = 0;
  const tutor = loadTutor(async () => { calls += 1; return errorReply(400, 'bad request'); },
    withModels([entry({ provider: 'deepseek', baseUrl: 'https://api.deepseek.com', model: 'deepseek-flash' })]));
  await assert.rejects(tutor.callPersonalModel([{ role: 'user', content: 'hi' }], { personalConfig: tutor.personalRequestConfig() }),
    error => error.code === 'AI_UNAVAILABLE');
  assert.equal(calls, 1);
});

test('custom models: connection test reports key, model, cross-origin and format problems separately', async () => {
  const draft = { provider: 'siliconflow', baseUrl: 'https://api.siliconflow.cn/v1', apiKey: 'sk-fixture-never-valid', model: 'Qwen/Qwen3-8B' };
  const run = async (fetchImpl, fields = {}) => loadTutor(fetchImpl).probeCustomModel({ ...draft, ...fields }, new AbortController().signal);
  const list = () => new Response(JSON.stringify({ data: [{ id: 'Qwen/Qwen3-8B' }, { id: 'deepseek-ai/DeepSeek-V3' }, { id: 'bad name' }] }));

  const badKey = await run(async () => errorReply(401, 'Token is invalid.'));
  assert.equal(badKey.kind, 'error');
  assert.equal(badKey.field, 'key');
  assert.match(badKey.message, /API Key 无效/);
  assert.match(badKey.message, /Token is invalid/);

  const listed = await run(async () => list(), { model: '' });
  assert.equal(listed.kind, 'ok');
  assert.deepEqual([...listed.models], ['Qwen/Qwen3-8B', 'deepseek-ai/DeepSeek-V3'].sort());

  const passed = await run(async url => (url.endsWith('/models') ? list() : chatReply('{"ok":true}')));
  assert.equal(passed.kind, 'ok');
  assert.match(passed.message, /测试通过/);

  const missing = await run(async url => (url.endsWith('/models') ? list() : errorReply(404, 'Model does not exist.')), { model: 'Qwen/Nope' });
  assert.equal(missing.field, 'model');
  assert.match(missing.message, /404/);
  assert.match(missing.message, /模型列表里没有/);

  const blocked = await run(async () => { throw new TypeError('Failed to fetch'); });
  assert.equal(blocked.kind, 'error');
  assert.match(blocked.message, /跨域/);

  const prose = await run(async url => (url.endsWith('/models') ? list() : chatReply('好的，我明白了。')));
  assert.equal(prose.kind, 'warn');

  let attempts = 0;
  const compat = await run(async url => {
    if (url.endsWith('/models')) return new Response('', { status: 404 });
    attempts += 1;
    return attempts === 1 ? errorReply(400, 'unknown field: response_format') : chatReply('{"ok":true}');
  });
  assert.equal(compat.kind, 'ok');
  assert.match(compat.message, /基础参数/);

  const balance = await run(async url => (url.endsWith('/models') ? list() : errorReply(402, 'Insufficient Balance')));
  assert.match(balance.message, /余额不足/);
});
