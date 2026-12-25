import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMasterLabServer, RateLimiter } from '../src/server.js';
import { GrokClient } from '../src/deepseek-client.js';
import { config, GROK_PUBLIC_MODEL } from '../src/config.js';
import { sanitizeTutorChatRequest } from '../src/protocol.js';

const answer = '{"mode":"explain","summary":"末速度 6 m/s。","steps":["第一步：v = at = 2×3 = 6 m/s。"],"finalAnswer":"6 m/s"}';
const chatRequest = (extra = {}) => ({
  sessionId: 's', message: '求末速度', responseLevel: 'explain',
  history: [{ role: 'user', content: '上一题' }, { role: 'assistant', content: '上一题的答案' }],
  context: { mode: 'question', subject: '物理', originalQuestion: '小车从静止以 2 m/s² 匀加速 3 s，求末速度' },
  ...extra
});
const tomorrow = () => Date.now() + 86400000;
const grokClient = (calls, extra = {}) => new GrokClient({
  apiKey: 'test-only', endsAt: tomorrow(),
  fetchImpl: async (url, options) => {
    calls.push({ url, body: JSON.parse(options.body), auth: options.headers.Authorization });
    return { ok: true, status: 200, async json() {
      return { model: GROK_PUBLIC_MODEL.id, choices: [{ finish_reason: 'stop', message: { content: answer } }] };
    } };
  },
  ...extra
});

async function withServer(options, run) {
  const server = createMasterLabServer({ deepSeekClient: { configured: false }, allowedOrigins: [], ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

const postChat = (baseUrl, body) => fetch(`${baseUrl}/api/v1/tutor/chat`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});

test('public Grok: Grok 4.7 with medium thinking, history as reference data, no parameter xAI rejects', async () => {
  const calls = [];
  await grokClient(calls).chat(sanitizeTutorChatRequest(chatRequest()));
  const [call] = calls;
  assert.equal(call.url, 'https://api.x.ai/v1/chat/completions');
  assert.equal(call.auth, 'Bearer test-only');
  assert.equal(call.body.model, 'grok-4.7');
  assert.equal(call.body.reasoning_effort, 'medium');
  assert.deepEqual(call.body.response_format, { type: 'json_object' });
  assert.deepEqual(call.body.messages.map((item) => item.role), ['system', 'user']);
  for (const name of ['stop', 'presence_penalty', 'frequency_penalty', 'thinking']) assert.equal(name in call.body, false, name);
});

test('public Grok: closed without a key, with an invalid end time, or after it; open-ended when none is set', () => {
  assert.equal(grokClient([], { apiKey: '' }).configured, false);
  assert.equal(grokClient([], { endsAt: NaN }).configured, false);
  assert.equal(grokClient([], { endsAt: Date.now() - 1 }).configured, false);
  assert.equal(grokClient([]).configured, true);
  assert.equal(config.publicGrokEndsAt, Infinity);
  assert.equal(config.publicGrokDailyLimit, 35);
});

test('gateway: /health reports Grok only while the offer is open', async () => {
  await withServer({ grokClient: grokClient([]) }, async (baseUrl) => {
    const health = await (await fetch(`${baseUrl}/health`)).json();
    assert.equal(health.publicGrokModel, 'grok-4.7');
  });
  await withServer({ grokClient: grokClient([], { endsAt: NaN }) }, async (baseUrl) => {
    const health = await (await fetch(`${baseUrl}/health`)).json();
    assert.equal(health.publicGrokModel, null);
  });
});

test('gateway: Grok answers are labelled and the site-wide limit stops further paid calls', async () => {
  const calls = [];
  await withServer({ grokClient: grokClient(calls), grokRateLimiter: new RateLimiter(2, 86400000) }, async (baseUrl) => {
    for (let index = 0; index < 2; index += 1) {
      const response = await postChat(baseUrl, chatRequest({ publicModel: 'grok-4.7' }));
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.source, 'grok');
      assert.equal(body.model, 'grok-4.7');
    }
    const limited = await postChat(baseUrl, chatRequest({ publicModel: 'grok-4.7' }));
    assert.equal(limited.status, 429);
    assert.equal((await limited.json()).error, 'PUBLIC_GROK_LIMIT');
    assert.equal(calls.length, 2);
  });
});

test('gateway: a closed offer or exhausted credit returns an error for the browser to retry with DeepSeek', async () => {
  await withServer({ grokClient: { configured: false } }, async (baseUrl) => {
    const response = await postChat(baseUrl, chatRequest({ publicModel: 'grok-4.7' }));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, 'PUBLIC_GROK_UNAVAILABLE');
  });
  for (const upstream of [402, 403, 429]) {
    let calls = 0;
    const failing = grokClient([], { fetchImpl: async () => { calls += 1; return { ok: false, status: upstream }; } });
    await withServer({ grokClient: failing }, async (baseUrl) => {
      const response = await postChat(baseUrl, chatRequest({ publicModel: 'grok-4.7' }));
      assert.ok(response.status >= 400);
      assert.notEqual((await response.json()).source, 'local_fallback');
      assert.equal(calls, 1);
    });
  }
});
