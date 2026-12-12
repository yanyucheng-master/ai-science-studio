# 32组失败追查与焦耳定律修复 · 2026-12-12

交付至 [PR #18](https://github.com/yanyucheng-master/ai-science-studio/pull/18)，关联 [Issue #17](https://github.com/yanyucheng-master/ai-science-studio/issues/17)。继续 Draft，等待维护方验收。PR #16 未修改，继续等复验；未合并、发布或恢复自动化。

## 结论与版本

原32个失败组在干净主线 `f6265e256ba9339ec3ada1e34fa4dbccd3facca0` 均可复现。已逐组结合源码、真实控件、失败后继续诊断和严格夹具重放定位，含主线实际缺口及测试与当前界面约定不一致；**32组仍记失败**，没有修改原脚本的断言报绿。未观测到本轮新增的旧组失败，不能据此断言未到达路径没有问题。

追查同时发现焦耳定律承诺的导师闭环有3个接入缺口，均已修复：当前图追问丢原题及比较值；待答期间改参数仍收旧答案；拒绝新题后主动问缺口时丢新题及缺项。前两项修于 `9e88aa369a92ebb48204e8b5fe1abadb7532a5dc`，第三项修于 `007464a725368f715c62ca1bd6f3f7ed3d54c5ba`。仅作用于受检焦耳上下文，未改通用后端协议或模型配置。基线的其他学科同类意图缺口仍单列。

最终运行源码 **`007464a725368f715c62ca1bd6f3f7ed3d54c5ba`**，树 **`e9609eae745da5615e0f68efb8c1f1a4a3e5986f`**。后续证据提交只含文档、诊断辅助脚本修订、精选媒体和真实公告；最终交付 head/tree 在 PR/Issue 回帖报告，不以旧 SHA 冒称最终 head。完整测试对应上述运行源码；公告单独核对最终 JSON。日期为北京时间，原始运行时间保留 UTC。

## 复测结果

| 检查 | 候选 | 干净主线 | 执行边界 |
|---|---|---|---|
| 全量 Node | 1462/1462，exit 0 | 1449/1449，exit 0 | 无跳过或取消 |
| 原有浏览器组 | 9通过、32失败 | 9通过、32失败 | 原脚本未改；0外层超时，组内超时仍为失败 |
| 新增焦耳导师组 | 16/16，exit 0 | 不适用 | 原有41组之外新增1组，故候选合计42组10通过32失败 |
| 焦耳产品专项 | Edge 85/85；Chromium 85/85 | 不适用 | 真实按钮、独立分享和实际 BFCache 命中；普通概念一次本机模拟503 |
| 焦耳导师专项 | Edge 16/16；Chromium 16/16 | 不适用 | 桌面1366/手机390，8类；只用本机模拟响应 |
| 旧模板当前入口兼容专项 | 102/102 | 102/102 | 51个模板/学段组合×两宽度，正常生成、可见参数、重置及独立分享；均无AI请求/页面错误 |
| 种群后台严格夹具变体 | exit 0 | exit 0 | D/S实际切后台，原所有RAF/状态断言保留；不把原失败改计通过 |
| 分享严格夹具变体 | exit 0 | exit 0 | 仅替换过时滚动等待，保留原其余断言，真实 BFCache |
| 模型弹窗严格夹具变体 | exit 0 | exit 0 | 等待产品实际预定焦点，不更改模型设置/响应/断言 |
| 独立有理数手算 | 13/13，exit 0 | 不适用 | Python Fraction，不调用JS模型 |
| check:plans 对应脚本 | 630/631，exit 1 | 已有 #267 不一致保留 | 631条完成，无未到达；不整体刷新快照 |

当前斜面 guard/render/competition/含data 四入口均在两边 exit 0；不沿用旧轮 guard 失败，也不将种群的历史 pendingRAF=1 说成本轮修好。

逐条命令、退出码、时间、计数和停止点：[完整矩阵](regression-matrix.json)、[正向复测](positive-runs.json)、[严格夹具变体及哈希](strict-fixture-variants.json)、[计划和路由](plans-and-routes.json)。本机没有 npm CLI，Node/方案脚本按 package.json 同入口执行；浏览器命令在 server 工作目录运行。浏览器 Edge 159.0.4402.55、Chromium 151.0.7922.34；Node v24.22.1、Python 3.12.14、Windows、独立临时配置。不是 Firefox/Safari 的替代证据。

## 如何核对失败归因

- [修复前正常按钮复现](before-fix-reproduction.json)：保留C179的4/8失败及387b缺题追问2/2失败，与最终16/16分开。
- [32组逐项原因与未执行边界](failures.md)。每组保留原始失败、候选/基线结果，明确哪些是真实基线缺口、哪些是入口/布局变化；不能仅凭同签名断根因。
- [后续诊断停止点](continuation-frontiers.json)：捕获失败后继续研究，不属于验收；原断言均保留失败记录。每个未到达区域仍不计通过。
- [源码归因和41组原脚本完整性](source-attribution.json)：原脚本 Git blob 未改，相关共享文件在本轮修复前与主线逐字一致。路线审计631条仅原电炉 #37 有预期差异。
- [执行历史与工具错误](history.json)：旧运行、探索性断言捕获及辅助夹具自身错误不混入最终通过数。原始日志保留本地；发布的是脱敏摘要和必要停止信息。

复现当前专项：`node server/scripts/verify-joule-context-browser.js`；旧控件专项：`node docs/joule-heating-v1/checks/verify-legacy-compat.cjs <source-root> <output-dir> <source-sha>`；严格变体：`node docs/joule-heating-v1/checks/replay-legacy-current-ui.cjs <population-background|share|custom-models> <source-root> <output-dir> <source-sha>`。Playwright 可用模块路径与独立浏览器缓存由环境提供；原脚本的全部动作时限和断言保持不变。题库外层运行期限单列1800秒，其余组300秒，不改组内超时。

## 可访问精选页面证据

以下6图均从最终运行源码的正常按钮生成，属于本机模拟答复；发送体、取消、未串旧条件及网络断言在专项JSON逐例列出，不用图片代替它们。尺寸与SHA-256见 [媒体清单](media.json)，文件指纹见 [manifest](manifest.json)。

| 路径 | 桌面 | 手机 |
|---|---|---|
| 当前图追问，原题与1200J快照 | [1366](current-graph-reference-1366.png) | [390](current-graph-reference-390.png) |
| 待答时改1A，旧答取消后使用300J | [1366](pending-parameter-change-1366.png) | [390](pending-parameter-change-390.png) |
| 缺时间的新题，只解释新题缺口 | [1366](rejected-question-keeps-gap-1366.png) | [390](rejected-question-keeps-gap-390.png) |

![手机当前图追问](current-graph-reference-390.png)
![手机拒绝新题保留缺口](rejected-question-keeps-gap-390.png)

原焦耳装置的360/390/820/1366及844×390、触控与全屏布局图留在 [12月11日记录](../integrated-evidence-20261211/README.md)，使用其原实际SHA；本轮运行的85项和16项不冒称重新拍齐所有旧图。

未执行：Firefox、Safari、真机、真实 AI/live、部署。GitHub Actions/check-runs/status 在推送后单列核对；本地通过不代表 CI 或安全扫描通过。基线缺口并未随本轮焦耳修复一并接管；仍需维护方判定后续任务。

证据哈希口径：manifest的sha256/bytes对应仓库Git保存的LF字节；executedLocalSHA256/Bytes另列本机CRLF字节。PNG字节不变。公告浏览器报告的executedAnnouncementSHA256对应实际读取的本机JSON，不混作仓库文件哈希。
