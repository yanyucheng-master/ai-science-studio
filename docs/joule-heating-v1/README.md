# 焦耳定律：教材依据与正式接入

任务：[Issue #17](https://github.com/yanyucheng-master/ai-science-studio/issues/17)。开工实际基线`148a92c6cca6ebcd56748a60a16aeaa3f811d617`，独立分支`codex/joule-heating-v1`。PR #16已先交回复验；本任务不提前实施Issue #15。

额度恢复后先同步主线`457eefaf74c81707f6b7470cb687f3fe556e61a2`；送审前再次fetch后采用`f6265e256ba9339ec3ada1e34fa4dbccd3facca0`，保留其个人模型界面、导师、菜单和样式更新。仅公告发生冲突，现已归并并保留主线维护记录。后端和部署文件保留主线原文，焦耳逻辑与暂停前一致；完整复测以最后这次整合版本重新执行，旧轮结果另列。

阶段一已提交教材对应与独立预览。用户现已授权正式接入；本轮新增正常生成/初中物理菜单、比较控件、收藏分享和导师上下文，实际产品复测记录独立列出，不沿用预览计数冒充产品证据。

- [教材正文定位与实现边界](textbook-map.md)
- [正式接入与状态生命周期](integration.md)、[正式产品复测与六张精选图](integrated-evidence-20261211/README.md)
- [案例手算、支持范围、逐文件接入计划与排期](cases-and-plan.md)
- [可操作预览](preview/index.html)：从仓库根目录用静态服务器打开此页；无后端或AI依赖。
- [2026-12-11复测、六张精选图与源码哈希](evidence-20261211/README.md)
- 阶段一的[预览模型专项](checks/model.test.cjs)、[独立有理数手算](checks/hand-calculation.py)、[预览控件检查](checks/verify-preview.cjs)留作历史；正式入口证据使用[产品浏览器专项](../../server/scripts/verify-joule-heating-browser.js)和[正式模型/解析专项](../../server/test/joule-heating.test.js)。

原电炉题文字保留，现由新本地模板计算，题库仅修改该题预期。教材精确版次/印次仍待可核对的版权信息；已实际核对2024审核封面及正文p120–124，未混用旧页码。早期预览记录保留其当时的完成边界。

本轮后续：[2026-12-12：32组失败追查、3项导师修复与最终运行证据](failure-audit-20261212/README.md)。原32组失败不改计通过；焦耳当前图追问、改参取消待答、缺题主动追问已在受检上下文内补齐。
