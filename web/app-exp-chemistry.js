/* 大师实验室 · 化学专用实验：铁与硫酸铜（2026-12-13 从 app.js 拆出，代码逐字未改）。
   化学常量、物质的量与质量格式、反应模型与过量判断、初中 / 高中两套实验内容、学段切换，以及题目解析。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

const CHEMISTRY_CONSTANTS = {
  feMolarMass: 56,
  cuMolarMass: 64,
  feMassMin: 2.8,
  feMassMax: 16.8,
  cuso4MolMin: 0.05,
  cuso4MolMax: 0.3
};

// 物质的量：能精确写出的原样显示（0.125、0.0625），除不尽的保留 3 位
function formatMol(value) {
  const places = exactPlaces(value, 4);
  return Number(value).toFixed(places === null ? 3 : Math.max(2, places));
}

// 质量：能精确写出的原样显示（6.4、5.65），除不尽的保留 2 位
function formatGram(value) {
  const places = exactPlaces(value, 3);
  return Number(value).toFixed(places === null ? 2 : Math.max(1, places));
}

function cleanChemNumber(value) {
  return Math.abs(value) < 1e-10 ? 0 : Number(value.toFixed(12));
}

function chemistryFeCuSO4Model(feMass = state.p1, cuso4Mol = state.p2) {
  const feMol = cleanChemNumber(feMass / CHEMISTRY_CONSTANTS.feMolarMass);
  const reactedMol = cleanChemNumber(Math.min(feMol, cuso4Mol));
  const cuMol = reactedMol;
  const cuMass = cleanChemNumber(cuMol * CHEMISTRY_CONSTANTS.cuMolarMass);
  const diff = feMol - cuso4Mol;
  let limiting = "恰好完全反应";
  if (diff < -1e-9) limiting = "Fe";
  if (diff > 1e-9) limiting = "CuSO₄";
  const cuso4Left = cleanChemNumber(Math.max(0, cuso4Mol - reactedMol));
  const feLeftMol = cleanChemNumber(Math.max(0, feMol - reactedMol));
  return {
    feMass,
    cuso4Mol,
    feMol,
    limiting,
    reactedMol,
    cuMol,
    cuMass,
    cuso4Left,
    feLeftMol
  };
}

function chemistryReactionJudgement(model) {
  if (model.limiting === "恰好完全反应") {
    return {
      short: "恰好完全反应",
      limitLine: "Fe 与 CuSO₄ 恰好完全反应",
      detail: "Fe 与 CuSO₄ 物质的量相等，二者均完全反应。"
    };
  }
  return {
    short: `${model.limiting} 为限量反应物`,
    limitLine: `${model.limiting} 为限量反应物`,
    detail: "比较 Fe 与 CuSO₄ 的物质的量，较少者限量，过量者剩余。"
  };
}

// 铁 + 硫酸铜的讲法与条件形式：level 学段（junior 按质量比列比例式，senior 按物质的量）；
// levelLocked 题目含物质的量时锁定高中讲法；excess 题目写“足量”的反应物（"fe" 或 "cuso4"），它的量不参与计算、滑块锁定
const CHEMISTRY_DEFAULT_FORM = Object.freeze({ level: "senior", levelLocked: true, excess: "" });

function chemistryForm(form = state.chemForm) {
  return { ...CHEMISTRY_DEFAULT_FORM, ...(form || {}) };
}

// 两个滑块 → 计算用的铁质量（g）和硫酸铜物质的量（mol）。初中讲法的第二个滑块是硫酸铜的质量（g）。
// 足量的一方取刚好反应所需量的 1.5 倍作示意，只驱动动画（溶液颜色、剩余量），文字里只写“足量”
function chemistryAmounts(p1 = state.p1, p2 = state.p2, form = state.chemForm) {
  const f = chemistryForm(form);
  let feMass = Number(p1);
  let cuso4Mol = f.level === "junior" ? Number(p2) / 160 : Number(p2);
  if (f.excess === "cuso4") cuso4Mol = cleanChemNumber((feMass / CHEMISTRY_CONSTANTS.feMolarMass) * 1.5);
  if (f.excess === "fe") feMass = cleanChemNumber(cuso4Mol * CHEMISTRY_CONSTANTS.feMolarMass * 1.5);
  return { feMass, cuso4Mol };
}

const CHEMISTRY_EXCESS_PARAM = Object.freeze({ unit: "", min: 0, max: 1, step: 1, value: 0, locked: true, valueText: () => "足量" });

function chemistryParams(form, feMass, cuso4Value) {
  const f = chemistryForm(form);
  const fe = f.excess === "fe"
    ? { ...CHEMISTRY_EXCESS_PARAM, label: "铁粉 Fe", desc: "题目给定足量，不参与计算" }
    : { label: "铁粉质量 m(Fe)", desc: "调整投入铁粉质量", unit: "g", min: CHEMISTRY_CONSTANTS.feMassMin, max: CHEMISTRY_CONSTANTS.feMassMax, step: 2.8, value: feMass };
  const cuso4 = f.excess === "cuso4"
    ? { ...CHEMISTRY_EXCESS_PARAM, label: "硫酸铜 CuSO₄", desc: "题目给定足量，不参与计算" }
    : f.level === "junior"
      ? { label: "硫酸铜质量 m(CuSO₄)", desc: "调整硫酸铜的质量", unit: "g", min: CHEMISTRY_CONSTANTS.cuso4MolMin * 160, max: CHEMISTRY_CONSTANTS.cuso4MolMax * 160, step: 8, value: cuso4Value }
      : { label: "硫酸铜 n(CuSO₄)", desc: "调整硫酸铜物质的量", unit: "mol", min: CHEMISTRY_CONSTANTS.cuso4MolMin, max: CHEMISTRY_CONSTANTS.cuso4MolMax, step: 0.05, value: cuso4Value };
  return [fe, cuso4];
}

function buildChemistryQuestionText(p1 = state.p1, p2 = state.p2, form = state.chemForm) {
  const f = chemistryForm(form);
  // 足量题与只给质量的题不写“物质的量”，题目随学段换讲法时不改题干
  if (f.excess === "cuso4") return `将 ${exactNumber(p1)}g 铁粉加入足量的硫酸铜溶液中，充分反应后生成铜的质量是多少？`;
  if (f.excess === "fe") {
    const grams = f.level === "junior" ? Number(p2) : state.chemGiven?.cuso4 === "mass" ? Number(p2) * 160 : null;
    const amount = grams === null ? `${decimalPlaces(p2) > 2 ? exactNumber(p2) : formatMol(p2)}mol` : `${exactNumber(grams)}g`;
    return `向含 ${amount} 硫酸铜的溶液中加入足量铁粉，充分反应后可生成铜多少克？`;
  }
  if (f.level === "junior") return `将 ${exactNumber(p1)}g 铁粉加入含 ${exactNumber(p2)}g 硫酸铜的溶液中，充分反应，判断哪种物质过量，并求生成铜的质量。`;
  const feMass = p1;
  const cuso4Mol = p2;
  const feText = decimalPlaces(feMass) > 1 ? exactNumber(feMass) : formatGram(feMass);
  const molText = decimalPlaces(cuso4Mol) > 2 ? exactNumber(cuso4Mol) : formatMol(cuso4Mol);
  return `将 ${feText}g 铁粉加入含有 ${molText}mol 硫酸铜的溶液中，充分反应。请计算最多生成多少 mol 铜？生成铜的质量是多少？并判断哪种反应物过量。`;
}

// 反应过程中的剩余量：初中只写质量；足量的一方不写剩余量。
// 投入量与生成的铜已在上方读数卡里，这一行只补“还剩多少”（2026-12-06 去重）
function chemistryAmountsLine(r, form = state.chemForm) {
  const f = chemistryForm(form);
  if (f.level === "junior") {
    const fe = f.excess === "fe" ? "铁粉有剩余" : `剩余 Fe ${formatGram(r.feLeftMol * CHEMISTRY_CONSTANTS.feMolarMass)} g`;
    const cuso4 = f.excess === "cuso4" ? "硫酸铜有剩余" : `剩余 CuSO₄ ${formatGram(r.cuso4Left * 160)} g`;
    return `${fe} · ${cuso4}`;
  }
  const fe = f.excess === "fe" ? "Fe 有剩余" : `Fe 剩余 ${formatMol(r.feLeftMol)} mol`;
  const cuso4 = f.excess === "cuso4" ? "CuSO₄ 有剩余" : `CuSO₄ 剩余 ${formatMol(r.cuso4Left)} mol`;
  return `${fe} · ${cuso4}`;
}

// 初中讲法（九年级上册“利用化学方程式的简单计算”）：按质量比 56∶160∶64 列比例式，不出现物质的量
function buildChemistryJuniorContent(p1, p2, form) {
  const f = chemistryForm(form);
  const kit = window.MasterLabChemistry;
  const amounts = chemistryAmounts(p1, p2, f);
  const model = chemistryFeCuSO4Model(amounts.feMass, amounts.cuso4Mol);
  const equation = "Fe + CuSO₄ = FeSO₄ + Cu";
  const g = value => kit.massText(value).text;
  const fe = { formula: "Fe", name: "铁" };
  const cuso4 = { formula: "CuSO4", name: "硫酸铜" };
  const feMass = f.excess === "fe" ? null : Number(p1);
  const cuso4Mass = f.excess === "cuso4" ? null : Number(p2);
  // 按完全反应的物质计算：只给一种时就是它；两种都给出时先按质量比判断哪种过量
  let basis = f.excess === "fe" ? "cuso4" : "fe";
  let judge = null;
  if (!f.excess) {
    const need = kit.proportion({ equation, known: { ...fe, mass: feMass }, unknown: cuso4, ask: `${g(feMass)} g 铁完全反应需要硫酸铜的质量`, symbol: "y" });
    const diff = cuso4Mass - need.value;
    const relation = Math.abs(diff) < 1e-9 ? "=" : diff > 0 ? ">" : "<";
    basis = relation === "<" ? "cuso4" : "fe";
    const verdict = relation === "=" ? "恰好完全反应" : relation === ">" ? "硫酸铜过量，铁完全反应" : "铁过量，硫酸铜完全反应";
    judge = { need, relation, verdict };
  }
  const known = basis === "fe" ? { ...fe, mass: feMass } : { ...cuso4, mass: cuso4Mass };
  const product = kit.proportion({ equation, known, unknown: { formula: "Cu", name: "铜" }, ask: "生成铜的质量" });
  const partner = kit.proportion({ equation, known, unknown: basis === "fe" ? cuso4 : fe, ask: "", symbol: "z" });
  const partnerName = basis === "fe" ? "硫酸铜" : "铁";
  const partnerText = `参加反应的${partnerName}为 ${partner.exact ? "" : "约 "}${partner.valueText} g`;
  const leftover = judge && judge.relation !== "="
    ? (basis === "fe" ? `剩余硫酸铜 ${g(cuso4Mass - partner.value)} g` : `剩余铁 ${g(feMass - partner.value)} g`)
    : "";
  const blue = f.excess === "cuso4" || (judge && basis === "fe" && judge.relation === ">");
  const phenomenon = `铁表面析出红色的铜；${blue ? "硫酸铜有剩余，溶液仍呈蓝色" : "硫酸铜完全反应，溶液由蓝色变为浅绿色"}。`;
  const answer = product.answer.replace(/。$/, "");
  const conditionText = `${feMass === null ? "铁粉足量" : `铁 ${g(feMass)} g`}，${cuso4Mass === null ? "硫酸铜足量" : `硫酸铜 ${g(cuso4Mass)} g`}`;
  const basisText = judge ? judge.verdict : f.excess === "cuso4" ? "硫酸铜足量，铁完全反应" : "铁粉足量，硫酸铜完全反应";
  const steps = judge ? [
    ["判断哪种物质过量", `设 ${g(feMass)} g 铁完全反应需要硫酸铜的质量为 y：${judge.need.ratio}，y ${judge.need.exact ? "=" : "≈"} ${judge.need.valueText} g；题目给出硫酸铜 ${g(cuso4Mass)} g，${judge.verdict}`, `过量的物质有剩余，要按完全反应的${basis === "fe" ? "铁" : "硫酸铜"}计算。`],
    ["设未知数", `解：${product.set}`, "按完全反应的物质计算，不能用过量物质的质量计算。"],
    ["列比例式", `${equation}；${product.relation}；${product.ratio}`, "上下对应：同一物质的相关量写在上面，实际质量写在下面。"],
    ["求解并作答", `${product.solve}；${answer}${leftover ? `；${leftover}` : ""}`, phenomenon]
  ] : [
    ["设未知数", `解：${product.set}`, `${basisText}，按${basis === "fe" ? "铁" : "硫酸铜"}的质量计算。`],
    ["写方程式、找相关量", `${equation}；${product.relation}`, "相关量 = 化学计量数 × 相对分子质量（或相对原子质量）。"],
    ["列比例式", product.ratio, "上下对应：同一物质的相关量写在上面，实际质量写在下面。"],
    ["求解并作答", `${product.solve}；${answer}`, `${partnerText}；${phenomenon}`]
  ];
  const conclusion = `${basisText}：生成铜 ${product.exact ? "" : "约 "}${product.valueText} g，${partnerText}${leftover ? `，${leftover}` : ""}。`;
  const challengeFe = feMass === null ? null : chemistryChallengeFe(feMass);
  return {
    description: `${equation}；铁表面析出红色铜，${blue ? "硫酸铜有剩余时溶液仍呈蓝色" : "溶液由蓝色逐渐变为浅绿色"}。按质量比 56∶160∶64 列比例式：${conclusion}`,
    params: chemistryParams(f, feMass, cuso4Mass),
    metrics: [["Fe 投入", f.excess === "fe" ? "" : "g"], ["CuSO₄ 投入", f.excess === "cuso4" ? "" : "g"], ["生成 Cu", "g"]],
    steps,
    mentor: judge
      ? (judge.relation === "=" ? "铁和硫酸铜恰好完全反应时，用铁或硫酸铜的质量计算铜，结果一样吗？为什么？" : "为什么不能用<strong>过量</strong>的那种物质的质量来计算铜的质量？")
      : `为什么${f.excess === "cuso4" ? "硫酸铜" : "铁粉"}“<strong>足量</strong>”时，只用${f.excess === "cuso4" ? "铁" : "硫酸铜"}的质量就能算出铜的质量？`,
    hint: "小提示：先写出化学方程式，在有关物质下面写出相关量（化学计量数 × 相对分子质量），再在下面写出已知量和未知数 x，上下对应列比例式。",
    challenge: challengeFe === null
      ? "试试看：把硫酸铜的质量增加一倍，生成铜的质量会怎样变化？"
      : `试试看：把铁粉调到 <strong>${formatGram(challengeFe)} g</strong>，生成铜的质量会变成多少？`,
    generationStages: [
      { label: "识别条件", text: `识别 ${conditionText}`, progress: 28 },
      { label: "列比例式", text: `${product.ratio}`, progress: 63 },
      { label: "生成结果", text: `生成 Cu ${product.exact ? "" : "约 "}${product.valueText} g`, progress: 100 }
    ],
    recognitionText: `${feMass === null ? "Fe 足量" : `Fe ${g(feMass)}g`}｜${cuso4Mass === null ? "CuSO₄ 足量" : `CuSO₄ ${g(cuso4Mass)}g`}｜${basisText}｜生成 Cu ${product.exact ? "=" : "≈"} ${product.valueText} g`,
    formulaHtml: `${product.set}<br>${equation}<br>${product.relation}<br>${product.ratio}<br>${product.solve}`,
    spotlightNote: "质量关系：Fe ∶ CuSO₄ ∶ Cu = 56 ∶ 160 ∶ 64",
    sceneTip: `铁粉与溶液接触后表面析出铜；颜色为定性示意。${conclusion}`,
    conclusion,
    model: { ...model, cuMass: product.value, level: "junior" }
  };
}

// 高中讲法的“足量”题：已知一种反应物，另一种足量；按物质的量计算
function buildChemistrySeniorExcessContent(p1, p2, givenForms, form) {
  const f = chemistryForm(form);
  const amounts = chemistryAmounts(p1, p2, f);
  const model = chemistryFeCuSO4Model(amounts.feMass, amounts.cuso4Mol);
  const feGiven = f.excess === "cuso4";
  const knownMol = feGiven ? model.feMol : amounts.cuso4Mol;
  const molText = formatMol(knownMol);
  const eq = eqSign(knownMol, 4);
  const cuMass = cleanChemNumber(knownMol * CHEMISTRY_CONSTANTS.cuMolarMass);
  const massEq = eqSign(cuMass, 3);
  const cuso4InGram = !feGiven && givenForms?.cuso4 === "mass" && Math.abs(givenForms.cuso4Mol - amounts.cuso4Mol) < 1e-9;
  const conditionLine = feGiven
    ? `m(Fe) = ${formatGram(amounts.feMass)}g，CuSO₄ 足量`
    : `${cuso4InGram ? `m(CuSO₄) = ${formatGram(amounts.cuso4Mol * 160)}g` : `n(CuSO₄) = ${molText}mol`}，Fe 足量`;
  const molLine = feGiven
    ? `n(Fe) = m/M = ${formatGram(amounts.feMass)} g ÷ 56 g/mol ${eq} ${molText} mol`
    : cuso4InGram ? `n(CuSO₄) = m/M = ${formatGram(amounts.cuso4Mol * 160)} g ÷ 160 g/mol ${eq} ${molText} mol` : `n(CuSO₄) = ${molText} mol`;
  const partnerLine = feGiven
    ? `参加反应的 CuSO₄ 为 ${molText} mol（${formatGram(knownMol * 160)} g）`
    : `参加反应的 Fe 为 ${molText} mol（${formatGram(knownMol * CHEMISTRY_CONSTANTS.feMolarMass)} g）`;
  const cuMassLine = eq === "=" ? `m(Cu) = n·M = ${molText} mol × 64 g/mol ${massEq} ${formatGram(cuMass)} g` : `m(Cu) = n·M ${massEq} ${formatGram(cuMass)} g`;
  const cuAbout = eq === "≈" || massEq === "≈" ? "约 " : "";
  const basisText = feGiven ? "CuSO₄ 足量，Fe 完全反应" : "Fe 足量，CuSO₄ 完全反应";
  const conclusion = `${basisText}：n(Cu) = ${feGiven ? "n(Fe)" : "n(CuSO₄)"} ${eq} ${molText} mol，生成 Cu ${cuAbout}${formatGram(cuMass)} g；${partnerLine}。`;
  const challengeFe = feGiven ? chemistryChallengeFe(amounts.feMass) : null;
  return {
    description: `Fe + CuSO₄ = FeSO₄ + Cu；铁表面析出红色铜；${feGiven ? "硫酸铜足量，剩余的 CuSO₄ 使溶液仍呈蓝色" : "硫酸铜完全反应后溶液呈浅绿色"}。${conclusion}`,
    params: chemistryParams(f, amounts.feMass, amounts.cuso4Mol),
    metrics: [["Fe 投入", feGiven ? "g" : ""], ["生成 Cu", "mol"], ["Cu 质量", "g"]],
    steps: [
      ["提取条件", conditionLine, feGiven ? "硫酸铜足量：铁完全反应，生成铜的量由铁决定。" : "铁粉足量：硫酸铜完全反应，生成铜的量由硫酸铜决定。"],
      ["换算物质的量", molLine, "把已知量换算成物质的量。"],
      ["按计量关系", `Fe ∶ CuSO₄ ∶ Cu = 1∶1∶1，n(Cu) = ${feGiven ? "n(Fe)" : "n(CuSO₄)"} ${eq} ${molText} mol；${partnerLine}`, "足量的一方有剩余，不决定生成物的量。"],
      ["计算生成物", cuMassLine, feGiven ? "铁表面析出红色固体；硫酸铜有剩余，溶液仍呈蓝色。" : "铁表面析出红色固体；硫酸铜完全反应，溶液变为浅绿色。"]
    ],
    mentor: `为什么${feGiven ? "硫酸铜" : "铁粉"}<strong>足量</strong>时，生成铜的物质的量只由${feGiven ? "铁" : "硫酸铜"}决定？`,
    hint: `先把已知量换算成物质的量（${eq === "≈" ? "约 " : ""}${molText} mol），再按 Fe ∶ CuSO₄ ∶ Cu = 1∶1∶1 求出铜的物质的量和质量。`,
    challenge: challengeFe === null
      ? "如果硫酸铜的物质的量增加一倍（铁粉仍足量），生成铜的质量会怎样变化？"
      : `如果铁粉${challengeFe > amounts.feMass ? "增加" : "减少"}到 <strong>${formatGram(challengeFe)}g</strong>（硫酸铜仍足量），生成铜的质量会变成多少？`,
    generationStages: [
      { label: "识别条件", text: `识别 ${conditionLine}`, progress: 28 },
      { label: "判断关系", text: `${basisText}，按 1∶1 计算`, progress: 63 },
      { label: "生成结果", text: `生成 Cu ${cuAbout}${molText}mol / ${formatGram(cuMass)}g`, progress: 100 }
    ],
    recognitionText: `${conditionLine.replace(/^m\(Fe\) = /, "Fe ").replace(/^[mn]\(CuSO₄\) = /, "CuSO₄ ").replace("，", "｜")}｜反应判断：${basisText}｜生成 Cu ${cuAbout ? "≈" : "="} ${molText}mol / ${formatGram(cuMass)}g`,
    formulaHtml: `${molLine}<br>Fe ∶ CuSO₄ ∶ Cu = 1∶1∶1，n(Cu) ${eq} ${molText} mol<br>${cuMassLine}`,
    sceneTip: `铁粉与溶液接触后表面析铜；颜色为定性示意。${conclusion}`,
    conclusion,
    model: { ...model, cuMol: knownMol, cuMass, level: "senior" }
  };
}

// 题目原来给的是质量还是物质的量：数值未被拖动改变时，条件按原题形式书写
function chemistryGivenForms(feMass, cuso4Mol, given = state.chemGiven) {
  if (!given) return null;
  return Math.abs(given.feMass - feMass) < 1e-9 && Math.abs(given.cuso4Mol - cuso4Mol) < 1e-9 ? given : null;
}

// 按讲法分流：初中按质量比；高中“足量”题按已知的一方计算；高中两种都给出时沿用原来的物质的量讲法（文字不变）
function buildChemistryFeCuSO4Content(p1 = state.p1, p2 = state.p2, givenForms = state.chemGiven, form = state.chemForm) {
  const f = chemistryForm(form);
  if (f.level === "junior") return buildChemistryJuniorContent(p1, p2, f);
  if (f.excess) return buildChemistrySeniorExcessContent(p1, p2, givenForms, f);
  return buildChemistrySeniorContent(p1, p2, givenForms);
}

function buildChemistrySeniorContent(feMass, cuso4Mol, givenForms) {
  const model = chemistryFeCuSO4Model(feMass, cuso4Mol);
  const judgement = chemistryReactionJudgement(model);
  const given = chemistryGivenForms(model.feMass, model.cuso4Mol, givenForms);
  const feMassText = formatGram(model.feMass);
  const feMolText = formatMol(model.feMol);
  const cuso4Text = formatMol(model.cuso4Mol);
  const cuMolText = formatMol(model.cuMol);
  const cuMassText = formatGram(model.cuMass);
  const cuso4LeftText = formatMol(model.cuso4Left);
  const feLeftText = formatMol(model.feLeftMol);
  // 除不尽的量写“≈ / 约”，能精确写出的写“=”
  const feEq = eqSign(model.feMol, 4);
  const cuEq = eqSign(model.cuMol, 4);
  const massEq = eqSign(model.cuMass, 3);
  const cuAbout = cuEq === "≈" || massEq === "≈" ? "约 " : "";
  const feInMol = given?.fe === "amount";
  const cuso4InGram = given?.cuso4 === "mass";
  const cuso4GramText = formatGram(model.cuso4Mol * 160);
  const conditionLine = `${feInMol ? `n(Fe) = ${feMolText}mol` : `m(Fe) = ${feMassText}g`}，${cuso4InGram ? `m(CuSO₄) = ${cuso4GramText}g` : `n(CuSO₄) = ${cuso4Text}mol`}`;
  const feMolLine = feInMol ? `n(Fe) = ${feMolText} mol（题目给出）` : `n(Fe) = m/M = ${feMassText} g ÷ 56 g/mol ${feEq} ${feMolText} mol`;
  const cuso4MolLine = cuso4InGram ? `n(CuSO₄) = m/M = ${cuso4GramText} g ÷ 160 g/mol ${eqSign(model.cuso4Mol, 4)} ${cuso4Text} mol` : `n(CuSO₄) = ${cuso4Text} mol`;
  const cuMassLine = cuEq === "=" ? `m(Cu) = n·M = ${cuMolText} mol × 64 g/mol ${massEq} ${cuMassText} g` : `m(Cu) = n·M ${massEq} ${cuMassText} g`;
  const challengeFe = chemistryChallengeFe(model.feMass);
  // 剩余的反应物同时给出物质的量和质量（题目可能问“剩余铁粉的质量”）
  const leftLine = model.feLeftMol > 1e-12
    ? `Fe 剩余 ${aboutText(model.feLeftMol, 4)}${feLeftText}mol（${formatGram(model.feLeftMol * CHEMISTRY_CONSTANTS.feMolarMass)}g）`
    : model.cuso4Left > 1e-12
      ? `CuSO₄ 剩余 ${aboutText(model.cuso4Left, 4)}${cuso4LeftText}mol（${formatGram(model.cuso4Left * 160)}g）`
      : "Fe 与 CuSO₄ 均无剩余";
  const mentor = model.limiting === "Fe"
    ? `为什么不能直接用 <strong>${cuso4Text}mol 硫酸铜</strong> 计算铜的质量？`
    : model.limiting === "CuSO₄"
      ? `为什么这里要用 <strong>${cuso4Text}mol 硫酸铜</strong>，而不是用铁的质量来计算铜的质量？`
      : "铁和硫酸铜恰好完全反应时，用哪一种反应物计算铜的质量结果相同？为什么？";

  return {
    description: `Fe + CuSO₄ = FeSO₄ + Cu；铁表面析出红色铜；消耗蓝色 Cu²⁺ 并生成浅绿色 Fe²⁺，${model.cuso4Left > 1e-12 ? "剩余的 CuSO₄ 使溶液仍呈蓝色" : "CuSO₄ 完全反应后溶液呈浅绿色"}。最多生成 Cu ${cuAbout}${cuMolText}mol / ${cuMassText}g。`,
    params: [
      { label: "铁粉质量 m(Fe)", desc: "调整投入铁粉质量", unit: "g", min: CHEMISTRY_CONSTANTS.feMassMin, max: CHEMISTRY_CONSTANTS.feMassMax, step: 2.8, value: model.feMass },
      { label: "硫酸铜 n(CuSO₄)", desc: "调整硫酸铜物质的量", unit: "mol", min: CHEMISTRY_CONSTANTS.cuso4MolMin, max: CHEMISTRY_CONSTANTS.cuso4MolMax, step: 0.05, value: model.cuso4Mol }
    ],
    steps: [
      ["提取条件", conditionLine, "先识别铁和硫酸铜的已知量。"],
      ["换算物质的量", cuso4InGram ? `${feMolLine}；${cuso4MolLine}` : feMolLine, "把已知量统一换算成物质的量。"],
      ["判断反应物关系", `1:1 反应，${judgement.limitLine}；${leftLine}`, judgement.detail],
      ["现象验证", `n(Cu) ${cuEq} ${cuMolText}mol，m(Cu) ${massEq} ${cuMassText}g`, "铁表面析出红色固体，溶液颜色由蓝色逐渐变为浅绿色。"]
    ],
    mentor,
    hint: `先把铁的量换算成 <strong>${feEq === "≈" ? "约 " : ""}${feMolText}mol</strong>，再根据方程式 1:1 的计量关系与硫酸铜 <strong>${cuso4Text}mol</strong> 比较，较少的一方决定生成铜的量。`,
    challenge: `如果铁粉${challengeFe > model.feMass ? "增加" : "减少"}到 <strong>${formatGram(challengeFe)}g</strong>，而硫酸铜仍为 <strong>${cuso4Text}mol</strong>，生成铜的质量会变吗？为什么？`,
    generationStages: [
      { label: "识别条件", text: `识别 ${conditionLine}`, progress: 28 },
      { label: "判断关系", text: `按 1:1 比较，${judgement.short}`, progress: 63 },
      { label: "生成结果", text: `生成 Cu ${cuAbout}${cuMolText}mol / ${cuMassText}g`, progress: 100 }
    ],
    recognitionText: `${conditionLine.replace(/^m\(Fe\)/, "Fe").replace(/^n\(Fe\)/, "Fe").replace(/，[mn]\(CuSO₄\)/, "｜CuSO₄")}｜反应判断：${judgement.short}｜生成 Cu ${cuEq === "≈" || massEq === "≈" ? "≈" : "="} ${cuMolText}mol / ${cuMassText}g`,
    formulaHtml: `${feMolLine}<br>${cuso4MolLine}<br>Fe 与 CuSO₄ 按 1∶1 反应，${judgement.short}，n(Cu) ${cuEq} ${cuMolText} mol<br>${cuMassLine}`,
    sceneTip: `铁粉与溶液接触后表面析铜；颜色为定性示意，CuSO₄ 过量时仍有蓝色。理论最多生成 Cu ${cuAbout}${cuMolText}mol / ${cuMassText}g；${leftLine}。`,
    metrics: [["Fe 投入", "g"], ["生成 Cu", "mol"], ["Cu 质量", "g"]],
    spotlightNote: "计量关系：1mol Fe : 1mol CuSO₄ : 1mol Cu",
    model
  };
}

// 铁 + 硫酸铜两个学段都适用：题目含物质的量时锁定高中讲法；只给质量时跟随全局学段
function chemistryLevelInfo() {
  return { levels: ["junior", "senior"], content: chemistryForm().level };
}

// 已生成实验后切换学段：只给质量的题换讲法（第二个滑块在初中是硫酸铜质量 g，高中是物质的量 mol）；
// 锁定讲法的题只有本站写出的预设题会换成新学段的预设，学生输入的题不改写
function applyGradeLevelToChemistry(level = state.gradeLevel) {
  const form = chemistryForm();
  if (form.level === level) return;
  const ours = state.generatedQuestion === buildChemistryQuestionText();
  if (form.levelLocked) {
    if (!ours) return;
    applyChemistryDefaultPreset(level);
  } else {
    if (form.excess !== "cuso4") state.p2 = level === "junior" ? cleanChemNumber(state.p2 * 160) : cleanChemNumber(state.p2 / 160);
    state.chemForm = { ...form, level };
    syncChemistryFeCuSO4Content();
  }
  refreshExperimentAfterLevelChange(ours);
}

function syncChemistryFeCuSO4Content(p1 = state.p1, p2 = state.p2) {
  setSubjectTemplate("化学", "");
  restoreSubjectBaseFields("化学");
  const content = buildChemistryFeCuSO4Content(p1, p2);
  const chemistry = SUBJECTS["化学"];
  chemistry.question = buildChemistryQuestionText(p1, p2);
  chemistry.metrics = content.metrics;
  chemistry.description = content.description;
  chemistry.params = content.params;
  chemistry.steps = content.steps;
  chemistry.mentor = content.mentor;
  chemistry.hint = content.hint;
  chemistry.challenge = content.challenge;
  chemistry.generationStages = content.generationStages;
  chemistry.recognitionText = content.recognitionText;
  return content.model;
}

// 题目附带的相对原子质量 / 相对分子质量（“相对原子质量：Fe-56 Cu-64”）必须与模板一致，否则交给 AI
const CHEMISTRY_STANDARD_MASSES = Object.freeze({ Fe: 56, Cu: 64, S: 32, O: 16, CuSO4: 160, FeSO4: 152 });
function chemistryMassStatementProblem(source) {
  for (const clause of source.match(/(?:相对原子质量|相对分子质量|原子量)[^。；;）)]*/g) || []) {
    for (const match of clause.matchAll(/(?:^|[^A-Za-z0-9])(CuSO4|FeSO4|Fe|Cu|S|O)\s*(?:[-:：=]\s*|\s+)(\d+(?:\.\d+)?)/g)) {
      if (CHEMISTRY_STANDARD_MASSES[match[1]] !== Number(match[2])) return `题目给出的相对质量 ${match[1]}-${match[2]} 与模板（Fe 56、Cu 64、S 32、O 16）不一致。`;
    }
  }
  return "";
}

