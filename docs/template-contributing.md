# 通用模板与候选题规范

大更新计划 1.4（2026-12-15）；2026-12-21 起开放提交新模板。写给补题、写模板的同学和他的 AI 助手（GPT 等），也给验收方和维护方核对用。规范里的每条要求都有脚本检查，文档中的示例（第 2 节的模板、菜单按钮、评测题，第 5 节的候选文件）由单元测试 `server/test/template-spec.test.js` 直接从本文取出来运行，所以本文和检查脚本始终一致。

## 0. 先看这里

**现在可以交什么**（2026-12-21 起，用户已同意）

| 可以交 | 不要交 |
|---|---|
| 新的通用模板（第 1–4 节）+ 配套评测题；候选题文件（第 5 节）照常 | 改主程序 `app*.js`、改工具包、改别人的模板、给自己的模板在 `planLocalExperiment` 里加专门入口 |

提交方式：一个 PR 只放 1 个模板，或同一节课本里的几个相关模板。开工前先看第 6 节的认领办法，避免两边写同一个实验。PR 按 AGENTS.md“验收队友交付”逐项核对，**用户批准后才合入**；检查脚本通过只是提交的前提，不等于验收通过。

第二步会把模板参数从 2 个扩展到任意多个；按本文写的两参数模板到时继续有效，不用重写。

**两个检查命令**（在 `server` 目录下运行）

```
npm run check:templates                    # 模板检查，不需要浏览器，几秒跑完
npm run check:templates -- --browser       # 另在真实页面里路由一遍（提交前必须跑）
npm run check:candidates -- <候选文件>      # 候选题检查（默认含浏览器检查）
```

浏览器检查需要 Playwright（与 `npm run check:plans` 相同）：在 `server` 目录 `npm install --no-save playwright`，默认用本机 Edge；没有 Edge 时设环境变量 `BROWSER_CHANNEL=chrome`。

**范围**：只讲通用模板，即通过 `MasterLabTemplateKit.register` 登记的模板（清单见 [template-inventory.md](template-inventory.md)）。8 个专用实验（刹车、电路、细胞等，`web/app-exp-*.js`）是手写的，不在本规范内，也不要改。

## 1. 一个模板由哪几部分组成

| 部分 | 必需 | 写在哪里 |
|---|---|---|
| 模板文件 | 是 | 新建 `web/<学科>-<主题>.js`（如 `physics-pressure.js`），一个文件可以登记几个相关模板。物理模板从 2026-12-15 起也可以单独成文件。 |
| 加载 | 是 | `web/index.html` 里加一行 `<script src="<文件名>?v=<日期>-<说明>-1"></script>`，**插在 `app-format.js` 那一行前面**。以后改文件就改 `?v=`，线上才不会用旧缓存。 |
| 预设菜单按钮 | 是 | `web/index.html` 的预设菜单，放在同学科、同板块的按钮旁边；`data-preset` 写模板编号，`data-subject`、`data-level`、`data-block` 与模板一致。 |
| 评测题 | 是 | `server/eval/local-template-bank.json`：至少 2 道应由本模板接的题、至少 2 道靠近本模板但应交给 AI 的边界题（第 4 节 B4）。 |
| 人教版出处 | 是 | 模板的 `textbook` 字段（第 2 节）。 |
| 图标 | 建议 | `web/experiment-icons.js` 的 `ICONS` 加同名图标（24×24、线宽 1.8）。没有时手机实验库和收藏用学科图标。 |
| 公式聚光栏符号 | 可选 | `web/ui-motion.js` 的 `SYMBOLS`，两个参数各对应公式里的哪个符号。 |

不要改：`app*.js`（拆分后的主程序）、`physics-extra.js` 的工具包与其他模板、别人的模板文件、`server/eval/baselines/`。不要入库：截图、录屏、本地报告、过程日志、教材 PDF 或整页教材图片、成段教材原文、密钥（AGENTS.md“验收队友交付”第 5 节）。

## 2. 模板怎么写

### 完整示例

下面是一个能通过全部检查的示例（固体压强 p = F / S）。**只作参考，不要原样提交**；写自己的模板时照着改。

