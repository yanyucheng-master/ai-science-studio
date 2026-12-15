/* 大师实验室 · 学段切换（2026-12-14 从 app.js 拆出，代码逐字未改）。
   学段的本机存储与初始值 INITIAL_GRADE_LEVEL（app.js 的 state 用它作初始学段，本文件先于 app.js 加载）、
   专用实验的学段、学段标签、初中 / 高中切换，以及切换后刷新预设菜单、默认题和当前实验。
   学段按钮的事件绑定仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

// 学段：默认高中；用户的选择保存在独立的本机键里，读写失败（隐私模式、禁用存储）时本页仍可切换
const GRADE_LEVEL_STORAGE_KEY = "masterLab.gradeLevel.v1";
const GRADE_LEVEL_LABELS = Object.freeze({ junior: "初中", senior: "高中" });

function normalizeGradeLevel(level) {
  return level === "junior" ? "junior" : "senior";
}

function loadGradeLevel() {
  try {
    const stored = window.localStorage.getItem(GRADE_LEVEL_STORAGE_KEY);
    return stored === "junior" || stored === "senior" ? stored : "senior";
  } catch {
    return "senior";
  }
}

function persistGradeLevel(level) {
  try {
    window.localStorage.setItem(GRADE_LEVEL_STORAGE_KEY, level);
    return true;
  } catch {
    return false;
  }
}

const INITIAL_GRADE_LEVEL = loadGradeLevel();

/* ===== 学段切换（2026-10-16）=====
   页首右上（手机上放在学科行）的“初中 | 高中”：默认高中，选择保存在 masterLab.gradeLevel.v1。
   学段决定预设菜单排序、默认题、推荐实验、双学段实验的讲法和 AI 导师的讲解方式；
   输入的题目不受学段限制，照常生成，只在实验标题旁标“初中内容 / 高中内容”。 */
// 专用实验的学段（计划文档第三节）；通用模板的学段写在模板的 level 上
const DEDICATED_EXPERIMENT_LEVELS = Object.freeze({
  brake: "senior",
  projectile: "senior",
  boardSlider: "senior",
  circuit: "junior",
  solenoid: "junior"
});

function experimentLevelInfo() {
  if (!state.hasGenerated) return null;
  const generic = activeGenericTemplate();
  if (generic) return { levels: generic.levels, content: generic.contentLevel(state.extraFixed?.[generic.id]) };
  if (state.subject === "物理") {
    const level = DEDICATED_EXPERIMENT_LEVELS[state.physicsTemplate] || "senior";
    return { levels: [level], content: level };
  }
  if (state.subject === "化学") return chemistryLevelInfo();
  if (state.subject === "数学") return { levels: ["senior"], content: "senior" };
  return { levels: ["junior", "senior"], content: normalizeCellLevel(state.cellLevel) };
}

function updateGradeTag() {
  const tag = $("#experimentGradeTag");
  if (!tag) return;
  const info = experimentLevelInfo();
  tag.hidden = !info;
  if (!info) return;
  const other = info.content !== state.gradeLevel;
  tag.textContent = `${GRADE_LEVEL_LABELS[info.content]}内容`;
  tag.classList.toggle("is-other-level", other);
  tag.title = other
    ? `当前选择的是${GRADE_LEVEL_LABELS[state.gradeLevel]}学段；这道题按${GRADE_LEVEL_LABELS[info.content]}内容照常生成`
    : `与当前选择的${GRADE_LEVEL_LABELS[state.gradeLevel]}学段一致`;
}

