/* 大师实验室 · 题目条件解析（2026-12-13 从 app.js 拆出，代码逐字未改）。
   题目文字规范化与数值提取、条件核验入口（questionGuard）、各专用模板的严格条件检查（QUESTION_SPECS 与 *StrictCheck），
   以及按题目文字判断学科。各专用实验自己的解析器（parsePhysicsBrakeCore 等）仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

function normalizeQuestionText(text) {
  return String(text || "")
    .replace(/[０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/．/g, ".")
    .replace(/[－−–—]/g, "-")
    .replace(/₀/g, "0")
    .replace(/₁/g, "1")
    .replace(/₂/g, "2")
    .replace(/₃/g, "3")
    .replace(/₄/g, "4")
    .replace(/²/g, "2")
    .replace(/\s+/g, " ")
    .trim();
}

function firstNumberByPatterns(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}

/* ===== 题目解析守卫（2026-10-05）=====
   本地模板只在“题目条件全部被模板用到、所问内容模板能回答、数值在演示范围内”时生成实验；
   否则一律交给 AI，绝不套用默认值或悄悄改动题目数值。公共工具见 physics-extra.js 顶部。 */
function questionGuard() {
  return window.MasterLabQuestionGuard || null;
}

const QUESTION_SPECS = {
  brake: {
    name: "刹车",
    forbid: [/斜坡|斜面|坡道|上坡|下坡|倾角|反应时间|反应距离|追及|追上|相遇|两车|甲车|乙车|前车|后车(?!轮)|超车|弯道|转弯|牵引力|功率|动能|做功|启动|加速行驶|匀加速|由静止/, /几倍|倍数|原来的|加倍|翻倍|减半|变为原来|增大到原来|减小到原来/],
    asks: {
      supported: /距离|位移|路程|多远|时间|多久|多长|几秒|停下|停止|停车/,
      unsupported: /末速度|平均速度|速度(?:是|为|大小)?多|加速度(?:是|为|大小)?多|制动力|阻力(?:是|为|大小)?多|摩擦力|动能|功|第\s*\d|质量/
    }
  },
  brakeLinearDrag: {
    name: "线性阻力",
    forbid: [/斜坡|斜面|坡道|倾角|追及|相遇|两车|牵引力|功率|启动|重力|竖直/],
    asks: {
      supported: /极限位移|位移|距离|多远|速度随时间|关系|时间常数|τ|速度变化|v-t|图像/,
      unsupported: /阻力(?:是|为|大小)?多|加速度(?:是|为|大小)?多|动能|功|热量/
    }
  },
  projectile: {
    name: "平抛运动",
    require: [/平抛|水平抛出|水平方向抛出|水平飞出|水平射出|水平速度|水平初速度|沿水平方向|水平扔出|水平抛/],
    forbid: [/竖直上抛|竖直下抛|竖直向上|竖直向下|斜抛|斜向|与水平方向成|与水平面成|仰角|俯角|自由落体|由静止|静止释放|斜面|台阶|墙|碰撞|反弹|两个小球|两球|甲球|乙球|风/],
    asks: {
      supported: /时间|多久|多长|几秒|水平位移|水平距离|水平射程|射程|落点|竖直(?:分)?速度|轨迹/,
      unsupported: /落地速度|速度大小|速度方向|合速度|角|合位移|位移大小|动能|机械能|加速度/
    }
  },
  circuit: {
    name: "欧姆定律",
    forbid: [/串联|并联|R1|R2|R3|两个电阻|两只|滑动变阻器|变阻器|灯泡|小灯|电动机|电炉|电热|内阻|电动势|电源内|电能|焦耳|时间|分钟|小时|秒|量程|短路/],
    asks: { supported: /电流|电阻|电压|阻值|功率/, unsupported: /电能|热量|电荷|电量|时间/ }
  },
  solenoid: {
    name: "通电螺线管",
    forbid: [/条形磁铁|小磁针|磁感应强度|安培力|电动机|发电机|感应电流|如图/,
      /(?:改变|反转|对调|互换|调换|改为相反)[^。？；]{0,6}(?:电流方向|电流的方向|电源(?:的)?正负极|绕(?:线)?方向)|(?:电流方向|电流的方向|电源(?:的)?正负极)[^。？；]{0,6}(?:改变|反转|对调|互换|相反|反过来)/],
    asks: {
      supported: /磁极|N\s*极|S\s*极|极性|哪(?:一)?端|方向|磁性|强弱|增强|减弱|变化/,
      unsupported: /磁感应强度|磁场强度|B(?:的)?大小|力的大小|电流(?:是|为)?多|匝数(?:是|为)?多/
    },
    // “若将电流增大到 1.0A、匝数增加到 400 匝”这类假设变化只做定性比较
    ignore: [(token, source) => (token.cls === "current" || token.cls === "turns")
      && /增大到|增加到|减小到|减少到|变为|改为|换成|增至|减至|提高到|降低到/.test(source.slice(Math.max(0, token.index - 10), token.index))]
  },
  boardSlider: {
    name: "木板—滑块",
    forbid: [/传送带|皮带/],
    asks: {
      supported: /加速度|速度|共速|时间|多久|多长|位移|距离|滑落|滑离|脱离|离开|是否|能否|会不会|多远|位置|摩擦力/,
      unsupported: /热量|生热|内能|动能|功|冲量|动量/
    }
  },
  chemistry: {
    name: "铁与硫酸铜",
    forbid: [/稀硫酸|盐酸|硝酸|硝酸银|锌|铝|镁|银|铜片|铁片|铁钉|溶液质量|溶液的质量|质量分数|溶质|增加|减少|增重|减轻|固体质量|杂质|纯度|含铁|生铁|铁锈|氧化铁|Fe2O3|Fe3O4|氢气|滤渣|滤液|过滤|固体(?:的)?总质量|剩余固体/],
    asks: {
      supported: /铜|Cu|过量|限量|剩余|反应完|完全反应|物质的量|质量|哪种|颜色|现象/,
      unsupported: /FeSO4|硫酸亚铁|溶液(?:的)?质量|质量分数|浓度|体积|气体/
    }
  },
  math: {
    name: "函数切线",
    require: [/切线|斜率|导数|导函数|变化率/],
    forbid: [/方程组|解方程|方程的解|顶点|对称轴|交点|零点|最大值|最小值|最值|极值|单调|面积|周长|体积|三角形|圆|椭圆|双曲线|数列|概率|向量|不等式|切线方程|切线的方程|法线|积分|参数|恒成立|取值范围/],
    asks: {
      supported: /斜率|导数|导函数|变化率|变化|切线|纵坐标|坐标|函数值/,
      unsupported: /方程|截距|倾斜角|夹角|法线|函数(?:值)?(?:随|如何|怎样)|随\s*x\s*(?:的)?增大/
    }
  },
  biology: {
    name: "细胞结构",
    asks: {
      supported: /结构|名称|功能|作用|识别|特点|组成|部位|细胞器|是什么|有哪些/,
      unsupported: /区别|不同|相同|比较|数量|大小|多少/
    }
  }
};

