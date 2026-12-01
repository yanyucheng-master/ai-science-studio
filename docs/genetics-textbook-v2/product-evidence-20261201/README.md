# 遗传教材阶段二：开发侧送审证据

PR #14继续Draft，**产品尚待维护方验收，未合并、未部署**。本轮本人授权及负责人批准见[阶段一批准](https://github.com/yanyucheng-master/ai-science-studio/pull/14#pullrequestreview-6131445735)。范围、教材页码、150类组合/165次模式及状态设计见[阶段二说明](../product-stage2.md)，独立手算见[教材题面与答案](../questions-and-answers.md)。

## 版本与实际环境

- 基线：`ef7af5d8df18e66b2631a4c117abf959c221a0f9`，当前master再次fetch未前进。原600题按顺序及全部字段与基线相同，只追加21项。
- 完整48组执行源码：`75316590dfa790c005697e6fa9791fe728439409`。
- 最终功能源码：`8e9dc0fb736fa407dc10b8179e7b2622ac6e6fb0`。完整运行后修正联合组合练习的所问、主动导师的具体缺口/成员关系、小图编号和分步显答；又补足未支持子问的原文定位，并确保精确模块开头的未知混合子问本地澄清、不自动转发。按影响在最终源码重跑下表9组及Chromium双专项。未把旧提交结果写成最终head全量执行。
- Node `v24.22.1`；`Windows_NT 10.0.26200 x64`；Edge `158.0.4370.45`；独立Chromium `151.0.7922.34`，均为新配置、本地服务器及模拟响应。Edge和Chromium属于同引擎，不冒称Firefox/Safari覆盖。
- 最终功能树为`6297038b23e637233e860bc6a06c2b1562726fe5`。文件的实测字节与Git规范化blob两套SHA-256见[源码清单](source-manifest.json)；报告时区用Asia/Shanghai，JSON原始时间戳保留UTC。后续证据/公告提交不变更运行JS/CSS/题库；最终head/树在PR与回复另列。

## 新实验结果

- 独立手算表覆盖全部150类结构、165次模式演算；最终12个遗传Node测试全部通过。全部Node为1319条：1317通过、2失败、0跳过；同两条失败在master为1307条中的1305通过、2失败，都是既有光合作用文案断言，不能写全量Node通过。
- Edge正常按钮专项 445 项通过，Chromium 445 项通过；条件/背景、六模块、全部165模式的实际亲本控件、四步双向同步、360/390/820/1366、844×390、全屏、点选/触控/键盘、预测、收藏、独立分享、A→B→A和真实BFCache均有实际断言。固定流程成功与拒绝的自动AI请求均为0，未出现未捕获异常。
- 上下文补验Edge 20、Chromium 20项通过：远端选人AI往返不丢位置；分享保存当前比较，重置回原题；刷新不带学生预测；一般联合配子题不会被改答成仅正常基因型；缺项及未支持子问进入主动导师而不携旧答案。导师脚本实际省略时仍本地拒绝并保留原图。
- 普通概念问答单列：各浏览器有1次**本地模拟**`POST /api/v1/experiment/generate`，服务返回503，页面显示“AI服务暂时不可用，题目和当前实验状态均已保留”。这验证原回退边界，不是成功回答或真实AI测试。原孟德尔正常按钮仍可生成。
- 可审阅脱敏细项：[Edge主专项](edge-genetics.json)、[Edge上下文](edge-genetics-context.json)、[Chromium主专项](chromium-genetics.json)、[Chromium上下文](chromium-genetics-context.json)。

## 完整适用回归与基线

候选48组：27退出0、21退出1；master同集合47组：25退出0、22退出1（没有新增遗传专项）。同一剩余21个失败组在两侧均失败，已到达检查数及失败摘录分别列出；**同签名不等于已确定根因，也不等于通过**。运行器总体超时0；浏览器内部30秒超时仍属于失败，见[失败及未到达记录](baseline-failures.json)。全部命令、退出码、UTC时间、Node计数见[执行摘要](execution-summary.json)。有用例中止的套件，未到达部分不能用其他专项替代。

