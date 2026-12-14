/* 大师实验室 · 预设菜单与学段默认题（2026-12-14 从 app.js 拆出，代码逐字未改）。
   各学科按学段的默认题、预设菜单按学段与板块分组排序和显示、专用实验与通用模板的预选（preselect*Question）、
   选中菜单项后的处理（applyPhysicsPresetChoice）。
   PRESET_OPTIONS 仍在 app.js 原位：它在加载时就要读取页面上的菜单项，要用 app.js 里的 $$。菜单的事件绑定也仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

/* ===== 学段默认题 =====
   切换学科、首次打开时各学科的默认实验：高中为刹车、铁 + 硫酸铜、切线、细胞（高中层）；
   初中为杠杆、铁 + 硫酸铜（初中讲法）、二次函数、细胞（初中层）。 */
function applyGenericPresetState(id, level = state.gradeLevel) {
  const template = GENERIC_TEMPLATES[id];
  if (!template) return false;
  const preset = template.presetFor?.(level) || null;
  const levelFixed = template.levels.length > 1 ? { level } : null;
  setSubjectTemplate(template.subject, id);
  state.extraFixed = { ...(state.extraFixed || {}), [id]: preset?.fixed ?? levelFixed };
  state.p1 = preset?.p1 ?? template.defaults[0];
  state.p2 = preset?.p2 ?? template.defaults[1];
  syncGenericContent(id, state.p1, state.p2);
  return true;
}

function applySubjectDefaultPreset(subject, level = state.gradeLevel) {
  if (subject === "物理") {
    if (level === "junior" && applyGenericPresetState("lever", level)) return;
    state.physicsTemplate = "brake";
    state.brakeMode = "constant";
    state.brakeAsk = null;
    state.brakeGravity = 9.8;
    state.brakeMass = 1000;
    state.p1 = 20;
    state.p2 = 5;
    syncPhysicsBrakeContent();
  }
  if (subject === "化学") {
    applyChemistryDefaultPreset(level);
  }
  if (subject === "数学") {
    if (level === "junior" && applyGenericPresetState("quadratic", level)) return;
    state.p1 = 3;
    state.p2 = 1;
    state.mathModel = createMathModel(defaultMathSpec());
    syncMathContent(3, state.mathModel);
  }
  if (subject === "生物") {
    state.cellType = "plant";
    state.cellLevel = normalizeCellLevel(level);
    state.cellLevelLocked = false;
    syncBiologyContent("plant", state.cellLevel);
    state.p1 = -10;
    state.p2 = currentCellOrganelles().length;
    state.selectedOrganelle = defaultOrganelleForCellType();
    resetBiologyCellModel();
  }
}

// 化学默认题：第三周前只有铁 + 硫酸铜；学段讲法见 buildChemistryFeCuSO4Content
function applyChemistryDefaultPreset(level = state.gradeLevel) {
  state.chemGiven = null;
  if (level === "junior") {
    // 初中：5.6g 铁与足量硫酸铜，按质量比列比例式（题目只给质量，讲法跟随学段）
    state.chemForm = { level: "junior", levelLocked: false, excess: "cuso4" };
    state.p1 = 5.6;
    state.p2 = 0;
  } else {
    state.chemForm = { level: "senior", levelLocked: true, excess: "" };
    state.p1 = 5.6;
    state.p2 = 0.2;
  }
  syncChemistryFeCuSO4Content();
}

function hidePhysicsPresetDropdown() {
  const dropdown = $("#physicsPresetDropdown");
  const toggle = $("#physicsPresetToggle");
  dropdown?.classList.remove("show");
  dropdown?.setAttribute("aria-hidden", "true");
  toggle?.classList.remove("open");
  toggle?.setAttribute("aria-expanded", "false");
}

function currentPhysicsPresetKey() {
  if (state.subject !== "物理") return "";
  const questionText = $("#questionInput")?.value || "";
  if (state.physicsTemplate === "solenoid" || /螺线管|电磁铁|磁极|安培定则|线圈|匝|铁芯|磁感线/.test(questionText)) return "solenoid";
  if (state.physicsTemplate === "boardSlider" || isPhysicsBoardSliderQuestion(questionText)) return "boardSlider";
  if (state.physicsTemplate === "projectile" || /平抛|水平抛|水平速度|水平位移|落地|抛出|平台/.test(questionText)) return "projectile";
  if (isExtraPhysicsTemplate()) return state.physicsTemplate;
  const extra = identifyExtraPhysicsTemplate(questionText);
  if (extra) return extra;
  if (state.physicsTemplate === "circuit" || /欧姆|电压|电阻|电流|纯电阻|电路|Ω|V\b/.test(questionText)) return "circuit";
  return "brake";
}

