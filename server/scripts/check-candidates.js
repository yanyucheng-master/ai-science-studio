// 候选题检查：核对队友交来的候选题文件（格式见 docs/template-contributing.md 第 5 节），并把审核通过的题并入评测集。
// 用法（在 server 目录下）：
//   npm run check:candidates -- <候选文件…>                 全部检查（字段、人教版出处、查重、在当前代码上实际路由、实验卡文字）
//   npm run check:candidates -- <候选文件…> --no-browser    只做不需要浏览器的检查（字段、出处、查重、模板解析）
//   npm run check:candidates -- <候选文件…> --out <报告.md>  另把逐题表写到文件，验收报告可直接引用
//   npm run check:candidates -- <候选文件> --merge <题号,题号…>  维护方用：把这些题并入 local-template-bank.json（只追加，原有内容不动）
// 不写文件时检查 server/eval/ 下所有 *-candidates.json。浏览器检查需要 Playwright（同 check:plans）。
// 认两种格式：schemaVersion 2（规范格式）和 schemaVersion 1（PR #20 的焦耳候选题格式，自动转换后检查）。
// 有不能并入的题时以非零退出。本脚本只读文件（--merge 时只追加评测集），不联网。
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  repoRoot, loadTemplateRegistry, readBank, accepts, templateLevels, textbookProblems, DEDICATED, DEDICATED_KINDS, SUBJECTS
} from './helpers/template-registry.js';

