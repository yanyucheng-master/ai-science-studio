/* 大师实验室 · 通用模板调度（2026-12-13 从 app.js 拆出，代码逐字未改）。
   通用模板登记表的读取（GENERIC_TEMPLATES 等）、当前学科的当前通用模板、通用模板的识别 / 解析 / 内容生成，
   以及本地方案规划：planLocalExperiment → planStandardExperiment（专用模板）/ parseGenericQuestion（通用模板），
   planFitsQuestion 与 mappedPlanFitsOriginal 核对方案是否贴合原题。没有模板接住的题由 app.js 交给 AI。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

// 通用模板登记表：physics-extra.js、math-extra.js 等按学科注册，每个模板带 subject、level、block。
// EXTRA_PHYSICS_TEMPLATES 只含物理部分（历史名称，物理专用判断仍按它区分通用模板与专用实验）。
const GENERIC_TEMPLATES = window.MASTER_LAB_TEMPLATES || window.EXTRA_PHYSICS_TEMPLATES || {};
const EXTRA_PHYSICS_TEMPLATES = window.EXTRA_PHYSICS_TEMPLATES || {};
const EXTRA_PHYSICS_IDS = Object.keys(EXTRA_PHYSICS_TEMPLATES);

function isExtraPhysicsTemplate(id = state.physicsTemplate) {
  return Boolean(EXTRA_PHYSICS_TEMPLATES[id]);
}

function genericTemplatesOf(subject) {
  return Object.values(GENERIC_TEMPLATES).filter(template => template.subject === subject);
}

/* ===== 通用模板（跨学科，2026-10-16）=====
   模板由 physics-extra.js、math-extra.js 等注册到 GENERIC_TEMPLATES。物理沿用 state.physicsTemplate 记录当前模板；
   其他学科用 state.subjectTemplates[学科]，空字符串表示该学科的专用实验。获取、内容绑定、场景、预设、快照、
   收藏、变式和 AI 上下文都通过下面这组函数找到“当前学科的当前通用模板”。 */
function subjectTemplateId(subject = state.subject) {
  return subject === "物理" ? state.physicsTemplate : state.subjectTemplates?.[subject] || "";
}

function activeGenericTemplate(subject = state.subject) {
  const template = GENERIC_TEMPLATES[subjectTemplateId(subject)];
  return template && template.subject === subject ? template : null;
}

function activeGenericId(subject = state.subject) {
  return activeGenericTemplate(subject)?.id || "";
}

function setSubjectTemplate(subject, id = "") {
  if (subject === "物理") state.physicsTemplate = id || "brake";
  else state.subjectTemplates = { ...state.subjectTemplates, [subject]: id };
}

// 历史名称：返回任一学科的通用模板
function extraPhysicsTemplate(id = activeGenericId()) {
  return GENERIC_TEMPLATES[id] || null;
}

function buildGenericContent(id = activeGenericId(), p1 = state.p1, p2 = state.p2) {
  const template = extraPhysicsTemplate(id);
  if (!template) return null;
  return template.content(p1, p2, state.extraFixed?.[id]);
}

// 历史名称：测试与旧代码按此读取当前通用模板的内容（各学科通用）
function buildExtraPhysicsContent(id = activeGenericId(), p1 = state.p1, p2 = state.p2) {
  return buildGenericContent(id, p1, p2);
}

function buildGenericQuestionText(id = activeGenericId(), p1 = state.p1, p2 = state.p2) {
  const template = extraPhysicsTemplate(id);
  if (!template) return buildPhysicsBrakeQuestionText();
  return template.question(p1, p2, template.fixedWithDefaults ? template.fixedWithDefaults(state.extraFixed?.[id]) : {});
}

function syncGenericContent(id = activeGenericId(), p1 = state.p1, p2 = state.p2) {
  const template = extraPhysicsTemplate(id);
  if (!template) return syncPhysicsBrakeContent();
  setSubjectTemplate(template.subject, id);
  const content = buildGenericContent(id, p1, p2);
  const target = SUBJECTS[template.subject];
  target.question = buildGenericQuestionText(id, p1, p2);
  target.title = content.title;
  target.description = content.description;
  target.engine = content.engine;
  target.ar = content.ar;
  target.metrics = content.metrics;
  target.params = content.params;
  target.steps = content.steps;
  target.mentor = content.mentor;
  target.hint = content.hint;
  target.challenge = content.challenge;
  target.generationStages = content.generationStages;
  target.recognitionText = content.recognitionText;
  return content.model;
}