// 主模板统一核对：意图、题中每个量都被用到、所问内容模板能回答
function strictTemplateCheck(text, spec, used = []) {
  const guard = questionGuard();
  if (!guard) return { ok: false, message: "题目解析组件未加载，暂不生成本地实验。" };
  const source = guard.normalize(text);
  if (spec.require && !spec.require.every(pattern => pattern.test(source))) {
    return { ok: false, message: `题目不符合${spec.name}模板的条件。` };
  }
  const blocked = spec.forbid?.find(pattern => pattern.test(source));
  if (blocked) return { ok: false, message: `题目包含“${source.match(blocked)[0]}”，超出${spec.name}模板的建模范围。` };
  const leftovers = guard.unconsumed(source, used, { ignore: spec.ignore });
  if (leftovers.length) return { ok: false, message: `题目中的“${leftovers[0].text}”不在${spec.name}模板的计算范围内。` };
  const asks = guard.checkAsks(source, spec.asks.supported, spec.asks.unsupported);
  if (!asks.ok) return { ok: false, message: `${spec.name}模板不能直接回答“${asks.item}”。` };
  return { ok: true };
}

// 把 72km/h、20 米每秒、5 米每二次方秒这类写法统一成 m/s、m/s² 后再交给刹车解析
function convertSpeedUnits(text) {
  const source = questionGuard()?.normalize(text) ?? String(text || "");
  return source
    .replace(/(\d+(?:\.\d+)?)\s*(?:km\s*\/\s*h|千米\s*\/\s*时|千米每小时|公里每小时|公里\s*\/\s*小时)/gi,
      (_, value) => `${exactNumber(Number(value) / 3.6, 12)}m/s`)
    .replace(/(\d+(?:\.\d+)?)\s*(?:米\s*\/\s*秒(?:\s*\^\s*2|2)(?!\d)|米\s*\/\s*二次方秒|米每二次方秒|米每平方秒|米每秒平方)/g, "$1m/s^2")
    .replace(/(\d+(?:\.\d+)?)\s*(?:米\s*\/\s*秒|米每秒)/g, "$1m/s");
}