原incline-guard在本轮两侧均退出0，core/render/competition/data也均退出0。原种群后台脚本在两侧因隐藏的期数滑块中止；仅将夹具改为当前可见数值控件，保留所有原断言后，候选和master均通过J/S两模式真实前后台切换，pending RAF均0、状态不变。当前未复现历史RAF=1；不据此宣称找到历史根因或改过种群产品。master现代控件专项的3项记录另见[基线种群复核](population-baseline-modern.json)。

完整题库621题通过：本地291、交给原回退330；这是本地识别分流计数，**没有向真实AI发出330次请求**。

| 组 | 实际命令（server目录） | 候选7531659退出码 | master退出码 |
|---|---|---:|---:|
| incline-guard | `node scripts/verify-incline-diagram-browser.js --guard-only` | 0 | 0 |
| learning | `node scripts/verify-photosynthesis-learning-browser.js` | 1 | 1 |
| population-background | `node scripts/verify-population-background-browser.js` | 0 | 1 |
| ui-interactions | `node scripts/verify-ui-interactions-browser.js` | 1 | 1 |
| genetics | `node scripts/verify-genetics-browser.js` | 0 | 不适用：新增专项 |
| protocol-routing | `node scripts/verify-photosynthesis-routing-browser.js` | 0 | 0 |
| protocol-review | `node scripts/verify-photosynthesis-review-browser.js` | 1 | 1 |
| protocol-intent | `node scripts/verify-photosynthesis-routing-browser.js --intent` | 0 | 0 |
| photosynthesis-integration | `node scripts/verify-photosynthesis-integration-browser.js` | 1 | 1 |
| photosynthesis-model | `node --test test/biology-photosynthesis.test.js` | 1 | 1 |
| photosynthesis-browser | `node scripts/verify-photosynthesis-browser.js` | 1 | 1 |
| leaf-disks-model | `node --test test/biology-leaf-disks.test.js` | 1 | 1 |
| node | `node --test` | 1 | 1 |
| leaf-disks-browser | `node scripts/verify-leaf-disks-browser.js` | 1 | 1 |
| protocol-separators | `node scripts/verify-photosynthesis-separators-browser.js` | 0 | 0 |
| week1 | `node scripts/verify-week1-browser.js` | 1 | 1 |
| tutor | `node scripts/verify-tutor-browser.js` | 0 | 0 |
| week2 | `node scripts/verify-week2-browser.js` | 1 | 1 |
| announcements | `node scripts/verify-announcements-browser.js` | 0 | 0 |
| animation | `node scripts/verify-animation-browser.js` | 1 | 1 |
| ai-quality | `node scripts/verify-ai-quality-browser.js` | 0 | 0 |
| share | `node scripts/verify-share-browser.js` | 0 | 0 |
| instant | `node scripts/verify-instant-browser.js` | 0 | 0 |
| instant-routing | `node scripts/verify-instant-routing-browser.js` | 0 | 0 |
| tutor-diagram | `node scripts/verify-tutor-diagram-browser.js` | 0 | 0 |
| tutor-presentation | `node scripts/verify-tutor-presentation-browser.js` | 0 | 0 |
| incline-core | `node scripts/verify-incline-diagram-browser.js` | 0 | 0 |
| incline-render | `node scripts/verify-incline-diagram-browser.js --render` | 0 | 0 |
| incline-competition | `node scripts/verify-incline-diagram-browser.js --competition` | 0 | 0 |
| incline-data | `node scripts/verify-incline-diagram-browser.js --data` | 0 | 0 |
| chemistry-model | `node --test test/chemistry-experiments.test.js` | 0 | 0 |
| formula | `node scripts/verify-formula-browser.js` | 0 | 0 |
| math-model | `node --test test/math-experiments.test.js` | 0 | 0 |
| math-browser | `node scripts/verify-math-experiments-browser.js` | 1 | 1 |
| chemistry-browser | `node scripts/verify-chemistry-browser.js` | 1 | 1 |
| unit-circle-model | `node --test test/unit-circle.test.js` | 0 | 0 |
| unit-circle-browser | `node scripts/verify-unit-circle-browser.js` | 1 | 1 |
| equilibria-model | `node --test test/chemistry-equilibria.test.js test/chemistry-equilibria-templates.test.js` | 0 | 0 |
| equilibria-browser | `node scripts/verify-chemistry-equilibria-browser.js` | 1 | 1 |
| mendel-model | `node --test test/biology-mendel.test.js` | 0 | 0 |
| mendel-browser | `node scripts/verify-mendel-browser.js` | 1 | 1 |
| acceptance-fixes | `node scripts/verify-acceptance-fixes-browser.js` | 1 | 1 |
| microscope-model | `node --test test/biology-microscope.test.js test/biology-microscope-questions.test.js test/biology-microscope-templates.test.js` | 0 | 0 |
| question-bank | `node scripts/verify-question-bank-browser.js` | 0 | 0 |
| population-model | `node --test test/biology-population.test.js test/biology-population-logistic.test.js` | 0 | 0 |
| experiment-layout | `node scripts/verify-experiment-layout-browser.js` | 1 | 1 |
| microscope-browser | `node scripts/verify-microscope-browser.js` | 1 | 1 |
| population-browser | `node scripts/verify-population-browser.js` | 1 | 1 |

