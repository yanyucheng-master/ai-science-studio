/* Experiment sharing: loaded after app.js. All calculations and generation use its local planners.
   This module owns transport/validation only; URL objects never become application state. */
(() => {
  "use strict";
  const PREFIX = "#/share/";
  const SHORT_CODE = /^[A-Za-z0-9_-]{10}$/;
  const SHORT_API = (window.MASTER_LAB_SHORT_SHARE_API || "").replace(/\/$/, "");
  const MAX_URL = 12000;
  const MAX_BYTES = 8000;
  // Padded-length coarse screen: 10668. Actual unpadded output is at most 10667.
  // The decoded 8000-byte limit remains authoritative.
  const MAX_ENCODED_SCAN = Math.ceil(MAX_BYTES / 3) * 4;
  const MAX_QUESTION = 2000;
  const SUBJECT_NAMES = ["物理", "化学", "数学", "生物"];
  const SPECIAL = Object.freeze({ brake: "物理", boardSlider: "物理", solenoid: "物理", projectile: "物理", circuit: "物理", chemistry: "化学", math: "数学", biology: "生物" });
  const preparedValues = new WeakSet();
  let activeImportKey = null;
  let lastLegacyHash = null;
  // Only delegates BFCache handling to this router instead of resetting the homepage.
  // It never skips an import or decides whether a historical share is still active.
  let hasShareNavigation = false;
  let restoring = false;

  const fail = message => { throw new Error(message); };
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const same = (left, right) => {
    if (typeof left === "number" && typeof right === "number") return Math.abs(left - right) <= 1e-9;
    if (left === right) return true;
    if (!record(left) || !record(right)) return false;
    return Object.keys(left).length === Object.keys(right).length
      && Object.keys(left).every(key => own(right, key) && same(left[key], right[key]));
  };
  function keys(value, names, label) {
    if (!record(value) || Object.keys(value).length !== names.length
      || names.some(name => !own(value, name))) fail(`${label}字段缺失或含有不支持的字段`);
  }
  function level(value) {
    if (value !== "junior" && value !== "senior") fail("学段必须为初中或高中");
    return value;
  }
  function numberIn(value, min, max, label) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) fail(`${label}超出允许范围（${min}–${max}）`);
  }
  function paramIn(value, param) {
    numberIn(value, param.min, param.max, param.label);
    if (param.locked && value !== param.value) fail(`${param.label}是锁定参数`);
    if (!param.locked && typeof param.valueText === "function" && !Number.isInteger(value)) fail(`${param.label}必须为整数选项`);
  }
  function jsonBytes(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    if (bytes.length > MAX_BYTES) fail("分享数据过长，请缩短题目后重新生成实验");
    return bytes;
  }
  function base64url(bytes) {
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function encode(data) {
    return base64url(jsonBytes(data));
  }
  function readBase64url(encoded) {
    if (encoded.length > MAX_ENCODED_SCAN) fail("分享链接过长");
    if (!encoded || !/^[A-Za-z0-9_-]+$/.test(encoded) || encoded.length % 4 === 1) fail("分享链接编码已损坏");
    let binary;
    try {
      binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - encoded.length % 4) % 4));
    } catch {
      fail("分享链接编码已损坏");
    }
    if (binary.length > MAX_BYTES) fail("分享数据过长");
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    if (base64url(bytes) !== encoded) fail("分享链接编码不规范或已损坏");
    return bytes;
  }
  function readJson(bytes) {
    try {
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      fail("分享链接编码或 JSON 数据已损坏");
    }
  }
  function decodeLegacy(hash) {
    if (!hash.startsWith(PREFIX)) fail("分享链接格式无效");
    const encoded = hash.slice(PREFIX.length);
    const data = readJson(readBase64url(encoded));
    if (encode(data) !== encoded) fail("分享链接编码不规范或已损坏");
    return data;
  }

  async function encodeShare(payload) {
    // Version 2 stores only the fields that cannot be derived from the template.
    const bytes = jsonBytes([payload.template, payload.question, payload.grade === "senior" ? 1 : 0,
      payload.params, payload.mode]);
    const plain = "2." + base64url(bytes);
    if (typeof CompressionStream !== "function" || typeof DecompressionStream !== "function") return plain;
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
      const compressed = "2z." + base64url(new Uint8Array(await new Response(stream).arrayBuffer()));
      return compressed.length < plain.length ? compressed : plain;
    } catch {
      return plain;
    }
  }

  async function decodeShare(token) {
    const separator = token.indexOf(".");
    const format = token.slice(0, separator);
    if (separator < 0 || (format !== "2" && format !== "2z")) fail("分享链接格式无效或版本不支持");
    let bytes = readBase64url(token.slice(separator + 1));
    if (format === "2z") {
      if (typeof DecompressionStream !== "function") fail("当前浏览器无法打开压缩分享链接，请更新浏览器");
      const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
      let length = 0;
      const buffer = new Uint8Array(MAX_BYTES);
      try {
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
          if (length + chunk.value.length > MAX_BYTES) {
            await reader.cancel();
            fail("分享数据过长");
          }
          buffer.set(chunk.value, length);
          length += chunk.value.length;
        }
      } finally {
        reader.releaseLock();
      }
      bytes = buffer.subarray(0, length);
    }
    const data = readJson(bytes);
    if (!Array.isArray(data) || data.length !== 5) fail("分享数据格式无效");
    const [template, question, grade, params, mode] = data;
    if (typeof template !== "string" || !(grade === 0 || grade === 1)) fail("分享模板或学段无效");
    const subject = own(SPECIAL, template) ? SPECIAL[template]
      : own(GENERIC_TEMPLATES, template) ? GENERIC_TEMPLATES[template].subject : null;
    if (!subject) fail("未知实验模板，当前网页无法恢复");
    return { v: 1, subject, question, grade: grade === 1 ? "senior" : "junior", template, params, mode };
  }

  function modeKeys(template) {
    if (template === "jouleHeating") return ["constraint", "time", "unit"];
    if (template === "brake") return ["braking"];
    if (template === "solenoid") return ["viewEnd", "windingDirection", "hasCore"];
    if (template === "biology" || template === "chemistry"
      || (own(GENERIC_TEMPLATES, template) && GENERIC_TEMPLATES[template].level === "both")) return ["level", "locked"];
    return [];
  }

  // 2026-12-28 起，没有给数据的“探究……”改由动手实验接。此前分享的链接仍恢复成当时的计算实验：
  // 把题目写成带数据的问法，数值取链接里的参数，再照常核对。
  const lawFocus = question => ({ focus: !/电压/.test(question) ? "current" : !/电流/.test(question) ? "voltage" : "both" });
  const MOVED = {
    gravityMassLab: ["gravityMass"], massVolumeLab: ["massVolume"], buoyancyLab: ["buoyancyFactors"], reflectionLab: ["lightReflection"],
    seriesLawsLab: ["seriesLaws", lawFocus], parallelLawsLab: ["parallelLaws", lawFocus]
  };
  function questionBeforeMove(data, plan) {
    const [template, fixedFrom] = own(MOVED, plan.templateId || "") ? MOVED[plan.templateId] : [];
    if (template !== data.template || !Array.isArray(data.params) || data.params.length !== 2 || !data.params.every(Number.isFinite)) return "";
    const old = GENERIC_TEMPLATES[template];
    return old.question(...data.params, old.fixedWithDefaults(fixedFrom?.(data.question)));
  }

  // Returned data is reconstructed by trusted parsers, not merged from the URL.
  function prepare(data) {
    keys(data, ["v", "subject", "question", "grade", "template", "params", "mode"], "分享数据");
    if (data.v !== 1) fail("不支持此分享版本，请使用分享者相同或更新的网页版本");
    if (!SUBJECT_NAMES.includes(data.subject)) fail("分享学科无效");
    level(data.grade);
    if (typeof data.question !== "string" || !data.question.trim() || data.question !== data.question.trim()
      || data.question.length > MAX_QUESTION) fail("题目为空、格式无效或超过 2000 字符");
    if (typeof data.template !== "string" || !(own(SPECIAL, data.template) || own(GENERIC_TEMPLATES, data.template))) fail("未知实验模板，当前网页无法恢复");
    const subject = own(SPECIAL, data.template) ? SPECIAL[data.template] : GENERIC_TEMPLATES[data.template].subject;
    if (subject !== data.subject) fail("学科与实验模板不一致");
    keys(data.mode, modeKeys(data.template), "实验模式");
    if (own(data.mode, "level")) level(data.mode.level);
    if (own(data.mode, "locked")) {
      if (typeof data.mode.locked !== "boolean") fail("学段锁定模式无效");
      if (!data.mode.locked && data.mode.level !== data.grade) fail("未锁定的实验讲法必须与所选学段一致");
    }
    // 旧链接里的题目可能没写 g：与直接生成时一样补上默认条件
    const settled = window.MasterLabQuestionConditions?.settle(data.question, { forExperiment: true });
    if (settled && !settled.issue && settled.question !== data.question) data = { ...data, question: settled.question };
    const planFor = question => planLocalExperiment(question, {
      subject: data.subject, physicsTemplate: data.template, presetQuestion: "",
      gradeLevel: data.mode.level || data.grade
    });
    let plan = planFor(data.question);
    const restated = plan.ok ? questionBeforeMove(data, plan) : "";
    if (restated) { data = { ...data, question: restated }; plan = planFor(restated); }
    if (!plan.ok) fail(`题目不能在本地恢复：${plan.parse?.message || "未匹配到本地实验"}`);
    const templateId = plan.kind === "extra" ? plan.templateId : plan.kind;
    if (plan.subject !== data.subject || templateId !== data.template) fail("题目与分享学科或模板不一致");
    if (!Array.isArray(data.params) || data.params.length !== (plan.kind === "biology" ? 0 : 2)
      || data.params.some(value => typeof value !== "number" || !Number.isFinite(value))) fail("实验参数类型或数量无效");
    const parse = plan.parse;
    const [p1, p2] = data.params;
    let expectedMode = {};
    let params;
    if (plan.kind === "extra") {
      const template = GENERIC_TEMPLATES[plan.templateId];
      const fixed = template.fixedWithDefaults(parse.fixed);
      if (plan.templateId === "jouleHeating") {
        const comparison = window.MasterLabJouleQuestions.comparison(data.question, {
          params: data.params, mode: data.mode
        });
        if (!comparison) fail("焦耳定律比较条件无效或超出范围");
        Object.assign(fixed, comparison.mode);
        expectedMode = comparison.mode;
      }
      if (template.level === "both") {
        expectedMode = { level: template.contentLevel(fixed), locked: data.mode.locked };
        parse.fixed = { ...parse.fixed, levelLocked: data.mode.locked };
      }
      data.params.forEach((value, index) => {
        const bounds = template.strict.rangeFor?.(index, fixed) || template.strict.caps?.[index]
          || [template.params[index].min, template.params[index].max];
        numberIn(value, bounds[0], bounds[1], template.params[index].label);
      });
      const issue = template.strict.checkFixed?.(fixed, p1, p2);
      if (issue) fail(issue);
      // Reuse the template's strict parser for relationships such as efficiency <= 100%.
      // Some exploratory sliders are not stated quantities (e.g. junior friction),
      // so this checks validity without requiring the parser's demonstration defaults to equal them.
      const current = template.parseQuestion(template.question(p1, p2, fixed), { gradeLevel: data.mode.level || data.grade });
      if (!current.ok) fail(`当前参数组合不能本地恢复：${current.message}`);
      params = template.content(p1, p2, fixed).params;
    } else if (plan.kind === "brake") {
      expectedMode = { braking: parse.mode || "constant" };
      params = buildPhysicsBrakeContentBase(parse.v0, parse.parameter ?? parse.aAbs, {
        mode: parse.mode || "constant", gravity: parse.gravity || 9.8, mass: parse.mass || 1000
      }).params;
    } else if (plan.kind === "boardSlider") {
      params = buildPhysicsBoardSliderContent(parse.params).params;
    } else if (plan.kind === "solenoid") {
      expectedMode = { viewEnd: parse.viewEnd, windingDirection: parse.windingDirection, hasCore: parse.hasCore };
      params = buildPhysicsSolenoidContent(parse.current, parse.turns, parse).params;
      if (!Number.isInteger(p2)) fail("线圈匝数必须为整数");
    } else if (plan.kind === "projectile") {
      params = buildPhysicsProjectileContent(parse.speed, parse.height, parse.gravity, parse.projectileAsk).params;
    } else if (plan.kind === "circuit") {
      params = buildPhysicsCircuitContent(parse.voltage, parse.resistance, parse.circuitSolve).params;
    } else if (plan.kind === "chemistry") {
      expectedMode = { level: parse.chemForm.level, locked: data.mode.locked };
      parse.chemForm = { ...parse.chemForm, levelLocked: data.mode.locked };
      params = chemistryParams(parse.chemForm, parse.p1, parse.p2);
    } else if (plan.kind === "math") {
      params = [{ label: "自变量 x", min: parse.model.domainMin, max: parse.model.domainMax }, { label: "缩放倍率", min: 1, max: 1 }];
    } else if (plan.kind === "biology") {
      // The cell panel can explicitly select its own level even when the question names a level.
      expectedMode = { level: data.mode.level, locked: data.mode.locked };
    }
    if (!same(data.mode, expectedMode)) fail("实验模式与题目条件不一致");
    if (params) data.params.forEach((value, index) => paramIn(value, params[index]));
    // Copy only the validated whitelist. The planner's objects remain internal.
    const payload = { v: 1, subject: data.subject, question: data.question, grade: data.grade,
      template: data.template, params: [...data.params], mode: { ...expectedMode } };
    const prepared = { payload, plan };
    preparedValues.add(prepared);
    return prepared;
  }

  function currentShareTemplateId() {
    return activeGenericTemplate()?.id || (state.subject === "物理" ? state.physicsTemplate
      : state.subject === "化学" ? "chemistry" : state.subject === "数学" ? "math" : "biology");
  }

  function leaveContext() {
    activeImportKey = null;
    lastLegacyHash = null;
  }

  function capture() {
    if (restoring || $("#generateButton").classList.contains("loading")) fail("实验正在生成，请完成后再分享");
    if (window.MasterLabInstant?.getContext()) fail("AI 即时科学示意图暂不支持分享，请返回原本地实验后分享");
    if (!state.hasGenerated || !state.generatedSubjects.has(state.subject)) fail("请先生成实验，再分享当前实验");
    const generic = activeGenericTemplate();
    const template = currentShareTemplateId();
    let mode = {};
    if (template === "jouleHeating") {
      const { constraint, time, unit } = state.extraFixed.jouleHeating;
      mode = { constraint, time, unit };
    }
    else if (generic?.level === "both") mode = { level: generic.contentLevel(state.extraFixed[generic.id]), locked: Boolean(generic.fixedWithDefaults(state.extraFixed[generic.id]).levelLocked) };
    else if (template === "brake") mode = { braking: state.brakeMode };
    else if (template === "solenoid") mode = { viewEnd: state.solenoidViewEnd, windingDirection: state.solenoidWindingDirection, hasCore: state.solenoidHasCore };
    else if (template === "chemistry") mode = { level: chemistryForm().level, locked: chemistryForm().levelLocked };
    else if (template === "biology") mode = { level: state.cellLevel, locked: state.cellLevelLocked };
    const prepared = prepare({ v: 1, subject: state.subject, question: state.generatedQuestion,
      grade: state.gradeLevel, template, params: template === "biology" ? [] : [state.p1, state.p2], mode });
    const parse = prepared.plan.parse;
    // Confirm all fixed conditions that affect results; slider values may differ from the original question.
    let matches = true;
    if (generic) {
      const current = generic.fixedWithDefaults(state.extraFixed[generic.id]);
      const original = generic.fixedWithDefaults(parse.fixed);
      if (template === "jouleHeating") {
        for (const key of modeKeys(template)) {
          delete current[key];
          delete original[key];
        }
      }
      // 只影响文字的标记（如小灯泡的“铭牌”），离开原题条件后不再出现在题目里
      for (const key of generic.strict?.labelOnly || []) {
        delete current[key];
        delete original[key];
      }
      matches = same(current, original);
    }
    else if (template === "brake") matches = (state.brakeMode !== "friction" || same(state.brakeGravity, parse.gravity || 9.8))
      && (state.brakeMode !== "linear_drag" || same(state.brakeMass, parse.mass || 1000));
    else if (template === "boardSlider") matches = ["blockMass", "boardMass", "frictionCoefficient", "gravity"].every(key => same(state.boardSliderParams[key], parse.params[key]));
    else if (template === "projectile") matches = same(state.projectileGravity, parse.gravity);
    else if (template === "chemistry") matches = chemistryForm().excess === parse.chemForm.excess;
    else if (template === "math") matches = same(state.mathModel.spec, parse.model.spec);
    else if (template === "biology") matches = state.cellType === parse.cellType;
    if (!matches) fail("当前实验的固定条件无法由原题完整恢复，请重新生成后分享");
    return prepared;
  }

  function trusted(prepared) {
    if (!preparedValues.has(prepared)) fail("分享配置尚未通过校验");
    return prepared;
  }
  function applyParameters(value) {
    const { payload, plan } = trusted(value);
    if (plan.kind === "biology") {
      state.cellLevel = payload.mode.level;
      state.cellLevelLocked = payload.mode.locked;
      state.p1 = -10;
      state.p2 = currentCellOrganelles().length;
      syncBiologyContent(state.cellType, state.cellLevel);
      resetBiologyCellModel();
    } else {
      [state.p1, state.p2] = payload.params;
      if (payload.template === "jouleHeating") {
        state.extraFixed = {
          ...state.extraFixed, jouleHeating: { ...plan.parse.fixed, ...payload.mode }
        };
      }
      if (plan.kind === "extra") syncGenericContent(plan.templateId);
      else if (plan.kind === "brake") syncPhysicsBrakeContent();
      else if (plan.kind === "boardSlider") {
        state.boardSliderParams = { ...state.boardSliderParams, initialSpeed: state.p1, boardLength: state.p2 };
        syncPhysicsBoardSliderContent();
      } else if (plan.kind === "solenoid") syncPhysicsSolenoidContent();
      else if (plan.kind === "projectile") syncPhysicsProjectileContent();
      else if (plan.kind === "circuit") syncPhysicsCircuitContent();
      else if (plan.kind === "chemistry") syncChemistryFeCuSO4Content();
      else if (plan.kind === "math") syncMathContent();
    }
    refreshGeneratedSubjectSurface(payload.subject);
    updateParameters();
    if (plan.kind !== "biology" && (!same(state.p1, payload.params[0]) || !same(state.p2, payload.params[1]))) fail("浏览器无法精确恢复这些参数");
    pauseExperiment();
    if (plan.kind === "solenoid") state.solenoidPaused = true;
    setCellAutoRotate(false);
    state.time = 0;
  }

  async function shortShareRequest(path, timeout, payload) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(SHORT_API + path, {
        method: payload ? "POST" : "GET",
        headers: payload ? { "Content-Type": "application/json" } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
        cache: "no-store",
        credentials: "omit",
        signal: controller.signal
      });
      if (!response.headers.get("Content-Type")?.includes("application/json")) {
        throw new TypeError("Share API is not ready");
      }
      if (response.status === 404 && !payload) fail("短链接不存在或已过期");
      if (!response.ok) fail("短链接服务暂时无法使用，请稍后重试");
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function shortOrSelfContainedLink(payload) {
    if (SHORT_API) {
      try {
        const { code } = await shortShareRequest("/v1/shares", 4000, payload);
        if (typeof code !== "string" || !SHORT_CODE.test(code)) fail("短链接服务返回无效");
        return { url: new URL("/s/" + code, location.origin).href, short: true };
      } catch {
        // Use the same validated snapshot even if the network or storage is unavailable.
      }
    }
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("share", await encodeShare(payload));
    if (url.href.length > MAX_URL) fail("分享链接过长，请缩短题目后重新生成实验");
    return { url: url.href, short: false };
  }

  async function readShortShare(params, href) {
    const codes = params.getAll("s");
    if (codes.length !== 1 || !SHORT_CODE.test(codes[0])) fail("短链接格式无效");
    if (!SHORT_API) fail("短链接服务暂时无法使用，请稍后重试");
    const path = "/v1/shares/" + codes[0];
    const deadline = Date.now() + (location.protocol === "https:" ? 75000 : 8000);
    const notice = setTimeout(() => {
      if (location.href === href && !state.hasGenerated) {
        setRecognitionPending("正在连接实验分享服务，休眠后的首次打开可能需要约一分钟。");
      }
    }, 450);
    try {
      // The Render startup page and its CORS failures can precede a healthy API.
      while (location.href === href && navigator.onLine !== false && Date.now() < deadline) {
        try {
          const { payload } = await shortShareRequest(path, Math.min(15000, deadline - Date.now()));
          return payload;
        } catch (error) {
          if (error?.name !== "AbortError" && !(error instanceof TypeError)) throw error;
          const delay = Math.min(2000, deadline - Date.now());
          if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
      fail("短链接服务连接失败，请稍后重试");
    } finally {
      clearTimeout(notice);
    }
  }

  async function copy() {
    let prepared;
    try {
      prepared = capture();
      if (location.protocol !== "https:" && location.protocol !== "http:") fail("请通过 HTTP 或 HTTPS 网页打开实验后分享");
    } catch (error) {
      showToast(`无法分享：${error.message}`);
      return;
    }
    try {
      const clipboard = navigator.clipboard;
      const supportsItem = clipboard?.write && typeof ClipboardItem === "function";
      if (!supportsItem && !clipboard?.writeText) fail("剪贴板不可用");
      const link = shortOrSelfContainedLink(prepared.payload);
      // Start the write during the click to preserve Safari's user activation.
      if (supportsItem) {
        const blob = link.then(({ url }) => new Blob([url], { type: "text/plain" }));
        await Promise.all([clipboard.write([new ClipboardItem({ "text/plain": blob })]), blob]);
      } else {
        await clipboard.writeText((await link).url);
      }
      const { short } = await link;
      showToast(short ? "实验短链接已复制（24 小时有效）"
        : SHORT_API ? "短链接暂不可用，已复制完整分享链接" : "实验分享链接已复制");
    } catch {
      showToast("复制失败，链接未复制；请检查浏览器的剪贴板权限及安全连接");
    }
  }

  async function restoreRoute() {
    const { href, hash, search } = location;
    if (restoring) return;
    if (!isExperimentShareRoute(hash)) {
      // Legacy fragments only select a subject; no experiment was encoded in them.
      let subject;
      try { subject = decodeURIComponent(hash.slice(1)); } catch { return; }
      if (!SUBJECT_NAMES.includes(subject)) return;
      if (hash === lastLegacyHash && !state.hasGenerated && state.subject === subject) return;
      hasShareNavigation = true;
      state.userGeneratedOnce = true;
      if (state.autoDemoTimer) clearTimeout(state.autoDemoTimer);
      saveCurrentSubjectSnapshot();
      applyWaitingState(subject, { presetQuestion: true });
      lastLegacyHash = hash;
      showToast("旧链接仅包含学科，请输入题目并生成实验");
      return;
    }
    if ($("#generateButton").classList.contains("loading")) {
      showToast("实验正在生成；完成后请重新打开分享链接");
      return;
    }
    hasShareNavigation = true;
    // An invalid share must not start the optional homepage demo either.
    state.userGeneratedOnce = true;
    if (state.autoDemoTimer) clearTimeout(state.autoDemoTimer);
    let prepared;
    try {
      if (href.length > MAX_URL) fail("分享链接过长");
      const params = new URLSearchParams(search);
      const data = hash ? decodeLegacy(hash)
        : params.has("s") ? await readShortShare(params, href) : await decodeShare(params.get("share"));
      if (location.href !== href || restoring) return;
      prepared = prepare(data);
    } catch (error) {
      if (location.href === href) reportFailure(`未恢复实验：${error.message}`);
      return;
    }
    // Only the currently active share is deduplicated. A -> B -> A must restore A again.
    // Keep the anchor while parameters change, so AI round trips preserve those adjustments.
    const importKey = encode(prepared.payload);
    if (activeImportKey === importKey && state.hasGenerated
      && state.subject === prepared.payload.subject && currentShareTemplateId() === prepared.payload.template
      && !window.MasterLabInstant?.getContext()) return;
    restoring = true;
    const previousGrade = state.gradeLevel;
    const previousSnapshot = state.subjectSnapshots[prepared.payload.subject];
    const previouslyGenerated = state.generatedSubjects.has(prepared.payload.subject);
    try {
      saveCurrentSubjectSnapshot();
      // Do not run the grade-switch handler: it would rewrite the receiver's current experiment.
      state.gradeLevel = prepared.payload.grade;
      syncGradeSwitches();
      renderFavoriteList();
      const restored = await generateExperiment({ shared: prepared, questionOverride: prepared.payload.question, allowAiFallback: false });
      if (!restored) fail("实验生成未完成，请手动重试");
      activeImportKey = importKey;
      if (location.href === href) focusExperimentCard();
    } catch (error) {
      // Unexpected rendering failures leave an explicit waiting surface, never a default experiment.
      state.gradeLevel = previousGrade;
      syncGradeSwitches();
      renderFavoriteList();
      if (previousSnapshot) state.subjectSnapshots[prepared.payload.subject] = previousSnapshot;
      else delete state.subjectSnapshots[prepared.payload.subject];
      if (!previouslyGenerated) state.generatedSubjects.delete(prepared.payload.subject);
      applyWaitingState(prepared.payload.subject);
      $("#questionInput").value = prepared.payload.question;
      $("#generateButton").classList.remove("loading");
      $("#generateButton span").textContent = "生成实验";
      reportFailure(`恢复失败：${error.message}；仍可手动生成实验`);
    } finally {
      restoring = false;
    }
  }

  function reportFailure(message) {
    showToast(message);
    // Parser errors can quote URL text. Keep the persistent reason strictly text-only.
    if (!elements.parseFeedback) return;
    const label = document.createElement("span");
    label.textContent = "分享提示";
    const reason = document.createElement("strong");
    reason.dataset.noFormula = "";
    reason.textContent = message;
    elements.parseFeedback.replaceChildren(label, reason);
    elements.parseFeedback.classList.add("show", "error");
    elements.parseFeedback.classList.remove("pending");
  }

  window.MasterLabShare = Object.freeze({ copy, restoreRoute, applyParameters, leaveContext,
    get handlesCacheReturn() { return hasShareNavigation; },
    planFor: value => trusted(value).plan });
  window.addEventListener("hashchange", restoreRoute);
  window.addEventListener("popstate", restoreRoute);
  window.addEventListener("masterlab:context-changed", () => {
    if (window.MasterLabInstant?.getContext()) leaveContext();
  });
  restoreRoute();
})();
