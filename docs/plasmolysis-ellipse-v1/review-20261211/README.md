# 12月11日：未失焦触控应用与主线整合

本轮关闭[12月10日交付](../review-20261210/README.md)中“数值框未失焦立即触控应用”的待核项，并解决PR #16主线冲突。仍是阶段一独立教材预览，**没有正式接入Issue #15，也没有合并或发布**。

## 定位与修复

旧版实际序列中，数值框保持焦点、触控按钮的pointerup已到，但没有后续兼容click，原生submit没有执行；模型仍为旧c。这发生在先拖F₂、再用fill改数值的特定路径。原生表单、逐键输入和诊断性间隔对照见[原始事件记录](diagnosis.json)。这里定位的是DOM事件链，未推断Chromium内部具体抑制策略。

修复限于预览的`#ellipse-parameters`表单：主触点在提交按钮内按下并原位抬起时调用同一`requestSubmit`路径；同一触点的兼容click去重。移动超过10px、拖出按钮或pointercancel不提交；新一次按下是独立动作。普通鼠标、Enter和原有校验继续走原生表单路径。没有加等待、自动失焦、Tab或输入值夹取。

原专项已移除Tab，新增“点击前数值框仍为activeElement”和“一次操作恰好一次submit”断言：桌面1366与360/390触控在c从拖动后的数值恢复为9.99时均通过。另专项验证非法c=10拒绝且旧几何保留、Enter、逐键编辑、两次独立操作、拖出取消和取消后再点。旧输入值、M/F₂隔离、滑条连续性、两组生物记录的正确用例均保留。

## 实际源码与主线保留

- 合入主线`148a92c6cca6ebcd56748a60a16aeaa3f811d617`，功能分支合并提交`7b69d0b4c73fed2b119411b8c6259726572bad01`。
- 实际运行修复源码`2de626f1e1933cde5630f2ff118c1a0e301749ed`，树`c6f57b730eac0188c4008ea624c396c79af97226`；后续仅文档、证据与公告文字。参见[清单与源码/PNG哈希](manifest.json)。
- 相对该主线，`web/`、`server/`、`android-public/`中仅公告有差异；实际手机壳层、导师、遗传、后端、安卓文件逐字节保持主线。新增交互仍在`docs/`预览内，不是正式入口。
- 唯一合并冲突为公告。采用主线既有日期/标识、保留其全部内容，再合入同日内部预览说明；[两份旧预览公告原文](merged-preview-announcement-history.json)保留交付记录和Git历史，避免同日重复或覆盖已发布内容。
- 主线源码统一已明确移除旧主线专有公告。按旧HEAD执行暂存检查会因该移除例外失败；而未提交合并时新主线尚非HEAD祖先，检查器不能用它作基线。解决冲突并完成本地合并后，立即以实际origin/master执行正式公告检查通过，未在通过前推送。原检查失败与处理过程见[验证记录](validation-history.json)，没有改弱检查器。

## 最终版本的实际执行

环境：Windows 11、Node24.22.1、Python3.12.14；独立配置、本地服务器、模拟响应，无真实AI/网关请求、真实密钥或个人浏览器资料。

| 命令/范围 | 环境 | 退出码 | 结果 |
|---|---|---|---|
| `node --test`，`server/` | Node | 0 | 1358通过，失败/跳过/取消/待办均0 |
| `python -X utf8 docs/plasmolysis-ellipse-v1/checks/verify-design.py` | 独立手算 | 0 | 15/15 |
| `node docs/plasmolysis-ellipse-v1/checks/verify-preview.cjs` | Edge158.0.4370.61 / Chromium151.0.7922.34 | 各0 | 各136/136 |
| `node docs/plasmolysis-ellipse-v1/checks/verify-review-20261210.cjs` | 同上 | 各0 | 各80/80，含去Tab与单次提交 |
| `node docs/plasmolysis-ellipse-v1/checks/verify-touch-submit.cjs` | 同上 | 各0 | 各41/41，含取消/独立双次/Enter/非法值 |
| `node scripts/snapshot-local-plans.js --out <本地结果>`，`server/` | 同环境候选和干净master | **各1** | 631项均完成，630项与已存基线一致；同一项#267文字哈希差异，不计通过 |

六组浏览器均没有失败、跳过、超时或未到达，API/non-GET请求与未捕获异常0。两个浏览器同引擎，不当作跨Firefox/Safari证据。截图和断言覆盖1366/820/390/360、844×390，触控与鼠标连续手势、重置、记录和精确教材例题。

本机没有npm CLI，首次按npm模块入口启动失败、没有执行快照；之后直接运行`package.json`中`check:plans`指定的完全相同JS，未安装依赖、未改断言、未使用`--write`。这是同一检查的命令替代，不能称npm本身通过。

### 快照失败的同集合对照

候选与从Git导出的干净master均在相同环境完整执行631题（297本地、334非本地），各退出1。**两份当前快照JSON完全一致**，题库指纹相同；均仅与仓库已存快照的#267不一致：`解方程组 0.5x + y = 2，x − y = 1。`规划哈希、模板、参数2/1、推导文本一致，实验卡/推理卡组合文字哈希不同。脚本内置单题重试后仍报告该项。

没有将“同样失败”写成根因已查明或检查通过，没有更新基线；本轮相对干净master未发现新增快照差异。[逐项对照与原哈希](plans-comparison.json)包含各命令、退出码、全量完成数及第267项，原始完整快照/日志留本地。旧任务的斜面/种群等历史失败未在本轮重新运行，不能沿用为本轮结论。

## 可访问证据

[Node摘要](node-results.json) · [Edge原136](msedge-original.json) · [Edge去Tab80](msedge-review.json) · [Edge触控提交41](msedge-submit.json) · [Chromium原136](chromium-original.json) · [Chromium去Tab80](chromium-review.json) · [Chromium触控提交41](chromium-submit.json) · [独立手算](independent-design.json)

| 页面 | 精选图 |
|---|---|
| 触控专项末次成功应用（先前单次恢复9.99见事件/状态断言，末次为7.5） | [1366](unblurred-apply-1366.png)、[390](unblurred-apply-390.png)、[360](unblurred-apply-360.png) |
| 原四项：清空、连续滑条、对象选择 | [清空390](records-empty-390.png)、[滑条1366](slider-1366.png)、[滑条对应场景390](slider-scene-390.png)、[F₂ 390](focus-390.png)、[M 390](objects-390.png) |
| 整合主线后的教材页 | [生物390](biology-390.png)、[数学教材例题390](ellipse-390.png) |

10张图均为冻结源码Edge实际页面，未加工图像内容；图像不能替代手势序列，逐次值与提交次数在JSON中。手机系统软键盘、真机、Firefox/Safari、真实BFCache/全屏、正式入口/收藏分享/导师闭环、真实AI/live及部署仍未执行。CI/扫描以推送后远端检查记录为准，本地测试不等于CI。

PR保持Draft，阶段一交回复验后再按Issue #17安排焦耳定律；Issue #15正式接入继续等待阶段一通过。
