# 正式接入的复测证据

关联[Issue #17](https://github.com/yanyucheng-master/ai-science-studio/issues/17)、Draft PR #18。本轮本人已明确授权正式接入；PR #16保留原状等待复验。没有合并、发布或恢复自动化。

## 源码与环境

最终完整适用集合执行于`b1bedbcee441fc80aa0c7a91153a7dc7f68d7ffb`，树`189dcf659ea1dd88c1ff9e0b5cb33e675fad0eb3`；实际采用master基线`f6265e256ba9339ec3ada1e34fa4dbccd3facca0`。此前先同步了457eefa，送审前又fetch到个人模型更新，因此重新整合并完整执行。后端、个人模型、菜单与共享样式保留主线原文；焦耳逻辑与暂停前e29e7f1一致。原电炉题必需的`kind`及5A、600s、660000J显示断言在3add177补齐；未改原校验程序。

完整执行后，`3f231343c0a5c86e8c73d5315e7daccb4c9e9597`（树`3a9cd698f79b0c37fe3f1a3ead3b01a864324456`）只更新图标脚本缓存查询串及对应公告修订，未改JS/CSS、解析、模型或题库；随后重跑Node、两种引擎的85项焦耳专项和公告专项。最终证据提交另含公告revision7的交付说明，已在暂存的确切JSON上补跑公告专项，内容哈希单列，未冒称其已属于父提交。此后没有产品运行代码修改。完整集合、最后影响复测和截图按实际SHA分别记录，不把最终证据提交冒称为全部执行源码。[主线与实际差异](mainline-sync.json)、[最后复测](post-resource-checks.json)、[最终公告](final-announcement-check.json)和[逐文件指纹](manifest.json)可复核；最终远端head在送审评论单列。

Windows 11；Node24.22.1、Python3.12.14；Edge158.0.4370.61、Chromium151.0.7922.34。独立临时配置、本地服务器和模拟响应，不读取真实密钥或个人浏览器资料。不执行live脚本。

## 实际执行

| 命令 / 范围 | 退出码 | 结果 |
|---|---:|---|
| `node --test`，server目录 | 0 | **1462/1462**；B1完整轮及3f23134影响轮各一次；失败、跳过、取消、待办均0，新焦耳专项13项 |
| 干净新主线 `node --test` | 0 | **1449/1449**，与候选使用同一隔离环境 |
| `python -X utf8 docs/joule-heating-v1/checks/hand-calculation.py` | 0 | **13/13**有理数独立手算，不导入被测JS |
| `node scripts/verify-joule-heating-browser.js`，Edge / Chromium | 各0 | 各**85/85**，完整到达末项；实际分享BFCache两边均命中 |
| `node docs/joule-heating-v1/checks/capture-integrated.cjs`，Edge | 0 | **26/26**，两组装置和电炉题桌面/390六张图 |
| 原脚本 `node scripts/verify-question-bank-browser.js`，不筛选 | 0 | 全631题完成；候选298个本地实页、333个非本地规划；基线297/334。非本地规划不发送AI |
| `node scripts/snapshot-local-plans.js --out <本地文件>`，server目录 | **1** | 631项完成，630匹配、既有#267不匹配1，未到达0 |
| 完整适用浏览器集合（含题库） | 逐组列出 | 候选与干净主线各运行41组；不是“全绿”，见[全部命令和退出码](commands.md)、[逐组失败及基线对照](regression-matrix.json) |

最终两边均为**9组通过、32组失败、0组外层超时**。32组的已观察停止签名一致，没有候选独有失败组；这不能证明根因相同或覆盖失败后的路径，不能宣称无新增回归或验收通过。动画两边均停在`verify-animation-browser.js:252`，实际2、预期1。组内控件等待超时计为失败。

较早163e98c/457eefa轮各40组为8通过、31失败、1外层超时，保留在[验证历史](validation-history.json)，不替代最终41组。初次题库300秒外层超时的完成范围未知；最终保持原脚本、断言和动作超时，只将外层预算延至1800秒，无BANK_FILTER。[完整题库结果](question-bank-rerun.json)及[原脚本指纹与实际队列](verifier-integrity.json)可核对。被主线整合中止的候选尝试不计最终执行。

环境无npm CLI，`check:plans`直接运行package.json同一个原脚本，包含其重试。只更新原电炉题#37及bankHash/local计数，未批量`--write`；[原631题文字和顺序未改](bank-preservation.json)，其他630条实际快照与干净master相等。#267的文本哈希差异仍保留，不因计算方案相同就计通过。[方案证据](plans-comparison.json)与[Node摘要](node-results.json)可核对。较早3add177轮有两次沙箱内Edge启动失败，未进入断言；最终隔离执行另列，未覆盖启动失败记录。

41组包括Node以外的题库、share、tutor、animation、announcements、formula、AI-quality、tutor-presentation、化学/数学/生物、UI、新主线custom-models、旧instant/instant-routing/tutor-diagram、斜面默认及guard/render/competition/--data等。退出非0的组均未通过，失败后未到达的断言不算通过；动态总数无法可靠确定时注明未知。主线同路径失败仅作对照，**不据此推断根因**，也不改弱或删除断言。原斜面guard和种群后台的实际本轮结果按矩阵记录，不沿用旧版本状态。此前调试及中止队列在[验证历史](validation-history.json)独立保留，不混进最终完整运行数。

本轮斜面五入口两边均通过。种群后台脚本两边都先在手机隐藏参数控件处中止（第41行），旧pending RAF断言未到达，不能宣称已修复。其他典型停点包括化学/数学/遗传隐藏控件、share第301行等待、光合作用可读性、旧绘图、导师full_steps，以及新主线custom-models第187行选择“自定义”超时；各自通过前缀、失败定位与后续未到达说明均在矩阵，不把它们统一当成“只是夹具问题”。

公告初次同步把分支未发布草稿放入了“已发布归档”，实际主线基线检查因此失败。现将原文保存在[审阅历史](../announcement-history.json)和Git历史，公开公告沿用主线同日ID。迁出草稿记录时HEAD检查会将其视为删除，因此该次保留失败记录并按实际主线执行暂存及提交检查，通过后提交；以后恢复HEAD暂存检查。记录见[公告核查](announcement-validation.json)，修正后的[公告浏览器专项](post-metadata-announcements.json)退出码0。这不是发布或CI通过记录。

## 正常入口与状态结果

[Edge逐项](joule-edge.json)、[Chromium逐项](joule-chromium.json)记录真实输入/生成按钮、控件、学科与导师往返，而非仅改内部参数。

- 2A、5Ω、60s→1200J；1A→300J；120s→2400J。固定I、10s，5→10Ω为200→400J；明确切为固定10V时为200→100J。
- 主线电炉原题保留：220V/44Ω=5A，10min=600s，660000J；正常第四步回答一致。
- 原题与当前比较独立；收藏实际载入再生成、独立会话分享、刷新、A→B→A、重置核对原题/时间/固定约束。原电炉10min，当前20min为1320000J，分享恢复后重置回660000J。活动分享中调至30min，真实BFCache返回保持1980000J，而非覆盖回链接初值。
- 两组装置各先预测、观察、核对、解释；改预测立即撤旧判定，重置清空。右侧外置支路在容器外，2A总电流下右容器1A、10s为50J，左200J；不是把外置50J也并入右容器。
- 缺时间、电动机端U/I/t求绕组热、额外温度子问、输入标签均在本地拒绝，旧图/参数/步骤保留，导师只读新题和缺口。导师模块缺失也保留具体缺项。上述路径自动AI请求0；普通概念仅触发**一次本机模拟503**，相应一条资源错误如实保留，不宣称真实AI可用。
- 原欧姆定律、小灯泡正常生成；平面镜题前/后置电炉热量背景不抢占。问句先后、分隔符、mA/min、原始小数精度/下溢、非法数值和联合子问另有Node正反例，不把API用例全部混称实页覆盖。
- 1366/820/390/360和844×390，无页面横向溢出，整张装置在自然高度场景内；手机触控未失焦直接应用、键盘Enter选步、桌面全屏底部控件可达。手动四步与给定时间后的定性示意，无额外动画循环或真实发热速度模型。

## 精选图与未执行项

每张图的尺寸和SHA-256、实际应用源码指纹见[manifest](manifest.json)。截图来自正式应用，不是阶段一独立预览；原始日志、其他截图和整书留本地。

源码`sha256`取所列执行提交的Git blob；`executedBytesSHA256`保留Windows实际执行字节，单列CRLF/LF归一化一致性，避免把换行差异误作源码差异。PNG按二进制原样核对。

1366/390指测试视口宽；PNG是完整实验卡裁图，实际像素尺寸以manifest为准。

| 场景 | 桌面 | 390px |
|---|---|---|
| 同电流同时间，换电阻 | [查看](resistance-1366.png) | [查看](resistance-390.png) |
| 同电阻同时间，换电流 | [查看](current-1366.png) | [查看](current-390.png) |
| 主线电炉原题 | [查看](stove-1366.png) | [查看](stove-390.png) |

![正式手机电炉题](stove-390.png)

Firefox/Safari、真机、真实AI、部署均未执行。GitHub CI/check/status按推送后实际记录单列，空记录不是CI或安全扫描通过。教材2024审核体系正文已核对，精确印次/版次仍无可核对版权值，见[教材表](../textbook-map.md)。[实现与完整生命周期](../integration.md)列出收藏记录的更新方式、预测不进入收藏/分享，以及普通首页返回行为未擅自改变的边界。产品仍由维护方验收，保持Draft。
