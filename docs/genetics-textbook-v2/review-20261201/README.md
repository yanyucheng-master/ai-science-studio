# 12月1日：远端选人后保留横向浏览位置

对应[本轮审查](https://github.com/yanyucheng-master/ai-science-studio/pull/14#pullrequestreview-6103253949)及[定位意见](https://github.com/yanyucheng-master/ai-science-studio/pull/14#discussion_r4731735913)，审查源为`026c3594ce65be118f88050b6cede37511f58362`。上轮四条原路径已通过；本轮只修预览横向位置，阶段一仍待复验，不进入产品实现。

运行修改只有一行：删除`moveStep`在`renderStep`后无条件调用`centerRelation`的语句。`renderStep`原有滚动恢复继续生效；切步保留手动位置和所选成员。打开/重置案例仍由`renderCase`居中主例。浏览、选人不改换主问或教学步骤。

## 实际触控结果

隔离Edge、360×844和390×844，使用[原生触控事件](https://chromedevtools.github.io/devtools-protocol/tot/Input/#method-dispatchTouchEvent)向左滑动图面到家系右端，再点Ⅲ–12和图旁正常“下一步”。这条路径没有通过页面脚本赋值`scrollLeft`、改状态或调用内部切步函数来代替操作。

| 宽度 | 原生横滑次数 | 选中Ⅲ–12后 | 第2步 | 人物与编号 |
|---|---|---|---|---|
| 360 | 2 | 506px | 506px | 仍在图面可视区，信息栏/选中状态仍为Ⅲ–12 |
| 390 | 2 | 476px | 476px | 同上 |

矩阵上下文还通过正常“上一步”和编号步骤检查位置保持；重置、切到p38再重新打开p35均回到原主例中心，清除选择。录屏上下文另复验远端→选人→下一步，人物大小、表型填充和SVG坐标不变。

- [360原速片段，6.28秒](far-member-to-step2-360.webm) / [第2步定帧](p35-far-step2-360.png)。
- [390原速片段，6.24秒](far-member-to-step2-390.webm) / [第2步定帧](p35-far-step2-390.png)。

![390宽下Ⅲ–12在切步后仍可见](p35-far-step2-390.png)

两段均已解码查看尾段定帧，为触控模拟而非真机。默认教学分支p35选Ⅱ–3和p38选母亲的360/390同屏检查全部保留：[p35默认分支390](p35-step2-390.png) / [p38母亲分支390](p38-step2-390.png)。另外两张360原始控制图留本地，数值轨迹完整保留。

## 执行、失败与证据

基线仍为`ef7af5d8df18e66b2631a4c117abf959c221a0f9`。Windows / Node24.22.1 / Edge158.0.4370.45，本地只读服务器、全新上下文；不读个人浏览器配置或真实密钥，不发真实AI请求。

先在未改的026c359预览上附加新触控测试：[修复前摘要](before-fix.json)。360实际从506px跳至211px，Ⅲ–12仍选中但移出图面；6个检查组完成后，新断言失败。390触控、录屏及最终网络汇总未到达，不记为通过。修复后保留同一断言，两种宽度矩阵与录屏全部完成。

```powershell
# $NODE/$PW/$BROWSERS/$OUT为实际运行时与工作区目录的脱敏别名。
$env:PLAYWRIGHT_MODULE = $PW
$env:PLAYWRIGHT_BROWSERS_PATH = $BROWSERS
$env:PREVIEW_OUT = $OUT
$env:RECORD_PREVIEW = '1'
& $NODE docs/genetics-textbook-v2/checks/preview-check.cjs
# 退出0；9组预览检查。修复前相同新断言运行退出1。
```

原有8组断言保留，新增1组远端浏览检查；不是产品完成度。4条默认同屏轨迹、2条远端矩阵轨迹及2条远端录屏轨迹区分记录。保留原题面/显隐性/分母、展开题面、键盘、几何/填充、360/390/820/1366及844×390、≥44px命中区等检查。最终汇总0外发、0 POST、0页面异常。

[脱敏精选执行摘要](preview-summary.json)保留全部检查与数值轨迹，仅筛选4张PNG用于远程审查，其余原始图留本地。[manifest.json](manifest.json)记录6个源文件LF正规化哈希与4张PNG/2段WebM的原字节哈希。最终交付SHA/树在Issue #13与PR #14中报告，并在提交后复跑与核对Git内容；不把026c359当作新修复执行SHA。11月29日媒体保留在[历史目录](../review-20261129/README.md)。

本轮未改题源、家系和手算内容，不重跑或冒称新的模型验收。完整题型、组合面板、产品入口、收藏/分享、导师、BFCache及产品完整回归仍留后续；旧斜面guard、种群后台等历史失败本轮未复跑或定位。Firefox/Safari、真机、真实AI、部署及额外扫描未执行。GitHub检查状态按推送后实际回报；空记录不当作CI通过。公告是独立内部预览维护记录，不表示功能已上线。旧PR、主线/公网与自动化均未改动。
