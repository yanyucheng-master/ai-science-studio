/* 手机端外壳（2026-10-25）：题目输入框自动增高、生成前的快速开始、题干折叠、全屏按钮位置、平抛示意图取景、底部快捷条、取消小窗。
   2026-12-07：实验库从首页移到顶栏按钮打开的独立页面；横屏手机同样使用手机版，实验页改为左画面、右操作。
   只读写 app.js 已有的全局状态与函数，不改动实验计算；宽屏下除 Enter 生成外不改变原有行为。 */
(() => {
  "use strict";

  // 手机（竖屏 ≤640px，或横屏矮屏触屏）用手机版；平板与电脑用宽屏版。与 app.js 的 phoneLabLayout() 同一条件。
  const phoneQuery = window.matchMedia("(max-width: 640px), (orientation: landscape) and (max-height: 500px) and (pointer: coarse)");
  // 横屏手机：宽高比限制避免竖屏小手机弹出键盘、视口变矮时误判为横屏
  const landscapeQuery = window.matchMedia("(orientation: landscape) and (max-height: 500px) and (min-aspect-ratio: 4/3) and (pointer: coarse)");
  const isPhone = () => phoneQuery.matches;
  // 页面按“同一时刻只有一个待执行的动画帧”验收：手机外壳的测量与同步共用一帧，
  // 横竖屏切换时多项同步一起排队，也只挂一个帧。
  const frameTasks = new Set();
  let shellFrame = 0;
  function runFrameTasks() {
    shellFrame = 0;
    const tasks = [...frameTasks];
    frameTasks.clear();
    tasks.forEach(task => task());
  }
  function scheduleFrame(task) {
    frameTasks.add(task);
    if (!shellFrame) shellFrame = requestAnimationFrame(runFrameTasks);
  }
  const $ = (selector, root = document) => root.querySelector(selector);
  // app.js 是普通脚本，state、PRESET_OPTIONS 等顶层声明可直接按名称访问
  const appReady = () => typeof state !== "undefined" && typeof PRESET_OPTIONS !== "undefined";

  /* ---------- 题目输入框 ---------- */
  const input = $("#questionInput");
  function fitQuestion() {
    if (!input || input.tagName !== "TEXTAREA") return;
    if (!isPhone()) {
      // 宽屏保持原来的单行输入框外观：不折行，长题横向滚动
      input.setAttribute("wrap", "off");
      input.style.height = "";
      input.style.overflowY = "";
      return;
    }
    input.setAttribute("wrap", "soft");
    input.style.height = "auto";
    const style = getComputedStyle(input);
    const max = parseFloat(style.maxHeight) || Infinity;
    const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const wanted = input.scrollHeight + borders;
    input.style.height = `${Math.ceil(Math.min(wanted, max))}px`;
    input.style.overflowY = wanted > max + 1 ? "auto" : "hidden";
  }

  // 宽屏上这些同步都是一次性的轻量操作，直接执行，不占用动画帧（实验动画按“同一时刻只有一个待执行的动画帧”验收）
  function queueFit() {
    if (!isPhone()) { fitQuestion(); return; }
    scheduleFrame(fitQuestion);
  }

  if (input && input.tagName === "TEXTAREA") {
    // app.js 通过 .value 放入预设题；拦截赋值以便同步高度
    const native = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
    if (native?.get && native?.set) {
      Object.defineProperty(input, "value", {
        configurable: true,
        get() { return native.get.call(this); },
        set(next) { native.set.call(this, next); queueFit(); }
      });
    }
    input.addEventListener("input", queueFit);
    input.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
      if (event.shiftKey) {
        if (!isPhone()) event.preventDefault(); // 单行外观下不插入看不见的换行
        return;
      }
      event.preventDefault();
      if (isPhone()) input.blur();
      $("#generateButton")?.click();
    });
    queueFit();
    document.fonts?.ready?.then(queueFit).catch(() => {});
  }

  /* ---------- 实验库：顶栏按钮打开的独立页面 ---------- */
  // 首页保留与电脑相同的题目框（预填题、例题下拉、生成按钮）和“等待生成实验”区域；完整实验列表放在单独页面，
  // 可按学段、学科筛选，点一项直接生成。页面进入浏览历史：系统返回键、页内返回按钮都回到首页。
  const promptPanel = $(".prompt-panel");
  const appShell = $(".app-shell");
  const LIBRARY_SUBJECTS = ["物理", "化学", "数学", "生物"];
  const libraryButton = document.createElement("button");
  libraryButton.type = "button";
  libraryButton.className = "phone-only phone-library-button";
  libraryButton.setAttribute("aria-haspopup", "dialog");
  libraryButton.setAttribute("aria-label", "实验库");
  libraryButton.setAttribute("aria-controls", "phoneLibrary");
  libraryButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 4.5h4v15h-4zM9.5 4.5h4v15h-4zM15.3 5.9l3.4-.9 3.3 12.6-3.4.9z"/><path d="M3.5 8h4M9.5 8h4M3.5 16h4M9.5 16h4"/></svg><span>实验库</span>';
  $(".top-actions")?.prepend(libraryButton);

  const library = document.createElement("section");
  library.className = "phone-library";
  library.id = "phoneLibrary";
  library.hidden = true;
  library.setAttribute("role", "dialog");
  library.setAttribute("aria-modal", "true");
  library.setAttribute("aria-labelledby", "phoneLibraryTitle");
  library.innerHTML = `
    <div class="pl-sheet">
      <div class="pl-bar">
        <header class="pl-head">
          <button type="button" class="pl-back" aria-label="返回首页">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 18-6-6 6-6"/></svg><span>返回</span>
          </button>
          <h2 id="phoneLibraryTitle">实验库</h2>
          <div class="pl-grade" role="group" aria-label="学段">
            <button type="button" data-library-grade="junior" aria-pressed="false">初中</button>
            <button type="button" data-library-grade="senior" aria-pressed="false">高中</button>
          </div>
        </header>
        <div class="pl-subjects" role="tablist" aria-label="学科">
          ${LIBRARY_SUBJECTS.map(subject => `<button type="button" role="tab" data-library-subject="${subject}" aria-selected="false" aria-controls="phoneLibraryList">${subject}</button>`).join("")}
        </div>
      </div>
      <p class="pl-count" aria-live="polite"></p>
      <div class="pl-list" id="phoneLibraryList" role="tabpanel" aria-labelledby="phoneLibraryTitle"></div>
      <p class="pl-note">点一项直接生成实验；也可以回到首页输入自己的题目。</p>
    </div>`;
  document.body.append(library);
  const libraryList = $(".pl-list", library);
  const libraryBack = $(".pl-back", library);
  const libraryCount = $(".pl-count", library);
  let librarySubject = "";
  let libraryKey = "";
  let libraryReturnFocus = null;
  let homeView = null;
  let selectingPreset = false;
  const libraryOpen = () => !library.hidden;

  function rememberHome(source) {
    homeView = { source, subject: state.subject, draft: input.value, scroll: scrollY, focus: document.activeElement,
      librarySubject, libraryScroll: library.scrollTop };
  }
  $("#generateButton").addEventListener("click", () => {
    if (phoneLabLayout() && !selectingPreset && !state.hasGenerated) rememberHome("question");
  }, true);

  function libraryOptions(subject, level) {
    return PRESET_OPTIONS.filter(option => option.dataset.subject === subject
      && (typeof presetOptionAvailable !== "function" || presetOptionAvailable(option))
      && (typeof presetOptionLevels !== "function" || presetOptionLevels(option).includes(level)));
  }

  function libraryItem(option, subject) {
    if (typeof syncPresetOptionText === "function") syncPresetOptionText(option, state.gradeLevel);
    const item = document.createElement("button");
    item.type = "button";
    item.className = "pl-item";
    item.dataset.libraryPreset = option.dataset.preset;
    item.dataset.subject = subject;
    const icon = document.createElement("span");
    icon.className = "pl-icon";
    icon.setAttribute("aria-hidden", "true");
    window.MasterLabExperimentIcons?.apply(icon, option.dataset.preset, subject);
    const text = document.createElement("span");
    text.className = "pl-text";
    const title = document.createElement("strong");
    const name = option.querySelector(":scope > span")?.textContent.trim() || option.dataset.preset;
    const [shortName, description] = name.split(/\s*[:：·]\s*/, 2);
    title.textContent = shortName;
    const meta = document.createElement("small");
    if (description) meta.textContent = description;
    else meta.innerHTML = option.querySelector(":scope > small")?.innerHTML || "";
    text.append(title, meta);
    const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    chevron.setAttribute("viewBox", "0 0 24 24");
    chevron.setAttribute("aria-hidden", "true");
    chevron.classList.add("pl-chevron");
    chevron.innerHTML = '<path d="m9 18 6-6-6-6"/>';
    item.append(icon, text, chevron);
    return item;
  }

  function renderLibrary(force = false) {
    if (!appReady()) return;
    const subject = librarySubject || state.subject;
    const level = state.gradeLevel;
    library.dataset.subject = subject;
    library.querySelectorAll("[data-library-grade]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.libraryGrade === level));
    });
    library.querySelectorAll("[data-library-subject]").forEach(button => {
      const active = button.dataset.librarySubject === subject;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    const key = `${subject}|${level}`;
    if (!force && key === libraryKey) return;
    libraryKey = key;
    const options = libraryOptions(subject, level);
    const blocks = new Map();
    options.forEach(option => {
      const block = option.dataset.block || "其他";
      if (!blocks.has(block)) blocks.set(block, []);
      blocks.get(block).push(option);
    });
    const rank = block => (typeof presetBlockRank === "function" ? presetBlockRank(block) : 0);
    const groups = [...blocks.entries()].sort((left, right) => rank(left[0]) - rank(right[0])).map(([block, items]) => {
      const group = document.createElement("div");
      group.className = "pl-group";
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", block);
      const heading = document.createElement("p");
      heading.className = "pl-group-title";
      heading.setAttribute("aria-hidden", "true");
      heading.textContent = block;
      group.append(heading, ...items.map(option => libraryItem(option, subject)));
      return group;
    });
    libraryList.replaceChildren(...groups);
    libraryCount.textContent = options.length ? `${level === "junior" ? "初中" : "高中"}${subject} · ${options.length} 个实验` : "";
    if (!options.length) {
      const empty = document.createElement("p");
      empty.className = "pl-empty";
      empty.textContent = `${level === "junior" ? "初中" : "高中"}暂无${subject}实验，可切换学段查看。`;
      libraryList.append(empty);
    }
  }

  function showLibrary({ focusItem = "", scroll = 0 } = {}) {
    if (!appReady()) return;
    if (!libraryOpen()) libraryReturnFocus = document.activeElement;
    library.hidden = false;
    document.body.classList.add("library-open");
    if (appShell) appShell.inert = true;
    renderLibrary(true);
    library.scrollTop = scroll;
    const target = focusItem ? libraryList.querySelector(`[data-library-preset="${CSS.escape(focusItem)}"]`) : null;
    (target || libraryBack).focus({ preventScroll: true });
  }

  function hideLibrary({ restoreFocus = true } = {}) {
    if (!libraryOpen()) return;
    library.hidden = true;
    document.body.classList.remove("library-open");
    if (appShell && !document.body.classList.contains("ai-tutor-route")) appShell.inert = false;
    // 返回到的元素不可见（例如从实验页回来时记下的是实验页的返回按钮）就交给顶栏的实验库按钮
    const visible = node => node?.isConnected && node.getClientRects().length > 0 && !node.closest("[inert]");
    if (restoreFocus) (visible(libraryReturnFocus) ? libraryReturnFocus : libraryButton).focus({ preventScroll: true });
    libraryReturnFocus = null;
  }

  function openLibrary() {
    if (!phoneLabLayout() || state.hasGenerated || libraryOpen()) return;
    if ($("#generateButton").classList.contains("loading")) return;
    librarySubject = state.subject;
    showLibrary();
    // 进入浏览历史：系统返回键回到首页
    const { phoneExperiment, phoneOwnQuestion, ...rest } = history.state || {};
    history.pushState({ ...rest, phoneLibrary: true }, "");
  }

  function closeLibrary() {
    if (!libraryOpen()) return;
    if (history.state?.phoneLibrary) history.back();
    else hideLibrary();
  }

  libraryButton.addEventListener("click", openLibrary);
  libraryBack.addEventListener("click", closeLibrary);
  library.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); closeLibrary(); }
  });
  library.querySelector(".pl-grade").addEventListener("click", event => {
    const button = event.target.closest("[data-library-grade]");
    if (button && button.dataset.libraryGrade !== state.gradeLevel) setGradeLevel(button.dataset.libraryGrade);
  });
  const subjectButtons = [...library.querySelectorAll("[data-library-subject]")];
  library.querySelector(".pl-subjects").addEventListener("click", event => {
    const button = event.target.closest("[data-library-subject]");
    if (!button || button.dataset.librarySubject === librarySubject) return;
    librarySubject = button.dataset.librarySubject;
    library.scrollTop = 0;
    renderLibrary();
  });
  library.querySelector(".pl-subjects").addEventListener("keydown", event => {
    const index = subjectButtons.indexOf(document.activeElement);
    if (index < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? subjectButtons.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + subjectButtons.length) % subjectButtons.length;
    subjectButtons[next].click();
    subjectButtons[next].focus();
  });

  libraryList.addEventListener("click", event => {
    const item = event.target.closest("[data-library-preset]");
    if (!item || !appReady()) return;
    const subject = item.dataset.subject;
    const option = PRESET_OPTIONS.find(node => node.dataset.preset === item.dataset.libraryPreset && node.dataset.subject === subject);
    if (!option || typeof applyPhysicsPresetChoice !== "function") return;
    if ($("#generateButton").classList.contains("loading")) return;
    rememberHome("library");
    homeView.libraryItem = option.dataset.preset;
    // 保留实验库这一条浏览历史：从实验页返回时回到这里
    hideLibrary({ restoreFocus: false });
    selectingPreset = true;
    try {
      applyPhysicsPresetChoice(option);
      $("#generateButton").click();
    } finally { selectingPreset = false; }
  });

  /* 实验库列表在手机上排在输入框下方，打开时可能伸出屏幕底部：立即滚到能完整看到列表的位置 */
  const presetDropdown = $("#physicsPresetDropdown");
  function keepDropdownInView() {
    if (!isPhone() || !presetDropdown?.classList.contains("show")) return;
    const rect = presetDropdown.getBoundingClientRect();
    const margin = 8;
    let delta = 0;
    if (rect.bottom > innerHeight - margin) delta = Math.min(rect.bottom - (innerHeight - margin), rect.top - margin);
    else if (rect.top < margin) delta = rect.top - margin;
    if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: "instant" });
  }
  if (presetDropdown) {
    let wasOpen = presetDropdown.classList.contains("show");
    new MutationObserver(() => {
      const open = presetDropdown.classList.contains("show");
      if (open && !wasOpen) keepDropdownInView();
      wasOpen = open;
    }).observe(presetDropdown, { attributes: true, attributeFilter: ["class"] });
  }

  /* ---------- 题干折叠 ---------- */
  const problem = $("#problemText");
  const originalProblem = document.createElement("p");
  originalProblem.id = "phoneOriginalQuestion";
  problem.after(originalProblem);
  const problemToggle = document.createElement("button");
  problemToggle.type = "button";
  problemToggle.className = "problem-toggle";
  problemToggle.hidden = true;
  problemToggle.setAttribute("aria-controls", "problemText");
  originalProblem.after(problemToggle);

  function syncProblemToggle() {
    if (!problem) return;
    const own = document.body.classList.contains("phone-own-question");
    const visibleProblem = own ? originalProblem : problem;
    const expanded = visibleProblem.classList.contains("is-expanded");
    if (!phoneLabLayout()) {
      problemToggle.hidden = true;
      return;
    }
    problemToggle.hidden = false;
    problemToggle.setAttribute("aria-controls", visibleProblem.id);
    problemToggle.textContent = expanded ? "收起题目" : own ? "展开原题" : "查看题目";
    problemToggle.setAttribute("aria-expanded", String(expanded));
  }

  function queueProblemSync() {
    if (!isPhone()) { syncProblemToggle(); return; }
    scheduleFrame(syncProblemToggle);
  }

  problemToggle.addEventListener("click", () => {
    const visibleProblem = document.body.classList.contains("phone-own-question") ? originalProblem : problem;
    visibleProblem.classList.toggle("is-expanded");
    syncProblemToggle();
  });
  if (problem) {
    new MutationObserver(() => {
      problem.classList.remove("is-expanded");
      queueProblemSync();
    }).observe(problem, { childList: true, characterData: true, subtree: true });
  }

  /* ---------- 底部快捷条：换题 / 问导师 ---------- */
  const dock = document.createElement("nav");
  dock.className = "mobile-dock";
  dock.setAttribute("aria-label", "快捷操作");
  dock.innerHTML = `
    <button type="button" class="mobile-dock-edit">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>
      <span>换题</span>
    </button>
    <button type="button" class="mobile-dock-ai">
      <b aria-hidden="true">AI</b>
      <span>问导师</span>
    </button>`;
  document.body.append(dock);

  const dockBlocked = () => Boolean($("dialog[open], .modal-backdrop.show, #photoCamera:not([hidden]), #generationOverlay.show"))
    || ["announcements-open", "photo-camera-open", "ai-tutor-route"].some(name => document.body.classList.contains(name));
  $(".mobile-dock-edit", dock).addEventListener("click", () => {
    if (dockBlocked()) return;
    if (phoneLabLayout() && state.hasGenerated) { $(".phone-back").click(); return; }
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  $(".mobile-dock-ai", dock).addEventListener("click", () => {
    if (!dockBlocked()) $("#aiTutorEntryButton")?.click();
  });

  if (promptPanel && "IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      document.body.classList.toggle("prompt-offscreen", !entry.isIntersecting);
    }, { rootMargin: "-40px 0px 0px 0px" }).observe(promptPanel);
    // 只在看思维链、导师卡时出现，避免挡住实验卡底部的参数
    const insight = $(".insight-column");
    if (insight) {
      new IntersectionObserver(entries => {
        const entry = entries[entries.length - 1];
        document.body.classList.toggle("insight-inview", entry.isIntersecting);
      }, { rootMargin: "0px 0px -35% 0px" }).observe(insight);
    }
  }

  /* ---------- 全屏按钮：手机上移到收藏、分享那一排 ---------- */
  // 播放栏里的全屏按钮（可播放实验）和场景右上角的全屏按钮（静态实验）原来分在两处，
  // 场景角上的按钮会压住说明文字。手机上统一放到标题区，宽屏时放回原位。
  const headerTools = $(".experiment-card .header-tools");
  const transport = $(".experiment-card .transport");
  const fullscreenButtons = ["#fullscreenButton", "#sceneFullscreenButton"].map(selector => {
    const el = $(selector);
    return el ? { el, parent: el.parentNode, next: el.nextSibling } : null;
  }).filter(Boolean);

  function syncTransportFlag() {
    // 手动分步实验的全屏入口位于标题栏，其余实验跟随播放栏显隐。
    const visible = document.body.classList.contains("experiment-step-playback")
      || Boolean(transport) && getComputedStyle(transport).display !== "none";
    document.body.classList.toggle("transport-visible", visible);
  }
  function queueTransportFlag() {
    if (!document.body.classList.contains("fullscreen-in-header")) return; // 只有按钮移到标题区时才用得到
    scheduleFrame(syncTransportFlag);
  }

  // 竖屏手机（≤640px）和横屏手机（矮屏、触屏）都放在标题区；横屏全屏时标题区在右侧，退出按钮也在那里
  const headerQuery = matchMedia("(max-width: 640px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)");
  const buttonsInHeader = () => headerQuery.matches || document.body.classList.contains("experiment-step-playback");

  function placeFullscreenButtons() {
    if (!headerTools) return;
    const phone = buttonsInHeader();
    fullscreenButtons.slice().reverse().forEach(item => {
      if (phone) {
        if (item.el.parentNode !== headerTools) headerTools.prepend(item.el);
      } else if (item.el.parentNode !== item.parent) {
        const anchor = item.next && item.next.parentNode === item.parent ? item.next : null;
        item.parent.insertBefore(item.el, anchor);
      }
    });
    document.body.classList.toggle("fullscreen-in-header", phone);
    syncTransportFlag();
  }

  /* ---------- 平抛示意图：手机上按实际内容取景 ---------- */
  // 示意图的 viewBox 是 640×290 的横幅，轨迹只占左侧一小块；手机画面接近方形，按比例缩放后轨迹很小、上下大片留白。
  // 手机上改为按轨迹、平台、高度标注和速度矢量的实际范围取景，并让画面高度跟随取景比例。几何计算本身不变。
  const projectileSvg = $("#projectileStage .projectile-diagram");
  const projectileWorld = $("#projectileStage .projectile-world");
  const projectileViewBox = projectileSvg?.getAttribute("viewBox") || "0 0 640 290";
  let projectileKey = "";

  function fitProjectile() {
    if (!projectileSvg || !projectileWorld) return;
    if (!isPhone()) {
      if (projectileKey) {
        projectileSvg.setAttribute("viewBox", projectileViewBox);
        projectileWorld.style.removeProperty("--projectile-aspect");
        projectileKey = "";
      }
      return;
    }
    if (!projectileSvg.getClientRects().length) return; // 不可见时无法测量，等显示后再取景
    const prediction = projectileSvg.querySelector("#projectilePrediction");
    const vxPath = projectileSvg.querySelector("#projectileVx");
    const key = `${prediction?.getAttribute("d") || ""}|${vxPath?.getAttribute("d") || ""}|${projectileSvg.clientWidth}`;
    if (!prediction || key === projectileKey) return;
    try {
      const boxes = ["#projectilePrediction", "#projectilePlatform", "#projectileHeightText"]
        .map(selector => projectileSvg.querySelector(selector)?.getBBox())
        .filter(box => box && (box.width || box.height));
      if (!boxes.length) return;
      const dx = parseFloat(String(vxPath?.getAttribute("d") || "").split("H")[1]) || 0;
      // 上：小球半径与 vₓ 标注；右：落地点处的 vₓ 矢量及标注；下：落地时竖直速度矢量（几何函数限定最长 60）及标注
      const x0 = Math.min(...boxes.map(box => box.x)) - 8;
      const y0 = Math.min(...boxes.map(box => box.y)) - 30;
      const x1 = Math.max(...boxes.map(box => box.x + box.width)) + dx + 36;
      const y1 = Math.max(210, ...boxes.map(box => box.y + box.height)) + 60 + 22;
      const width = Math.max(120, x1 - x0);
      const height = Math.max(80, y1 - y0);
      projectileSvg.setAttribute("viewBox", `${x0.toFixed(1)} ${y0.toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`);
      projectileWorld.style.setProperty("--projectile-aspect", String(Math.min(2.4, Math.max(1.05, width / height)).toFixed(3)));
      projectileKey = key;
    } catch {
      // 测量失败时保持原取景
    }
  }
  function queueProjectileFit() {
    if (!isPhone()) { if (projectileKey) fitProjectile(); return; }
    scheduleFrame(fitProjectile);
  }
  if (projectileSvg) {
    const watch = ["#projectilePrediction", "#projectileVx"].map(selector => projectileSvg.querySelector(selector)).filter(Boolean);
    const observer = new MutationObserver(queueProjectileFit);
    watch.forEach(node => observer.observe(node, { attributes: true, attributeFilter: ["d"] }));
  }

  /* ---------- AI 导师：手机不提供小窗 ---------- */
  const tutorWorkspace = $("#aiTutorWorkspace");
  function leaveFloatingOnPhone() {
    if (!isPhone() || !tutorWorkspace?.classList.contains("is-floating")) return;
    $("#aiTutorPageButton")?.click(); // 已经是小窗时改为整页问答
  }
  if (tutorWorkspace) {
    new MutationObserver(leaveFloatingOnPhone).observe(tutorWorkspace, { attributes: true, attributeFilter: ["class"] });
  }

  /* ---------- 提示文字：手机上收藏列表在下方，不在右侧 ---------- */
  if (typeof window.showToast === "function") {
    const showToastOriginal = window.showToast;
    window.showToast = function (message, ...rest) {
      if (selectingPreset && phoneLabLayout()) return;
      const text = isPhone() && message === "已收藏到右侧实验列表" ? "已收藏，可在下方“已收藏的实验”中找到" : message;
      return showToastOriginal.call(this, text, ...rest);
    };
  }

  /* ---------- 示意图里的公式标注：跨过手机断点后按新字号重排 ---------- */
  // ScienceFormula 把带上下标的 SVG 文字拆成 tspan，位置和字号按排版当时的字号写死；
  // 手机样式会放大示意图文字，横竖屏切换跨过断点时需按现在的字号重排一次，否则字形还停在旧位置。
  function retypesetSceneFormulas() {
    const api = window.ScienceFormula;
    if (typeof api?.enhance !== "function") return;
    document.querySelectorAll("#scene svg text[data-math-source]").forEach(node => {
      const original = node.getAttribute("font-size");
      // 临时改动 font-size 属性让排版签名变化，触发按当前计算字号重排；随后还原属性再排一次
      node.setAttribute("font-size", getComputedStyle(node).fontSize);
      api.enhance(node);
      if (original === null) node.removeAttribute("font-size"); else node.setAttribute("font-size", original);
      api.enhance(node);
    });
  }

  const back = $(".phone-back");
  let inPhoneExperiment = false;
  function setQuestionOrigin(own) {
    document.body.classList.toggle("phone-own-question", own);
    originalProblem.textContent = own ? homeView?.draft || state.generatedQuestion : "";
    originalProblem.classList.remove("is-expanded");
    back.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 18-6-6 6-6"/></svg><span>${own ? "返回改题" : "实验库"}</span>`;
    back.setAttribute("aria-label", own ? "返回改题" : "返回实验库");
    $(".mobile-dock-edit span", dock).textContent = own ? "改题" : "换题";
    queueProblemSync();
  }
  window.addEventListener("masterlab:phone-experiment-open", () => {
    if (isExperimentShareRoute() || location.hash) return;
    hideLibrary({ restoreFocus: false });
    const own = homeView?.source === "question";
    if (own) homeView.draft = state.generatedQuestion;
    setQuestionOrigin(own);
    if (!history.state?.phoneExperiment) {
      const { phoneLibrary, ...rest } = history.state || {};
      history.pushState({ ...rest, phoneExperiment: state.subject, phoneOwnQuestion: own }, "");
    }
    inPhoneExperiment = true;
  });
  // 从实验页回到首页；实验是从实验库打开的，且是按浏览历史返回时，重新打开实验库并停在原来那一项
  function returnToLibrary({ reopenLibrary = false } = {}) {
    if (!state.hasGenerated) return;
    inPhoneExperiment = false;
    saveCurrentSubjectSnapshot();
    const previous = homeView;
    const editing = document.body.classList.contains("phone-own-question");
    setQuestionOrigin(false);
    applyWaitingState(previous?.subject || state.subject);
    input.value = previous?.draft || "";
    closeDisclosures();
    window.scrollTo({ top: previous?.scroll || 0, behavior: "instant" });
    if (reopenLibrary && previous?.source === "library") {
      librarySubject = previous.librarySubject || state.subject;
      showLibrary({ focusItem: previous.libraryItem, scroll: previous.libraryScroll || 0 });
      return;
    }
    const origin = previous?.focus;
    const target = editing ? input
      : origin?.isConnected && !origin.matches("body") && !library.contains(origin) ? origin : libraryButton;
    target?.focus({ preventScroll: true });
  }
  back.addEventListener("click", () => {
    if ($("#generateButton").classList.contains("loading")) return;
    if (inPhoneExperiment && history.state?.phoneExperiment) { history.back(); return; }
    if (isExperimentShareRoute()) {
      const url = new URL(location.href);
      url.searchParams.delete("s");
      url.searchParams.delete("share");
      url.hash = "";
      history.replaceState(history.state, "", url);
    }
    returnToLibrary();
  });
  window.addEventListener("popstate", event => {
    if (location.hash || isExperimentShareRoute() || document.body.classList.contains("ai-tutor-route")) return;
    const subject = event.state?.phoneExperiment;
    if (subject && state.generatedSubjects.has(subject)) {
      hideLibrary({ restoreFocus: false });
      if (inPhoneExperiment && state.hasGenerated && state.subject === subject) return;
      inPhoneExperiment = true;
      setQuestionOrigin(Boolean(event.state.phoneOwnQuestion));
      if (!state.hasGenerated || state.subject !== subject) applySubject(subject, true, { restore: true });
      focusExperimentCard();
      return;
    }
    const wantsLibrary = Boolean(event.state?.phoneLibrary) && phoneLabLayout();
    if (inPhoneExperiment) { returnToLibrary({ reopenLibrary: wantsLibrary }); return; }
    if (wantsLibrary && !state.hasGenerated) {
      if (!libraryOpen()) {
        librarySubject ||= state.subject;
        showLibrary();
      }
    } else hideLibrary();
  });

  const params = $(".experiment-card > .parameters");
  const scene = $("#scene");
  const details = document.createElement("details");
  details.className = "phone-only phone-readout";
  details.innerHTML = "<summary>实验读数</summary>";
  const readout = $(".projectile-readout");
  const readoutHome = readout.parentElement;
  const liveResult = $("#projectileResultText");
  const title = $("#experimentTitle");
  const phoneTitle = document.createElement("h2");
  phoneTitle.className = "phone-only phone-title";
  title.after(phoneTitle);
  function syncTitle() {
    const fullName = title.textContent.trim();
    phoneTitle.textContent = fullName.split(/\s*[:：·]\s*/, 1)[0];
    phoneTitle.title = fullName;
  }
  new MutationObserver(syncTitle).observe(title, { childList: true, characterData: true, subtree: true });
  syncTitle();
  const more = document.createElement("button");
  more.type = "button";
  more.className = "phone-only phone-params";
  more.textContent = "更多参数";
  params.children[1].id = "phoneSecondParameter";
  more.setAttribute("aria-controls", "phoneSecondParameter");
  more.setAttribute("aria-expanded", "false");
  params.append(more);
  more.addEventListener("click", () => {
    const expanded = more.getAttribute("aria-expanded") !== "true";
    more.setAttribute("aria-expanded", String(expanded));
    more.textContent = expanded ? "收起参数" : "更多参数";
  });

  const steps = document.createElement("nav");
  steps.className = "phone-only phone-steps";
  steps.setAttribute("aria-label", "实验步骤");
  steps.innerHTML = '<button type="button" data-delta="-1">上一步</button><output></output><button type="button" data-delta="1">下一步</button>';
  function syncSteps(delta = 0) {
    if (!phoneLabLayout() || !document.body.classList.contains("experiment-step-playback")) return;
    const template = activeGenericTemplate();
    const count = template?.protocolSteps || template?.manualSteps;
    if (!count) return;
    let index = Math.min(count - 1, Math.floor(state.time / duration() * count));
    if (delta && seekExperimentStep(index + delta)) index += delta;
    steps.firstElementChild.disabled = index === 0;
    steps.lastElementChild.disabled = index === count - 1;
    $("output", steps).textContent = `第 ${index + 1} 步 · 共 ${count} 步`;
  }
  steps.addEventListener("click", event => syncSteps(Number(event.target.closest("button")?.dataset.delta) || 0));
  document.addEventListener("click", event => {
    if (event.target.closest("[data-experiment-step], [data-experiment-reset], .reason-step, #resetButton")) syncSteps();
  });
  window.addEventListener("masterlab:context-changed", () => syncSteps());

  const insightButtons = [[$(".reasoning-card"), "实验解析"], [$(".mentor-card"), "AI 导师"]].map(([panel, title]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "phone-only phone-disclosure";
    button.textContent = title;
    panel.id ||= panel.classList[0];
    button.setAttribute("aria-controls", panel.id);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("click", () => button.setAttribute("aria-expanded", String(button.getAttribute("aria-expanded") !== "true")));
    panel.before(button);
    return button;
  });
  function closeDisclosures() {
    more.setAttribute("aria-expanded", "false");
    more.textContent = "更多参数";
    details.open = false;
    insightButtons.forEach(button => button.setAttribute("aria-expanded", "false"));
    cellTools.open = false;
    structuresToggle.setAttribute("aria-expanded", "false");
  }

  const explorer = $(".cell-explorer");
  const cellModel = $("#plantCellModel");
  const cellViewport = $("#plantCellViewport");
  const cellDetail = $("#cellDetailCard");
  const cellChoices = $("#cellStructureChoices");
  const structuresToggle = $(".phone-cell-toggle", cellDetail);
  const cellTools = $(".phone-cell-tools", explorer);
  const cellLevel = $(".cell-level-toggle", explorer);
  const cellActions = $(".cell-viewer-actions", explorer);
  function placeCellControls() {
    const compact = phoneLabLayout() && cellModel.classList.contains("plant-cell-mode");
    if (explorer.classList.contains("phone-plant") === compact) return;
    explorer.classList.toggle("phone-plant", compact);
    cellTools.open = false;
    structuresToggle.setAttribute("aria-expanded", "false");
    if (compact) {
      $(".phone-cell-settings", cellTools).append(cellLevel, cellActions);
      cellDetail.append(cellChoices);
    } else {
      cellTools.before(cellLevel, cellActions);
      cellViewport.before(cellChoices);
    }
  }
  new MutationObserver(placeCellControls).observe(cellModel, { attributes: true, attributeFilter: ["class"] });
  structuresToggle.addEventListener("click", () => {
    const open = structuresToggle.getAttribute("aria-expanded") === "true";
    structuresToggle.setAttribute("aria-expanded", String(!open));
  });
  function finishStructureChoice() {
    if (!explorer.classList.contains("phone-plant")) return;
    structuresToggle.setAttribute("aria-expanded", "false");
    structuresToggle.focus({ preventScroll: true });
    if (cellViewport.getBoundingClientRect().top < 0) cellViewport.scrollIntoView({ block: "start", behavior: "instant" });
  }
  cellChoices.querySelectorAll(".cell-structure-tag").forEach(button => button.addEventListener("click", finishStructureChoice));

  // 横屏手机的实验页：实验卡改为左右两栏（左侧画面，右侧标题、播放、参数），实验解析与 AI 导师也移到右栏。
  // 内嵌的 AI 导师随锚点一起移动，ai-tutor.js 收回小窗或整页问答时仍放回锚点后面。
  const experimentCard = $(".experiment-card");
  const insight = $(".insight-column");
  const contentGrid = $(".content-grid");
  const tutorAnchor = tutorWorkspace?.previousSibling?.nodeType === Node.COMMENT_NODE ? tutorWorkspace.previousSibling : null;
  function placeSideColumn(sideBySide) {
    if (!experimentCard || !insight || !contentGrid) return;
    if (sideBySide && insight.parentNode !== experimentCard) {
      experimentCard.append(insight);
      if (tutorAnchor) {
        const inline = tutorWorkspace.parentNode === contentGrid;
        insight.prepend(tutorAnchor);
        if (inline) tutorAnchor.after(tutorWorkspace);
      }
    } else if (!sideBySide && insight.parentNode !== contentGrid) {
      if (tutorAnchor) {
        const inline = tutorWorkspace.parentNode === insight;
        contentGrid.append(tutorAnchor);
        if (inline) tutorAnchor.after(tutorWorkspace);
        contentGrid.insertBefore(insight, tutorAnchor);
      } else contentGrid.append(insight);
    }
  }

  function placePhoneControls() {
    const phone = phoneLabLayout();
    const body = document.body;
    body.classList.toggle("phone-lab", phone);
    const landscape = phone && landscapeQuery.matches;
    body.classList.toggle("phone-landscape", landscape);
    if (!phone) hideLibrary({ restoreFocus: false });
    placeCellControls();
    const regular = phone && !document.fullscreenElement && !scene.closest(".immersive-mode");
    if (regular && transport.previousElementSibling !== scene) {
      scene.after(transport, steps, params, details);
      details.append(readout);
      readoutHome.append(liveResult);
    } else if (!regular && transport.previousElementSibling === scene) {
      scene.before(params, transport);
      steps.remove();
      readoutHome.append(readout);
      readout.firstElementChild.after(liveResult);
      details.remove();
    }
    placeSideColumn(landscape && regular && !body.classList.contains("awaiting-generation")
      && !body.classList.contains("ai-tutor-route"));
    syncSteps();
  }
  document.addEventListener("fullscreenchange", placePhoneControls);
  new MutationObserver(placePhoneControls).observe($(".experiment-card"), { attributes: true, attributeFilter: ["class"] });

  /* ---------- 手机上的下拉选择：与电脑相同的下拉列表 ---------- */
  // 安卓 WebView 会把原生 select 弹成整屏单选对话框。手机版把页面里的 select 都交给 menu-select.js
  // （电脑上 AI 回答方式、模型选择已在用的下拉列表）；原生 select 保留为数据源，监听器与取值不变。
  // menu-select.js 在本脚本之后加载，所以首次增强放到文档解析完成后。
  function enhanceSelects(root = document) {
    const api = window.MasterLabMenuSelect;
    if (!api || !phoneLabLayout() || !root.querySelectorAll) return;
    const selects = root.matches?.("select") ? [root] : root.querySelectorAll("select");
    selects.forEach(select => {
      if (select.multiple || select.size > 1 || select.dataset.menuSelectReady || select.closest(".phone-library")) return;
      if (api.enhance(select)) select.nextElementSibling?.classList.add("phone-menu-select");
    });
  }
  const watchSelects = new MutationObserver(records => {
    if (!phoneLabLayout()) return;
    records.forEach(record => record.addedNodes.forEach(node => {
      if (node.nodeType === 1 && (node.matches("select") || node.querySelector("select"))) enhanceSelects(node);
    }));
  });
  const startSelectEnhancement = () => {
    enhanceSelects();
    watchSelects.observe(document.querySelector(".app-shell") || document.body, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startSelectEnhancement, { once: true });
  else setTimeout(startSelectEnhancement, 0);

  /* ---------- 状态同步 ---------- */
  new MutationObserver(() => {
    placePhoneControls();
    if (libraryOpen()) renderLibrary();
    queueProblemSync();
    if (document.body.classList.contains("fullscreen-in-header") !== buttonsInHeader()) placeFullscreenButtons();
    queueTransportFlag();
    queueProjectileFit();
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  document.querySelectorAll(".grade-seg button").forEach(button => {
    new MutationObserver(() => { if (libraryOpen()) renderLibrary(); }).observe(button, { attributes: true, attributeFilter: ["aria-pressed"] });
  });

  const onLayoutChange = () => {
    placePhoneControls();
    queueFit();
    queueProblemSync();
    if (document.body.classList.contains("fullscreen-in-header") !== buttonsInHeader()) placeFullscreenButtons();
    queueProjectileFit();
    leaveFloatingOnPhone();
  };
  phoneQuery.addEventListener?.("change", onLayoutChange);
  phoneQuery.addEventListener?.("change", () => scheduleFrame(retypesetSceneFormulas));
  landscapeQuery.addEventListener?.("change", onLayoutChange);
  headerQuery.addEventListener?.("change", onLayoutChange);
  window.addEventListener("resize", onLayoutChange);

  /* ---------- 数学动画：点播放时把画面滚回屏幕内（2026-12-09 评测） ---------- */
  // 竖屏手机上勾股定理、单位圆的画面高过一屏，播放键在画面下方：点播放后动画在屏幕外进行。
  // 画面大部分已滚出屏幕时，把画面顶部平滑滚回来；播放栏由 mobile.css 贴在屏幕底部，仍可暂停和拖动。
  const portraitQuery = window.matchMedia("(max-width: 640px) and (orientation: portrait)");
  $("#playButton")?.addEventListener("click", () => {
    if (!portraitQuery.matches || !appReady() || !state.playing) return;
    const card = $(".experiment-card");
    const mathScene = card && !card.matches(":fullscreen, .immersive-mode") ? $(".math-lab-scene", card) : null;
    if (!mathScene || !mathScene.offsetParent) return;
    const box = mathScene.getBoundingClientRect();
    if (box.bottom > window.innerHeight * .45) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, window.scrollY + box.top - 12), behavior: reduce ? "auto" : "smooth" });
  });

  placePhoneControls();
  queueProblemSync();
  placeFullscreenButtons();
})();
