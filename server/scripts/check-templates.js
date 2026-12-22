// 通用模板检查：按 docs/template-contributing.md 的规范逐项核对页面里登记的全部通用模板。
// 不需要浏览器：在 Node 的 vm 里按 index.html 的顺序加载模板文件，几秒跑完。
// 用法（在 server 目录下）：
//   npm run check:templates                       检查全部模板
//   npm run check:templates -- --template <编号>  只显示这个模板的结果（交叉检查仍对照全部模板）
//   npm run check:templates -- --json             输出机器可读的结果
//   npm run check:templates -- --browser          另在真实页面里路由一遍（需要 Playwright，同 check:plans）：
//                                                 页面在模板之前还有条件预检（如缺 g 时先问 g），vm 里接得住不等于页面上接得住
// 有“错误”时以非零退出；“警告”不影响退出码。每条结果前的编号（如 C2）对应规范里的检查项。
// 本脚本只读文件，不改代码、不联网。
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  repoRoot, loadTemplateRegistry, loadQuestionNormalizer, templateFilesOnDisk, readBank, accepts, templateLevels, textbookProblems,
  DEDICATED, DEDICATED_KINDS, SUBJECTS, LEVELS, BLOCKS
} from './helpers/template-registry.js';

// 1.4（2026-12-15）定规范时已有模板的历史缺口：只给警告，不算错误。
// 名单只减不增：补齐以后删掉对应编号（检查会提示“可以删”）；新模板一律不进名单。
// 1.4 定规范时已有的 31 个通用模板（之后新加的模板不在这里，按新模板的要求检查）
export const EXISTING_AT_1_4 = Object.freeze(['parallelCircuit', 'planeMirror', 'lever', 'lens', 'buoyancy', 'friction', 'lampPower',
  'seriesCircuit', 'heatBalance', 'liquidPressure', 'efficiency', 'sound', 'quadratic', 'linearSystem', 'pythagoras', 'unitCircle',
  'caco3Hcl', 'naclSolution', 'hclNaohNeutralization', 'kno3Cooling', 'mendel', 'photosynthesis', 'microscope', 'population',
  'geneticsFamily', 'geneticsXR', 'geneticsAuto', 'geneticsXD', 'geneticsPeas', 'geneticsCombined', 'leafDisks']);
export const EXEMPT = Object.freeze({
  // 人教版出处：做各科覆盖表时补齐（物理 12 个已在 2026-12-21 补齐，见 docs/textbook-coverage-physics.md），补齐后对全部模板改为必填
  textbook: ['quadratic', 'linearSystem', 'pythagoras', 'unitCircle', 'caco3Hcl', 'naclSolution', 'hclNaohNeutralization', 'kno3Cooling',
    'mendel', 'photosynthesis', 'microscope', 'population', 'geneticsFamily', 'geneticsXR', 'geneticsAuto', 'geneticsXD', 'geneticsPeas',
    'geneticsCombined', 'leafDisks'],
  // 评测集里“走本地”的题少于 2 道
  bankLocal: ['geneticsFamily', 'geneticsPeas'],
  // 评测集里靠近本模板的边界题少于 2 道
  bankBoundary: ['lever', 'buoyancy', 'liquidPressure', 'efficiency', 'lampPower', 'seriesCircuit', 'lens', 'heatBalance', 'sound',
    'geneticsFamily', 'geneticsXR', 'geneticsAuto', 'geneticsXD', 'geneticsPeas', 'geneticsCombined']
});
// 设计如此、不是缺口：遗传 6 个模板由遗传面板进入，由 biology-genetics-questions.js 自己的规划接题（不靠 keywords），
// 不在预设菜单里，共用一个“遗传”图标。关键词（K1）、菜单（M1）、图标（W1）三项不查。
const OWN_ENTRY_BY_DESIGN = new Set(['geneticsFamily', 'geneticsXR', 'geneticsAuto', 'geneticsXD', 'geneticsPeas', 'geneticsCombined']);

