# 协作约定

- 非必要不使用子代理；使用前需要用户审批。
- 开发前严谨推敲用户想法，遇到不合理之处应指出，并通过提问补充关键证据。确认至少 95% 理解意图后再执行；不因用户提出一个结论就直接接受。用户明确要求执行的、范围清楚的工作应继续完成。

# 鸿蒙决赛答辩材料

- 决赛答辩 PPT 一律使用大会统一模板。当前采用《光谷杯分会场.pptx》，后续修订沿用大会原始页面尺寸、母版和版式。

# 更新公告与发布

- 每轮正式更新都必须同步维护 `web/announcements.json`，写明本次已经完成的改动。按发布批次汇总，同一轮中相同日期的相关改动可以合并为一条；不为每次本地保存生成公告。
- 公告内容依据实际代码差异和已核实结果，描述用户可感知的变化。内部维护应如实注明，不写虚构功能、未完成计划或未经验证的稳定性承诺。历史补录使用实际更新日期。
- 新公告使用唯一 `id`。修改已经发布的公告内容必须增加 `revision`，让已读用户收到新的未读提示。保留已有公告及其标识。
- 发布前阅读 `docs/announcements.md` 和 `docs/render-publish.md`，人工核对公告覆盖完整发布范围，再执行静态公告检查：提交前使用 `node server/scripts/check-announcement-release.js --base HEAD --staged`；推送前使用 `node server/scripts/check-announcement-release.js --base <已获取的目标远端引用> --committed`。检查不通过时先补齐公告，不能省略检查继续发布。
- 从 2026-12-10 起 `master` 是唯一源码（公网分支已合并进 master，网页以公网版本为准）。`codex/public-demo-byo-key` 只作 Render 静态站点的发布指针：发布 = 把它快进到 master 上已验证的提交（`git push origin <提交>:codex/public-demo-byo-key`），不在公网分支上单独提交，不强推。推送前的公告检查以 `origin/codex/public-demo-byo-key` 为基线。从 2026-12-11 起 `server/` 也以线上网关为准并入 master，AI 网关分支 `codex/harmony-flash-max` 同样只作发布指针：网关发布 = 把它快进到 master 上已验证的提交，再在 Render 手动部署（该服务自动部署关闭）。详见 `docs/render-publish.md`。
- 默认不运行本地测试或浏览器回归；保留 GitHub 原有自动 CI、密钥扫描和签名检查。公告格式、发布范围、语法及差异检查属于必要静态核查；用户明确要求功能验证时再运行对应测试。
- 例外：大更新第一、二步期间（2026-12 起，见 `docs/major-update-plan-2026-12.md`），每次交付都运行完整 `node --test`、本地方案快照核对（`npm run check:plans`）和相关浏览器回归，并在交付说明里写明结果。
- 只提交本次审核过的明确文件清单，保留无关改动、密钥、本地报告、截图和未采用的设计候选。推送后核对 GitHub 远端 SHA，并分别报告 GitHub、CI 和公网发布的实际核验结果。
