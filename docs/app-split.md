# app.js 拆分说明（大更新第一步 1.3）

网页主程序 `web/app.js` 按职责拆成多个普通 `<script>` 文件，不引入构建工具。2026-12-13 至 12-14 分三批拆完，`app.js` 从 9663 行降到 1835 行。拆分只搬位置，不改代码：每个顶层声明连同紧贴在上方的注释整段剪切到新文件，内容逐字不变，原有先后顺序保留。计划见 `docs/major-update-plan-2026-12.md` 第 3 节。

## 已拆出的文件

`index.html` 里按下表顺序加载，全部紧挨着放在 `app.js` 之前。

| 文件 | 内容 | 拆出时间 |
|---|---|---|
| `app-format.js` | 数值与公式的显示格式：`smartNumber`、`exactPlaces`、`exactNumber`、`formatNumber`、`clamp`、`fractionHtml` 等 14 个函数 | 2026-12-13 |
| `app-question-checks.js` | 题目条件解析：题目文字规范化与数值提取（`normalizeQuestionText`、`firstNumberByPatterns`）、条件核验入口 `questionGuard`、专用模板严格条件检查 `QUESTION_SPECS` 与 `*StrictCheck`、按题目判断学科 `detectSubjectStrict` / `detectSubject`。各专用实验自己的解析器仍在 `app.js` | 2026-12-13 |
| `app-template-dispatch.js` | 通用模板调度：模板登记表 `GENERIC_TEMPLATES` / `EXTRA_PHYSICS_TEMPLATES`、当前学科的当前通用模板（`activeGenericTemplate` 等）、通用模板的识别 / 解析 / 内容生成，以及本地方案规划 `planLocalExperiment`、`planStandardExperiment`、`planFitsQuestion`、`mappedPlanFitsOriginal` | 2026-12-13 |
| `app-favorites.js` | 收藏：存储键与上限、旧版默认收藏清理、本机读写、当前实验的收藏记录、收藏列表与收藏按钮。`let favoriteRecords = loadFavoriteRecords();` 和事件绑定留在 `app.js` 原位 | 2026-12-13 |
| `app-exp-mechanics.js` | 力学专用实验：刹车（含摩擦、线性阻力）、板块模型、平抛的取值范围、模型、题目解析、内容生成与场景绘制（45 个声明）。`window.parse*Question` 导出留在 `app.js`；预设菜单 `preselect*Question` 第三批移到 `app-presets.js`，导师挑战题取值函数移到 `app-ai-context.js` | 2026-12-13 |
| `app-exp-electric.js` | 电学专用实验：串联电路、通电螺线管的取值范围、模型、题目解析、内容生成，螺线管画布绘制和电路电流动画同步（40 个声明）。动画状态变量第三批移到 `app-playback.js`；螺线管拖动等控件事件留在 `app.js` | 2026-12-13 |
| `app-exp-chemistry.js` | 化学专用实验：铁与硫酸铜的化学常量、物质的量与质量格式、反应模型与过量判断、初中 / 高中实验内容、学段切换与题目解析（24 个声明） | 2026-12-13 |
| `app-exp-cell.js` | 生物专用实验：细胞结构。视图与剖面的本机设置、各学段结构文字、平面模型布局与绘制、3D 模型切换与旋转、细胞器选择与悬停标注、内容生成与题目解析（72 个声明）。动画状态 `cellSweepDirection` 第三批移到 `app-playback.js`；控件事件留在 `app.js` | 2026-12-13 |
| `app-exp-math.js` | 数学专用实验：多项式函数的切线。多项式解析与格式、数学模型、题目解析、内容生成和该实验的函数图像 `renderMathGraph`（21 个声明）。与通用模板共用的坐标轴、刻度、标注函数第三批移到 `app-scene.js` | 2026-12-13 |
| `app-scene.js` | 实验画面：通用模板的图示与图解、实验时长与任一时刻的读数（`duration`、`valuesAt`、`formatMetricValue`）、函数图像与通用模板图像共用的坐标轴 / 刻度 / 标注绘制（`mathGraphFrame`、`placeMathLabels`、`renderTemplateGraph` 等）、每帧场景更新（`updateSubjectVisuals`、`updateScene`）、公式聚光栏（24 个声明） | 2026-12-14 |
| `app-playback.js` | 播放与解题步骤：动画时钟 `animationClock` 与动画状态变量（`motionPreference`、`circuitMotion`、`solenoidMotionTime`、`cellSweepDirection`）、时间轴文字与播放速度、播放 / 暂停 / 重置、按步骤跳转 `seekExperimentStep`、思维链步骤显示与自动推进、演示模式自动播放（27 个声明） | 2026-12-14 |
| `app-generation.js` | 生成实验：生成动画浮层与时序常量、按题目判断学科、本地模板接不住时转交 AI（`handOffUnmatchedQuestion`）、`generateExperiment`、`buildLocalExperiment`（25 个声明） | 2026-12-14 |
| `app-presets.js` | 预设菜单与学段默认题：各学科按学段的默认题、菜单按学段与板块分组、`preselect*Question`、`applyPhysicsPresetChoice`（27 个声明）。`PRESET_OPTIONS` 留在 `app.js`（加载时要用 `$$` 读页面菜单项） | 2026-12-14 |
| `app-ai-context.js` | AI 上下文与导师反馈：发给导师的实验上下文（`buildMasterLabAIContext`、模板编号与参数名对照、学段讲法）、`applyAIParameterPatch`、上下文变化事件、提示 / 挑战题反馈与挑战题取值（19 个声明）。`window.MasterLabAIHost` 导出和提示 / 挑战按钮的处理留在 `app.js` | 2026-12-14 |
| `app-layout.js` | 页面布局与外观：按学科切换页面外观（body 类名、场景类名、侧栏标题、识别结果标签、学科标签高亮）、`phoneLabLayout`、生成后聚焦实验卡、实验全屏（14 个声明） | 2026-12-14 |
| `app-grade-level.js` | 学段切换：学段的本机存储与初始值 `INITIAL_GRADE_LEVEL`（`app.js` 的 `state` 用它作初始学段）、专用实验的学段、学段标签与切换按钮、切换后刷新菜单 / 默认题 / 当前实验（15 个声明） | 2026-12-14 |