<!-- 示例模板 开始 -->
```js
/* 固体压强（规范示例模板）：p = F / S。
   示范 docs/template-contributing.md 要求的写法，只作参考，不要原样提交。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  if (!kit) return;
  const { fmt, fmtInput, eq, fact, miss, tokensOf } = kit.helpers;
  const need = "固体压强模板需要一个压力和一个受力面积，例如：压力 20N，受力面积 100cm²。";

  const solidPressure = {
    id: "solidPressure",
    subject: "物理",
    level: "junior",
    menuTitle: "固体压强计算",
    menuMeta: "p = F / S · 压力与受力面积",
    stage: "初中核心",
    block: "力学",
    title: "固体压强：压力与受力面积",
    textbook: [{ book: "人教版 物理 八年级下册", edition: "2024 年审核通过", chapter: "第九章 压强", section: "第1节 压强", pages: [40, 41, 42, 43, 44] }],
    defaults: [20, 100],
    keywords: /压强|受力面积/,
    params: [
      { label: "压力 F", desc: "物体对支持面的压力", unit: "N", min: 1, max: 200, step: 1, value: 20 },
      { label: "受力面积 S", desc: "物体与支持面的接触面积", unit: "cm²", min: 10, max: 1000, step: 10, value: 100 }
    ],
    strict: {
      // 必须出现的词、出现就不接的词（液体压强、大气压、浮力等交给别的模板或 AI）
      intent: { require: [/压强/, /压力/, /面积/], forbid: [/液体|深度|水中|水深|大气压|气压|浮力|密度/] },
      // 从题目里取出两个参数：题中带单位的量已统一换算成基准单位（力 N，面积 m²）
      values(source, tokens) {
        const forces = tokensOf(tokens, "force");
        const areas = tokensOf(tokens, "area");
        if (forces.length !== 1 || areas.length !== 1) return miss(need);
        return { ok: true, p1: forces[0].value, p2: areas[0].value * 1e4 };
      },
      // 列出本模板用掉的题目数值；题中还有没用掉的量，就说明题目超出模板范围
      used: (p1, p2) => [{ cls: "force", value: p1 }, { cls: "area", value: p2 / 1e4 }],
      // 本模板能回答 / 不能回答的问法
      asks: { supported: /压强/, unsupported: /压力|面积|质量|重力/ }
    },
    failMessage: need,
    question: (p1, p2) => `一个物体静止在桌面上，对桌面的压力为 ${fmtInput(p1)}N，受力面积为 ${fmtInput(p2)}cm²，求物体对桌面的压强。`,
    model: (p1, p2) => {
      const area = p2 / 1e4;
      const pressure = p1 / area;
      return {
        // metrics：两个参数和主要结果；实验卡第三个读数用 facts[0] 的名称配 metrics[2] 的数值，所以 facts[0] 写主要结果
        metrics: [p1, p2, pressure],
        metricUnit: "Pa",
        facts: [fact("压强 p", `${fmt(pressure)} Pa`), fact("压力 F", `${fmt(p1)} N`), fact("受力面积 S", `${fmt(area, 4)} m²`)],
        formula: "p = F / S",
        formulaDetail: `p = F / S = ${fmt(p1)} N ÷ ${fmt(area, 4)} m² ${eq(pressure)} ${fmt(pressure)} Pa`,
        conclusion: `所求压强${eq(pressure) === "=" ? "为" : "约为"} ${fmt(pressure)} Pa。`,
        readout: `p ${eq(pressure)} ${fmt(pressure)} Pa`,
        badge: "固体压强"
      };
    },
    recognition: model => `固体压强｜${model.formulaDetail}`
  };

  kit.register({ solidPressure });
})();
```
<!-- 示例模板 结束 -->

配套的预设菜单按钮（放在“力学”板块的物理按钮旁边）：

<!-- 示例菜单按钮 开始 -->
```html
<button class="preset-option" type="button" data-preset="solidPressure" data-subject="物理" data-level="junior" data-block="力学">
  <span>固体压强计算</span>
  <small>p = F / S · 压力与受力面积</small>
</button>
```
<!-- 示例菜单按钮 结束 -->

配套的评测题（追加到 `local-template-bank.json` 末尾；前两道应由本模板接，后两道是边界题）：