/* ===== 预设菜单（各学科，按学段与板块分组，2026-10-16）=====
   菜单项写在 index.html（data-subject / data-level / data-block）。打开时按当前学科和学段重新分组：
   本学段按板块分组排在前面，另一学段折叠在底部；当前已预选的那一项隐藏。 */
const PRESET_BLOCK_ORDER = Object.freeze(["力学", "电学", "电磁学", "光学", "热学", "声学", "化学计算", "几何", "函数", "方程（组）", "三角函数", "导数", "细胞", "植物生理", "遗传", "观察工具", "种群"]);
const DEDICATED_PRESET_KEYS = new Set(["brake", "solenoid", "boardSlider", "projectile", "circuit", "feCuSO4", "tangent", "cellPlant", "cellAnimal"]);

function presetOptionLevels(option) {
  return option.dataset.level === "both" ? ["junior", "senior"] : [normalizeGradeLevel(option.dataset.level)];
}

// 通用模板的菜单项只在模板已注册时出现，避免出现点了也无法生成的条目
function presetOptionAvailable(option) {
  const key = option.dataset.preset;
  return DEDICATED_PRESET_KEYS.has(key) || Boolean(GENERIC_TEMPLATES[key]);
}

function syncPresetOptionText(option, level) {
  const meta = option.querySelector(":scope > small");
  if (!meta) return;
  const next = level === "junior" && option.dataset.metaJunior ? option.dataset.metaJunior : option.dataset.metaDefault;
  if (option.dataset.metaShown === next) return;
  option.dataset.metaShown = next;
  if (next === option.dataset.metaDefault) meta.innerHTML = next;
  else meta.textContent = next;
}

function currentPresetKey(subject = state.subject) {
  if (subject === "物理") return currentPhysicsPresetKey();
  const generic = activeGenericTemplate(subject);
  if (generic) return generic.id;
  if (subject === "化学") return "feCuSO4";
  if (subject === "数学") return "tangent";
  return state.cellType === "animal" ? "cellAnimal" : "cellPlant";
}

function presetBlockRank(block) {
  const index = PRESET_BLOCK_ORDER.indexOf(block);
  return index < 0 ? PRESET_BLOCK_ORDER.length : index;
}

function presetGroupNodes(options, level) {
  const blocks = new Map();
  options.forEach(option => {
    const block = option.dataset.block || "其他";
    if (!blocks.has(block)) blocks.set(block, []);
    blocks.get(block).push(option);
  });
  return [...blocks.entries()]
    .sort((left, right) => presetBlockRank(left[0]) - presetBlockRank(right[0]))
    .map(([block, items]) => {
      const group = document.createElement("div");
      group.className = "preset-group";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", `${GRADE_LEVEL_LABELS[level]} · ${block}`);
      const title = document.createElement("p");
      title.className = "preset-group-title";
      title.setAttribute("aria-hidden", "true");
      title.textContent = block;
      group.append(title, ...items);
      return group;
    });
}

function updatePresetScrollHint() {
  const dropdown = $("#physicsPresetDropdown");
  if (!dropdown) return;
  const more = dropdown.classList.contains("show") && dropdown.scrollHeight - dropdown.scrollTop - dropdown.clientHeight > 6;
  dropdown.classList.toggle("has-more", more);
}

function renderPresetMenu() {
  const dropdown = $("#physicsPresetDropdown");
  if (!dropdown) return;
  const subject = state.subject;
  const level = state.gradeLevel;
  const otherLevel = level === "junior" ? "senior" : "junior";
  const currentKey = currentPresetKey(subject);
  const options = PRESET_OPTIONS.filter(option => option.dataset.subject === subject && presetOptionAvailable(option));
  options.forEach(option => {
    syncPresetOptionText(option, level);
    option.hidden = option.dataset.preset === currentKey;
  });
  const visible = options.filter(option => !option.hidden);
  const mine = visible.filter(option => presetOptionLevels(option).includes(level));
  const others = visible.filter(option => !presetOptionLevels(option).includes(level));
  const head = document.createElement("p");
  head.className = "preset-menu-head";
  head.textContent = `${GRADE_LEVEL_LABELS[level]} · ${subject}实验`;
  const nodes = [head];
  if (mine.length) nodes.push(...presetGroupNodes(mine, level));
  else {
    const empty = document.createElement("p");
    empty.className = "preset-menu-empty";
    empty.textContent = others.length
      ? `${GRADE_LEVEL_LABELS[level]}${subject}暂无其他实验，可在下方查看${GRADE_LEVEL_LABELS[otherLevel]}实验，或直接输入题目。`
      : `${subject}暂无其他预设实验，可以直接输入题目。`;
    nodes.push(empty);
  }
  if (others.length) {
    const details = document.createElement("details");
    details.className = "preset-other";
    const key = `${subject}:${otherLevel}`;
    details.open = state.presetOtherOpen === key || !mine.length;
    const summary = document.createElement("summary");
    summary.textContent = `${GRADE_LEVEL_LABELS[otherLevel]}实验（${others.length} 个）`;
    details.append(summary, ...presetGroupNodes(others, otherLevel));
    details.addEventListener("toggle", () => {
      state.presetOtherOpen = details.open ? key : "";
      updatePresetScrollHint();
    });
    nodes.push(details);
  }
  // 当前实验不重复列出，但节点仍留在菜单里（带 hidden），与按 [data-preset] 查找的旧代码和验收脚本保持一致
  nodes.push(...options.filter(option => option.hidden));
  const hint = document.createElement("p");
  hint.className = "preset-scroll-hint";
  hint.setAttribute("aria-hidden", "true");
  const hintText = document.createElement("span");
  hintText.textContent = "向下滚动查看更多";
  hint.append(hintText);
  nodes.push(hint);
  dropdown.replaceChildren(...nodes);
  $("#physicsPresetToggle")?.setAttribute("aria-label", `展开${subject}预设实验`);
  updatePresetScrollHint();
}