function brakeStrictCheck(text, result) {
  const issue = window.MasterLabQuestionConditions?.inspect(text, { forExperiment: true });
  if (issue) return { ok: false, ...issue };
  if (result.mode === "constant" && questionGuard()?.brakingOf(text).muValues.length
    && !questionGuard().brakingOf(text).backgroundConfirmed) return { ok: false, message: "题给加速度与摩擦因数的关系尚未核对。" };
  if (result.mode === "linear_drag") {
    return strictTemplateCheck(text, QUESTION_SPECS.brakeLinearDrag, [
      { cls: "speed", value: result.v0 },
      { cls: "mass", value: result.mass },
      { cls: "dragK", value: result.k }
    ]);
  }
  if (result.mode === "friction") {
    return strictTemplateCheck(text, QUESTION_SPECS.brake, [
      { cls: "speed", value: result.v0 },
      { cls: "coef", value: result.mu },
      { cls: "g", value: result.gravity },
      { cls: "accel", value: result.statedAcceleration, abs: true }
    ]);
  }
  return strictTemplateCheck(text, QUESTION_SPECS.brake, [
    { cls: "speed", value: result.v0 },
    { cls: "accel", value: result.aAbs, abs: true },
    { cls: "coef", value: result.givenMu },
    { cls: "g", value: result.gravity }
  ]);
}

function projectileStrictCheck(text, result) {
  const guard = questionGuard();
  const source = guard ? guard.normalize(text) : String(text || "");
  if (/空气阻力/.test(source) && !/(?:不计|忽略|不考虑)空气阻力|空气阻力(?:忽略)?不计/.test(source)) {
    return { ok: false, message: "题目要求考虑空气阻力，超出平抛运动模板的建模范围。" };
  }
  return strictTemplateCheck(text, QUESTION_SPECS.projectile, [
    { cls: "speed", value: result.speed },
    { cls: "length", value: result.height },
    { cls: "g", value: result.gravity }
  ]);
}

function circuitStrictCheck(text, result) {
  return strictTemplateCheck(text, QUESTION_SPECS.circuit, [
    { cls: "voltage", value: result.voltage },
    { cls: "resistance", value: result.resistance },
    { cls: "current", value: result.voltage / result.resistance }
  ]);
}

function solenoidStrictCheck(text, result) {
  return strictTemplateCheck(text, QUESTION_SPECS.solenoid, [
    { cls: "current", value: result.current },
    { cls: "turns", value: result.turns }
  ]);
}

function boardSliderStrictCheck(text, result) {
  const used = [
    { cls: "mass", value: result.blockMass },
    { cls: "mass", value: result.boardMass },
    { cls: "length", value: result.boardLength },
    { cls: "speed", value: result.initialSpeed },
    { cls: "coef", value: result.frictionCoefficient }
  ];
  if (!result.gravityWasDefaulted) used.push({ cls: "g", value: result.gravity });
  return strictTemplateCheck(text, QUESTION_SPECS.boardSlider, used);
}