const MIN_LOCAL = 2;
const MIN_BOUNDARY = 2;
const MODEL_FIELDS = ['metrics', 'metricUnit', 'facts', 'formula', 'formulaDetail', 'conclusion', 'readout', 'badge'];
const CONTENT_TEXT_FIELDS = ['title', 'description', 'steps', 'mentor', 'hint', 'challenge', 'recognitionText', 'formulaHtml', 'sceneTip', 'facts', 'resultTitle', 'resultDescription', 'visualHtml'];
const BAD_TEXT = /\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]/;
const near = (a, b) => Math.abs(Number(a) - Number(b)) <= 1e-9 * Math.max(1, Math.abs(Number(a)), Math.abs(Number(b)));
const short = (text, length = 48) => { const value = String(text ?? '').replace(/\s+/g, ' '); return value.length > length ? `${value.slice(0, length)}…` : value; };
const isRegExp = value => Object.prototype.toString.call(value) === '[object RegExp]';
const isFn = value => typeof value === 'function';
const nonEmpty = value => typeof value === 'string' && value.trim().length > 0;

export function checkTemplates({ root = repoRoot, focus = null } = {}) {
  // focus：只逐项检查这些模板（全局检查照做，交叉检查只看涉及它们的组合），给 --template 和单元测试提速
  const inFocus = t => !focus || focus.has(t.id);
  const results = new Map();
  const global = { errors: [], warnings: [] };
  const entry = id => {
    if (!results.has(id)) results.set(id, { id, errors: [], warnings: [], notes: [] });
    return results.get(id);
  };
  const error = (id, rule, message) => (id ? entry(id).errors : global.errors).push({ rule, message });
  const warn = (id, rule, message) => (id ? entry(id).warnings : global.warnings).push({ rule, message });
  const note = (id, rule, message) => entry(id).notes.push({ rule, message });

  const loaded = loadTemplateRegistry(root);
  const { registry, owner, scripts, firstApp, html, sandbox } = loaded;
  const templates = Object.values(registry);
  for (const template of templates) entry(template.id);
  const bank = readBank(root);

  // ---------- L 加载与登记 ----------
  const indexed = new Map(scripts.map((script, index) => [script.file, { ...script, index }]));
  for (const file of templateFilesOnDisk(root)) {
    const script = indexed.get(file);
    if (!script) error(null, 'L1', `${file} 用到了模板工具包，但没有在 web/index.html 里加载。`);
    else if (script.index >= firstApp) error(null, 'L1', `${file} 要在 index.html 里排在 ${scripts[firstApp].file} 之前加载（现在排在它后面）。`);
    else if (!script.version) error(null, 'L1', `${file} 在 index.html 里的 <script> 要带 ?v= 版本号，改动后更新它，线上才不会用旧缓存。`);
  }
  for (const failure of loaded.loadFailures) {
    if (failure.templateFile) error(null, 'L2', `${failure.file} 在 vm 里加载出错：${failure.message}`);
  }
  for (const item of loaded.consoleErrors) error(null, 'L2', `${item.file} 加载时报错：${item.message}`);
  for (const [id, list] of Object.entries(EXEMPT)) {
    for (const exempt of list) if (!registry[exempt]) error(null, 'L3', `豁免名单 ${id} 里的 ${exempt} 不是已登记的模板。`);
  }
  for (const id of EXISTING_AT_1_4) if (!registry[id]) error(null, 'L3', `1.4 时已有的模板 ${id} 没有登记（被删或改名要同步改 EXISTING_AT_1_4 和豁免名单）。`);

  // ---------- S 结构 ----------
  for (const t of templates) {
    if (!inFocus(t)) continue;
    const id = t.id;
    const file = owner[id] || '';
    if (file) note(id, 'S0', `文件 ${file}`);
    if (!/^[a-z][A-Za-z0-9]*$/.test(id)) error(id, 'S1', `编号要用小驼峰英文（如 jouleHeating），现在是“${id}”。`);
    if (DEDICATED[id]) error(id, 'S1', `编号 ${id} 与专用实验重名。`);
    if (!SUBJECTS.includes(t.subject)) error(id, 'S2', `subject 要是 ${SUBJECTS.join('、')} 之一，现在是“${t.subject}”。`);
    if (!LEVELS.includes(t.level)) error(id, 'S2', `level 要是 junior、senior、both 之一，现在是“${t.level}”。`);
    for (const key of ['menuTitle', 'menuMeta', 'stage', 'block', 'title']) if (!nonEmpty(t[key])) error(id, 'S3', `缺少 ${key}（非空文字）。`);
    if (nonEmpty(t.block) && BLOCKS[t.subject] && !BLOCKS[t.subject].includes(t.block)) {
      warn(id, 'S3', `板块“${t.block}”是${t.subject}的新板块（已有：${BLOCKS[t.subject].join('、')}），要维护方确认，并加进 list-templates.js 的排序和 template-registry.js 的 BLOCKS。`);
    }
    if (!isRegExp(t.keywords)) error(id, 'S4', 'keywords 要是正则表达式。');
    const strict = t.strict || {};
    if (!t.strict) error(id, 'S4', '缺少 strict（严格解析规则）。');
    else {
      const intent = strict.intent || {};
      if (!Array.isArray(intent.require) || !intent.require.length || !intent.require.every(isRegExp)) error(id, 'S4', 'strict.intent.require 要是非空的正则数组（题目必须出现的词）。');
      if (intent.forbid !== undefined && (!Array.isArray(intent.forbid) || !intent.forbid.every(isRegExp))) error(id, 'S4', 'strict.intent.forbid 要是正则数组（出现就不接的词）。');
      if (!isFn(strict.values)) error(id, 'S4', 'strict.values 要是函数（从题目里取出两个参数）。');
      if (!isFn(strict.used)) error(id, 'S4', 'strict.used 要是函数（列出本模板用掉的题目数值）。');
      const asks = strict.asks;
      if (!isFn(asks) && !(asks && isRegExp(asks.supported) && (asks.unsupported === undefined || isRegExp(asks.unsupported)))) {
        error(id, 'S4', 'strict.asks 要是 { supported: 正则, unsupported: 正则 } 或函数（本模板能回答 / 不能回答的问法）。');
      }
    }
    const params = Array.isArray(t.params) ? t.params : [];
    if (params.length !== 2) error(id, 'S5', `params 现在必须恰好 2 个（第二步“多参数模板”之前的引擎限制），现在是 ${params.length} 个。`);
    params.forEach((p, index) => {
      const name = `params[${index}]`;
      if (!nonEmpty(p?.label)) error(id, 'S5', `${name} 缺少 label。`);
      if (p && typeof p.unit !== 'string' && p.unit !== undefined) error(id, 'S5', `${name}.unit 要是文字（没有单位写空字符串）。`);
      const nums = ['min', 'max', 'step', 'value'];
      if (!p || !nums.every(key => Number.isFinite(p[key]))) { error(id, 'S5', `${name} 的 min、max、step、value 都要是数字。`); return; }
      if (p.min > p.max) error(id, 'S5', `${name} 的 min（${p.min}）大于 max（${p.max}）。`);
      if (!(p.step > 0)) error(id, 'S5', `${name}.step 要大于 0。`);
      if (p.value < p.min || p.value > p.max) error(id, 'S5', `${name}.value（${p.value}）不在 ${p.min}–${p.max} 之内。`);
      else if (p.step > 0) {
        const steps = (p.value - p.min) / p.step;
        if (Math.abs(steps - Math.round(steps)) > 1e-6) error(id, 'S5', `${name}.value（${p.value}）不在步长 ${p.step} 的刻度上（从 ${p.min} 起）。`);
      }
    });
    if (!Array.isArray(t.defaults) || t.defaults.length !== 2 || params.length === 2 && !(near(t.defaults[0], params[0].value) && near(t.defaults[1], params[1].value))) {
      error(id, 'S5', `defaults 要等于两个参数的 value：[${params.map(p => p?.value).join(', ')}]。`);
    }
    for (const key of ['question', 'model', 'recognition']) if (!isFn(t[key])) error(id, 'S6', `${key} 要是函数。`);
    if (t.failMessage !== undefined && !nonEmpty(t.failMessage)) error(id, 'S6', 'failMessage 写了就不能是空文字。');
    if (t.failMessage === undefined && !EXISTING_AT_1_4.includes(id)) warn(id, 'S6', '建议写 failMessage：条件不全时告诉学生缺什么，并给一个能接的问法。');
    if (t.textbook === undefined) {
      if (EXEMPT.textbook.includes(id)) note(id, 'S7', '人教版出处待补（历史缺口）');
      else error(id, 'S7', '新模板要写 textbook（人教版出处）：[{ book, chapter, section, pages }]。');
    } else {
      for (const problem of textbookProblems(t.textbook)) error(id, 'S7', problem);
      if (EXEMPT.textbook.includes(id) && !textbookProblems(t.textbook).length) warn(id, 'S7', '已写人教版出处，可以从豁免名单 EXEMPT.textbook 删掉。');
    }
  }

  // ---------- C 自洽：回环解析、模型与实验卡 ----------
  const safeParse = (t, question, level) => {
    try { return t.parseQuestion(question, { gradeLevel: level }); } catch (problem) { return { ok: false, message: `解析时出错：${problem.message}` }; }
  };
  const sameFixed = (a = {}, b = {}) => {
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    return [...keys].every(key => typeof a?.[key] === 'number' && typeof b?.[key] === 'number' ? near(a[key], b[key]) : JSON.stringify(a?.[key]) === JSON.stringify(b?.[key]));
  };
  for (const t of templates) {
    if (!inFocus(t)) continue;
    const id = t.id;
    if (!isFn(t.question) || !isFn(t.model) || !Array.isArray(t.params) || t.params.length !== 2) continue;
    const levels = templateLevels(t);
    const [a, b] = t.params;
    const points = [['默认值', a.value, b.value, true], ['最小值', a.min, b.min, false], ['最大值', a.max, b.max, false]];
    (t.examples || []).forEach((example, index) => {
      if (index > 0) points.push([`示例 ${index + 1}`, example.p1, example.p2, true]);
    });
    t.params.forEach((param, index) => {
      if (param.control !== 'select') return;
      for (const option of param.options || []) points.push([`选项“${option.label}”`, index ? a.value : option.value, index ? option.value : b.value, true]);
    });
    for (const [name, p1, p2, mustGenerate] of points) {
      // 第一轮：按模板自己的默认讲法出题（与登记时生成示例题相同，不传固定条件），再解析回来
      let question;
      try {
        question = t.question(p1, p2);
      } catch (problem) {
        if (mustGenerate) error(id, 'C1', `${name}（${p1}, ${p2}）生成题目时出错：${problem.message}`);
        else note(id, 'C1', `${name}（${p1}, ${p2}）这一组合不出题：${short(problem.message, 40)}`);
        continue;
      }
      if (!nonEmpty(question)) { error(id, 'C1', `${name}（${p1}, ${p2}）生成的题目是空的。`); continue; }
      let fixed = null;
      for (const level of levels) {
        const parsed = safeParse(t, question, level);
        const stage = level === 'senior' ? '高中' : '初中';
        if (!parsed.ok) { error(id, 'C1', `${name}（${p1}, ${p2}）生成的题在${stage}学段解析失败：“${short(question)}” → ${parsed.message}`); continue; }
        if (!near(parsed.p1, p1) || !near(parsed.p2, p2)) { error(id, 'C1', `${name}（${p1}, ${p2}）生成的题解析回来变成（${parsed.p1}, ${parsed.p2}）：“${short(question)}”`); continue; }
        fixed = fixed || parsed.fixed || {};
        // 第二轮：用解析出的固定条件重新出题（分享链接和拖动滑块都这样出题），数值和固定条件都要不变
        let again;
        try { again = t.question(p1, p2, parsed.fixed); } catch (problem) { error(id, 'C1', `${name}（${p1}, ${p2}）用解析出的固定条件重新出题时出错：${problem.message}`); continue; }
        const reparsed = safeParse(t, again, level);
        if (!reparsed.ok) error(id, 'C1', `${name}（${p1}, ${p2}）用解析出的固定条件重新出的题在${stage}学段解析失败：“${short(again)}” → ${reparsed.message}`);
        else if (!near(reparsed.p1, p1) || !near(reparsed.p2, p2) || !sameFixed(reparsed.fixed, parsed.fixed)) {
          error(id, 'C1', `${name}（${p1}, ${p2}）重新出题后解析结果变了：（${reparsed.p1}, ${reparsed.p2}）${JSON.stringify(reparsed.fixed)}，原为 ${JSON.stringify(parsed.fixed)}`);
        }
      }
      // 模型和实验卡按这组数值对应的固定条件计算（与页面一致）；题目解析不了的点上面已报错
      if (!fixed) continue;
      let model;
      try { model = t.model(Number(p1), Number(p2), fixed); } catch (problem) { error(id, 'C2', `${name}（${p1}, ${p2}）model() 出错：${problem.message}`); continue; }
      const missing = MODEL_FIELDS.filter(key => model?.[key] === undefined || model[key] === null);
      if (missing.length) error(id, 'C2', `${name}（${p1}, ${p2}）model() 缺少 ${missing.join('、')}。`);
      if (model && !Array.isArray(model.facts)) error(id, 'C2', `${name} model().facts 要是数组。`);
      const modelText = JSON.stringify(model) || '';
      if (BAD_TEXT.test(modelText)) error(id, 'C2', `${name}（${p1}, ${p2}）model() 的文字里出现“${modelText.match(BAD_TEXT)[0]}”：…${short(modelText.slice(Math.max(0, modelText.search(BAD_TEXT) - 30)), 60)}`);
      if (isFn(t.recognition)) {
        try {
          const text = t.recognition(model);
          if (!nonEmpty(text)) error(id, 'C2', `${name} recognition() 返回空文字。`);
          else if (BAD_TEXT.test(text)) error(id, 'C2', `${name} recognition() 的文字里出现“${text.match(BAD_TEXT)[0]}”。`);
        } catch (problem) { error(id, 'C2', `${name} recognition() 出错：${problem.message}`); }
      }
      let content;
      try { content = t.content(p1, p2, fixed); } catch (problem) { error(id, 'C3', `${name}（${p1}, ${p2}）生成实验卡内容出错：${problem.message}`); continue; }
      if (content.subject !== t.subject) error(id, 'C3', `${name} 实验卡的学科（${content.subject}）与模板（${t.subject}）不同。`);
      if (!levels.includes(content.level)) error(id, 'C3', `${name} 实验卡的学段（${content.level}）不在模板学段内。`);
      for (const key of CONTENT_TEXT_FIELDS) {
        const text = typeof content[key] === 'string' ? content[key] : JSON.stringify(content[key]) || '';
        if (BAD_TEXT.test(text)) { error(id, 'C3', `${name}（${p1}, ${p2}）实验卡 ${key} 里出现“${text.match(BAD_TEXT)[0]}”。`); break; }
      }
      // 下拉参数：底层滑块的每一格都要正好是一个选项，否则会停在选项之外的数值上，分享链接也恢复不了
      (content.params || []).forEach((param, index) => {
        if (param?.control !== 'select') return;
        const values = (param.options || []).map(option => option.value);
        const count = Math.round((param.max - param.min) / param.step);
        const ticks = count >= 0 && count <= 200 ? Array.from({ length: count + 1 }, (_, tick) => param.min + tick * param.step) : [];
        if (ticks.length !== values.length || !ticks.every(tick => values.some(value => near(value, tick)))) {
          error(id, 'C4', `${name}（${p1}, ${p2}）第 ${index + 1} 个参数“${param.label}”是下拉选项，选项（${values.join('、')}）要和 ${param.min}–${param.max}、步长 ${param.step} 的刻度一一对应。`);
        }
      });
    }
  }

  // ---------- K 关键词：页面调度先用 keywords 筛出候选模板，再逐个严格解析 ----------
  const normalizeQuestion = loadQuestionNormalizer(root);
  if (!normalizeQuestion) error(null, 'K1', '在 web/app-question-checks.js 里找不到 normalizeQuestionText，无法核对关键词。');
  else {
    for (const t of templates) {
      if (!inFocus(t) || !isRegExp(t.keywords) || OWN_ENTRY_BY_DESIGN.has(t.id)) continue;
      const own = [...(t.examples || []).map((example, index) => [`示例 ${index + 1}`, example.question]),
        ...bank.filter(item => item.expect === 'local' && item.kind === 'extra' && item.templateId === t.id).map(item => ['评测集走本地的题', item.q])];
      for (const [what, question] of own) {
        if (nonEmpty(question) && !t.keywords.test(normalizeQuestion(question))) {
          error(t.id, 'K1', `keywords ${t.keywords} 匹配不到${what}“${short(question)}”，页面调度不会尝试本模板。`);
        }
      }
    }
  }

  // ---------- X 模板之间互不抢题 ----------
  for (const t of templates) {
    for (const example of t.examples || []) {
      if (!nonEmpty(example?.question)) continue;
      for (const other of templates) {
        if (other === t || !(inFocus(t) || inFocus(other))) continue;
        if (accepts(other, example.question, templateLevels(other))) {
          error(other.id, 'X1', `会接住 ${t.id} 的示例题“${short(example.question)}”：一道题只能由一个模板接。`);
          error(t.id, 'X1', `示例题“${short(example.question)}”也会被 ${other.id} 接住。`);
        }
      }
    }
  }

  // ---------- M 预设菜单 ----------
  const attrs = tag => Object.fromEntries([...tag.matchAll(/\s(data-[\w-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
  const menu = [...html.matchAll(/<button\b[^>]*class="preset-option"[^>]*>/g)].map(match => attrs(match[0]));
  for (const t of templates) {
    if (!inFocus(t)) continue;
    const buttons = menu.filter(item => item['data-preset'] === t.id);
    if (OWN_ENTRY_BY_DESIGN.has(t.id)) { if (buttons.length) warn(t.id, 'M1', '遗传模板本应由遗传面板进入，却出现在预设菜单里。'); continue; }
    if (!buttons.length) { error(t.id, 'M1', `index.html 的预设菜单里没有 data-preset="${t.id}" 的按钮。`); continue; }
    if (buttons.length > 1) error(t.id, 'M1', `预设菜单里有 ${buttons.length} 个 data-preset="${t.id}" 的按钮。`);
    const button = buttons[0];
    for (const [attr, value] of [['data-subject', t.subject], ['data-level', t.level], ['data-block', t.block]]) {
      if (button[attr] !== value) error(t.id, 'M1', `预设按钮的 ${attr}="${button[attr] ?? ''}"，应与模板一致：“${value}”。`);
    }
  }

  // ---------- W 可选接入：图标 ----------
  const icons = sandbox.MasterLabExperimentIcons;
  for (const t of templates) {
    if (!inFocus(t)) continue;
    if (icons && !OWN_ENTRY_BY_DESIGN.has(t.id) && !icons.has(t.id)) warn(t.id, 'W1', 'experiment-icons.js 里没有同名图标，手机实验库和收藏会回退到学科图标（可选，建议补）。');
  }

  // ---------- B 评测集 ----------
  const generic = new Set(Object.keys(registry));
  const targets = new Set([...generic, ...Object.keys(DEDICATED)]);
  bank.forEach((item, index) => {
    const where = `评测集第 ${index + 1} 题“${short(item.q, 30)}”`;
    if (item.expect !== 'local' && item.expect !== 'ai') error(null, 'B5', `${where}：expect 要是 local 或 ai。`);
    if (item.expect === 'local') {
      if (item.kind === 'extra' && !generic.has(item.templateId)) error(null, 'B5', `${where}：templateId “${item.templateId ?? ''}”不是已登记的通用模板。`);
      if (item.kind !== 'extra' && !DEDICATED_KINDS.includes(item.kind)) error(null, 'B5', `${where}：kind 要是 extra（通用模板）或专用实验 ${DEDICATED_KINDS.join('、')}。`);
    }
    if (item.target !== undefined && !targets.has(item.target)) error(null, 'B5', `${where}：target “${item.target}”不是已有模板或专用实验。`);
    if (item.expect === 'local' && item.target !== undefined) error(null, 'B5', `${where}：走本地的题不写 target（target 只给边界题用）。`);
  });
  const localOf = new Map(templates.map(t => [t.id, []]));
  const boundaryOf = new Map(templates.map(t => [t.id, []]));
  for (const item of bank) {
    if (item.expect === 'local' && item.kind === 'extra' && localOf.has(item.templateId)) localOf.get(item.templateId).push(item);
    if (item.expect === 'ai' && boundaryOf.has(item.target)) boundaryOf.get(item.target).push(item);
  }
  for (const t of templates) {
    if (!inFocus(t)) continue;
    const levelsFor = item => item.level ? [item.level] : templateLevels(t);
    // 双学段模板的“学段锁定”由分享链接单独保存，不靠题目文字恢复
    const shared = fixed => t.level === 'both' ? { ...fixed, levelLocked: undefined } : fixed;
    for (const item of localOf.get(t.id)) {
      if (!accepts(t, item.q, levelsFor(item))) {
        let message = '';
        try { message = t.parseQuestion(item.q, { gradeLevel: levelsFor(item)[0] }).message; } catch (problem) { message = problem.message; }
        error(t.id, 'B1', `评测集标给本模板的“${short(item.q)}”本模板接不住：${message}`);
        continue;
      }
      // 学生拖动滑块后，页面用解析出的固定条件重新出题；所问内容、固定条件丢了，分享链接就恢复不了
      for (const level of levelsFor(item)) {
        const parsed = safeParse(t, item.q, level);
        if (!parsed.ok) continue;
        let again;
        try { again = t.question(parsed.p1, parsed.p2, parsed.fixed); } catch (problem) { error(t.id, 'B6', `“${short(item.q)}”重新出题时出错：${problem.message}`); continue; }
        const reparsed = safeParse(t, again, level);
        if (!reparsed.ok) error(t.id, 'B6', `“${short(item.q)}”重新出的题解析失败：“${short(again)}” → ${reparsed.message}`);
        else if (!near(reparsed.p1, parsed.p1) || !near(reparsed.p2, parsed.p2) || !sameFixed(shared(reparsed.fixed), shared(parsed.fixed))) {
          error(t.id, 'B6', `“${short(item.q)}”重新出题后条件变了：（${reparsed.p1}, ${reparsed.p2}）${JSON.stringify(reparsed.fixed)}，原为（${parsed.p1}, ${parsed.p2}）${JSON.stringify(parsed.fixed)}`);
        }
      }
    }
    for (const item of boundaryOf.get(t.id)) {
      if (accepts(t, item.q, levelsFor(item))) error(t.id, 'B2', `评测集里靠近本模板、应交给 AI 的边界题“${short(item.q)}”被本模板接住了。`);
    }
    for (const item of bank) {
      if (item.expect === 'local' && item.kind === 'extra' && item.templateId === t.id) continue;
      if (item.expect === 'ai' && item.target === t.id) continue;
      if (!accepts(t, item.q, levelsFor(item))) continue;
      const label = item.expect === 'local' ? `标给 ${item.kind === 'extra' ? item.templateId : item.kind} 走本地` : `标为交给 AI${item.target ? `（靠近 ${item.target}）` : ''}`;
      error(t.id, 'B3', `会接住评测集里${label}的题“${short(item.q)}”。若本来就想接这道题，同一个 PR 里改这道题的标注并在说明里逐题写明。`);
    }
    const locals = localOf.get(t.id).length;
    const boundaries = boundaryOf.get(t.id).length;
    for (const [list, count, min, what] of [[EXEMPT.bankLocal, locals, MIN_LOCAL, '走本地的题'], [EXEMPT.bankBoundary, boundaries, MIN_BOUNDARY, '边界题']]) {
      const exempt = list.includes(t.id);
      if (count < min) {
        if (exempt) note(t.id, 'B4', `${what} ${count} 道，少于 ${min} 道（历史缺口）`);
        else error(t.id, 'B4', `评测集里${what}只有 ${count} 道，至少要 ${min} 道。`);
      } else if (exempt) warn(t.id, 'B4', `${what}已有 ${count} 道，可以从豁免名单删掉。`);
    }
  }

  const all = [...results.values()];
  const count = key => global[key].length + all.reduce((sum, item) => sum + item[key].length, 0);
  return {
    templates: all,
    global,
    summary: {
      templates: templates.length,
      errors: count('errors'),
      warnings: count('warnings'),
      bank: bank.length,
      exempt: Object.fromEntries(Object.entries(EXEMPT).map(([key, list]) => [key, list.length]))
    }
  };
}

// ---------- R 真实页面路由（--browser） ----------
// 和评测集核对脚本相同的规划调用：示例题在模板支持的每个学段下都要由本模板接住；
// 评测集里标给本模板走本地的题要由本模板接住；靠近本模板的边界题要交给 AI。
export async function checkTemplateRoutes(report, { root = repoRoot, focus = null } = {}) {
  const { openSite, planQuestions } = await import('./helpers/page-harness.js');
  const { registry } = loadTemplateRegistry(root);
  const bank = readBank(root);
  const jobs = [];
  for (const t of Object.values(registry)) {
    if (focus && !focus.has(t.id)) continue;
    for (const [index, example] of (t.examples || []).entries()) {
      for (const level of templateLevels(t)) jobs.push({ id: t.id, rule: 'R1', q: example.question, level, want: 'here', what: `示例 ${index + 1}（${level === 'senior' ? '高中' : '初中'}）` });
    }
  }
  for (const item of bank) {
    if (focus && !focus.has(item.templateId) && !focus.has(item.target)) continue;
    if (item.expect === 'local' && item.kind === 'extra' && registry[item.templateId]) jobs.push({ id: item.templateId, rule: 'R2', q: item.q, level: item.level || 'senior', want: 'here', what: '评测集走本地的题' });
    if (item.expect === 'ai' && registry[item.target]) jobs.push({ id: item.target, rule: 'R3', q: item.q, level: item.level || 'senior', want: 'ai', what: '评测集边界题' });
  }
  const site = await openSite(root);
  let plans;
  try {
    const { context, page, errors } = await site.freshPage();
    plans = await planQuestions(page, jobs.map(job => ({ q: job.q, level: job.level })));
    if (errors.length) report.global.errors.push({ rule: 'R0', message: `页面加载报错：${errors[0]}` });
    await context.close();
  } finally {
    await site.close();
  }
  const byId = new Map(report.templates.map(item => [item.id, item]));
  jobs.forEach((job, index) => {
    const plan = plans[index];
    const entry = byId.get(job.id);
    if (!entry) return;
    const where = plan.ok ? `本地 ${plan.kind === 'extra' ? plan.templateId : plan.kind}` : `交给 AI（${short(plan.message, 40) || '未匹配'}）`;
    if (job.want === 'here' && !(plan.ok && plan.kind === 'extra' && plan.templateId === job.id)) {
      entry.errors.push({ rule: job.rule, message: `${job.what}“${short(job.q)}”在页面上走了${where}，应由本模板接住。页面在模板之前还有条件预检（question-conditions.js）和专用实验识别。` });
    }
    if (job.want === 'ai' && plan.ok) entry.errors.push({ rule: job.rule, message: `${job.what}“${short(job.q)}”在页面上被${where}接住，应交给 AI。` });
  });
  report.summary.routed = jobs.length;
  report.summary.errors = report.global.errors.length + report.templates.reduce((sum, item) => sum + item.errors.length, 0);
  return report;
}

function printReport(report, only) {
  const lines = [];
  const show = list => list.map(item => `    ${item.rule} ${item.message}`);
  if (report.global.errors.length || report.global.warnings.length) {
    lines.push('全局');
    lines.push(...report.global.errors.map(item => `  错误 ${item.rule} ${item.message}`));
    lines.push(...report.global.warnings.map(item => `  警告 ${item.rule} ${item.message}`));
  }
  for (const item of report.templates) {
    if (only && item.id !== only) continue;
    const file = item.notes.find(entry => entry.rule === 'S0')?.message.replace('文件 ', '') || '';
    if (!only && !item.errors.length && !item.warnings.length) continue;
    lines.push(`${item.id}${file ? `（${file}）` : ''}`);
    if (item.errors.length) lines.push('  错误', ...show(item.errors));
    if (item.warnings.length) lines.push('  警告', ...show(item.warnings));
    if (only) {
      const notes = item.notes.filter(entry => entry.rule !== 'S0');
      if (notes.length) lines.push('  提示', ...show(notes));
      if (!item.errors.length && !item.warnings.length) lines.push('  全部通过');
    }
  }
  if (!only) {
    const gaps = rule => report.templates.filter(item => item.notes.some(entry => entry.rule === rule && /历史缺口/.test(entry.message))).map(item => item.id);
    const textbook = gaps('S7');
    const local = report.templates.filter(item => item.notes.some(entry => entry.rule === 'B4' && /走本地/.test(entry.message))).map(item => item.id);
    const boundary = report.templates.filter(item => item.notes.some(entry => entry.rule === 'B4' && /边界题/.test(entry.message))).map(item => item.id);
    lines.push('', '历史缺口（1.4 定规范前已有，只给提示；补齐后从 check-templates.js 的 EXEMPT 删掉）：');
    lines.push(`  人教版出处待补 ${textbook.length} 个模板（做覆盖表时补）`);
    lines.push(`  走本地的题少于 ${MIN_LOCAL} 道：${local.join('、') || '无'}`);
    lines.push(`  边界题少于 ${MIN_BOUNDARY} 道：${boundary.join('、') || '无'}`);
  }
  const { summary } = report;
  lines.push('', `${summary.templates} 个通用模板，评测集 ${summary.bank} 题${summary.routed ? `，页面路由 ${summary.routed} 次` : '（未做页面路由，加 --browser）'}：错误 ${summary.errors}，警告 ${summary.warnings}。${summary.errors ? '有错误，未通过。' : '通过。'}`);
  console.log(lines.join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const onlyIndex = args.indexOf('--template');
  const only = onlyIndex >= 0 ? args[onlyIndex + 1] : '';
  const report = checkTemplates({ focus: only ? new Set([only]) : null });
  if (args.includes('--browser')) await checkTemplateRoutes(report, { focus: only ? new Set([only]) : null });
  if (only && !report.templates.some(item => item.id === only)) {
    console.error(`没有登记编号为 ${only} 的通用模板。已有：${report.templates.map(item => item.id).join('、')}`);
    process.exit(2);
  }
  if (args.includes('--json')) console.log(JSON.stringify(report, null, 2));
  else printReport(report, only);
  process.exit(report.summary.errors ? 1 : 0);
}