function updatePhysicsPresetOption() {
  renderPresetMenu();
}

function togglePhysicsPresetDropdown() {
  const dropdown = $("#physicsPresetDropdown");
  const toggle = $("#physicsPresetToggle");
  if (!dropdown || !toggle) return;
  const opening = !dropdown.classList.contains("show");
  dropdown.classList.toggle("show", opening);
  dropdown.setAttribute("aria-hidden", String(!opening));
  toggle.classList.toggle("open", opening);
  toggle.setAttribute("aria-expanded", String(opening));
  if (opening) {
    renderPresetMenu();
    dropdown.scrollTop = 0;
  }
  updatePresetScrollHint();
}

function preselectBrakeQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("物理", { presetQuestion: false });
  state.subject = "物理";
  state.physicsTemplate = "brake";
  state.brakeMode = "constant";
  state.brakeAsk = null;
  state.brakeGravity = 9.8;
  state.brakeMass = 1000;
  state.p1 = 20;
  state.p2 = 5;
  syncPhysicsBrakeContent(20, 5);
  $("#questionInput").value = buildPhysicsBrakeQuestionText(20, 5);
  $("#problemText").textContent = "已预选刹车距离题，点击“生成实验”后将生成运动过程可视化场景。";
  setActiveSubjectTab("物理");
  clearRecognitionFeedback();
  updatePhysicsPresetOption();
  showToast("已预选默认刹车距离题目");
}

function preselectSolenoidQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("物理", { presetQuestion: false });
  state.subject = "物理";
  state.physicsTemplate = "solenoid";
  state.p1 = 0.5;
  state.p2 = 200;
  state.solenoidViewEnd = "left";
  state.solenoidWindingDirection = "counterclockwise";
  state.solenoidHasCore = false;
  state.solenoidPaused = false;
  state.solenoidRotateX = 0;
  state.solenoidRotateY = 0;
  state.solenoidZoom = 1;
  syncPhysicsSolenoidContent(0.5, 200, {
    viewEnd: "left",
    windingDirection: "counterclockwise",
    hasCore: false
  });
  const question = buildSolenoidQuestionText(solenoidModel(0.5, 200, "left", "counterclockwise", false));
  $("#questionInput").value = question;
  $("#problemText").textContent = "已预选通电螺线管题，点击“生成实验”后将生成电磁学可视化场景。";
  setActiveSubjectTab("物理");
  clearRecognitionFeedback();
  updatePhysicsPresetOption();
  showToast("已预选默认通电螺线管题目");
}

function preselectBoardSliderQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("物理", { presetQuestion: false });
  state.subject = "物理";
  state.physicsTemplate = "boardSlider";
  state.boardSliderParams = { ...BOARD_SLIDER_DEFAULTS };
  state.p1 = BOARD_SLIDER_DEFAULTS.initialSpeed;
  state.p2 = BOARD_SLIDER_DEFAULTS.boardLength;
  syncPhysicsBoardSliderContent(state.boardSliderParams);
  $("#questionInput").value = BOARD_SLIDER_DEFAULT_QUESTION;
  $("#problemText").textContent = "已预选木板—滑块相对运动题，点击“生成实验”后将生成双物体运动与临界判定场景。";
  setActiveSubjectTab("物理");
  clearRecognitionFeedback();
  updatePhysicsPresetOption();
  showToast("已预选木板—滑块相对运动题目");
}

function preselectProjectileQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("物理", { presetQuestion: false });
  state.subject = "物理";
  state.physicsTemplate = "projectile";
  state.projectileGravity = PROJECTILE_LIMITS.gravity;
  state.projectileAsk = null;
  state.p1 = 12;
  state.p2 = 20;
  syncPhysicsProjectileContent(12, 20);
  $("#questionInput").value = buildPhysicsProjectileQuestionText(12, 20);
  $("#problemText").textContent = "已预选平抛运动题，点击“生成实验”后将生成轨迹与分运动可视化。";
  setActiveSubjectTab("物理");
  clearRecognitionFeedback();
  updatePhysicsPresetOption();
  showToast("已预选默认平抛运动题目");
}

function preselectCircuitQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("物理", { presetQuestion: false });
  state.subject = "物理";
  state.physicsTemplate = "circuit";
  state.circuitSolve = null;
  state.p1 = 6;
  state.p2 = 3;
  syncPhysicsCircuitContent(6, 3);
  $("#questionInput").value = buildPhysicsCircuitQuestionText(6, 3);
  $("#problemText").textContent = "已预选欧姆定律电路题，点击“生成实验”后将生成电路变量可视化。";
  setActiveSubjectTab("物理");
  clearRecognitionFeedback();
  updatePhysicsPresetOption();
  showToast("已预选默认欧姆定律题目");
}

// 预选任一学科的通用模板：重置固定条件，按模板默认参数填入题目
function preselectGenericQuestion(id) {
  const template = extraPhysicsTemplate(id);
  if (!template) return;
  const subject = template.subject;
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState(subject, { presetQuestion: false });
  state.subject = subject;
  // 双学段模板按当前学段选择讲法（如摩擦：初中探究影响因素，高中 f = μF压）
  applyGenericPresetState(id, state.gradeLevel);
  $("#questionInput").value = buildGenericQuestionText(id, state.p1, state.p2);
  $("#problemText").textContent = `已预选${template.menuTitle}，点击“生成实验”后将生成${template.block}可视化场景。`;
  setActiveSubjectTab(subject);
  clearRecognitionFeedback();
  updatePhysicsPresetOption();
  showToast(`已预选${template.menuTitle}`);
}

// 化学、数学、生物的专用实验预选：与切换学科时的默认题一致，只是换成菜单里选中的那一项
function preselectChemistryQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("化学", { presetQuestion: true });
  $("#problemText").textContent = "已预选铁与硫酸铜定量反应，点击“生成实验”后将生成反应过程与定量结论。";
  showToast("已预选铁与硫酸铜定量反应");
}

function preselectMathTangentQuestion() {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("数学", { presetQuestion: false });
  state.p1 = 3;
  state.p2 = 1;
  state.mathModel = createMathModel(defaultMathSpec());
  syncMathContent(3, state.mathModel);
  $("#questionInput").value = SUBJECTS["数学"].question;
  $("#problemText").textContent = "已预选函数切线斜率题，点击“生成实验”后将生成函数图像与切线。";
  setActiveSubjectTab("数学");
  clearRecognitionFeedback();
  showToast("已预选函数切线斜率题");
}

function preselectBiologyQuestion(type) {
  clearDemoTimers();
  pauseExperiment();
  applyWaitingState("生物", { presetQuestion: false });
  state.cellType = type === "animal" ? "animal" : "plant";
  state.cellLevel = normalizeCellLevel(state.gradeLevel);
  state.cellLevelLocked = false;
  syncBiologyContent(state.cellType, state.cellLevel);
  state.p1 = -10;
  state.p2 = currentCellOrganelles().length;
  state.selectedOrganelle = defaultOrganelleForCellType();
  resetBiologyCellModel();
  $("#questionInput").value = SUBJECTS["生物"].question;
  $("#problemText").textContent = `已预选${CELL_TYPE_LABELS[state.cellType]}结构识别（${CELL_LEVEL_LABELS[state.cellLevel]}），点击“生成实验”后将生成细胞模型。`;
  setActiveSubjectTab("生物");
  clearRecognitionFeedback();
  showToast(`已预选${CELL_TYPE_LABELS[state.cellType]}结构识别`);
}

function applyPhysicsPresetChoice(option) {
  if (!option) return;
  const preset = option.dataset.preset;
  hidePhysicsPresetDropdown();
  if (preset === "solenoid") preselectSolenoidQuestion();
  else if (preset === "boardSlider") preselectBoardSliderQuestion();
  else if (preset === "projectile") preselectProjectileQuestion();
  else if (preset === "circuit") preselectCircuitQuestion();
  else if (preset === "brake") preselectBrakeQuestion();
  else if (preset === "feCuSO4") preselectChemistryQuestion();
  else if (preset === "tangent") preselectMathTangentQuestion();
  else if (preset === "cellPlant" || preset === "cellAnimal") preselectBiologyQuestion(preset === "cellAnimal" ? "animal" : "plant");
  else if (GENERIC_TEMPLATES[preset]) preselectGenericQuestion(preset);
  else return;
  state.presetOrigin = "menu";
  state.presetKey = preset;
  state.presetQuestionText = $("#questionInput").value;
}