// 历史名称（动画验收脚本仍按此调用）
function syncExtraPhysicsContent(id = activeGenericId(), p1 = state.p1, p2 = state.p2) {
  return syncGenericContent(id, p1, p2);
}

function identifyGenericTemplate(text, subject = "物理") {
  const source = normalizeQuestionText(text);
  return genericTemplatesOf(subject).find(template => template.keywords?.test(source))?.id || "";
}

function identifyExtraPhysicsTemplate(text) {
  return identifyGenericTemplate(text, "物理");
}

function parseGenericQuestion(text, preferredId = "", context = {}) {
  const subject = GENERIC_TEMPLATES[preferredId]?.subject || context.subject || "物理";
  const id = GENERIC_TEMPLATES[preferredId] ? preferredId : identifyGenericTemplate(text, subject);
  const template = extraPhysicsTemplate(id);
  if (!template) {
    return { ok: false, message: subject === "物理" ? "暂未识别该物理题型，请尝试选择一个物理预设模板。" : `暂未识别该${subject}题型，请尝试选择一个${subject}预设模板。` };
  }
  const result = template.parseQuestion(text, { gradeLevel: context.gradeLevel || state.gradeLevel });
  if (!result.ok) return result;
  return {
    ...result,
    templateId: id,
    message: result.message || `已识别：${result.recognitionText}`
  };
}

function parseExtraPhysicsQuestion(text, preferredId = "") {
  return parseGenericQuestion(text, preferredId, { subject: "物理" });
}

function genericRecognitionResult(subject = state.subject) {
  const content = buildGenericContent(activeGenericId(subject));
  return { ok: true, subject, type: activeGenericId(subject), recognitionText: content?.recognitionText || "" };
}

/* 本地实验规划：只做识别与核对，不改动页面状态。generateExperiment 和题库测试共用。 */
function planLocalExperiment(question, context = {}) {
  const conditionIssue = window.MasterLabQuestionConditions?.inspect(question, { forExperiment: true });
  if (conditionIssue) return { ok: false, subject: "物理", parse: { ok: false, ...conditionIssue } };
  const geneticsPlan = window.MasterLabGeneticsQuestions?.plan(question);
  if (geneticsPlan?.owned) return geneticsPlan;
  // 学段只用来给双学段实验选讲法（题目没写学段线索时），不影响能否本地生成
  const gradeLevel = normalizeGradeLevel(context.gradeLevel || state.gradeLevel);
  const subjectContext = context.subject ?? state.subject;
  const templateContext = context.physicsTemplate ?? state.physicsTemplate;
  const presetQuestion = context.presetQuestion ?? SUBJECTS[subjectContext]?.question;
  const strictSubject = presetQuestion && question === presetQuestion ? subjectContext : detectSubjectStrict(question);
  const detected = strictSubject || subjectContext;
  // The complete protocol parser still validates the original text before any routing inference.
  const protocolPlans = genericTemplatesOf("生物").filter(template => template.localOnly && template.protocolAssessment).map(template => ({
    template, parse:parseGenericQuestion(question, template.id, { subject:"生物", gradeLevel }), assessment:template.protocolAssessment(question)
  }));
  const completeProtocols = protocolPlans.filter(x=>x.parse?.ok);
  if(completeProtocols.length===1){const {template,parse}=completeProtocols[0];return {ok:true,subject:"生物",kind:"extra",templateId:template.id,parse,protocolOwnership:"complete"};}
  const protocolRefusal = (items, uncertain=false) => {
    const one=items.length===1?items[0]:null;
    const parse=one?(one.assessment.parsed.ok?one.parse:one.assessment.parsed):{ok:false,message:"题目涉及两套固定教材流程，归属不能唯一确认。请分别给出同叶遮光或叶圆片的条件和所问。"};
    const message=uncertain?"仅确认了部分教材操作，尚不能确认完整流程。"+parse.message:parse.message;
    return {ok:false,subject:"生物",localOnly:true,diagnosticTemplateId:one?.template.id||"",protocolOwnership:uncertain?"uncertain":"confirmed",parse:{ok:false,message}};
  };
  if(completeProtocols.length>1)return protocolRefusal(completeProtocols);
  const confirmedProtocols=protocolPlans.filter(x=>["complete","confirmed"].includes(x.assessment.ownership));
  const uncertainProtocols=protocolPlans.filter(x=>x.assessment.ownership==="uncertain");
  const ordinary = planStandardExperiment(question, detected, strictSubject, gradeLevel, templateContext);
  // A single exclusive request can scope out unlabelled facts only after an
  // ordinary template accepts the full original prompt and no biology ask remains.
  const candidates = [...confirmedProtocols, ...uncertainProtocols];
  if (ordinary.ok && ordinary.subject !== "生物" && candidates.every(({assessment}) =>
    assessment.evidence.singleExclusiveRequest && !assessment.evidence.requested)) return ordinary;
  const activeProtocols = [...confirmedProtocols, ...uncertainProtocols.filter(x => x.assessment.evidence.requested)];
  if (activeProtocols.length) {
    const otherQuestion = ordinary.ok || activeProtocols.some(({assessment}) =>
      assessment.evidence.questionSections.some(section => {
        const subject = detectSubjectStrict(section);
        return subject && subject !== "生物";
      }));
    if (otherQuestion) {
      const refusal = protocolRefusal(activeProtocols);
      return { ...refusal, subject: detected, protocolOwnership: "mixed",
        parse: { ok: false, message: "题目同时含有其他实验所问和教材生物操作或子问。请明确只生成哪一道实验，或分开提交各小问。教材流程核对：" + refusal.parse.message } };
    }
  }
  if(confirmedProtocols.length)return protocolRefusal(confirmedProtocols);
  if(ordinary.ok && !activeProtocols.length)return ordinary;
  if(uncertainProtocols.length)return protocolRefusal(uncertainProtocols,true);
  return ordinary;
}