function syncGradeSwitches() {
  $$(".grade-switch [data-grade]").forEach(button => {
    const active = button.dataset.grade === state.gradeLevel;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  document.body.dataset.gradeLevel = state.gradeLevel;
}

// 当前题目是否是本站按参数写出的题（预设或拖动滑块后同步的），而不是学生自己输入的
function ownQuestionText(subject = state.subject) {
  const generic = activeGenericTemplate(subject);
  if (generic) return buildGenericQuestionText(generic.id);
  if (subject === "化学") return buildChemistryQuestionText();
  if (subject === "数学") return buildMathQuestionText();
  if (subject === "生物") return buildBiologyQuestionText();
  return "";
}

function refreshExperimentAfterLevelChange(rewriteQuestion) {
  const generic = activeGenericTemplate();
  if (generic) syncGenericContent(generic.id, state.p1, state.p2);
  syncPhysicsControlsFromState();
  updateParameters(true, { syncQuestion: rewriteQuestion });
  refreshGeneratedSubjectSurface(state.subject, { preserveProblemText: true });
  if (rewriteQuestion) $("#problemText").textContent = state.generatedQuestion;
  saveCurrentSubjectSnapshot();
}

// 已生成的实验：双学段实验未被题目锁定时换讲法；本站写出的题目可改写成另一学段的预设；
// 学生输入的题目一律不改写
function applyGradeLevelToExperiment(level = state.gradeLevel) {
  const generic = activeGenericTemplate();
  if (generic) {
    if (generic.levels.length < 2) return;
    const stored = state.extraFixed?.[generic.id] || {};
    const fixed = generic.fixedWithDefaults(stored);
    const ours = state.generatedQuestion === buildGenericQuestionText(generic.id);
    if (!fixed.levelLocked) {
      state.extraFixed = { ...state.extraFixed, [generic.id]: { ...stored, level } };
      refreshExperimentAfterLevelChange(ours);
    } else if (ours && generic.presetFor && !generic.preserveExplicitGrade) {
      const preset = generic.presetFor(level);
      state.extraFixed = { ...state.extraFixed, [generic.id]: preset.fixed };
      state.p1 = preset.p1;
      state.p2 = preset.p2;
      refreshExperimentAfterLevelChange(true);
    }
    return;
  }
  if (state.subject === "化学") {
    applyGradeLevelToChemistry(level);
    return;
  }
  if (state.subject === "生物" && !state.cellLevelLocked && normalizeCellLevel(level) !== state.cellLevel) {
    const ours = state.generatedQuestion === buildBiologyQuestionText();
    switchBiologyCellLevel(level, { updateQuestion: ours, announce: false });
  }
}

function applyGradeLevelToPage() {
  const input = $("#questionInput");
  if (state.hasGenerated) {
    applyGradeLevelToExperiment();
  } else if (input && input.value === state.presetQuestionText) {
    // 还没生成：输入框里是本站放入的预设题时，换成新学段的对应预设；学生自己改过的题不动
    const untouchedSample = input.value === input.defaultValue;
    const option = PRESET_OPTIONS.find(item => item.dataset.preset === state.presetKey && item.dataset.subject === state.subject);
    if (state.presetOrigin === "menu" && option && presetOptionLevels(option).includes(state.gradeLevel)) applyPhysicsPresetChoice(option);
    else if (state.presetOrigin === "default") applyWaitingState(state.subject, { presetQuestion: true });
    if (untouchedSample) input.defaultValue = input.value;
  }
  renderFavoriteList();
  syncFavoriteState();
  if ($("#physicsPresetDropdown")?.classList.contains("show")) renderPresetMenu();
  updateGradeTag();
  dispatchAIContextChanged("context");
}

function setGradeLevel(level, options = {}) {
  const next = normalizeGradeLevel(level);
  const changed = next !== state.gradeLevel;
  state.gradeLevel = next;
  const saved = options.persist === false || persistGradeLevel(next);
  syncGradeSwitches();
  if (!changed) return;
  applyGradeLevelToPage();
  if (options.announce !== false) {
    showToast(saved ? `已切换到${GRADE_LEVEL_LABELS[next]}学段` : `已切换到${GRADE_LEVEL_LABELS[next]}学段（当前浏览器无法长期保存这项设置）`);
  }
}