<!-- 示例评测题 开始 -->
```json
[
  { "q": "一个木箱静止在地面上，对地面的压力为 50N，受力面积为 200cm²，求木箱对地面的压强。", "expect": "local", "kind": "extra", "templateId": "solidPressure", "answer": { "p1": 50, "p2": 200 }, "show": ["2500 Pa"], "note": "示例：cm² 换算" },
  { "q": "一块砖平放在地面上，对地面的压力为 24N，受力面积为 0.03m²，求砖对地面的压强。", "expect": "local", "kind": "extra", "templateId": "solidPressure", "answer": { "p1": 24, "p2": 300 }, "show": ["800 Pa"], "note": "示例：m² 换算" },
  { "q": "一个物体对桌面的压力为 20N，压强为 2000Pa，求受力面积。", "expect": "ai", "target": "solidPressure", "note": "示例边界：问受力面积" },
  { "q": "一个质量为 2kg 的物体静止在桌面上，受力面积为 100cm²，g 取 10N/kg，求物体对桌面的压强。", "expect": "ai", "target": "solidPressure", "note": "示例边界：要先由质量求压力" }
]
```
<!-- 示例评测题 结束 -->

带示意图、下拉选项和多种问法的完整写法，看 `web/physics-mechanics-lab.js`、`web/physics-density.js`、`web/physics-circuit-laws.js`、`web/physics-reflection.js`（2026-12-21 的 9 个初中物理学生实验）。

示例的出处取自 2024 年审核通过的八年级下册（第九章第1节第 40–44 页）。只按最新版教材写：初中用依据 2022 年版课标修订的新教材，高中用 2019 版；页码以自己手上的教材为准。物理各实验在哪一册哪一页、有没有模板，查 [textbook-coverage-physics.md](textbook-coverage-physics.md)。

### 字段

示例题（`examples`）不用写：登记时自动用默认值和“默认值 + 两格”各生成一道。

| 字段 | 必需 | 说明 |
|---|---|---|
| `id` | 是 | 小驼峰英文，全部模板里唯一，不能与专用实验同名（S1）。 |
| `subject` | 是 | 物理、化学、数学、生物（S2）。 |
| `level` | 是 | `junior` 初中、`senior` 高中、`both` 两个学段共用（讲法跟随学段）（S2）。 |
| `menuTitle`、`menuMeta`、`title`、`stage`、`block` | 是 | 菜单标题、菜单副标题、实验卡标题、学段标签、板块。板块用本学科已有的（见 template-inventory.md），新板块要维护方确认（S3）。 |
| `textbook` | 是 | 人教版出处数组，每条 `{ book, chapter, section, pages }`，`book` 写明“人教版”，`pages` 是印刷页码；可加 `edition`、`locator`（S7）。 |
| `defaults` | 是 | 两个参数的默认值，等于两个 `params` 的 `value`（S5）。 |
| `keywords` | 是 | 正则。页面先用它筛出候选模板，必须能匹配自己的每道题（K1）；写得太宽不会抢题（还要严格解析），写窄了题目到不了你的模板。 |
| `params` | 是 | **恰好 2 个**：`{ label, desc, unit, min, max, step, value }`，`value` 在范围内并落在步长刻度上（S5）。上下限相同表示固定条件。要做成下拉选项时加 `control: "select"`、`options: [{ value, label }]` 和 `valueText`，并**放在第二个**：手机首屏只留第一个参数的滑块。 |
| `strict.intent` | 是 | `{ require: [正则…], forbid: [正则…] }`：题目必须出现的词、出现就不接的词（S4）。 |
| `strict.values(source, tokens, context)` | 是 | 从题目取两个参数：成功返回 `{ ok: true, p1, p2, fixed? }`，否则 `miss("缺什么")`（S4）。 |
| `strict.used(p1, p2, fixed)` | 是 | 列出本模板用掉的题目数值 `[{ cls, value }…]`，单位与 tokens 相同；题中有没用掉的量，模板就不接（S4）。 |
| `strict.asks` | 是 | `{ supported: 正则, unsupported: 正则 }` 或函数：能回答 / 不能回答的问法（S4）。 |
| `strict` 其他 | 否 | `fixedDefaults`（固定条件默认值）、`labelOnly`（只影响文字、分享时不核对的固定条件名）、`checkFixed`（固定条件不符时的提示）、`caps`（题中数值允许超出滑块范围的上限）、`sameConditions`、`preciseParams`、`rangeFor`、`originalText`、`ignore`：用法看现有模板。 |
| `failMessage` | 建议 | 条件不全时的提示，说清缺什么并给一个能接的问法（S6）。 |
| `question(p1, p2, fixed)` | 是 | 按参数出题。生成的题必须能被本模板解析回同样的数值（C1）。学生拖动滑块后，页面用原题的 `fixed` 重新出题，所以 `fixed` 里的条件和所问内容都要写进题目（B6）；由参数算出来的量（如金属块的物重）在 `model` 里算，不要存进 `fixed`。 |
| `model(p1, p2, fixed)` | 是 | 计算，返回 `metrics`（两个参数 + 主要结果）、`metricUnit`、`facts`（第一项是主要结果）、`formula`、`formulaDetail`、`conclusion`、`readout`、`badge`（C2）。 |
| `recognition(model)` | 是 | 识别提示一行字（C2）。 |
| `visual(model)`、`demo`、`copy`、`given`、`parameter`、`graph` 等 | 否 | 示意图、演示（第 6 节“运动怎么写”）、文案替换等，用法看现有模板（如 `physics-extra.js` 的 `lever`、`math-extra.js`）。 |

