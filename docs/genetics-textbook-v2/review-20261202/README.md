# 遗传教材阶段二：2026-12-02审查修复

对应[负责人审查](https://github.com/yanyucheng-master/ai-science-studio/pull/14#pullrequestreview-6143889244)及本轮补充的伴X显性符号问题。PR #14保持Draft，产品仍待验收，未合并或部署。阶段一教材/手算结论不改，未重新启用旧版家系。

## 源码与执行边界

- 复验旧head：`9e975a7761bf96a59b5502f795b0155b6f5018bc`；master：`ef7af5d8df18e66b2631a4c117abf959c221a0f9`，本轮fetch未前进。
- 功能修复提交：`f66e7d44935d9d33dbddfd2507a471283c6c15ba`。
- 完整50组执行源码：`865ead4feb1bf15b0b8331b30ce5ef1ad07bbb30`，树`2a07057f302adeb28d1734e6c224496176ef5a18`。
- 最终截图/语义专项：`44e6e0138ef26b78167406fb83d454a1c24bbf51`，树`95afd5d059b07484815bdc8104bb293cb691868d`。之后只有文档、精选证据与真实公告追加。完整运行后仅修改专项的截图定位/可见断言；功能JS/CSS/题库没有再改，逐文件字节见[源码清单](source-manifest.json)。不将证据提交冒称全部50组的实际执行SHA。
- Windows x64，Node v24.22.1，Edge 158.0.4370.45、Chromium 151.0.7922.34；只用本地服务器、独立配置与模拟响应，不读真实密钥/个人浏览器数据。

## 问法、符号与讲题修复

| 正常输入框/生成按钮与第4步 | 独立预期 | 实际 |
|---|---|---|
| 教材原生题：双亲及两病均不患子代 | 双亲Aa XᴮXᵇ、Aa XᴮY；正常6型 | 6型，保留`unaffectedGenotypes` |
| 同一教材条件改问全部可能子代 | 3常染色体型×4伴X型，共12型 | 12型，保留`genotypes` |
| 组合原生题：全部可能子代 | 12型 | 12型 |
| 同一组合改问双亲及两病均不患子代 | 双亲及正常6型 | 6型，无患病型 |
| XD定义D/d却输入B/b，或D/B混用 | 明确本地拒绝，保留旧图/步骤/参数 | 拒绝，导师仅带新题与缺口，自动AI 0 |
| XD合法D/d：普通、上标、^写法 | 接受；所列杂合亲本题患病1/2 | 三种均接受且1/2 |
| XR合法B/b对照 | 接受，携带母亲×正常父亲受累1/4 | 接受且1/4 |

12型独立集合：AA/Aa/aa分别与XᴮXᴮ、XᴮXᵇ、XᴮY、XᵇY组合；正常6型为AA或Aa分别与XᴮXᴮ、XᴮXᵇ、XᴮY组合。测试字面枚举集合，不调用被测模型生成预期。两个案例均按实际所问筛选，案例名称不再决定答案。两问并列和额外身高子问继续本地拒绝；正常集合为空也明确返回0型，不借其他集合。

外部基因符号先按模块及母/父角色校验，再转换内部键；不把题面未定义的B/b当作D/d。普通形式、上标和`^`只是合法符号的等价书写，不是换字母的许可。

一并落实实际行内意见：C图预测和第2步只判断常隐并推双亲Aa，第3步列配子，条件携带概率第4步明确`(1/2) ÷ (3/4) = 2/3`；p35棋盘和配子步骤明确母亲Ⅱ–3、父亲Ⅱ–4，远端选人不改棋盘所指双亲；XR按钮改为“正常纯合母亲 × 色觉正常父亲”。

## 实际页面证据

- Edge与Chromium：主专项各445项、上下文各20项通过（源码865ead4）；新增语义专项各66项通过（源码44e6e01）。66项包括原62项功能/状态检查及4项当前步骤与答案段落同屏可见检查。
- 四种问法均从正常输入框点生成，再点第4步，断言实际文字和精确基因型集合；随后实际收藏、复制分享并在独立会话恢复，问法/集合不丢。符号拒绝核对旧图、步骤、亲本及新题导师上下文；固定流程语义专项自动请求0。
- 上下文专项另测普通概念，保留原模拟AI回退：模拟请求不是固定流程的自动发送，也不代表真实AI可用。导师脚本缺失、原孟德尔、混合子问等结果见[上下文记录](edge-genetics-context.json)。
- 旧head用相同62项功能断言得到27条失败断言；这不是27个独立缺陷。原生控制题正确，两种交换题的答案集合与若干状态断言失败，未定义XD符号也被接受；[旧版实际记录](reviewed-head-before.json)保留逐项输入/实际。新版66项无失败。中间截图测试曾错误检查包含整个棋盘的大外框，已改查实际答案段落及当前步骤，两引擎复测；没有削弱功能断言。
- 主专项覆盖360/390/820/1366、844×390、全屏、触控、远端选人切步、键盘、165次模式组合、重置、收藏/独立分享、A→B→A和真实BFCache；这是脚本实际断言覆盖，不等于真机或另一浏览器引擎验证。

| 精选390×844页面 | 图像 |
|---|---|
| 教材原问，6型 | [查看](native-textbook-390.png) |
| 教材条件改问全部，12型 | [查看](textbook-swapped-to-all-390.png) |
| 组合原问，12型 | [查看](native-combination-390.png) |
| 组合改问正常，6型 | [查看](combination-swapped-to-unaffected-390.png) |
| XD未定义B/b的具体拒绝提示 | [查看](xd-undefined-symbols-390.png) |

PNG完整视口、SHA-256见[媒体清单](media-manifest.json)；答案和选中第4步的矩形坐标见[Edge逐例记录](edge-genetics-semantics.json)、[Chromium逐例记录](chromium-genetics-semantics.json)。图像不能替代交互断言。

## 全量适用回归与保留失败

候选50组：29通过、21失败、调度器超时0；master同集合47组：25通过、22失败、调度器超时0。候选21失败组在master也失败，逐例信号/摘录与失败后未到达边界见[失败对照](baseline-failures.json)；相同失败状态不等于证明相同根因。浏览器内部30秒操作超时仍计失败，不能因调度器超时0而隐藏。

全量Node候选1321/1323、基线1305/1307，均只有两条已有光合作用文案断言失败，无skip/cancel。遗传专项16/16（包含核心与题面/讲题）；题库631题全部通过，本地297、非本地334为本地分流判定，没有发出334次真实AI请求。原621项内容和顺序不变，仅追加10项；主线原600项仍保留。[题库对照](bank-preservation.json)。

| 组 | 实际命令（server目录） | 候选退出码 | master退出码 |
|---|---|---:|---:|
| genetics-context | `node scripts/verify-genetics-context-browser.js` | 0 | 新增专项 |
| incline-guard | `node scripts/verify-incline-diagram-browser.js --guard-only` | 0 | 0 |
| population-background | `node scripts/verify-population-background-browser.js` | 0 | 1 |
| learning | `node scripts/verify-photosynthesis-learning-browser.js` | 1 | 1 |
| genetics-semantics | `node scripts/verify-genetics-semantics-browser.js` | 0 | 新增专项 |
| ui-interactions | `node scripts/verify-ui-interactions-browser.js` | 1 | 1 |
| genetics | `node scripts/verify-genetics-browser.js` | 0 | 新增专项 |
| protocol-routing | `node scripts/verify-photosynthesis-routing-browser.js` | 0 | 0 |
| protocol-intent | `node scripts/verify-photosynthesis-routing-browser.js --intent` | 0 | 0 |
| photosynthesis-integration | `node scripts/verify-photosynthesis-integration-browser.js` | 1 | 1 |
| protocol-review | `node scripts/verify-photosynthesis-review-browser.js` | 1 | 1 |
| photosynthesis-model | `node --test test/biology-photosynthesis.test.js` | 1 | 1 |
| photosynthesis-browser | `node scripts/verify-photosynthesis-browser.js` | 1 | 1 |
| leaf-disks-model | `node --test test/biology-leaf-disks.test.js` | 1 | 1 |
| leaf-disks-browser | `node scripts/verify-leaf-disks-browser.js` | 1 | 1 |
| node | `node --test` | 1 | 1 |
| protocol-separators | `node scripts/verify-photosynthesis-separators-browser.js` | 0 | 0 |
| week2 | `node scripts/verify-week2-browser.js` | 1 | 1 |
| week1 | `node scripts/verify-week1-browser.js` | 1 | 1 |
| tutor | `node scripts/verify-tutor-browser.js` | 0 | 0 |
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
| experiment-layout | `node scripts/verify-experiment-layout-browser.js` | 1 | 1 |
| population-model | `node --test test/biology-population.test.js test/biology-population-logistic.test.js` | 0 | 0 |
| question-bank | `node scripts/verify-question-bank-browser.js` | 0 | 0 |
| microscope-browser | `node scripts/verify-microscope-browser.js` | 1 | 1 |
| population-browser | `node scripts/verify-population-browser.js` | 1 | 1 |

斜面guard本轮候选和master均退出0，保留旧轮失败记录，不倒推旧根因。种群候选当前可见控件夹具退出0；master原脚本在隐藏range的fill处超时，尚未到后台断言。将同一可见控件夹具另用于相同master源码，J/S真实切页后台与恢复的pending RAF均为0，退出0；[原脚本失败](population-baseline-original-failure.json)、[同源改夹具对照](population-baseline-modern.json)、[候选结果](population-candidate.json)分别列出，不删除原失败，不将其称为已定位历史pending RAF=1的原因。

完整逐命令时间、退出码、计数和额外截图复测见[执行摘要](execution-summary.json)。单独运行`node --test server/test/biology-genetics-core.test.js server/test/biology-genetics.test.js`，源码44e6e01，16/16、退出0。全量Node继续执行其余测试；两个失败函数各自失败点后的语句未执行。UI交互112项中累积22失败后空timelineThumb中止；旧光合作用、化学、数学、显微镜等中止后的宽度/恢复断言没有到达，均在失败对照逐组注明。原始日志和测试配置留本地，不提交个人路径或密钥。

## 尚未完成和未执行

视频参照：2026-12-02再次实际打开指定第13集公开页面，确认标题与20:24时长，约00:05仍为章节开场；播放器显示“登录 / 试看30秒”。未核实讲题正文片段、原话或对应时间点。教材正文和已核对教学设计仍作依据，**公开视频正文时间映射仍待补**，依赖合法可阅正文片段，不冒称本轮全部审查事项均完成。详见[教材与参考边界](../textbook-map.md)。

Firefox、Safari、真机、真实AI/live、部署未执行。GitHub Actions/check-runs/statuses及扫描只按推送后的实际查询另报；无记录不能算通过。本分支不合并、不推主线/公网、不操作Render、不改后端/模型、鸿蒙或参赛材料，旧自动化继续暂停。