## `app.js` 现在剩下什么

`app.js` 仍最后加载，是“主程序”：

- 页面元素与全局状态：`$` / `$$`、`params`、`SUBJECTS`、`state`、`elements`、`config()`、`favoriteRecords`、`PRESET_OPTIONS`。它们在加载时就要读页面或互相引用，留在这里，其他文件的函数体照常直接用。
- 学科切换：`applySubject`、`refreshGeneratedSubjectSurface`、学科快照的保存与恢复、`applyWaitingState`。
- 参数控件与题目同步：`setRange`、`updateParameters`、`sync*FromState`、识别结果提示、`showToast`。
- 全部顶层语句：事件绑定、`window.*` 导出（`parse*Question`、`MasterLabAIHost` 等）和页面初始化，执行时机与拆分前相同。

其他文件（`mobile-shell.js`、`ui-motion.js`、`brand-motion.js` 等）注释里说的“app.js”，指的是这整套主程序脚本（`app-*.js` 加 `app.js`），代码照常按名字调用，不受拆分影响。

## 加载规则（继续拆分时必须遵守）

1. **普通脚本共享全局声明。** 顶层的 `function`、`const`、`let`、`class` 在所有普通脚本之间共享，`mobile-shell.js`、`ui-motion.js` 等本来就靠这一点直接用 `state`、`PRESET_OPTIONS`。拆分后各文件互相调用的方式不变。
2. **函数提升不跨文件。** 在同一个文件里，函数可以在声明之前调用；跨文件就不行。所以拆出的文件必须先于 `app.js` 加载，并且它们在**加载时立即执行**的代码（`const`/`let` 的初始值、顶层语句，以及这些初始值里立即调用的函数）只能用到更早加载的文件里的名字，不能用到 `app.js` 或更晚的拆分文件。函数体里的引用在调用时才求值，不受限制。
   - 例：收藏的函数已拆到 `app-favorites.js`，但 `let favoriteRecords = loadFavoriteRecords();` 留在 `app.js` 原位，因为 `loadFavoriteRecords` 会用到 `app.js` 里的 `SUBJECTS`。
   - 例：`PRESET_OPTIONS = $$("#physicsPresetDropdown .preset-option")` 留在 `app.js`，因为 `$$` 在 `app.js` 里定义。反过来，`app-grade-level.js` 里的 `INITIAL_GRADE_LEVEL` 先于 `app.js` 算好，`state` 照常用它。
