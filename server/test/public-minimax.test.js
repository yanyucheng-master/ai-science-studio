import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createMasterLabServer } from '../src/server.js';
import { KimiClient, MiniMaxClient } from '../src/deepseek-client.js';
import { KIMI_PUBLIC_MODEL, MINIMAX_PUBLIC_MODEL } from '../src/config.js';
import { sanitizeTutorChatRequest } from '../src/protocol.js';

const answer = '{"mode":"explain","summary":"末速度 6 m/s。","steps":["第一步：v = at = 2×3 = 6 m/s。"],"finalAnswer":"6 m/s"}';
const chatRequest = (extra = {}) => ({
  sessionId: 's', message: '求末速度', responseLevel: 'explain',
  history: [{ role: 'user', content: '上一题' }, { role: 'assistant', content: '上一题的答案' }],
  context: { mode: 'question', subject: '物理', originalQuestion: '小车从静止以 2 m/s² 匀加速 3 s，求末速度' },
  ...extra
});

function recordingFetch(calls, model = MINIMAX_PUBLIC_MODEL.id) {
  return async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body, auth: options.headers.Authorization });
    return { ok: true, status: 200, async json() {
      return { model, choices: [{ finish_reason: 'stop', message: { content: answer, reasoning_content: '思考' } }] };
    } };
  };
}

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

test('public MiniMax: MiniMax M4 with medium thinking on the mainland host, history as reference data', async () => {
  const calls = [];
  const client = new MiniMaxClient({ apiKey: 'test-only', fetchImpl: recordingFetch(calls) });
  assert.equal(client.configured, true);
  const result = await client.chat(sanitizeTutorChatRequest(chatRequest()));
  assert.equal(result.summary, '末速度 6 m/s。');
  const [call] = calls;
  assert.equal(call.url, 'https://api.minimaxi.com/v1/chat/completions');
  assert.equal(call.auth, 'Bearer test-only');
  assert.equal(call.body.model, 'MiniMax-M4');
  assert.equal(call.body.reasoning_effort, 'medium');
  assert.deepEqual(call.body.response_format, { type: 'json_object' });
  // Earlier turns are passed inside the request, not replayed as assistant messages.
  assert.deepEqual(call.body.messages.map((item) => item.role), ['system', 'user']);
  assert.match(call.body.messages[1].content, /conversationHistory/);
});

test('public MiniMax: not offered without a key or after its end time; any other model name is refused', async () => {
  assert.equal(new MiniMaxClient({ apiKey: '' }).configured, false);
  assert.equal(new MiniMaxClient({ apiKey: 'test-only', endsAt: Date.now() - 1 }).configured, false);
  assert.equal(new MiniMaxClient({ apiKey: 'test-only', endsAt: Date.now() + 60000 }).configured, true);
  const calls = [];
  const client = new MiniMaxClient({ apiKey: 'test-only', fetchImpl: recordingFetch(calls, 'MiniMax-M3') });
  await assert.rejects(client.chat(sanitizeTutorChatRequest(chatRequest())), { code: 'AI_MODEL_MISMATCH' });
  assert.equal(calls.length, 1);
});

test('public Kimi: Kimi K3.1 uses high, its middle thinking level', async () => {
  assert.equal(KIMI_PUBLIC_MODEL.reasoningEffort, 'high');
  const calls = [];
  const client = new KimiClient({ apiKey: 'test-only', fetchImpl: recordingFetch(calls, KIMI_PUBLIC_MODEL.id) });
  await client.chat(sanitizeTutorChatRequest(chatRequest()));
  assert.equal(calls[0].body.reasoning_effort, 'high');
  assert.equal(calls[0].body.model, KIMI_PUBLIC_MODEL.id);
});

test('gateway: /health reports MiniMax only when it is configured', async () => {
  for (const [configured, expected] of [[true, 'MiniMax-M4'], [false, null]]) {
    await withServer({ minimaxClient: { configured } }, async (baseUrl) => {
      const health = await (await fetch(`${baseUrl}/health`)).json();
      assert.equal(health.publicMinimaxModel, expected);
    });
  }
});

test('gateway: publicModel MiniMax-M4 is answered by MiniMax and labelled as such', async () => {
  const calls = [];
  const minimaxClient = new MiniMaxClient({ apiKey: 'test-only', fetchImpl: recordingFetch(calls) });
  await withServer({ minimaxClient }, async (baseUrl) => {
    const response = await postChat(baseUrl, chatRequest({ publicModel: 'MiniMax-M4' }));
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.source, 'minimax');
    assert.equal(body.model, 'MiniMax-M4');
    assert.equal(calls.length, 1);
  });
});

test('gateway: an unconfigured or failing MiniMax returns an error for the browser to retry with DeepSeek', async () => {
  await withServer({ minimaxClient: { configured: false } }, async (baseUrl) => {
    const response = await postChat(baseUrl, chatRequest({ publicModel: 'MiniMax-M4' }));
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, 'PUBLIC_MINIMAX_UNAVAILABLE');
  });
  const failing = new MiniMaxClient({ apiKey: 'test-only', fetchImpl: async () => ({ ok: false, status: 401 }) });
  // An experiment question that has a local fallback still gets no fallback on the MiniMax route.
  const experiment = chatRequest({
    publicModel: 'MiniMax-M4', message: '给我一点提示', responseLevel: 'hint', history: [],
    context: { mode: 'experiment', subject: '物理', templateId: 'brake', parameters: { initialSpeed: 20, deceleration: 5 }, formula: 's = v₀²/(2a)' }
  });
  await withServer({ minimaxClient: failing }, async (baseUrl) => {
    const response = await postChat(baseUrl, experiment);
    assert.notEqual(response.status, 200);
    assert.notEqual((await response.json()).source, 'local_fallback');
  });
});

test('gateway: unknown public model names are still refused', async () => {
  await withServer({ minimaxClient: { configured: true } }, async (baseUrl) => {
    const response = await postChat(baseUrl, chatRequest({ publicModel: 'minimax-m4' }));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'INVALID_PUBLIC_MODEL');
  });
});
