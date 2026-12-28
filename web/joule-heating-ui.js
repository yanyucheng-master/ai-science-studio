// 页面交互在主程序初始化后绑定。模板注册和模型加载不需要 DOM。
(() => {
  "use strict";
  const Q = window.MasterLabJouleQuestions;
  const { clear, learning, pour } = window.MasterLabJoule;
  const host = Object.freeze({
    active: () => state.hasGenerated && activeGenericId() === "jouleHeating",
    seek: seekExperimentStep,
    repaint: () => updateScene(),
    generate(question) {
      const input = $("#questionInput");
      input.value = question;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return generateExperiment({ allowAiFallback: false });
    },
    apply(drive, resistance, mode, step = 3) {
      if (!this.active()) return "请先生成焦耳定律实验。";
      const fixed = { ...state.extraFixed.jouleHeating, ...mode };
      const error = window.MasterLabJouleCore.issue(drive, resistance, fixed);
      if (error) return error;
      pauseExperiment();
      state.p1 = drive;
      state.p2 = resistance;
      state.extraFixed = { ...state.extraFixed, jouleHeating: fixed };
      syncGenericContent("jouleHeating");
      syncPhysicsControlsFromState();
      refreshGeneratedSubjectSurface("物理");
      seekExperimentStep(step);
      saveCurrentSubjectSnapshot();
      syncFavoriteState();
      dispatchAIContextChanged("parameters");
      return "";
    },
  });
  window.MasterLabJouleHost = host;

  // 收藏仍由主程序用当前参数生成题目并去重。补存原题和经白名单校验的比较条件，
  // 保证再次载入可以回到原题，不能借一条修改过的收藏切换到其它装置。
  function readComparison(record) {
    if (record?.subject !== "物理") return null;
    const saved = record.jouleComparison;
    if (!saved) return null;
    const original = saved.originalQuestion ?? record.question;
    if (typeof original !== "string" || original.length > 2000) return null;
    const checked = Q.comparison(original, saved);
    if (!checked) return null;
    const fixed = { ...Q.parse(original).fixed, ...checked.mode };
    const current = Q.question(...checked.params, fixed);
    if (record.question !== current && record.question !== original) return null;
    return { originalQuestion: original, ...checked };
  }

  // 主程序只读通用字段，刷新后再核对并补回本实验的附加字段。
  try {
    const raw = JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) || "[]");
    if (Array.isArray(raw)) {
      for (const record of favoriteRecords) {
        const saved = raw.find((item) => item?.id === record.id && item.question === record.question);
        const comparison = readComparison(saved);
        if (comparison) record.jouleComparison = comparison;
      }
    }
  } catch {
    // 禁用存储时仍能使用当前会话。
  }

  function saveComparison() {
    if (!host.active() || !state.favorite) return;
    const id = currentFavoriteRecord()?.id;
    const record = favoriteRecords.find((item) => item.id === id);
    if (!record) return;
    const { constraint, time, unit } = state.extraFixed.jouleHeating;
    const comparison = readComparison({
      ...record,
      jouleComparison: {
        originalQuestion: state.generatedQuestion,
        params: [state.p1, state.p2],
        mode: { constraint, time, unit },
      },
    });
    if (comparison) {
      record.jouleComparison = comparison;
      persistFavoriteRecords();
    }
  }
  for (const selector of ["#promptFavoriteButton", "#favoriteButton"]) {
    document.querySelector(selector)?.addEventListener("click", saveComparison);
  }

  // 闭合开关后，两侧液柱在同一段时间里一起升高；换题、重置或系统设为减少动态效果时直接停在终态
  const RISE_MS = 2600;
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  let rising = 0;
  function rise() {
    const ticket = ++rising,
      signature = learning.signature,
      from = performance.now();
    learning.level = calm?.matches ? 1 : 0;
    const step = () => {
      if (ticket !== rising || learning.level === 1) return;
      const root = document.querySelector(".joule-lab");
      const going = root && host.active() && learning.observed && learning.signature === signature;
      learning.level = going ? Math.min(1, (performance.now() - from) / RISE_MS) : 1;
      if (going) pour(root);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let pending = null;
  const input = document.querySelector("#questionInput");
  document.querySelector("#favoriteList")?.addEventListener("click", (event) => {
    const id = event.target.closest(".favorite-item")?.dataset.favoriteId;
    pending = readComparison(favoriteRecords.find((item) => item.id === id));
    if (pending) input.value = pending.originalQuestion;
  });
  input.addEventListener("input", () => {
    pending = null;
  });
  window.addEventListener("masterlab:context-changed", () => {
    if (!pending) return;
    // 切换学科与写回原题都会通知。等本轮同步写回完成，只消费一次匹配的收藏。
    const selected = pending;
    queueMicrotask(() => {
      if (pending !== selected) return;
      if (input.value !== selected.originalQuestion) {
        pending = null;
      } else if (host.active() && selected.originalQuestion === state.generatedQuestion) {
        pending = null;
        host.apply(...selected.params, selected.mode, 0);
      }
    });
  });

  // 生成、重置时清除上一轮课堂作答，普通切步保留。
  document.querySelector("#generateButton")?.addEventListener(
    "click",
    () => {
      if (Q.parse(input.value).ok) clear();
    },
    true,
  );
  for (const selector of ["#resetButton", "#genericPhysicsVisual"]) {
    document.querySelector(selector)?.addEventListener(
      "click",
      (event) => {
        if (host.active() && event.target.closest("#resetButton, [data-experiment-reset]")) clear();
      },
      true,
    );
  }

  document.addEventListener("change", (e) => {
    if (!e.target.closest(".joule-lab")) return;
    if (e.target.name === "joule-prediction") {
      learning.prediction = e.target.value;
      learning.checked = false;
      e.target.closest(".joule-lab").querySelector("[data-joule-feedback]").textContent = "";
    }
    if (e.target.name === "constraint") {
      const form = e.target.form;
      form.elements.drive.value = e.target.value === "I" ? "2" : "10";
      form.querySelector("[data-joule-form-feedback]").textContent =
        `新的比较约束：固定${e.target.value}=${form.elements.drive.value}${e.target.value === "I" ? "A" : "V"}，应用后生效；原题不变。`;
    }
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".joule-lab button");
    if (!b) return;
    if (!host?.active()) return;
    if (b.dataset.jouleCase) {
      const k = b.dataset.jouleCase,
        f = {
          ...Q.defaults(),
          view: ["current", "resistance"].includes(k) ? k : "calculation",
          time: k === "stove" || ["current", "resistance"].includes(k) ? 10 : 60,
          unit: k === "stove" ? "min" : "s",
          constraint: k === "stove" ? "U" : "I",
        };
      host.generate(
        k === "stove"
          ? "一只电炉接在 220V 电路中，电阻为 44Ω，通电 10 分钟产生多少热量？"
          : Q.question(2, 5, f),
      );
    } else if (b.hasAttribute("data-joule-observe")) {
      learning.observed = true;
      rise();
      host.seek(2);
    } else if (b.hasAttribute("data-joule-check")) {
      learning.checked = true;
      host.repaint();
    }
  });
  document.addEventListener("submit", (e) => {
    if (!e.target.matches("[data-joule-form]")) return;
    e.preventDefault();
    const form = e.target;
    if (!host?.active()) return;
    const a = form.elements.drive.value,
      r = form.elements.resistance.value,
      time = form.elements.time.value,
      feedback = form.querySelector("[data-joule-form-feedback]");
    if (
      !/^\d+(?:\.\d{1,3})?$/.test(a) ||
      !/^\d+(?:\.\d{1,2})?$/.test(r) ||
      !/^\d+(?:\.\d{1,2})?$/.test(time)
    ) {
      feedback.textContent =
        "请完整填写合法十进制值；电流/电压最多3位小数，电阻/时间最多2位，不补默认或舍入。";
      return;
    }
    const result = host.apply(Number(a), Number(r), {
      constraint: form.elements.constraint.value,
      time: Number(time),
      unit: form.elements.unit.value,
    });
    if (result) feedback.textContent = result;
  });
  // Focused number input -> direct touch submit; exclude drags and deduplicate the compatibility click.
  let press = null,
    done = null;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    done = null;
    const b = e.target.closest?.("[data-joule-form] button[type=submit]");
    press = b && e.isPrimary ? { id: e.pointerId, b, x: e.clientX, y: e.clientY, cancel: false } : null;
  });
  document.addEventListener("pointermove", (e) => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10)
      press.cancel = true;
  });
  document.addEventListener("pointercancel", () => {
    press = null;
  });
  document.addEventListener("pointerup", (e) => {
    if (press?.id !== e.pointerId) return;
    const p = press;
    press = null;
    done = e.pointerId;
    const r = p.b.getBoundingClientRect();
    if (
      !p.cancel &&
      p.b.isConnected &&
      e.clientX >= r.left &&
      e.clientX <= r.right &&
      e.clientY >= r.top &&
      e.clientY <= r.bottom
    )
      p.b.form.requestSubmit(p.b);
  });
  document.addEventListener(
    "click",
    (e) => {
      if (done === e.pointerId && e.pointerType === "touch") {
        done = null;
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );
})();