const ID_PATTERN = /^[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*$/;
const isText = value => typeof value === 'string' && value.trim().length > 0;
const short = (text, length = 40) => { const value = String(text ?? '').replace(/\s+/g, ' '); return value.length > length ? `${value.slice(0, length)}…` : value; };
const cell = value => String(value ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

// ---------- 读文件：规范格式（v2）与 PR #20 格式（v1） ----------
export function fromV1(data) {
  const books = data.textbooks || {};
  return (data.questions || []).map(item => {
    const master = item.expected?.master || {};
    const future = master.intendedSubjectTemplate || item.expected?.pr18?.template || '';
    const local = /^local/.test(master.action || '') || master.action === 'other_local_template';
    const values = Object.fromEntries((item.answer?.quantities || []).filter(entry => entry && isText(entry.symbol)).map(entry => [entry.symbol, entry.value]));
    const units = Object.fromEntries((item.answer?.quantities || []).filter(entry => entry && isText(entry.symbol) && isText(entry.unit)).map(entry => [entry.symbol, entry.unit]));
    return {
      id: item.id,
      q: item.q,
      subject: item.subject,
      level: item.level,
      expect: local ? 'local' : 'ai',
      ...(local && master.template ? (DEDICATED_KINDS.includes(master.template) ? { kind: master.template } : { templateId: master.template }) : {}),
      ...(!local && future ? { futureTemplate: future } : {}),
      ...(local && Array.isArray(item.show) ? { show: item.show } : {}),
      answer: { text: item.answer?.text, values, units, missing: item.answer?.missing || [] },
      reasoning: item.answer?.independentReasoning || [],
      textbook: (item.textbook?.references || []).map(ref => {
        const book = books[item.textbook?.editionRef] || {};
        const title = String(book.title || '').replace(/^义务教育教科书\s*/, '');
        return { book: title ? `人教版 ${title}` : '', edition: book.edition, chapter: ref.chapter, section: ref.section, pages: ref.printedPages, locator: ref.locator };
      }),
      ...(item.minimalPair?.with ? { pairWith: item.minimalPair.with, pairNote: item.minimalPair.axis } : {}),
      note: master.reason || ''
    };
  });
}

export function loadCandidateFile(path) {
  const text = readFileSync(path, 'utf8');
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { path, name: basename(path), problems: [`不是合法的 JSON：${error.message}`], questions: [] };
  }
  const problems = [];
  let questions = [];
  if (data?.schemaVersion === 2) {
    if (!Array.isArray(data.questions)) problems.push('缺少 questions 数组。');
    else questions = data.questions;
    if (!isText(data.author)) problems.push('缺少 author（GitHub 用户名）。');
    if (!isText(data.topic)) problems.push('缺少 topic（这批题的知识点）。');
  } else if (data?.schemaVersion === 1) {
    questions = fromV1(data);
  } else {
    problems.push('schemaVersion 要写 2（见 docs/template-contributing.md 第 5 节）。');
  }
  return { path, name: basename(path), schemaVersion: data?.schemaVersion, author: data?.author || '', topic: data?.topic || data?.task || '', problems, questions };
}

export function findCandidateFiles(root = repoRoot) {
  const dir = resolve(root, 'server/eval');
  return readdirSync(dir).filter(name => name.endsWith('-candidates.json')).sort().map(name => resolve(dir, name));
}

// ---------- 字段 ----------
export function validateQuestion(item, { registry }) {
  const errors = [];
  const warnings = [];
  const generic = new Set(Object.keys(registry));
  if (!isText(item.id) || !ID_PATTERN.test(item.id)) errors.push('id 要是字母开头、由字母数字和短横线组成的题号，如 JH-01。');
  if (!isText(item.q)) errors.push('缺少 q（题目原文）。');
  if (!SUBJECTS.includes(item.subject)) errors.push(`subject 要是 ${SUBJECTS.join('、')} 之一。`);
  if (!['junior', 'senior'].includes(item.level)) errors.push('level 要是 junior（初中）或 senior（高中）。');
  if (item.expect !== 'local' && item.expect !== 'ai') errors.push('expect 要是 local（当前代码应由本地模板接）或 ai（当前代码应交给 AI）。');
  if (item.expect === 'local') {
    const hasTemplate = item.templateId !== undefined;
    const hasKind = item.kind !== undefined;
    if (hasTemplate === hasKind) errors.push('走本地的题要写 templateId（通用模板编号）或 kind（专用实验），二者只写一个。');
    if (hasTemplate && !generic.has(item.templateId)) errors.push(`templateId “${item.templateId}”不是已登记的通用模板（见 docs/template-inventory.md）。`);
    if (hasKind && !DEDICATED_KINDS.includes(item.kind)) errors.push(`kind 要是专用实验 ${DEDICATED_KINDS.join('、')} 之一。`);
    if (item.target !== undefined) errors.push('走本地的题不写 target（target 只给边界题用）。');
    if (item.futureTemplate !== undefined) errors.push('走本地的题不写 futureTemplate。');
    if (!Array.isArray(item.show) || !item.show.length || !item.show.every(isText)) errors.push('走本地的题要写 show：生成实验后实验卡上应出现的文字（数组），如 ["p = 2500 Pa"]，用来核对程序算出的答案。');
    if (Array.isArray(item.answer?.missing) && item.answer.missing.length) errors.push('answer.missing 列了缺少的条件，这样的题不能走本地，expect 应为 ai。');
  } else if (item.expect === 'ai') {
    if (item.templateId !== undefined || item.kind !== undefined) errors.push('交给 AI 的题不写 templateId 或 kind；靠近某个模板写 target，计划由某个模板接写 futureTemplate。');
    if (item.target !== undefined && !generic.has(item.target) && !DEDICATED[item.target]) errors.push(`target “${item.target}”不是已有的通用模板或专用实验。`);
    if (item.futureTemplate !== undefined && !(isText(item.futureTemplate) && /^[a-z][A-Za-z0-9]*$/.test(item.futureTemplate))) errors.push('futureTemplate 要写模板编号（小驼峰英文）。');
    if (item.show !== undefined) warnings.push('交给 AI 的题用不到 show。');
  }
  const answer = item.answer;
  if (!answer || typeof answer !== 'object') errors.push('缺少 answer：{ text, values, missing }。');
  else {
    if (!isText(answer.text)) errors.push('answer.text 要写完整的标准答案（一句话，带单位）。');
    if (answer.values !== undefined && (typeof answer.values !== 'object' || Array.isArray(answer.values) || !Object.values(answer.values).every(value => typeof value === 'number' && Number.isFinite(value)))) {
      errors.push('answer.values 要是“符号: 数值”的对象，如 { "Q": 400 }。');
    }
    if (answer.missing !== undefined && (!Array.isArray(answer.missing) || !answer.missing.every(isText))) errors.push('answer.missing 要是文字数组（条件不全时写缺什么）。');
  }
  if (!Array.isArray(item.reasoning) || !item.reasoning.length || !item.reasoning.every(isText)) errors.push('reasoning 要写自己独立推算的步骤（文字数组）。');
  for (const problem of textbookProblems(item.textbook)) errors.push(problem);
  if (item.pairWith !== undefined && !isText(item.pairWith)) errors.push('pairWith 要写最小对照题的题号。');
  return { errors, warnings };
}

// ---------- 查重 ----------
export function makeNormalizer(sandbox) {
  const normalize = sandbox?.MasterLabQuestionGuard?.normalize || (text => String(text || ''));
  const bare = text => normalize(text).replace(/[\s，。、；：？！,.;:?!“”"'‘’（）()【】[\]《》<>…·\-—_]/g, '');
  return { bare, skeleton: text => bare(text).replace(/\d+(?:\.\d+)?/g, '#') };
}

// ---------- 主流程 ----------
export async function checkCandidates({ root = repoRoot, files, browser = true } = {}) {
  const loaded = loadTemplateRegistry(root);
  const { registry, sandbox } = loaded;
  const bank = readBank(root);
  const { bare, skeleton } = makeNormalizer(sandbox);
  const sets = files.map(loadCandidateFile);
  const rows = [];
  for (const set of sets) {
    const seen = new Map();
    for (const item of set.questions) {
      const { errors, warnings } = validateQuestion(item, { registry });
      if (isText(item.id)) {
        if (seen.has(item.id)) errors.push(`题号 ${item.id} 在本文件里重复。`);
        seen.set(item.id, item);
      }
      rows.push({ set, item, errors, warnings, dup: [], near: [], merged: null, vm: [], plan: null, render: null });
    }
    for (const row of rows.filter(entry => entry.set === set)) {
      if (row.item.pairWith !== undefined && isText(row.item.pairWith) && !seen.has(row.item.pairWith)) row.errors.push(`pairWith 指向的 ${row.item.pairWith} 不在本文件里。`);
    }
  }
  // 题号跨文件重复（并入评测集时用“文件#题号”记来源，同号不冲突，但容易混淆）
  const byId = new Map();
  for (const row of rows) if (isText(row.item.id)) byId.set(row.item.id, [...(byId.get(row.item.id) || []), row]);
  for (const [id, list] of byId) if (new Set(list.map(row => row.set.name)).size > 1) for (const row of list) row.warnings.push(`题号 ${id} 也出现在 ${list.filter(other => other.set !== row.set).map(other => other.set.name).join('、')}。`);

  // 查重：与评测集、与其他候选题。完全相同的不能并入；只换了数字的列出来，由审核人判断（写了 pairWith 的最小对照除外）
  const bankBare = new Map();
  const bankSkeleton = new Map();
  bank.forEach((entry, index) => {
    const key = bare(entry.q);
    bankBare.set(key, [...(bankBare.get(key) || []), index]);
    const shape = skeleton(entry.q);
    bankSkeleton.set(shape, [...(bankSkeleton.get(shape) || []), index]);
  });
  for (const row of rows) {
    if (!isText(row.item.q)) continue;
    const key = bare(row.item.q);
    const shape = skeleton(row.item.q);
    for (const index of bankBare.get(key) || []) {
      const from = bank[index].from || '';
      if (from === `${row.set.name}#${row.item.id}`) row.merged = index + 1;
      else row.dup.push(`评测集第 ${index + 1} 题`);
    }
    for (const index of bankSkeleton.get(shape) || []) if (!(bankBare.get(key) || []).includes(index)) row.near.push(`评测集第 ${index + 1} 题`);
    for (const other of rows) {
      if (other === row || !isText(other.item.q)) continue;
      const label = other.set === row.set ? other.item.id : `${other.set.name}#${other.item.id}`;
      const paired = row.item.pairWith === other.item.id || other.item.pairWith === row.item.id;
      if (bare(other.item.q) === key) row.dup.push(`候选 ${label}`);
      else if (skeleton(other.item.q) === shape && !paired) row.near.push(`候选 ${label}`);
    }
    if (row.dup.length) row.errors.push(`与${row.dup.join('、')}完全相同。`);
    if (row.near.length) row.warnings.push(`与${row.near.join('、')}只差数字，请确认不是重复题（有意的最小对照写 pairWith）。`);
  }

  // 模板解析（vm，不需要浏览器）：哪些通用模板会接这道题
  for (const row of rows) {
    if (!isText(row.item.q) || !['junior', 'senior'].includes(row.item.level)) continue;
    row.vm = Object.values(registry).filter(template => accepts(template, row.item.q, [row.item.level])).map(template => template.id);
    if (row.item.expect === 'local' && row.item.templateId && registry[row.item.templateId] && !row.vm.includes(row.item.templateId)) {
      let message = '';
      try { message = registry[row.item.templateId].parseQuestion(row.item.q, { gradeLevel: row.item.level }).message; } catch (error) { message = error.message; }
      row.errors.push(`所标模板 ${row.item.templateId} 接不住这道题：${message}`);
    }
    if (row.item.expect === 'ai' && row.item.target && registry[row.item.target] && row.vm.includes(row.item.target)) {
      row.errors.push(`标为边界题，但所靠近的模板 ${row.item.target} 会接住它。`);
    }
  }

  // 浏览器：在当前代码上实际路由；标为走本地且路由一致的题再生成一次，核对实验卡文字
  if (browser) {
    const { openSite, planQuestions, renderQuestion } = await import('./helpers/page-harness.js');
    const site = await openSite(root);
    try {
      const { context, page } = await site.freshPage();
      const targets = rows.filter(row => isText(row.item.q));
      const plans = await planQuestions(page, targets.map(row => ({ q: row.item.q, level: row.item.level })));
      targets.forEach((row, index) => { row.plan = plans[index]; });
      await context.close();
      for (const row of targets) {
        const { item, plan } = row;
        if (item.expect === 'ai' && plan.ok) row.errors.push(`标为交给 AI，当前代码却由本地 ${plan.kind === 'extra' ? plan.templateId : plan.kind} 接住。`);
        if (item.expect === 'local') {
          if (!plan.ok) row.errors.push(`标为走本地，当前代码却交给 AI：${plan.message || '未匹配'}。若是计划由模板接，改标 ai 并写 futureTemplate。`);
          else if (plan.kind !== (item.templateId ? 'extra' : item.kind) || (item.templateId && plan.templateId !== item.templateId)) {
            row.errors.push(`标为走本地 ${item.templateId || item.kind}，当前代码由 ${plan.kind === 'extra' ? plan.templateId : plan.kind} 接住。`);
          } else if (Array.isArray(item.show) && item.show.length) {
            row.render = await renderQuestion(site.freshPage, { q: item.q, level: item.level });
            if (!row.render.ok) row.errors.push(`生成实验失败：${row.render.message}`);
            else {
              const squash = text => String(text).replace(/\s+/g, '');
              const missing = item.show.filter(text => isText(text) && !squash(row.render.text).includes(squash(text)));
              if (missing.length) row.errors.push(`实验卡上没有：${missing.map(text => `“${text}”`).join('、')}（程序算出的结果与 show 不符，或 show 写法与页面不同）。`);
              if (row.render.errors.length) row.errors.push(`生成时页面报错：${row.render.errors[0]}`);
            }
          }
        }
      }
    } finally {
      await site.close();
    }
  }

  for (const row of rows) {
    row.mergeable = browser && !row.errors.length && !row.merged;
  }
  return { sets, rows, bank, browser, head: gitHead(root) };
}

function gitHead(root) {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}

// ---------- 报告 ----------
const labelOf = item => item.expect === 'local' ? `本地 ${item.templateId || item.kind || '?'}`
  : `AI${item.target ? `（边界 ${item.target}）` : ''}${item.futureTemplate ? `，将来 ${item.futureTemplate}` : ''}`;
const routeOf = (row, browser) => {
  if (!browser) return '未检查（--no-browser）';
  if (!row.plan) return '—';
  if (row.plan.ok) {
    const values = row.plan.kind === 'extra' && Number.isFinite(row.plan.p1) ? `（${row.plan.p1}, ${row.plan.p2}）` : '';
    return `本地 ${row.plan.kind === 'extra' ? row.plan.templateId : row.plan.kind}${values}`;
  }
  return `AI：${short(row.plan.message, 30) || '未匹配'}`;
};
const verdictOf = (row, browser) => row.merged ? `已并入（评测集第 ${row.merged} 题）`
  : row.errors.length ? '不能并入' : browser ? (row.warnings.length ? '可并入（有提示）' : '可并入') : '静态检查通过（还需浏览器检查）';

export function renderReport(result) {
  const { sets, rows, bank, browser, head } = result;
  const lines = [];
  lines.push('# 候选题检查结果', '');
  lines.push(`- 代码：${head ? head.slice(0, 7) : '未知'}；评测集 ${bank.length} 题；检查时间 ${new Date().toISOString().slice(0, 16).replace('T', ' ')}（UTC）`);
  for (const set of sets) lines.push(`- ${set.name}：schemaVersion ${set.schemaVersion ?? '?'}${set.schemaVersion === 1 ? '（PR #20 格式，已自动转换）' : ''}，${set.questions.length} 题${set.author ? `，作者 ${set.author}` : ''}${set.problems.length ? `；文件问题：${set.problems.join('；')}` : ''}`);
  lines.push('', '| 题号 | 标注 | 当前代码实际路由 | 模板解析（vm） | 出处 | 结论 |', '|---|---|---|---|---|---|');
  for (const row of rows) {
    const ref = Array.isArray(row.item.textbook) && row.item.textbook[0] ? `${row.item.textbook[0].section || ''} p.${(row.item.textbook[0].pages || []).join(',')}` : '缺';
    lines.push(`| ${cell(sets.length > 1 ? `${row.set.name}#${row.item.id}` : row.item.id)} | ${cell(labelOf(row.item))} | ${cell(routeOf(row, browser))} | ${cell(row.vm.join('、') || '无')} | ${cell(ref)} | ${cell(verdictOf(row, browser))} |`);
  }
  const problems = rows.filter(row => row.errors.length || row.warnings.length);
  if (problems.length) {
    lines.push('', '## 逐题问题', '');
    for (const row of problems) {
      lines.push(`- **${row.item.id}** ${short(row.item.q, 50)}`);
      for (const message of row.errors) lines.push(`  - 错误：${message}`);
      for (const message of row.warnings) lines.push(`  - 提示：${message}`);
    }
  }
  const ok = rows.filter(row => row.mergeable).length;
  lines.push('', `共 ${rows.length} 题：${browser ? `可并入 ${ok} 题，` : ''}不能并入 ${rows.filter(row => row.errors.length).length} 题${rows.some(row => row.merged) ? `，已并入 ${rows.filter(row => row.merged).length} 题` : ''}。`);
  lines.push('“可并入”只说明格式、出处、查重和当前代码的实际表现都对得上；答案是否正确、出处页码是否对应，仍由审核人逐题核对（AGENTS.md“验收队友交付”第 3 节）。');
  return lines.join('\n');
}

// ---------- 并入评测集（只追加） ----------
export function toBankEntry(row) {
  const { item, plan, set } = row;
  const entry = { q: item.q, expect: item.expect };
  if (item.expect === 'local') {
    entry.kind = item.templateId ? 'extra' : item.kind;
    if (item.templateId) entry.templateId = item.templateId;
    if (item.templateId && Number.isFinite(plan?.p1) && Number.isFinite(plan?.p2)) entry.answer = { p1: plan.p1, p2: plan.p2 };
    entry.show = item.show;
  } else if (item.target) entry.target = item.target;
  if (item.futureTemplate) entry.future = item.futureTemplate;
  entry.level = item.level;
  entry.note = `候选 ${item.id}${item.note ? `：${short(item.note, 60)}` : ''}`;
  entry.textbook = item.textbook.map(ref => ({ book: ref.book, chapter: ref.chapter, section: ref.section, pages: ref.pages }));
  entry.from = `${set.name}#${item.id}`;
  return entry;
}

export function appendToBank(text, entries) {
  const end = text.lastIndexOf(']');
  const body = text.slice(0, end).replace(/\s+$/, '');
  if (!body.endsWith('}')) throw new Error('评测集文件结尾不是对象列表，不能追加。');
  const block = entries.map(entry => JSON.stringify(entry, null, 1).split('\n').map(line => ` ${line}`).join('\n')).join(',\n');
  return `${body},\n${block}\n]${text.slice(end + 1)}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const take = flag => { const index = args.indexOf(flag); if (index < 0) return null; const value = args[index + 1]; args.splice(index, 2); return value ?? ''; };
  const out = take('--out');
  const mergeIds = take('--merge');
  const noBrowser = args.includes('--no-browser');
  const files = args.filter(arg => !arg.startsWith('--')).map(arg => resolve(process.cwd(), arg));
  const targets = files.length ? files : findCandidateFiles();
  if (!targets.length) { console.error('没有候选文件：在命令后写文件路径，或把文件放在 server/eval/ 下并以 -candidates.json 结尾。'); process.exit(2); }
  if (mergeIds !== null && noBrowser) { console.error('--merge 需要浏览器检查（要先确认当前代码的实际路由和实验卡文字），不能和 --no-browser 一起用。'); process.exit(2); }
  const result = await checkCandidates({ files: targets, browser: !noBrowser });
  const report = renderReport(result);
  console.log(report);
  if (out) { writeFileSync(resolve(process.cwd(), out), `${report}\n`); console.log(`\n已写入 ${relative(process.cwd(), resolve(process.cwd(), out))}`); }
  if (mergeIds !== null) {
    const wanted = mergeIds.split(',').map(id => id.trim()).filter(Boolean);
    const chosen = [];
    const refused = [];
    for (const id of wanted) {
      const matches = result.rows.filter(row => row.item.id === id);
      if (matches.length !== 1) refused.push(`${id}：${matches.length ? '多个文件里都有这个题号，一次只并入一个文件' : '找不到'}`);
      else if (!matches[0].mergeable) refused.push(`${id}：${matches[0].merged ? '已并入' : '有错误，不能并入'}`);
      else chosen.push(matches[0]);
    }
    if (refused.length) { console.error(`\n没有并入任何题：\n${refused.map(line => `  ${line}`).join('\n')}`); process.exit(1); }
    const bankPath = resolve(repoRoot, 'server/eval/local-template-bank.json');
    const before = readFileSync(bankPath, 'utf8');
    const after = appendToBank(before, chosen.map(toBankEntry));
    const parsedBefore = JSON.parse(before);
    const parsedAfter = JSON.parse(after);
    if (JSON.stringify(parsedAfter.slice(0, parsedBefore.length)) !== JSON.stringify(parsedBefore)) throw new Error('追加后原有题目发生变化，已停止。');
    writeFileSync(bankPath, after);
    console.log(`\n已把 ${chosen.length} 题追加到评测集（第 ${parsedBefore.length + 1}–${parsedAfter.length} 题）。接着：`);
    console.log('  1. npm run check:templates                 新题与模板的解析一致');
    console.log('  2. npm run check:plans -- --out <文件>      与基线对比：只应多出新题，原有 631 题不变');
    console.log('  3. 确认后 npm run check:plans -- --write，并 npm run list:templates 更新模板清单');
    console.log('  4. 提交说明里逐题写明并入了哪些题、来自哪个候选文件');
  }
  process.exit(result.rows.some(row => row.errors.length) || result.sets.some(set => set.problems.length) ? 1 : 0);
}