function chemistryStrictCheck(text, result) {
  // 足量的一方没有用量：只核对题目给出的那一种；足量题问“剩余多少”无法回答
  const fe = result.excess === "fe" ? NaN : result.feMass;
  const cuso4 = result.excess === "cuso4" ? NaN : result.cuso4Mol;
  const spec = result.excess
    ? { ...QUESTION_SPECS.chemistry, asks: { ...QUESTION_SPECS.chemistry.asks, unsupported: new RegExp(`${QUESTION_SPECS.chemistry.asks.unsupported.source}|剩余`) } }
    : QUESTION_SPECS.chemistry;
  return strictTemplateCheck(text, spec, [
    { cls: "mass", value: fe / 1000 },
    { cls: "amount", value: fe / CHEMISTRY_CONSTANTS.feMolarMass },
    { cls: "amount", value: cuso4 },
    { cls: "mass", value: cuso4 * 160 / 1000 },
    // 题目附带的标准摩尔质量（Fe 56、Cu 64、CuSO₄ 160 g/mol）与模板一致，可以出现
    { cls: "molarMass", value: CHEMISTRY_CONSTANTS.feMolarMass },
    { cls: "molarMass", value: CHEMISTRY_CONSTANTS.cuMolarMass },
    { cls: "molarMass", value: 160 }
  ]);
}

function detectSubjectStrict(question) {
  // 油膜法要用“溶液”，双缝干涉要用“目镜”，都是高中物理实验（2027-01-02）
  if (/油膜|油酸.{0,12}分子|双缝/.test(question)) return "物理";
  if (/化学|硝酸钾|KNO[₃3]|氢氧化钠|NaOH|碳酸钙|CaCO[₃3]|盐酸|HCl|氯化钠|NaCl|反应物|生成物|充分反应|恰好反应|完全反应|化学方程式|浓度|溶液|铁粉|硫酸铜|CuSO|Fe\b|生成铜|生成 Cu|物质的量|\dmol/i.test(question)) return "化学";
  if (isPhysicsBoardSliderQuestion(question)) return "物理";
  if (/(?:f|F)(?:阻)?\s*(?:=|＝)\s*-?\s*k\s*v|阻力.{0,12}(?:速度|速率).{0,8}成正比|(?:质量|m\s*(?:=|＝)).{0,12}(?:kg|千克|吨).{0,24}(?:初速度|速度)|(?:动摩擦因数|摩擦系数|车轮抱死)/i.test(question)) return "物理";
  if (/遗传|基因|表现型|杂合|纯合|孟德尔|配子|有丝分裂|减数分裂|DNA|显微镜|目镜|物镜|种群/i.test(question)) return "生物";
  if (/重力|斜面|弹簧|简谐|动量|碰撞|磁场|电场|电容|电荷|受力|牛顿|机械能|电动势|电阻率|打点计时器|千克|\bkg\b|m\s*\/\s*s/i.test(question)) return "物理";
  if (/概率|随机|排列|组合|数列|方程|不等式|几何|三角形|直角边|斜边|勾股|△|圆锥|单位圆|函数|抛物线|斜率|切线|导数|数学|y\s*(?:=|＝)|ln\s*x|sin\s*x|cos\s*x|e\^x|exp\s*\(|sqrt|√/i.test(question)) return "数学";
  if (identifyExtraPhysicsTemplate(question)) return "物理";
  if (/汽车|车辆|速度|加速度|减速度|刹车|制动|停止|运动|受力|落下|物理|螺线管|电磁铁|磁极|安培定则|线圈|匝|铁芯|磁感线|平抛|水平抛|水平速度|落地|水平位移|欧姆|电压|电阻|电流|纯电阻|电路|Ω/.test(question)) return "物理";
  if (/细胞|生物|植物|动物|亚显微|细胞壁|细胞膜|细胞核|液泡|叶绿体|线粒体|细胞质|内质网|高尔基体|核糖体|DNA/.test(question)) return "生物";
  return "";
}

function detectSubject(question, fallbackSubject = state.subject) {
  return detectSubjectStrict(question) || fallbackSubject;
}
