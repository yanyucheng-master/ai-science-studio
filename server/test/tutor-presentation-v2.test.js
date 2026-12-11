import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import Scene from '../../web/instant-scene.js';
import { sanitizeTutorChatRequest, validateTutorChatResponse } from '../src/protocol.js';
import { DeepSeekClient, CHAT_SYSTEM_PROMPT_V2 } from '../src/deepseek-client.js';

const read = name => readFile(new URL(`../../web/${name}`, import.meta.url), 'utf8').then(text => text.replaceAll('\r\n', '\n'));
const [tutorSource, checksSource, figuresSource, diagramSource] = await Promise.all([read('ai-tutor.js'), read('tutor-checks.js'), read('tutor-figures.js'), read('tutor-diagram.js')]);

function loadTutor(fetchImpl = () => { throw new Error('Unexpected network request'); }) {
  const node = { addEventListener() {}, before() {} };
  const sandbox = {
    document: { body: { append() {} }, querySelector: () => node, querySelectorAll: () => [], createComment: () => ({}), addEventListener() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    AbortController, TextDecoder, TextEncoder, Response, fetch: fetchImpl, setTimeout, clearTimeout,
    location: { hostname: 'localhost' }, addEventListener() {}, MasterLabInstantScene: Scene
  };
  sandbox.window = sandbox;
  vm.runInNewContext(checksSource, sandbox);
  vm.runInNewContext(figuresSource, sandbox);
  vm.runInNewContext(diagramSource, sandbox);
  vm.runInNewContext(tutorSource.replace(/\n  initializeTutor\(\);/, `
    globalThis.tutorTest = { softValidateChat, getAnswerPresentation, answerPlainText, gatewayChatRequest,
      chatSystemPrompt, splitStep, stepHeading, structuredToHistoryText, savedSession, apiRequest };`), sandbox);
  return sandbox.tutorTest;
}

const eigenFigure = { kind: 'space', step: 3, title: '三个向量在三维空间中两两正交（投影示意）', note: '前两个向量的第二个分量都是 0。',
  axes: ['x₁', 'x₃', 'x₂'], points: [['O', 0, 0, 0], ['', 1, 1, 0], ['', 1, -1, 0], ['', 0, 0, 1]],
  arrows: [['O', 1, 'ξ₁'], ['O', 2, 'ξ₂'], ['O', 3, 'ξ₃ = (0,1,0)^T']] };
const eigenTable = { step: 4, headers: ['特征值', '特征向量', '长度'],
  rows: [['\\(1\\)', '\\((1,0,1)^{T}\\)', '\\(\\sqrt{2}\\)'], ['\\(-1\\)', '\\((1,0,-1)^{T}\\)', '\\(\\sqrt{2}\\)'], ['\\(0\\)', '\\((0,1,0)^{T}\\)', '\\(1\\)']] };
const eigenAnswer = {
  mode: 'steps', summary: '对称矩阵的特征向量天然正交。',
  steps: ['第一步：求特征值\n由 \\(|\\lambda E-A|=0\\) 得 \\(\\lambda(\\lambda^{2}-1)=0\\)。',
    '第二步：求特征向量\n分别解 \\((\\lambda E-A)x=0\\)。',
    '第三步：看它们的位置关系\n前两个向量的第二个分量都是 0。',
    '第四步：回到你熟悉的流程\n因为它们已经两两正交，所以**不需要施密特正交化，直接单位化即可**。'],
  formulas: [], finalAnswer: '因为它们已经两两正交，所以**不需要施密特正交化，直接单位化即可**。', checks: ['已代回'],
  figures: [eigenFigure], tables: [eigenTable], suggestedQuestions: ['为什么实对称矩阵不同特征值的特征向量正交？', '如果有重根还需要施密特正交化吗？', '第三个问题'],
  warnings: []
};
const request = (extra = {}) => ({ sessionId: 's', message: '求正交矩阵 Q', responseLevel: 'steps', history: [],
  context: { mode: 'question', originalQuestion: '求正交矩阵 Q，使 QᵀAQ 为对角矩阵' }, ...extra });

test('v2 protocol: only pages that ask for it receive figures and tables; other clients keep the earlier reply', () => {
  const plain = sanitizeTutorChatRequest(request());
  assert.equal(Object.hasOwn(plain, 'presentation'), false, 'the earlier request object is unchanged');
  assert.equal(sanitizeTutorChatRequest(request({ presentation: 'v3' })).presentation, undefined);
  const v2 = sanitizeTutorChatRequest(request({ presentation: 'v2' }));
  assert.equal(v2.presentation, 'v2');
  const earlier = validateTutorChatResponse(eigenAnswer, plain);
  assert.equal(earlier.schemaVersion, '1.0');
  assert.equal(earlier.figures, undefined);
  assert.equal(earlier.tables, undefined);
  const current = validateTutorChatResponse(eigenAnswer, v2);
  assert.equal(current.schemaVersion, '2.0');
  assert.equal(current.figures[0].kind, 'space');
  assert.equal(current.tables[0].rows.length, 3);
  const hint = validateTutorChatResponse({ ...eigenAnswer, mode: 'hint' }, { ...v2, responseLevel: 'hint' });
  assert.equal(hint.figures, undefined, 'hints stay without figures');
  const refusal = validateTutorChatResponse({ mode: 'refusal', summary: '我可以帮你解答理科学习问题。', figures: [eigenFigure] }, v2);
  assert.equal(refusal.figures, undefined);
});

test('v2 client: the gateway prompt follows the request flag', async () => {
  const systems = [];
  const client = new DeepSeekClient({ apiKey: 'test-only', timeoutMs: 1000, fetchImpl: async (_url, options) => {
    const body = JSON.parse(options.body);
    systems.push(body.messages[0].content);
    // The gateway client accepts only a completed answer from the requested model.
    return { ok: true, status: 200, async json() { return { model: body.model, choices: [{ finish_reason: 'stop', message: { content: '{"mode":"explain","summary":"好","steps":[]}' } }] }; } };
  } });
  await client.chat(sanitizeTutorChatRequest(request()));
  await client.chat(sanitizeTutorChatRequest(request({ presentation: 'v2' })));
  assert.match(systems[0], /中学数理化生/);
  assert.doesNotMatch(systems[0], /【图示】/);
  assert.equal(systems[1], CHAT_SYSTEM_PROMPT_V2);
  assert.match(systems[1], /不论小学、初中、高中、大学还是竞赛/);
  assert.match(systems[1], /拿不准时按学习问题作答/);
  assert.doesNotMatch(systems[1], /只回答中学/);
});

test('v2 page: answers keep figures, tables and a short lead; personal keys use the same contract', () => {
  const tutor = loadTutor();
  const prompt = tutor.chatSystemPrompt();
  assert.match(prompt, /【回答范围】/);
  assert.match(prompt, /【解题式呈现】/);
  assert.match(prompt, /【图示】/);
  assert.doesNotMatch(prompt, /中学数理化生/);
  const reply = tutor.softValidateChat({ ...eigenAnswer, schemaVersion: '2.0' }, 'steps', request());
  assert.equal(reply.figures.length, 1);
  assert.equal(reply.tables.length, 1);
  assert.equal(reply.summary, '对称矩阵的特征向量天然正交。');
  const display = tutor.getAnswerPresentation(reply, { responseLevel: 'steps' });
  assert.equal(display.layout, 'steps');
  assert.equal(display.lead, '对称矩阵的特征向量天然正交。');
  assert.equal(display.result, '', 'the conclusion already closes the last step');
  assert.equal(display.figures[0].step, 3);
  assert.equal(display.tables[0].step, 4);
  assert.deepEqual({ ...tutor.splitStep(eigenAnswer.steps[3]) }, { title: '回到你熟悉的流程', body: '因为它们已经两两正交，所以**不需要施密特正交化，直接单位化即可**。' });
  assert.equal(tutor.stepHeading(3, '回到你熟悉的流程'), '第四步：回到你熟悉的流程');
  const earlier = tutor.softValidateChat({ ...eigenAnswer }, 'steps', request());
  assert.equal(earlier.summary, '', 'an earlier gateway reply does not gain an opening line');
  const hint = tutor.softValidateChat({ ...eigenAnswer, mode: 'hint', schemaVersion: '2.0' }, 'hint', request({ responseLevel: 'hint' }));
  assert.equal(hint.figures, undefined);
  assert.equal(hint.tables, undefined);
});

test('v2 page: copies and history describe tables and figures as text', () => {
  const tutor = loadTutor();
  const reply = tutor.softValidateChat({ ...eigenAnswer, schemaVersion: '2.0' }, 'steps', request());
  const copied = tutor.answerPlainText(reply, { responseLevel: 'steps' });
  assert.match(copied, /^第一步：求特征值$/m);
  assert.match(copied, /^\| 特征值 \| 特征向量 \| 长度 \|$/m);
  assert.match(copied, /\[图：三个向量在三维空间中两两正交/);
  const history = tutor.structuredToHistoryText(reply, { responseLevel: 'steps' });
  assert.match(history, /表：/);
  assert.match(history, /\[图：/);
  const saved = tutor.savedSession({ id: 'v2-session', messages: [{ role: 'assistant', level: 'steps', question: '求 Q', payload: reply, id: 'm-v2' }] });
  const restored = saved.messages[0].payload;
  assert.equal(restored.schemaVersion, '2.0');
  assert.equal(restored.figures[0].title, eigenFigure.title);
  assert.equal(restored.tables[0].headers[1], '特征向量');
});

test('v2 page: gateway requests carry the presentation flag and wider scope rules within the size limit', () => {
  const tutor = loadTutor();
  for (const responseLevel of ['hint', 'explain', 'steps', 'check', 'variant']) {
    const body = tutor.gatewayChatRequest({ message: '题'.repeat(1100), responseLevel, history: [], context: {} });
    assert.equal(body.presentation, 'v2');
    assert.match(body.message, /不限学段/);
    assert.ok(body.message.length <= 2000, `${responseLevel} keeps room for an 1100-character question`);
  }
});

test('v2 page: an earlier gateway reply still renders; its diagram becomes an inline figure', async () => {
  const legacy = { mode: 'steps', summary: '', steps: ['列式：v=6-2t。', '结论：3 s 时换向。'], formulas: [], finalAnswer: '3 s 时换向。',
    diagram: { kind: 'plot', title: '速度随时间的变化', xLabel: 't (s)', yLabel: 'v (m/s)', marks: [], series: [{ label: '速度 v', points: [[0, 6], [8, -10]] }] } };
  const tutor = loadTutor(async () => new Response(JSON.stringify({ ...legacy, schemaVersion: '1.0' })));
  const reply = await tutor.apiRequest('/api/v1/tutor/chat', { sessionId: 's', message: '求换向时刻', responseLevel: 'steps', history: [],
    context: { mode: 'question', originalQuestion: '求换向时刻' } }, 1000, { model: { id: 'deepseek-flash' }, apiKey: '' });
  const display = tutor.getAnswerPresentation(reply, { responseLevel: 'steps' });
  assert.equal(display.figures.length, 1);
  assert.equal(display.figures[0].kind, 'plot');
  assert.equal(display.lead, '');
  assert.equal(tutor.splitStep(display.steps[0]).title, '列式');
});