// 只提磁极、磁感线而说的是条形、蹄形磁体时，不是螺线管题，交给通用模板
function isSolenoidQuestion(question) {
  // 变压器、感应电流的方向也会提到线圈和铁芯，但都不是判断通电螺线管的磁极（2027-01-02）
  if (/变压器|楞次|感应电流.{0,4}方向/.test(question)) return false;
  return /螺线管|电磁铁|安培定则|线圈|匝|铁芯/.test(question)
    || (/磁极|磁感线/.test(question) && !/(?:条形|蹄形)磁(?:体|铁)|磁(?:体|铁)周围/.test(question));
}

function planStandardExperiment(question, detected, strictSubject, gradeLevel, templateContext) {
  const failures = [];
  const attempt = (kind, parse, extra = {}) => {
    if (parse?.ok) return { ok: true, subject: detected, kind, parse, ...extra };
    failures.push(parse || { ok: false });
    return null;
  };

  if (detected === "物理") {
    const boardSliderCandidate = isPhysicsBoardSliderQuestion(question);
    const solenoidCandidate = isSolenoidQuestion(question);
    const projectileCandidate = /平抛|水平抛|水平速度|水平位移|落地|抛出|平台/.test(question);
    const circuitCandidate = /欧姆|电压|电阻|电流|纯电阻|电路|Ω|V\b/.test(question);
    const brakeCandidate = /刹车|制动|停车|停下|停止距离|极限位移|(?:f|F)(?:阻)?\s*(?:=|＝)\s*-?\s*k\s*v/i.test(question);
    const normalizedQuestion = normalizeQuestionText(question);
    const extraIds = boardSliderCandidate || brakeCandidate ? [] : [
      ...(isExtraPhysicsTemplate(templateContext) && EXTRA_PHYSICS_TEMPLATES[templateContext].keywords?.test(normalizedQuestion) ? [templateContext] : []),
      ...EXTRA_PHYSICS_IDS.filter(id => EXTRA_PHYSICS_TEMPLATES[id].keywords?.test(normalizedQuestion))
    ].filter((id, index, list) => list.indexOf(id) === index);

    if (boardSliderCandidate) {
      const plan = attempt("boardSlider", parsePhysicsBoardSliderQuestion(question));
      if (plan) return plan;
    } else if (solenoidCandidate) {
      const plan = attempt("solenoid", parsePhysicsSolenoidQuestion(question));
      if (plan) return plan;
    } else if (projectileCandidate) {
      const plan = attempt("projectile", parsePhysicsProjectileQuestion(question));
      if (plan) return plan;
    }
    if (!boardSliderCandidate && !solenoidCandidate) {
      for (const id of extraIds) {
        const plan = attempt("extra", parseGenericQuestion(question, id, { subject: "物理", gradeLevel }), { templateId: id });
        if (plan) return plan;
      }
      if (circuitCandidate) {
        const plan = attempt("circuit", parsePhysicsCircuitQuestion(question));
        if (plan) return plan;
      }
      if (!projectileCandidate || brakeCandidate) {
        const plan = attempt("brake", parsePhysicsBrakeQuestion(question));
        if (plan) return plan;
      }
    }
  }
  if (detected === "化学") {
    for (const template of genericTemplatesOf("化学")) {
      if (!template.keywords?.test(normalizeQuestionText(question))) continue;
      const generic = attempt("extra", parseGenericQuestion(question, template.id, { subject: "化学", gradeLevel }), { templateId: template.id });
      if (generic) return generic;
    }
    const plan = attempt("chemistry", parseChemistryFeCuSO4Question(question, { gradeLevel }));
    if (plan) return plan;
  }
  if (detected === "数学") {
    // 含“切线、斜率、导数”的题交给切线模板；其余题按数学通用模板（二次函数等）逐个严格解析
    if (/切线|斜率|导数|导函数|变化率/.test(question)) {
      const plan = attempt("math", parseMathTangentQuestion(question));
      if (plan) return plan;
    } else {
      const normalizedQuestion = normalizeQuestionText(question);
      for (const template of genericTemplatesOf("数学")) {
        if (!template.keywords?.test(normalizedQuestion)) continue;
        const plan = attempt("extra", parseGenericQuestion(question, template.id, { subject: "数学", gradeLevel }), { templateId: template.id });
        if (plan) return plan;
      }
    }
  }
  if (detected === "生物") {
    for (const template of genericTemplatesOf("生物")) {
      if (template.localOnly || !template.keywords?.test(normalizeQuestionText(question))) continue;
      const parsed = parseGenericQuestion(question, template.id, { subject: "生物", gradeLevel });
      const generic = attempt("extra", parsed, { templateId: template.id });
      if (generic) return generic;
    }
    const plan = attempt("biology", parseBiologyCellQuestion(question, { gradeLevel }));
    if (plan) return plan;
  }
  const generic = { ok: false, message: "当前题目没有匹配到本地实验模板。" };
  return { ok: false, subject: detected, parse: strictSubject ? failures[0] || generic : generic };
}