## 最终改动后的影响复测

| 最终源码8e9dc0f复测 | 退出码 |
|---|---:|
| `node --test` | 1 |
| `node scripts/verify-genetics-context-browser.js` | 0 |
| `node scripts/verify-tutor-browser.js` | 0 |
| `node scripts/verify-question-bank-browser.js`（题库筛genetics，共15项正例；6拒绝反例已在完整题库及专项覆盖） | 0 |
| `node scripts/verify-announcements-browser.js` | 0 |
| `node scripts/verify-ai-quality-browser.js` | 0 |
| `node scripts/verify-share-browser.js` | 0 |
| `node scripts/verify-tutor-presentation-browser.js` | 0 |
| `node scripts/verify-genetics-browser.js` | 0 |

Chromium另执行主专项和上下文专项，均退出0。Node退出1的两个既有失败按原样保留；没有删除、跳过或放松断言。种群只改测试入口控件，不改产品。此前调试中的上下文缺片段失败、旧源码全量运行和最终复测分开保存；本目录精选最终及基线摘要，不提交原始日志或个人配置。

## 精选页面与限制

PNG尺寸和SHA-256见[媒体清单](media-manifest.json)。文件名数字是浏览器视口宽度；图片裁切到实验内容（例如390视口的实验局部PNG宽334），不冒称全页截图。完整页面宽度、全屏和控件可达性另有DOM断言。图像只是所列源码的精选状态，交互证据来自相应正常按钮/DOM断言，不靠截图判定功能完成。

| 状态 | 图片 |
|---|---|
| p35主分支选中并到第2步，360宽 | [查看](family-360.png) |
| p35同上，390宽 | [查看](family-390.png) |
| p38选中母亲并到第2步，360宽 | [查看](combined-360.png) |
| p38同上，390宽 | [查看](combined-390.png) |
| p38最终概率，820宽 | [查看](combined-820.png) |
| p38最终概率，1366宽 | [查看](combined-1366.png) |

Firefox、Safari、真机、真实AI/live评测和部署均未执行。GitHub Actions/check-runs/statuses实际记录在最终回复另列；空记录不等于CI或安全扫描通过。不改后端/模型配置、鸿蒙、参赛材料、主线/公网分支或Render，自动化继续暂停。六模块实现完成不等于产品已获接纳，更不代表Issue #9其余族或其他历史任务已完成。
