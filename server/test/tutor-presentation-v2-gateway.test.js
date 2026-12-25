import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeTutorChatRequest, validateTutorChatResponse } from '../src/protocol.js';
import { DeepSeekClient, GrokClient, KimiClient, MiniMaxClient, CHAT_SYSTEM_PROMPT_V2 } from '../src/deepseek-client.js';

const figure = { kind: 'space', step: 3, title: '三个向量两两正交', axes: ['x₁', 'x₃', 'x₂'],
  points: [['O', 0, 0, 0], ['', 1, 1, 0], ['', 1, -1, 0], ['', 0, 0, 1]], arrows: [['O', 1, 'ξ₁'], ['O', 2, 'ξ₂'], ['O', 3, 'ξ₃']] };
const table = { step: 4, headers: ['特征值', '特征向量'], rows: [['\\(1\\)', '\\((1,0,1)^{T}\\)'], ['\\(0\\)', '\\((0,1,0)^{T}\\)']] };
const reply = { mode: 'steps', summary: '对称矩阵的特征向量天然正交。',
  steps: ['第一步：求特征值\n\\(\\lambda(\\lambda^{2}-1)=0\\)。', '第二步：结论\n**直接单位化即可**。'],
  formulas: [], finalAnswer: '**直接单位化即可**。', checks: ['已代回'], figures: [figure], tables: [table], warnings: [] };
const request = (extra = {}) => ({ sessionId: 's', message: '求正交矩阵', responseLevel: 'steps', history: [],
  context: { mode: 'question', originalQuestion: '求正交矩阵 Q，使 QᵀAQ 为对角矩阵' }, ...extra });

test('gateway v2: requests without the flag keep the earlier request and reply exactly', () => {
  const earlier = sanitizeTutorChatRequest(request());
  assert.equal(Object.hasOwn(earlier, 'presentation'), false);
  const result = validateTutorChatResponse(reply, earlier);
  assert.equal(result.schemaVersion, '1.0');
  assert.equal(Object.hasOwn(result, 'figures'), false);
  assert.equal(Object.hasOwn(result, 'tables'), false);
  assert.equal(sanitizeTutorChatRequest(request({ presentation: 'yes' })).presentation, undefined);
});

test('gateway v2: flagged requests receive validated figures and tables, never for hints or refusals', () => {
  const v2 = sanitizeTutorChatRequest(request({ presentation: 'v2' }));
  const result = validateTutorChatResponse({ ...reply, figures: [figure, { kind: 'svg', title: '自由图', svg: '<svg/>' }] }, v2);
  assert.equal(result.schemaVersion, '2.0');
  assert.equal(result.figures.length, 1);
  assert.equal(result.tables[0].rows.length, 2);
  assert.equal(validateTutorChatResponse({ ...reply, mode: 'hint' }, { ...v2, responseLevel: 'hint' }).figures, undefined);
  assert.equal(validateTutorChatResponse({ mode: 'refusal', summary: '我可以帮你解答理科学习问题。', figures: [figure] }, v2).figures, undefined);
});

for (const [name, Client] of [['DeepSeek', DeepSeekClient], ['Kimi', KimiClient], ['MiniMax', MiniMaxClient], ['Grok', GrokClient]]) {
  test(`gateway v2: ${name} uses the v2 prompt only for flagged requests`, async () => {
    const systems = [];
    const client = new Client({ apiKey: 'test-only', endsAt: Infinity, timeoutMs: 1000, fetchImpl: async (_url, options) => {
      const body = JSON.parse(options.body);
      systems.push(body.messages[0].content);
      return { ok: true, status: 200, async json() {
        return { model: body.model, choices: [{ finish_reason: 'stop', message: { content: '{"mode":"explain","summary":"好","steps":[]}' } }] };
      } };
    } });
    await client.chat(sanitizeTutorChatRequest(request()));
    await client.chat(sanitizeTutorChatRequest(request({ presentation: 'v2' })));
    assert.match(systems[0], /只回答中学数学、物理、化学、生物学习问题/);
    assert.equal(systems[1], CHAT_SYSTEM_PROMPT_V2);
  });
}

test('gateway v2: the prompt answers science at any level and refuses only clearly unrelated requests', () => {
  assert.match(CHAT_SYSTEM_PROMPT_V2, /不论小学、初中、高中、大学还是竞赛/);
  assert.match(CHAT_SYSTEM_PROMPT_V2, /拿不准时按学习问题作答/);
  assert.doesNotMatch(CHAT_SYSTEM_PROMPT_V2, /只回答中学/);
  assert.match(CHAT_SYSTEM_PROMPT_V2, /第N步：这一步做什么/);
  assert.match(CHAT_SYSTEM_PROMPT_V2, /requestedGoals/);
  assert.match(CHAT_SYSTEM_PROMPT_V2, /explicitConstraints/);
});