### 写法要求

- **严格解析**：条件缺一不可、不夹值、不套默认值、超出范围不接；题中每个量都要用到，所问内容必须能回答。做不到就返回未匹配，交给 AI。
- **数值如实**：能精确写出的写“=”，近似值用 `eq()`、`about()` 写“≈ / 约”，不能四舍五入后写“=”。显示用 `fmt()`，题目里的输入值用 `fmtInput()`。
- **单位**：tokens 已换算成基准单位：力 N、长度 m、面积 m²、体积 cm³（mL）、质量 kg、时间 s、速度 m/s、加速度 m/s²、密度 kg/m³、压强 Pa、能量 J、功率 W、电压 V、电流 A、电阻 Ω、温度 ℃、频率 Hz、物质的量 mol。滑块用什么单位由你定，在 `values` 和 `used` 里换算。
- **工具函数**（`kit.helpers`）：`fmt`、`fmtInput`、`eq`、`about`、`mark`、`miss`、`fact`、`tokensOf`、`leadOf`、`tailOf`、`lastLabel`、`anyOf`、`stages`、`commonSteps`、`clamp`、`exactPlaces`、`n2`；画图用 `diagram`、`dimension`、`caption`、`shell`。
- **示意图**：`visual: model => shell(model, diagram(...))`，画布宽 760。参数取最小值、最大值时文字都不能重叠或出界，电脑宽度和手机宽度（390px）各看一遍。坐标轴名称（如 `m/kg`）加 `data-no-formula`，否则会被排成竖分式。
- **模拟的数值要写明**：题目没给、由程序补上的数值（器材尺寸、模拟读数）在图上或结果里写“模拟”，不能当成题目答案。
- **变化量不是数值**：“增大 10°”“增加 200g”给的是变化量，不能当成参数本身；在 `forbid` 里挡掉，并加一道边界题。
- 代码风格与现有文件一致：正常缩进换行，不写压缩长行；注释用中文说明为什么这样写。

## 3. 页面怎样找到你的模板

点“生成实验”后，`planLocalExperiment`（`web/app-template-dispatch.js`）按下面的顺序找模板，第一个接住的生成实验，都接不住就交给 AI：

1. **条件预检**（`web/question-conditions.js`）：题目需要 g 却没给时默认取 10 并在题后注明，题给数值冲突时先请学生核对。
2. 遗传题、生物教材流程题（光合作用、叶圆片）走各自的规划。
3. 按题目识别出的学科：
   - **物理**：先看专用实验的线索词（木板滑块、刹车、螺线管、平抛），再按 `keywords` 逐个尝试物理通用模板（按登记顺序，新模板排在已有模板之后），然后是欧姆定律电路、刹车。
   - **化学、数学、生物**：按 `keywords` 逐个尝试本学科通用模板，再试本学科的专用实验。

所以：`keywords` 要覆盖自己的问法；严格解析不能宽到接走别的模板的题；题目要能被识别成你的学科。vm 检查只能看模板本身，预检、学科识别、专用实验优先这几关只有页面路由（`--browser`）才看得到，**提交前必须跑**。

条件预检也可能误判：2026-12-15 之前它把“水平地面”里的“水”当成液体，固体压强题会先被要求补 g（已修）。页面路由检查发现题目本身没问题、却被预检拦下时，报给维护方修预检，不要在自己的模板里绕。

## 4. 检查项与提交

### 检查项

`npm run check:templates` 输出的每条结果前都有编号。**错误**必须改；**警告**看说明处理；**提示**只是信息。

