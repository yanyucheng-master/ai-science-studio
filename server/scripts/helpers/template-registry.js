// 在 Node 的 vm 里加载页面登记的全部通用模板，不需要浏览器。
// 按 index.html 的 <script> 顺序加载第一个 app-*.js 之前的全部脚本（模板文件和它们依赖的工具都在这一段）。
// 与模板无关、加载时就要用 DOM 的脚本（品牌动画、细胞 3D）在 vm 里会报错，跳过即可；
// 用到 MasterLabTemplateKit 的模板文件必须能加载，报错会记在 loadFailures 里。
// 供 check-templates.js、check-candidates.js 和单元测试共用。
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));

// 一个文件是不是模板文件：源码里用到模板工具包（物理通用模板所在的 physics-extra.js 定义工具包，也算）
const TEMPLATE_FILE_PATTERN = /MasterLabTemplateKit/;

export function readIndexScripts(root = repoRoot) {
  const html = readFileSync(resolve(root, 'web/index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(match => {
    const [file, query = ''] = match[1].split('?');
    const version = new URLSearchParams(query).get('v') || '';
    return { file, version };
  });
  const firstApp = scripts.findIndex(script => /^app[-.]/.test(script.file));
  return { html, scripts, firstApp: firstApp < 0 ? scripts.length : firstApp };
}

export function isTemplateSource(source) {
  return TEMPLATE_FILE_PATTERN.test(source);
}

// web/ 根目录下所有用到模板工具包的文件（不含 vendor）
export function templateFilesOnDisk(root = repoRoot) {
  return readdirSync(resolve(root, 'web')).filter(name => name.endsWith('.js'))
    .filter(name => isTemplateSource(readFileSync(resolve(root, 'web', name), 'utf8')));
}

export function loadTemplateRegistry(root = repoRoot) {
  const { html, scripts, firstApp } = readIndexScripts(root);
  const consoleErrors = [];
  const loadFailures = [];
  let current = '';
  const quiet = () => {};
  const sandbox = { console: { log: quiet, info: quiet, warn: quiet, debug: quiet, error: (...args) => consoleErrors.push({ file: current, message: args.map(String).join(' ') }) } };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const owner = {};
  const loaded = [];
  for (const { file } of scripts.slice(0, firstApp)) {
    if (file.startsWith('vendor/')) continue;
    let source;
    try {
      source = readFileSync(resolve(root, 'web', file), 'utf8');
    } catch (error) {
      loadFailures.push({ file, message: `文件不存在：${error.message}`, templateFile: false });
      continue;
    }
    const templateFile = isTemplateSource(source);
    const before = new Set(Object.keys(sandbox.MASTER_LAB_TEMPLATES || {}));
    current = file;
    try {
      vm.runInNewContext(source, sandbox, { filename: file });
      loaded.push(file);
    } catch (error) {
      loadFailures.push({ file, message: error.message, templateFile });
    }
    for (const id of Object.keys(sandbox.MASTER_LAB_TEMPLATES || {})) if (!before.has(id)) owner[id] = file;
  }
  current = '';
  return { html, scripts, firstApp, sandbox, registry: sandbox.MASTER_LAB_TEMPLATES || {}, owner, loaded, loadFailures, consoleErrors };
}

// 页面调度先用 keywords 筛模板（app-template-dispatch.js），筛之前按 app-question-checks.js 的 normalizeQuestionText 统一写法。
// 从源码里取这个函数，保证和页面一致；取不到时返回 null（check-templates.js 会报错）。
export function loadQuestionNormalizer(root = repoRoot) {
  const source = readFileSync(resolve(root, 'web/app-question-checks.js'), 'utf8');
  const match = source.match(/function normalizeQuestionText\(text\) \{[\s\S]*?\n\}/);
  if (!match) return null;
  return vm.runInNewContext(`${match[0]}\nnormalizeQuestionText;`, {});
}

export function readBank(root = repoRoot) {
  return JSON.parse(readFileSync(resolve(root, 'server/eval/local-template-bank.json'), 'utf8'));
}

// 专用实验（app-exp-*.js 手写，不走模板工具包）：预设菜单编号 → 评测集 kind
export const DEDICATED = Object.freeze({
  brake: 'brake', boardSlider: 'boardSlider', projectile: 'projectile', circuit: 'circuit', solenoid: 'solenoid',
  feCuSO4: 'chemistry', tangent: 'math', cellPlant: 'biology', cellAnimal: 'biology'
});
export const DEDICATED_KINDS = Object.freeze([...new Set(Object.values(DEDICATED))]);

export const SUBJECTS = Object.freeze(['物理', '化学', '数学', '生物']);
export const LEVELS = Object.freeze(['junior', 'senior', 'both']);
// 各学科已有板块（与 list-templates.js 的排序一致）；新板块要维护方确认后加进两处
export const BLOCKS = Object.freeze({
  物理: ['力学', '电学', '电磁学', '光学', '热学', '声学'],
  化学: ['化学计算'],
  数学: ['几何', '函数', '方程（组）', '三角函数', '导数'],
  生物: ['细胞', '植物生理', '遗传', '观察工具', '种群']
});

// 一道题在给定学段下能否被某个模板接住
export function accepts(template, question, levels) {
  return levels.some(level => {
    try {
      return template.parseQuestion(question, { gradeLevel: level }).ok === true;
    } catch {
      return false;
    }
  });
}

export function templateLevels(template) {
  return Array.isArray(template.levels) && template.levels.length ? [...template.levels] : template.level === 'both' ? ['junior', 'senior'] : [template.level];
}

// 人教版出处：[{ book, chapter, section, pages: [印刷页码…] }]，可选 edition、locator
export function textbookProblems(refs, { needPages = true } = {}) {
  if (!Array.isArray(refs) || !refs.length) return ['需要至少一条人教版出处：[{ book, chapter, section, pages }]'];
  const problems = [];
  refs.forEach((ref, index) => {
    const at = refs.length > 1 ? `第 ${index + 1} 条出处` : '出处';
    if (!ref || typeof ref !== 'object') { problems.push(`${at}不是对象`); return; }
    for (const key of ['book', 'chapter', 'section']) {
      if (typeof ref[key] !== 'string' || !ref[key].trim()) problems.push(`${at}缺少 ${key}（${{ book: '册，如“人教版 物理 八年级下册”', chapter: '章', section: '节' }[key]}）`);
    }
    if (typeof ref.book === 'string' && ref.book.trim() && !/人教/.test(ref.book)) problems.push(`${at}的 book 要写明人教版，如“人教版 物理 八年级下册”`);
    if (needPages || ref.pages !== undefined) {
      if (!Array.isArray(ref.pages) || !ref.pages.length || !ref.pages.every(page => Number.isInteger(page) && page > 0)) {
        problems.push(`${at}的 pages 要写教材印刷页码（正整数数组），如 [76, 77]`);
      }
    }
  });
  return problems;
}
