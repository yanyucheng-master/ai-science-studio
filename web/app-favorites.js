/* 大师实验室 · 收藏（2026-12-13 从 app.js 拆出，代码逐字未改）。
   收藏的存储键与上限、旧版默认收藏的清理、读写本机收藏、当前实验的收藏记录、收藏列表渲染与收藏按钮。
   收藏列表变量 `let favoriteRecords = loadFavoriteRecords();` 和收藏相关的事件绑定仍在 app.js 原位：
   loadFavoriteRecords 会用到 app.js 里的 SUBJECTS，必须等 app.js 执行到那里再读取。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

const FAVORITES_STORAGE_KEY = "master-lab-favorites-v1";
const FAVORITE_LIMIT = 8;
const FAVORITE_VISUALS = new Set(["brake", "gravity", "solenoid", "circuit", "flask", "math", "cell", "physics"]);
// 仅用于清理旧版自动填充的完整记录，不作为新访客的收藏或推荐。
const LEGACY_DEFAULT_FAVORITES = Object.freeze([
  {
    subject: "物理",
    question: "一辆汽车以 20m/s 的速度行驶，紧急刹车后加速度大小为 5m/s²，求刹车距离。",
    title: "刹车距离实验 · 速度如何归零",
    detail: "物理 · 运动学模板",
    visual: "brake"
  },
  {
    subject: "化学",
    question: "将 5.6g 铁粉加入含有 0.20mol 硫酸铜的溶液中，充分反应。请计算最多生成多少 mol 铜？生成铜的质量是多少？并判断哪种反应物过量。",
    title: "铁与硫酸铜定量反应",
    detail: "化学 · 定量反应模板",
    visual: "flask"
  }
]);

function normalizeFavoriteQuestion(question) {
  return String(question || "").replace(/\s+/g, " ").trim().slice(0, 1200);
}

function favoriteRecordId(subject, question) {
  return `${subject}::${encodeURIComponent(normalizeFavoriteQuestion(question))}`;
}

function sanitizeFavoriteRecord(record) {
  const subject = typeof record?.subject === "string" && SUBJECTS[record.subject] ? record.subject : "";
  const question = normalizeFavoriteQuestion(record?.question);
  if (!subject || !question) return null;
  const title = String(record?.title || SUBJECTS[subject].title || "已收藏实验").trim().slice(0, 80);
  const detail = String(record?.detail || `${subject} · 典型题型模板`).trim().slice(0, 80);
  const visual = FAVORITE_VISUALS.has(record?.visual) ? record.visual : subject === "化学" ? "flask" : subject === "数学" ? "math" : subject === "生物" ? "cell" : "physics";
  // 实验键（预设或模板 id）只用于显示该实验的图标；旧记录没有时按标题匹配，仍匹配不到就用学科图标
  const preset = typeof record?.preset === "string" && /^[A-Za-z][\w-]{0,47}$/.test(record.preset) ? record.preset : "";
  const jouleComparison = subject === "物理" && record?.jouleComparison
    ? window.MasterLabJouleQuestions?.comparison(question, record.jouleComparison)
    : null;
  return {
    id: favoriteRecordId(subject, question), subject, question, title, detail, visual,
    ...(preset ? { preset } : {}),
    ...(jouleComparison ? { jouleComparison } : {})
  };
}

function loadFavoriteRecords() {
  try {
    const stored = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    const source = stored === null ? [] : JSON.parse(stored);
    if (!Array.isArray(source)) return [];
    const records = source.map(sanitizeFavoriteRecord).filter(Boolean);
    // 完整匹配旧默认项，避免仅凭同题或同名删除用户保存的实验。
    const saved = records.filter(record => !LEGACY_DEFAULT_FAVORITES.some(legacy =>
      record.subject === legacy.subject
      && record.question === normalizeFavoriteQuestion(legacy.question)
      && record.title === legacy.title
      && record.detail === legacy.detail
      && record.visual === legacy.visual
    ));
    const limited = saved.slice(0, FAVORITE_LIMIT);
    if (saved.length !== records.length) {
      try {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(limited));
      } catch {
        // 存储不可写时仍使用清理后的本页记录，不丢弃其余收藏。
      }
    }
    return limited;
  } catch {
    return [];
  }
}

function persistFavoriteRecords() {
  try {
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteRecords));
  } catch {
    showToast("收藏已更新，但当前浏览器无法长期保存");
  }
}

function favoriteVisualForCurrentExperiment() {
  if (state.subject === "化学") return "flask";
  if (state.subject === "数学") return "math";
  if (state.subject === "生物") return "cell";
  if (state.physicsTemplate === "solenoid") return "solenoid";
  if (state.physicsTemplate === "circuit") return "circuit";
  if (state.physicsTemplate === "projectile") return "gravity";
  if (state.physicsTemplate === "brake" || state.physicsTemplate === "boardSlider") return "brake";
  return "physics";
}

function currentFavoriteRecord() {
  const hasActiveExperiment = state.hasGenerated && !document.body.classList.contains("awaiting-generation");
  const jouleActive = hasActiveExperiment && activeGenericId() === "jouleHeating";
  const question = normalizeFavoriteQuestion(hasActiveExperiment && !jouleActive && activeGenericTemplate()?.resetToQuestion
    ? buildGenericQuestionText() : state.generatedQuestion || (hasActiveExperiment ? $("#questionInput")?.value : ""));
  if (!hasActiveExperiment || !question) return null;
  const subject = state.subject;
  const title = String($("#experimentTitle")?.textContent || config()?.title || "实验记录").trim();
  const engine = String(config()?.engine || "典型题型模板").trim();
  return sanitizeFavoriteRecord({
    subject,
    question,
    title,
    detail: `${subject} · ${engine}`,
    visual: favoriteVisualForCurrentExperiment(),
    preset: currentPresetKey(subject),
    ...(jouleActive ? {
      jouleComparison: { params: [state.p1, state.p2], mode: jouleComparisonMode() }
    } : {})
  });
}

// 旧收藏没有记录实验键：按实验名对照通用模板与预设菜单（专用模板的实验名与菜单文字相同）
function favoritePresetFromTitle(record) {
  const title = String(record.title || "").trim();
  if (!title) return "";
  try {
    const template = Object.values(GENERIC_TEMPLATES).find(item => item?.subject === record.subject && item.title === title);
    if (template?.id) return template.id;
    const option = PRESET_OPTIONS.find(node => node.dataset.subject === record.subject
      && node.querySelector(":scope > span")?.textContent.trim() === title);
    if (option) return option.dataset.preset;
    // 化学、数学、生物的专用模板按学段改写实验名，与菜单文字不同
    const dedicated = [["化学", /铁与硫酸铜/, "feCuSO4"], ["数学", /动点与切线/, "tangent"], ["生物", /^植物细胞/, "cellPlant"], ["生物", /^动物细胞/, "cellAnimal"]]
      .find(([subject, pattern]) => subject === record.subject && pattern.test(title));
    return dedicated?.[2] || "";
  } catch {
    return ""; // 页面初始化完成前（预设菜单尚未登记）不匹配
  }
}

function createFavoriteChevron() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "m9 18 6-6-6-6");
  svg.append(path);
  return svg;
}

function renderFavoriteList() {
  const list = $("#favoriteList");
  const empty = $("#favoriteEmpty");
  const count = $("#favoriteCount");
  if (!list || !empty || !count) return;

  const heading = $("#favoritesTitle");
  if (heading) heading.textContent = "已收藏的实验";
  count.textContent = `${favoriteRecords.length} 个`;
  empty.hidden = favoriteRecords.length > 0;
  list.replaceChildren();

  favoriteRecords.forEach(record => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "history-item favorite-item";
    button.dataset.favoriteId = record.id;
    button.dataset.subject = record.subject;
    button.dataset.question = record.question;
    button.setAttribute("aria-label", `载入收藏实验：${record.title}`);

    const visual = document.createElement("span");
    visual.className = `history-visual ${record.visual}`;
    visual.setAttribute("aria-hidden", "true");
    const iconKey = record.preset || favoritePresetFromTitle(record);
    if (iconKey && window.MasterLabExperimentIcons?.has(iconKey)) window.MasterLabExperimentIcons.apply(visual, iconKey, record.subject);

    const copy = document.createElement("div");
    const title = document.createElement("strong");
    const detail = document.createElement("small");
    title.textContent = record.title;
    detail.textContent = record.detail;
    copy.append(title, detail);

    button.append(visual, copy, createFavoriteChevron());
    list.append(button);
  });
}

function syncFavoriteState() {
  const current = currentFavoriteRecord();
  state.favorite = Boolean(current && favoriteRecords.some(record => record.id === current.id));
  $$(".favorite-item").forEach(item => {
    item.classList.toggle("current", Boolean(current && item.dataset.favoriteId === current.id));
  });
  [$("#promptFavoriteButton"), $("#favoriteButton")].filter(Boolean).forEach(button => {
    button.classList.toggle("selected", state.favorite);
    button.setAttribute("aria-pressed", String(state.favorite));
    const label = !current ? "生成实验后可收藏" : state.favorite ? "取消收藏当前实验" : "收藏当前实验";
    button.setAttribute("aria-label", label);
    button.title = label;
  });
}

function toggleCurrentFavorite(event) {
  event?.preventDefault?.();
  event?.stopPropagation?.();
  const current = currentFavoriteRecord();
  if (!current) {
    showToast("请先生成实验，再收藏当前实验");
    return;
  }
  const index = favoriteRecords.findIndex(record => record.id === current.id);
  if (index >= 0) {
    favoriteRecords.splice(index, 1);
  } else {
    favoriteRecords.unshift(current);
    favoriteRecords = favoriteRecords.slice(0, FAVORITE_LIMIT);
  }
  persistFavoriteRecords();
  renderFavoriteList();
  syncFavoriteState();
  const trigger = event?.currentTarget;
  if (trigger instanceof HTMLElement) {
    trigger.classList.remove("favorite-pulse");
    void trigger.offsetWidth;
    trigger.classList.add("favorite-pulse");
    window.setTimeout(() => trigger.classList.remove("favorite-pulse"), 520);
  }
  showToast(state.favorite ? "已收藏到右侧实验列表" : "已取消收藏");
}