| 编号 | 检查 |
|---|---|
| L1 | 模板文件在 `index.html` 里加载、排在 `app-format.js` 之前、带 `?v=` |
| L2 | 模板文件在 vm 里加载不出错；登记时没有报错（编号缺失或重复） |
| L3 | 历史名单（`EXISTING_AT_1_4`、豁免名单）里的模板都存在 |
| S1–S7 | 字段：编号、学科与学段、文字字段与板块、关键词与严格解析规则、两个参数与默认值、函数与提示语、人教版出处（见第 2 节） |
| K1 | `keywords` 能匹配自己的示例题和评测集里应由本模板接的题 |
| C1 | 默认值、最小值、最大值、示例处出的题能解析回同样的数值；用解析出的固定条件重新出题，结果仍不变（分享链接和拖动滑块都这样出题） |
| C2 | 上述各点 `model()` 字段齐全，`recognition()` 正常，文字里没有 NaN、undefined、Infinity |
| C3 | 实验卡内容的学科、学段正确，文字里没有 NaN、undefined、Infinity |
| C4 | 下拉参数（`control: "select"`）的选项与 `min`、`max`、`step` 的刻度一一对应，每个选项出的题都能解析回来 |
| X1 | 本模板的示例题不会被别的模板接住，别的模板的示例题本模板也不接 |
| M1 | 预设菜单有且只有一个同编号按钮，学科、学段、板块一致 |
| B1 | 评测集里标给本模板的“走本地”题本模板都接得住 |
| B2 | 评测集里靠近本模板的边界题本模板都不接 |
| B3 | 本模板不接评测集里标给别的模板、专用实验或标为交给 AI 的题。若本来就想接（新模板覆盖了原来交给 AI 的题），在同一个 PR 里把这些题改成 `local` 并逐题说明 |
| B4 | 评测集里至少 2 道走本地、2 道边界题 |
| B5 | 评测集的 `expect`、`kind`、`templateId`、`target` 都合法 |
| B6 | 评测集里走本地的每道题，用解析出的固定条件重新出题（`question(p1, p2, fixed)`），解析结果不变。学生拖动滑块后页面就是这样出题的；所问内容或固定条件丢了，题目会和实验对不上，也不能分享 |
| R1–R3 | （`--browser`）真实页面里：示例题在每个学段都由本模板接住；评测集走本地的题由本模板接住；边界题交给 AI |
| W1 | 有同名图标（可选） |

**历史缺口**：1.4 之前已有的模板有些缺口（化学、数学、生物 19 个还没写人教版出处，物理 12 个已在 2026-12-21 补齐；部分模板评测题不够），只给提示。名单写在 `check-templates.js` 的 `EXEMPT` 里，**只减不增**：补齐后删掉对应编号（检查会提示“可以删”），新模板一律不进名单。

### 提交前

1. `npm run check:templates` 和 `npm run check:templates -- --browser` 都没有错误。
2. `node --test` 全部通过，测试数不少于 master。新模板要有自己的单元测试，数值独立手算，不从模板代码里抄（参考 `server/test/physics-junior-lab.test.js`）。
3. `npm run check:plans`：新模板会改变原来交给 AI 的题时，与基线的差异逐题写进 PR 说明。**不要自己改基线**，维护方审核后更新。
4. `npm run list:templates` 重新生成 `docs/template-inventory.md`。物理模板另在 `server/eval/textbook-coverage-physics.json` 里把对应条目改成 `covered` 或 `partial`，再运行 `npm run list:coverage`。
5. 浏览器回归按 AGENTS.md“验收队友交付”第 6 节；涉及手机布局或触控的，列出要在真机上看的地方。
6. PR 基于最新 `origin/master`；只含本次的文件；PR 说明写清：新模板编号、人教版出处、评测题清单、`check:plans` 差异说明、检查命令的输出。

## 5. 候选题文件

候选题是给评测集补的新题，先单独放一个文件，审核通过后由维护方并入。文件放 `server/eval/<学科>-<主题>-candidates.json`（如 `physics-electric-power-candidates.json`），`schemaVersion` 写 2。

### 示例

