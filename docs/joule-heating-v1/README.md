# 焦耳定律：教材与交互首版

任务：[Issue #17](https://github.com/yanyucheng-master/ai-science-studio/issues/17)。开工实际基线`148a92c6cca6ebcd56748a60a16aeaa3f811d617`，独立分支`codex/joule-heating-v1`。PR #16已先交回复验；本任务不提前实施Issue #15。

首版先提供已核对的教材对应、控制变量装置、题面手算和可操作预览。正式生成入口、收藏分享、导师上下文与完整产品回归必须分别记录，不以预览通过代替。

- [教材正文定位与实现边界](textbook-map.md)
- [案例手算、支持范围、逐文件接入计划与排期](cases-and-plan.md)
- [可操作预览](preview/index.html)：从仓库根目录用静态服务器打开此页；无后端或AI依赖。
- [2026-12-11复测、六张精选图与源码哈希](evidence-20261211/README.md)
- [模型专项](checks/model.test.cjs)、[独立有理数手算](checks/hand-calculation.py)、[正常预览控件检查](checks/verify-preview.cjs)。正式应用的「生成实验」入口仍待下一阶段实施和验证。

本轮不改主线运行入口或题库，不将原电炉题目前的转AI路由记为已修复。教材精确版次/印次仍待可核对的版权信息；已实际核对2024审核封面及正文p120–124，未混用旧页码。