3. **事件绑定和初始化仍留在 `app.js`。** 顶层语句（`addEventListener`、首次渲染等）不搬，保证执行时机不变。
4. **版本号。** 新文件和 `app.js` 用同一个 `?v=` 版本号，每个提交改一次。
5. **测试按源码截取函数时**用 `server/scripts/helpers/app-source.js` 的 `readAppSource()`：按 `index.html` 的加载顺序拼接全部 app 文件，函数搬到哪个文件都能找到。浏览器回归脚本里有文件白名单的（`verify-announcements-browser.js`、`verify-tutor-browser.js`）已放行 `app-*.js`。
6. **安卓包**按 git 跟踪的 `web/` 文件全部复制（`android-public/build.ps1`），新文件自动打进包里。以后同步鸿蒙时，鸿蒙侧的同步脚本要加入新文件。

## 验证方法

每拆一块：

- 纯搬移核对：原 `app.js` 的每个顶层语句和每条注释都原样、只出现一次地分布在拆分后的文件里，各文件内顺序与原文一致（Claude 在云端用解析器核对，结果写进交付说明）。
- `node --test` 全部通过。
- `npm run check:plans` 与基线 `server/eval/baselines/local-plans.json` 逐题一致。
- 拆分前后两版页面对照（全局函数源码、共享变量、加载报错、收藏流程）；拆到专用实验时，再把每个专用实验的代表题在两版各生成一次，比较实验卡文字、场景 SVG、画布像素和实验卡截图（细胞 3D 视图异步载入，和 `check:plans` 一样不计入）。
- 整批完成后跑全部浏览器回归脚本，与拆分前的结果逐项对比。

## 拆分前开出的分支怎样合入

拆分只搬位置，所以旧分支对 `app.js` 的改动可以按函数名找到新位置，原样改过去：

1. 对每一处改动，按它所在的函数或常量名在新代码里找：`git grep -n "function generateExperiment" -- web/`（`const` / `let` 同理）。改动放进找到的那个文件的同一个函数里。
2. 新增的**函数或常量**可以放在相关函数旁边（例如生成流程的新函数放 `app-generation.js`）。如果它在**加载时**就要用到别的名字（`const x = 某函数()`、`Object.freeze({ seek: seekExperimentStep })` 这类），就要放在那些名字之后加载的文件里；拿不准就放 `app.js`。
3. 新增的**顶层语句**（`addEventListener`、`window.xxx = ...` 导出、初始化调用）一律放 `app.js`，保证执行时机与原来一致。
4. `index.html` 的脚本列表以新 master 为准；本分支新加的脚本放回原来的相对位置。用到新文件时，`app*.js` 的 `?v=` 版本号统一改一次。
5. 合入后跑 `node --test`、`npm run check:plans`，以及本分支自己的浏览器脚本。

例：拆分前基于 `f6265e2` 开发的焦耳定律分支（PR #18）在 `app.js` 改的地方，现在分别在：收藏记录的两处（`sanitizeFavoriteRecord`、`currentFavoriteRecord`）→ `app-favorites.js`；`planLocalExperiment` → `app-template-dispatch.js`；`buildMasterLabAIContext` → `app-ai-context.js`；`resetExperiment` → `app-playback.js`；`generateExperiment`、`buildLocalExperiment` → `app-generation.js`；在 `seekExperimentStep` 后新增的 `window.MasterLabJouleHost = Object.freeze({...})` 是顶层语句，放 `app.js`（它加载时就引用 `seekExperimentStep`，`app.js` 最后加载，满足条件），`jouleComparisonMode` 可随它放 `app.js`；收藏列表点击处理仍在 `app.js`。