<!-- 示例候选文件 开始 -->
```json
{
  "schemaVersion": 2,
  "author": "队友的 GitHub 用户名",
  "topic": "电功率（示例）",
  "questions": [
    {
      "id": "EP-01",
      "q": "小灯泡两端的电压为 2V，通过它的电流为 0.25A，求小灯泡的实际功率。",
      "subject": "物理",
      "level": "junior",
      "expect": "local",
      "templateId": "lampPower",
      "answer": { "text": "小灯泡的实际功率为 0.5 W。", "values": { "P": 0.5 }, "missing": [] },
      "reasoning": ["U = 2 V，I = 0.25 A。", "P = UI = 2 V × 0.25 A = 0.5 W。"],
      "textbook": [{ "book": "人教版 物理 九年级全一册", "edition": "2024 年审核通过", "chapter": "第十八章 电功率", "section": "第2节 电功率", "pages": [114, 116] }],
      "show": ["0.5 W"],
      "note": "实测电压、电流求实际功率"
    },
    {
      "id": "EP-02",
      "q": "小灯泡两端的电压为 2V，通过它的电流为 0.25A，求小灯泡工作 10min 消耗的电能。",
      "subject": "物理",
      "level": "junior",
      "expect": "ai",
      "target": "lampPower",
      "answer": { "text": "小灯泡 10 min 消耗的电能为 300 J。", "values": { "W": 300 }, "missing": [] },
      "reasoning": ["t = 10 min = 600 s。", "W = UIt = 2 V × 0.25 A × 600 s = 300 J。"],
      "textbook": [{ "book": "人教版 物理 九年级全一册", "edition": "2024 年审核通过", "chapter": "第十八章 电功率", "section": "第2节 电功率", "pages": [114, 116] }],
      "pairWith": "EP-01",
      "note": "与 EP-01 条件相同，改问电能：小灯泡模板只算功率"
    }
  ]
}
```
<!-- 示例候选文件 结束 -->

示例的出处页码抄自 PR #20 里队友记录的教材（九年级全一册，2024 年审核通过版），只用来示范格式。

### 字段

| 字段 | 必需 | 说明 |
|---|---|---|
| `schemaVersion` | 是 | 写 2。 |
| `author`、`topic` | 是 | GitHub 用户名；这批题的知识点。 |
| `id` | 是 | 题号，字母开头，如 `JH-01`，本文件内唯一。 |
| `q` | 是 | 题目原文（自编或改编，不抄成段教材原文）。 |
| `subject`、`level` | 是 | 学科；`junior` 或 `senior`。 |
| `expect` | 是 | **当前 master** 应有的表现：`local` 应由本地模板接，`ai` 应交给 AI。不是“以后希望怎样”。 |
| `templateId` / `kind` | `local` 时二选一 | 通用模板编号 / 专用实验（`brake`、`boardSlider`、`projectile`、`circuit`、`solenoid`、`chemistry`、`math`、`biology`）。 |
| `show` | `local` 时必需 | 生成实验后实验卡上应出现的文字，如 `["0.5 W"]`。脚本用它核对程序算出的答案。 |
| `target` | 否 | `ai` 的边界题：靠近哪个模板（只差一点：问的量不同、多一个条件、数值超范围、换了情境）。没有对应模板的知识点不写。 |
| `futureTemplate` | 否 | `ai` 的题计划由哪个模板接（未来的新模板，或认为某个现有模板本应接住），用来区分“误标”和“以后的目标”。 |
| `answer` | 是 | `{ text, values, missing }`：完整答案一句话（带单位）；`values` 写“符号: 数值”；条件不全时 `missing` 写缺什么（这样的题只能是 `ai`）。 |
| `reasoning` | 是 | 自己独立推算的步骤（文字数组）。 |
| `textbook` | 是 | 同模板的 `textbook`：`[{ book, chapter, section, pages, edition?, locator? }]`，`book` 写明“人教版”，`pages` 是印刷页码。 |
| `pairWith`、`pairNote` | 否 | 最小对照题的题号和差别（只差一处的成对题写上，查重时不算重复）。 |
| `note` | 否 | 说明。 |

路由结果、提交 SHA、教材 PDF 哈希这些**不写**：路由结果由脚本在当前代码上实测，master 一变就会过时；教材文件不入库。

### 检查

```
npm run check:candidates -- eval/<文件名>              # 全部检查
npm run check:candidates -- eval/<文件名> --no-browser # 没装 Playwright 时先做静态检查
npm run check:candidates -- eval/<文件名> --out 报告.md  # 逐题表另存一份
```