// 用已规划的模板与数值核对另一道题（AI 改写后的题目要回到原题核对）
function planFitsQuestion(plan, text) {
  const parse = plan.parse;
  switch (plan.kind) {
    case "extra":
      return GENERIC_TEMPLATES[plan.templateId].checkQuestion(text, parse.p1, parse.p2, parse.fixed);
    case "brake":
      return brakeStrictCheck(text, parse);
    case "projectile":
      return projectileStrictCheck(text, parse);
    case "circuit":
      return circuitStrictCheck(text, parse);
    case "boardSlider":
      return boardSliderStrictCheck(text, parse);
    case "chemistry":
      return chemistryStrictCheck(text, parse);
    case "solenoid": {
      const own = parsePhysicsSolenoidQuestion(text);
      const same = own.ok && own.viewEnd === parse.viewEnd && own.windingDirection === parse.windingDirection && own.hasCore === parse.hasCore
        && Math.abs(own.current - parse.current) < 1e-9 && Math.abs(own.turns - parse.turns) < 1e-9;
      return same ? { ok: true } : { ok: false, message: "螺线管的观察端、绕向或数值与原题不一致。" };
    }
    case "math": {
      const own = parseMathTangentQuestion(text);
      const same = own.ok && own.expression === parse.expression && Math.abs(own.x - parse.x) < 1e-9;
      return same ? { ok: true } : { ok: false, message: "函数或观察点与原题不一致。" };
    }
    case "biology": {
      const own = parseBiologyCellQuestion(text);
      return own.ok && own.cellType === parse.cellType ? { ok: true } : { ok: false, message: "细胞类型与原题不一致。" };
    }
    default:
      return { ok: false, message: "未知模板。" };
  }
}

// AI 改写题的规划不受当前页面学科、模板影响；核对与生成用同一份上下文
const MAPPED_PLAN_CONTEXT = Object.freeze({ subject: "", physicsTemplate: "", presetQuestion: "" });

// AI 把题目改写成本地模板题后，必须仍与原题的全部条件一致才生成实验：
// 原题的每个量都要被模板用到；改写题里的每个量也必须是原题给出的（逐个配对），AI 补造的条件一律不认
function mappedPlanFitsOriginal(originalQuestion, mappedQuestion) {
  const guard = questionGuard();
  if (!guard) return false;
  const plan = planLocalExperiment(mappedQuestion, MAPPED_PLAN_CONTEXT);
  if (!plan.ok || !planFitsQuestion(plan, originalQuestion).ok) return false;
  const stated = guard.extractQuantities(originalQuestion);
  return guard.extractQuantities(mappedQuestion).every(token => {
    const index = stated.findIndex(item => item.cls === token.cls && guard.approx(Math.abs(item.value), Math.abs(token.value)));
    if (index < 0) return false;
    stated.splice(index, 1);
    return true;
  });
}
