((scope) => {
  "use strict";
  const C = scope.MasterLabJouleCore;
  const defaults = () => ({ constraint: "I", time: 60, unit: "s", view: "calculation" });
  const fail = (message) => ({ ok: false, message });
  // 只折叠全角 ASCII 和欧姆符号。NFKC 会把 10²、10₂ 与 102 合并。
  const normalize = (text) =>
    String(text)
      .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
      .replace(/Ω/g, "Ω")
      .replace(/\s+/g, "");

  function notationProblem(text) {
    // R₁、R₂ 表示元件编号，不能解释为阻值里的数字。
    if (/(?:电阻|[RＲ])\s*[₀-₉]/.test(text)) {
      return "暂不支持多个电阻或带元件编号的电路。请明确一个指定电阻及其通电条件。";
    }
    if (/[⁰¹²³⁴-⁹⁺⁻⁽⁾^＾]/.test(text)) {
      return "题目含上标或幂。请先核实数值，改用普通十进制填写并保留单位。";
    }
    if (/[₀-₉₊₋₍₎]/.test(text)) {
      return "题目中的下标含义不明确。请核实数值并用普通十进制填写，保留单位。";
    }
    if (/[0-9０-９]\s+[0-9０-９]/.test(text)) {
      return "数字中间有空格，请确认数值并用连续的十进制数字填写。";
    }
    return "";
  }
  function question(a = 2, r = 5, f = defaults()) {
    if (f.view !== "calculation")
      return `焦耳定律控制变量实验：${f.view === "resistance" ? "两个相同容器内分别5Ω和10Ω电阻串联" : "两个相同容器内均5Ω电阻，右侧容器外另并联5Ω分流"}，总电流${a}A，通电${f.time}${f.unit}，预测并解释保持量、变化量和两侧发热。`;
    return `${f.constraint === "I" ? `恒定电流${a}A通过` : `电压${a}V加在`}阻值不变的${r}Ω纯电阻${f.constraint === "U" ? "两端" : ""}，通电${f.time}${f.unit}，求该电阻产生的热量。`;
  }
  function parse(text) {
    const issue = notationProblem(text);
    if (issue) return fail(issue);
    const s = normalize(text);
    if (!s || s.length > 2000) return fail("题目为空或超过2000字符。");
    // Two finite textbook apparatus grammars; numbers keep their circuit roles.
    if (s.startsWith("焦耳定律控制变量实验:")) {
      const re =
        /^焦耳定律控制变量实验:(两个相同容器内分别5Ω和10Ω电阻串联|两个相同容器内均5Ω电阻[,，]右侧容器外另并联5Ω分流)[,，]总电流(\d+(?:\.\d+)?)A[,，]通电(\d+(?:\.\d+)?)(s|min)[,，]预测并解释保持量[、,，]变化量和两侧发热[。.]?$/;
      const m = s.match(re);
      if (!m) return fail("教材对照须完整说明容器内电阻、串联或外置分流、总电流、时间和比较目标。");
      const f = {
          constraint: "I",
          time: Number(m[3]),
          unit: m[4],
          view: m[1].includes("分别") ? "resistance" : "current",
        },
        a = Number(m[2]);
      const error = C.issue(a, 5, f);
      return error ? fail(error) : { ok: true, p1: a, p2: 5, fixed: f };
    }
    return parseCalculation(s);
  }

  const units = {
    A: ["I", 1],
    mA: ["I", 0.001],
    安: ["I", 1],
    安培: ["I", 1],
    V: ["U", 1],
    伏: ["U", 1],
    伏特: ["U", 1],
    Ω: ["R", 1],
    欧: ["R", 1],
    欧姆: ["R", 1],
    s: ["t", 1],
    秒: ["t", 1],
    秒钟: ["t", 1],
    min: ["t", 60],
    分钟: ["t", 60],
  };
  const quantity = /([+-]?(?:\d+(?:\.\d+)?|\.\d+))(mA|A|安培|安|V|伏特|伏|Ω|欧姆|欧|s|秒钟|秒|min|分钟)/g;
  const suffixes = {
    R: /^(?:的)?(?:纯电阻|电阻丝|电阻|电炉)/,
    I: /^(?:的)?电流/,
    U: /^(?:的)?电压/,
  };
  const names = { I: "电流", U: "电压", R: "电阻", t: "通电时间" };
  const label = /(电流|电压|电阻|阻值|通电时间|时间)(?:恒定|恒)?(?:为|是|=|约)?$/;
  const labelKinds = { 电流: "I", 电压: "U", 电阻: "R", 阻值: "R", 通电时间: "t", 时间: "t" };
  const heatAsk =
    /(?:求|计算)(?:该|此|这个)?(?:纯电阻|电阻丝|电阻|电炉)?(?:所)?(?:产生|放出)?的?(?:热量|多少焦耳)(?:为多少|是多少|多少)?|产生多少热量/g;
  const jointMessage = "当前只计算指定电阻产生的热量。题目还含其他所问，请把联合所问拆开提交。";

  function scopeProblem(source) {
    if (/电动机|马达|电风扇|绕组/.test(source)) {
      // A terminal voltage cannot stand in for the winding's resistive voltage drop.
      if (/(?:Ω|欧姆|欧)|(?:绕组|线圈)(?:的)?(?:电阻|阻值)(?:恒定|已知|不变)/.test(source)) {
        return "本实验仅支持单个恒定电阻，暂不处理电动机绕组题。绕组发热取决于该绕组的电流、电阻和通电时间，整机输入电能不能直接当作绕组热量。";
      }
      return "电动机的端电压、电流和时间只能确定整机输入电能。求绕组发热还缺绕组电阻等条件，并需确认通过该绕组的电流。";
    }
    if (/换(?:成|为|入|上|阻|接)|更换|替换|改接/.test(source)) {
      return "目前只计算一个固定电阻的一段通电过程，暂不支持换阻前后的情境。请单独给出换入电阻的阻值、换后电流或端电压及换后通电时间。";
    }
    // Look for element numbers only after excluding full unit-bearing values.
    const withoutValues = source.replace(quantity, " ");
    if (/串联|并联|(?:两|多|若干)(?:个|只|段)?电阻|(?:电阻|R)\d+/.test(withoutValues)) {
      return "暂不支持多个电阻或带元件编号的电路。请明确一个指定电阻及其通电条件。";
    }
    if (/额定|效率|温度|温升|散热|随时间|变化的电流|交流波形/.test(source)) {
      return "本实验只计算恒定条件下的电阻发热，暂不支持额定工况、温度变化或复杂电路。";
    }
    return "";
  }

  // Bind labels to actual unit-bearing values before examining the remaining words.
  // In particular, “电压=？” is a question, while “电压=10V” is a given.
  function readGivens(source) {
    const values = {};
    let rest = "";
    let cursor = 0;
    for (const match of source.matchAll(quantity)) {
      const [full, number, unit] = match;
      const [kind, scale] = units[unit];
      const end = match.index + full.length;
      let prefix = source.slice(cursor, match.index);
      const role = prefix.match(label);
      if (role) {
        if (labelKinds[role[1]] !== kind) return fail("数量单位与前面的物理量名称冲突。");
        prefix = prefix.slice(0, role.index);
      }
      const places = (number.split(".")[1] || "").replace(/0+$/, "").length;
      const maxPlaces = unit === "mA" ? 0 : kind === "I" || kind === "U" ? 3 : 2;
      if (number.length > 24 || places > maxPlaces) return fail("数值超出支持的精度或长度，请核对原始条件。");
      if (values[kind]) return fail(names[kind] + "出现多个值，请确认是同一电阻的同一段通电过程。");
      const raw = Number(number);
      values[kind] = { raw, value: raw * scale, unit };
      rest += prefix + " ";
      cursor = end;
      // Postposed names, as in “5Ω电阻通电” or “恒定2A电流通过”.
      // A label introducing the next value must stay with that value.
      const suffix = suffixes[kind];
      const noun = suffix && source.slice(cursor).match(suffix)?.[0];
      if (noun && !/^(?:为|是|=|[+-]?\d)/.test(source.slice(cursor + noun.length))) cursor += noun.length;
    }
    return { ok: true, values, rest: rest + source.slice(cursor) };
  }

  function parseCalculation(source) {
    if (/\.\.\d/.test(source)) return fail("数字中有连续小数点，请核对十进制写法。");
    const problem = scopeProblem(source);
    if (problem) return fail(problem);
    const asks = [...source.matchAll(heatAsk)];
    if (asks.length !== 1) return fail(asks.length ? jointMessage : "请明确所求的是指定电阻产生的热量。");
    const terms = readGivens(source.replace(heatAsk, " "));
    if (!terms.ok) return terms;
    const { values, rest } = terms;
    // Names left after reading givens must not be silently removed with punctuation.
    const unconsumed = rest
      .replace(
        /(?:阻值不变|保持不变|恒定|纯电阻|电阻丝|电炉|通电|电路中|电路|两端|接在|加在|通过|一只|一个|该|这个|为|是|的|有|了|内)/g,
        "",
      )
      .replace(/[\s,、。.;:?!()]/g, "");
    if (/电压|电流|功率|电功|电能|电阻|阻值|时间|电量|[UIPRt]\s*=/.test(unconsumed))
      return fail(jointMessage);
    if (unconsumed) return fail("无法核对条件或所问：“" + unconsumed.slice(0, 100) + "”。请核实该项。");
    if (!values.R) return fail("缺少题目指定电阻的阻值及单位。");
    if (!values.t) return fail("缺少通电时间及秒/分钟单位，不能使用默认演示时间。");
    if (!values.I && !values.U) return fail("缺少恒定电流或指定纯电阻两端电压及单位。");
    if (values.I && values.U)
      return fail("请使用 I、R、t 或 U、R、t 一组已知量，额外的电压或电流约束需单列核对。");
    const drive = (values.I || values.U).value;
    const fixed = {
      constraint: values.I ? "I" : "U",
      time: values.t.raw,
      unit: ["分钟", "min"].includes(values.t.unit) ? "min" : "s",
      view: "calculation",
    };
    const error = C.issue(drive, values.R.value, fixed);
    return error ? fail(error) : { ok: true, p1: drive, p2: values.R.value, fixed };
  }

  function plan(text) {
    const s = normalize(text),
      owned =
        s.startsWith("焦耳定律控制变量实验:") ||
        /焦耳定律计算/.test(s) ||
        (/(?:求|计算)[^，,。；;?？]{0,60}(?:热量|焦耳)|产生多少热量/.test(s) &&
          /电阻|电炉|电流|通电|电动机|绕组|Ω|R[12₁₂]/.test(s));
    if (!owned) return { owned: false };
    const p = parse(text);
    return {
      owned: true,
      ok: p.ok,
      subject: "物理",
      localOnly: true,
      kind: "extra",
      templateId: "jouleHeating",
      parse: { ...p, templateId: "jouleHeating" },
    };
  }
  function comparison(question, c) {
    const p = parse(question);
    if (
      !p.ok ||
      !c ||
      !Array.isArray(c.params) ||
      c.params.length !== 2 ||
      !c.mode ||
      Object.keys(c.mode).sort().join(",") !== "constraint,time,unit"
    )
      return null;
    const f = { ...p.fixed, ...c.mode };
    if (C.issue(...c.params, f)) return null;
    if (p.fixed.view !== "calculation" && (f.constraint !== "I" || c.params[1] !== 5)) return null;
    return { params: [...c.params], mode: { constraint: f.constraint, time: f.time, unit: f.unit } };
  }
  const api = { defaults, question, parse, plan, comparison };
  scope.MasterLabJouleQuestions = Object.freeze(api);
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