脚本检查：JSON 与字段、题号唯一、人教版出处是否齐全；与评测集和其他候选题查重（完全相同的不能并入；只差数字的列出来，写了 `pairWith` 的最小对照除外）；所标模板能否解析；在当前代码上实际路由，和 `expect` 对照；走本地的题生成一次实验，核对 `show` 的文字。结论分“可并入”“不能并入”“已并入”。

“可并入”只说明格式、出处、查重和当前代码的实际表现都对得上。**答案是否正确、出处页码是否对应，仍由验收方逐题核对**（AGENTS.md“验收队友交付”第 3 节）。

PR #20 的旧格式（`schemaVersion` 1）脚本也认，会自动转换后检查，不用重做。

### 并入评测集的流程

1. 队友提交 PR，只含候选文件。
2. 验收方按 AGENTS.md“验收队友交付”逐题核对，检查结果写进验收报告。
3. 用户批准后，维护方运行 `npm run check:candidates -- <文件> --merge <题号,题号…>`：只追加到 `local-template-bank.json` 末尾，原有内容不动；每题记下来源（`from`）和出处（`textbook`）。有错误的题不会并入。
4. 同一个提交里：`npm run check:templates`、`npm run check:plans`（只应多出新题）、确认后 `npm run check:plans -- --write` 更新基线、`npm run list:templates` 更新模板清单；提交说明逐题写明并入了哪些题、来自哪个文件。

## 6. 可以做什么

### 选实验

- **物理**：从 [textbook-coverage-physics.md](textbook-coverage-physics.md) 里挑状态为“缺口”的实验，顺序是：课标必做（★）→ 第一层 → 第二层。两个参数能说清的先做。
- **初中物理适合先做的**：第一层（学生实验）已全部覆盖（2026-12-22），接着做第二层演示实验，例如研究光的折射现象（八年级上册 103 页）、海波和石蜡熔化时温度的变化规律（八年级上册 65 页）、影响导体电阻大小的因素（九年级 78 页）。
- **仪器读数练习**已有 7 个（刻度尺、秒表、温度计、天平、弹簧测力计、电流表、电压表），共用 `web/reading-lab.js` 的 `define`：学生操作、自己填示数，再判断对错和错因。要加新的读数仪器，照 `web/physics-measure-mass-force.js` 里的弹簧测力计写，示数在读对以前不能出现在任何文字里（测试见 `server/test/reading-measure.test.js`）。
- **连线实验**已有连接串联、并联电路（`web/physics-wiring.js`）：点两个接线柱连一根导线，程序按节点判断短路、漏接和接错。流程也用 `explore-lab.js`。要加新的连线实验，先和 Claude 说，把里面的判断和画图提成公用再写。
- **探究类实验**（先操作、记录现象，看够了再回答结论）共用 `web/explore-lab.js` 的 `define`，字段说明在函数上方。照 `web/physics-balance-labs.js` 里的二力平衡写：一次只改一个条件，自动记下一行；`waiting` 说明还差哪些观察，没看够不能作答；结论在答对以前不能写进结论、步骤和导师的上下文（测试见 `server/test/explore-labs.test.js`）。
- **要记录数据、描点画线的实验**（2026-12-23 起，高中必修第一册 4 个）也用 `explore-lab.js` 的 `define`，写 `level: "senior"` 和 `stageName`。另有三样共用零件：`web/explore-graph.js` 的坐标纸（`paper` 画图，`slopeOf`、`fit` 判断学生转动的直线画得对不对）；`Explore.calcForm`、`checkCalc`（中途的计算题，算对才往下做，算错说明错因，不计入作答次数）；`noteAt`（操作区很长时，让提示出现在那一步旁边）。照 `web/physics-force-labs.js` 里的弹簧实验写。两个以上的可变量放在操作状态里，不占模板的两个参数。模拟数据要用 `Reading.series` 固定算出，同一条件人人相同，并在画面上写“模拟数据”。
- **图线不过原点的实验**（2027-01-01 起，例如 v–t 图像）：坐标纸用 `lineOf`、`fitEnds`（纵轴可以写 `min`，不从 0 开始），学生用两个滑杆分别调直线的左右两端；同一张图上的其他几组数据写进 `paper` 的 `others`，由程序画好。照 `web/physics-motion-labs.js` 里的小车实验写。提示要随进度换位置时，`noteAt` 的值可以写成 `s => 位置`，同一个 `noteBox` 不能一会儿放这里一会儿放那里（局部更新只认零件名，不会搬位置）。
- **高中的仪器读数练习**（2027-01-01 起）：`reading-lab.js` 的 `define` 加了 `level`、`stageName`、`edition`；要估读的仪器写 `slack`（允许差多少）；第二项不同、量和单位也不同时写 `variants`。照 `web/physics-precision-readings.js` 写。用两只电表测数据的实验，表盘和滑动变阻器照 `web/physics-meter-labs.js` 写。
- **选择性必修的实验**（2027-01-02 起）：要学生自己调装置的（调平、对齐、调光路），把“调没调好”放在状态里，用滑杆调，按钮检查，没调好说明看到了什么，照 `web/physics-optics-labs.js` 写；要接线的制作类实验，接线用几行选项，接错也允许通电、让学生看到错误的现象，照 `web/physics-sensor-labs.js` 的报警装置写。测试里逐步操作的写法放在 `server/scripts/helpers/optional-labs.js`，共有检查用 `checkOptionalLab`。
- **零件名不能重复**：一个画面里的 `data-part` 重名，局部更新时会互相覆盖（例如电路图里的滑片和操作区的滑杆都叫 `slide`）。SVG 的 `<text>` 里面再放零件时，要给 `<text>` 加 `data-no-formula`，否则公式排版会把零件换掉，动画里的数字就不动了。测试见 `server/test/senior-electric-labs.test.js`。
- **探究题和计算题分开**（2026-12-28 起）：题目给了数据的，由计算模板直接算出结果；只写“探究……”、没有给数据的，走动手实验，先操作后得结论。给计算模板写 `values` 时，缺数据就 `miss`，不要套默认数值。例子：`gravityMass` 和 `gravityMassLab`（`web/physics-inquiry-labs.js`）、`seriesLaws` 和 `seriesLawsLab`（`web/physics-circuit-law-labs.js`）。
- **步骤一次只展开一步**：用 `Explore.step(标题, 能不能做, 内容, 说明)`，没轮到的步骤只显示标题和一句说明，不摆灰按钮。
- **化学、生物、数学**：还没有覆盖表。可以做，出处照样要写全。