// 两种反应物都给出用量时按原来的讲法判断限量；只给一种、另一种写明“足量”时按给出的一方计算。
// 题目含物质的量时锁定高中讲法；只给质量时讲法跟随全局学段（context.gradeLevel）
function parseChemistryFeCuSO4Question(text, context = {}) {
  const failMessage = "当前化学演示支持铁与硫酸铜的定量反应题：给出铁和硫酸铜的用量，或给出其中一种、另一种足量。";
  const guard = questionGuard();
  if (!guard) return { ok: false, message: failMessage };
  const source = guard.normalize(text);
  if (!/(铁|Fe)/i.test(source) || !/(硫酸铜|CuSO4)/i.test(source)) return { ok: false, message: failMessage };
  const massProblem = chemistryMassStatementProblem(source);
  if (massProblem) return { ok: false, message: massProblem };
  const tokens = guard.extractQuantities(source);
  // 数量属于谁：看紧挨着的前后文字（“5.6g 铁粉”“含 0.20mol 硫酸铜”“硫酸铜 16g”）
  const owner = token => {
    const after = source.slice(token.index + token.text.length, token.index + token.text.length + 6);
    const before = source.slice(Math.max(0, token.index - 12), token.index);
    if (/^\s*(?:的)?\s*(?:铁粉|铁|Fe(?!SO))/i.test(after)) return "fe";
    if (/^\s*(?:的)?\s*(?:硫酸铜|CuSO4)/i.test(after)) return "cuso4";
    const label = before.match(/(铁粉|铁|Fe|硫酸铜|CuSO4)\s*(?:粉)?\s*(?:的)?\s*(?:质量|物质的量)?\s*(?:为|是|=|:|：)?\s*$/i);
    if (!label) return "";
    return /硫酸铜|CuSO4/i.test(label[1]) ? "cuso4" : "fe";
  };
  let feMass = null;
  let cuso4Mol = null;
  let feForm = "mass";
  let cuso4Form = "amount";
  for (const token of tokens) {
    const who = owner(token);
    if (who === "fe" && token.cls === "mass" && feMass === null) feMass = token.value * 1000;
    else if (who === "fe" && token.cls === "amount" && feMass === null) { feMass = token.value * CHEMISTRY_CONSTANTS.feMolarMass; feForm = "amount"; }
    else if (who === "cuso4" && token.cls === "amount" && cuso4Mol === null) cuso4Mol = token.value;
    else if (who === "cuso4" && token.cls === "mass" && cuso4Mol === null) { cuso4Mol = token.value * 1000 / 160; cuso4Form = "mass"; }
  }
  // “足量 / 过量”只认紧挨着反应物的说法（“足量的硫酸铜溶液”“铁粉足量”）；“判断哪种反应物过量”是所问内容
  const feExcess = /(?:足量|过量)(?:的)?\s*(?:铁粉|铁|Fe(?!SO))|(?:铁粉|铁|Fe(?!SO))\s*(?:足量|过量)/i.test(source);
  const cuso4Excess = /(?:足量|过量)(?:的)?\s*(?:硫酸铜|CuSO4)|(?:硫酸铜|CuSO4)\s*(?:溶液)?\s*(?:足量|过量)/i.test(source);
  const feGiven = Number.isFinite(feMass) && feMass > 0;
  const cuso4Given = Number.isFinite(cuso4Mol) && cuso4Mol > 0;
  let excess = "";
  if (feGiven && cuso4Given) {
    if (/足量/.test(source) && (feExcess || cuso4Excess)) return { ok: false, message: "题目既给出了反应物的用量又写了“足量”，条件需要 AI 核对。" };
  } else if (feGiven && cuso4Excess && !feExcess) {
    excess = "cuso4";
  } else if (cuso4Given && feExcess && !cuso4Excess) {
    excess = "fe";
  } else {
    return { ok: false, message: failMessage };
  }
  if (feGiven) feMass = guard.tidy(feMass);
  if (cuso4Given) cuso4Mol = guard.tidy(cuso4Mol);
  if (feGiven && (feMass < CHEMISTRY_CONSTANTS.feMassMin || feMass > CHEMISTRY_CONSTANTS.feMassMax)) {
    return { ok: false, message: `识别到铁的质量 ${exactNumber(feMass)}g，当前演示范围为 ${CHEMISTRY_CONSTANTS.feMassMin}–${CHEMISTRY_CONSTANTS.feMassMax}g。` };
  }
  if (cuso4Given && (cuso4Mol < CHEMISTRY_CONSTANTS.cuso4MolMin || cuso4Mol > CHEMISTRY_CONSTANTS.cuso4MolMax)) {
    return { ok: false, message: `识别到硫酸铜 ${exactNumber(cuso4Mol)}mol，当前演示范围为 ${CHEMISTRY_CONSTANTS.cuso4MolMin}–${CHEMISTRY_CONSTANTS.cuso4MolMax}mol。` };
  }
  const molCue = tokens.some(token => token.cls === "amount" || token.cls === "molarMass") || /物质的量|摩尔|mol/i.test(source);
  const level = molCue ? "senior" : normalizeGradeLevel(context.gradeLevel || state.gradeLevel);
  const chemForm = { level, levelLocked: molCue, excess };
  const chemGiven = { feMass: feGiven ? feMass : null, cuso4Mol: cuso4Given ? cuso4Mol : null, fe: feForm, cuso4: cuso4Form };
  // 状态里的两个滑块：铁的质量 g；硫酸铜在初中按质量 g、高中按物质的量 mol；足量的一方没有数值
  const p1 = feGiven ? feMass : null;
  const p2 = cuso4Given ? (level === "junior" ? guard.tidy(cuso4Mol * 160) : cuso4Mol) : null;
  const content = buildChemistryFeCuSO4Content(p1 ?? 0, p2 ?? 0, chemGiven, chemForm);
  const model = content.model;
  const judgement = excess ? null : chemistryReactionJudgement(model);
  const limiting = excess ? (excess === "cuso4" ? "Fe" : "CuSO₄") : model.limiting;
  const result = {
    ok: true,
    subject: "化学",
    type: "fe_cuso4_stoichiometry",
    feMass: chemGiven.feMass,
    cuso4Mol: chemGiven.cuso4Mol,
    feMol: feGiven ? feMass / CHEMISTRY_CONSTANTS.feMolarMass : null,
    limiting,
    cuMol: model.cuMol,
    cuMass: model.cuMass,
    cuso4Left: excess ? null : model.cuso4Left,
    feLeftMol: excess ? null : model.feLeftMol,
    excess,
    chemGiven,
    chemForm,
    p1,
    p2,
    recognitionText: content.recognitionText,
    message: `已识别：Fe ${feGiven ? (feForm === "amount" ? `${exactNumber(feMass / CHEMISTRY_CONSTANTS.feMolarMass)}mol` : `${exactNumber(feMass)}g`) : "足量"}，CuSO₄ ${cuso4Given ? (cuso4Form === "mass" ? `${exactNumber(cuso4Mol * 160)}g` : `${exactNumber(cuso4Mol)}mol`) : "足量"}，${judgement ? judgement.short : `${limiting} 完全反应`}`
  };
  const check = chemistryStrictCheck(text, result);
  return check.ok ? result : { ok: false, message: check.message };
}