### 运动怎么写（2026-12-28 起）

画面里的运动必须由这道题的数据按时间算出来，不能用固定时长的 CSS 过渡代替：力大的要明显更快，匀速要等距，越走越快的不能在末段减速。测试见 `server/test/lab-motion.test.js`，新的运动照样补一条。

- **探究实验**：`act` 返回 `{ later, delay, motion: true }`，页面就逐帧调用 `frame(c, 毫秒)`，返回 `{ 零件名: 样式文字 或 { 属性: 值 } }`；返回 `null` 就停。读数、数据和结论放在 `later` 对应的操作里给，不能在运动结束前出现。装置在动时，别的点按返回 `{ keep: true }`，不打断计时。`leave` 里把没做完的运动清掉。系统设了“减少动态效果”时，`motion` 会跳过过程，直接到结果。
- **给了数据的教材图示**：模板加 `demo: { label, again, note(model), total(model), rate(model), loop, position, draw(svg, model, 秒) }`，图下就有演示按钮（`web/scene-demo.js` 负责播放）。`draw` 只移动图里带 `data-demo` 的零件，播放完要和静止的图一致。放映快慢和实际不同，要在 `note` 里写明。照 `web/physics-mechanics-lab.js` 里的小车写。

### 认领

开工前先开一个草稿 PR，标题写“认领：<实验名>（<册> <页码>）”，正文写打算用的模板编号和两个参数。已经有人认领的实验不要重复做。

### 补题

`check:templates` 列出的历史缺口（2026-12-15）：

- **边界题为 0 的模板（15 个）**：`lever`、`lens`、`buoyancy`、`lampPower`、`seriesCircuit`、`heatBalance`、`liquidPressure`、`efficiency`、`sound`，以及遗传 6 个（`geneticsFamily`、`geneticsXR`、`geneticsAuto`、`geneticsXD`、`geneticsPeas`、`geneticsCombined`）。每个先补 2 道以上边界题。
- **走本地的题不足 2 道**：`geneticsFamily`、`geneticsPeas`。
- 没有模板的知识点：写成 `ai` 的题，`target` 不写，`futureTemplate` 写计划的模板编号；以后选新模板时按这些题挑。

补完并入后，维护方从 `EXEMPT` 删掉对应编号。各模板能接哪些问法、参数范围多大，看 template-inventory.md 的“示例题与条件”。
