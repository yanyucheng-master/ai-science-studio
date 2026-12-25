# Render 公网发布

正式 Demo：<https://ai-science-studio.onrender.com/>。

## 发布来源

2026-10-04 核验 Render 控制台与部署日志后确认：

- 仓库：`yanyucheng-master/ai-science-studio`。
- 静态服务：`ai-science-studio`，服务 ID `srv-d8nsa3egvqtc73e3hekg`。
- 发布分支：`codex/public-demo-byo-key`。
- 发布目录：`web`，Root Directory 留空，不需要构建命令。
- 自动部署：On Commit，无路径过滤。

2026-12-10 起两分支源码统一：公网分支已合并进 `master`（合并提交中 `web/`、`android-public/` 以公网版本为准），`master` 是唯一源码。Render 静态服务仍监听 `codex/public-demo-byo-key`，控制台设置不需要改；该分支只作发布指针。（此前 `master` 与公网分支各有不同更新，不能直接切换 Render 分支；该限制已随合并解除。）

## 发布流程（2026-12-10 起）

1. 核对 Render 当前的仓库、分支与 Live 提交；`render.yaml` 不能代替控制台核验，手动创建的服务不会因该文件变化而自动同步全部配置。
2. 所有改动先在 `master` 上提交。对照完整发布差异维护 `web/announcements.json`，写明每轮已经完成的更新；新增唯一 `id`，修订旧内容时增加 `revision`。具体规则见 [更新公告](announcements.md)。
3. 仅暂存审核过的明确文件清单，提交前执行 `node server/scripts/check-announcement-release.js --base HEAD --staged`。不要提交本地 `artifacts/`、设计候选或密钥。
4. 选定 `master` 上要上线的已验证提交，先 `git fetch origin`，再执行 `node server/scripts/check-announcement-release.js --base origin/codex/public-demo-byo-key --committed`（在该提交上运行），通过后用快进方式推送：`git push origin <提交>:codex/public-demo-byo-key`。不在公网分支上单独提交，不强推；推送被拒说明公网分支有不在 `master` 上的提交，应先查明原因。
5. 在 Render 等待该提交显示 `Deploy succeeded | Live`，检查日志中的完整提交 SHA。
6. 用普通 URL 与唯一查询参数 URL 核验本次更新涉及的公网文件，必须包含公告 JSON 和页面实际引用版本的公告脚本。核对新公告的标识、修订号、日期及内容；需要用户界面验证时打开首页及公告窗口。实测响应头与 `render.yaml` 可能不同，应分别记录，不能把仓库缓存声明当作线上已生效。

### 2026-12-10 合并时的公告基线（一次性）

合并后 `master` 的公告文件以公网已发布的公告为准，另加 `20261210-source-unification`。因此推送这次合并到 `master` 时，公告检查以 `origin/codex/public-demo-byo-key` 为基线（`--base origin/codex/public-demo-byo-key --committed`），不以旧的 `origin/master` 为基线：旧 `master` 上有两条只存在于主分支、从未在公网展示的公告（`20261205-phone-question-and-experiments`、`20261021-drawing-regression`），合并后不再保留，原文仍在 git 历史中；另有几条公告在两边修订号不同，以公网版本为准。以后的提交恢复按上面的流程检查。

GitHub 推送成功与公网更新成功是两个验收步骤。手动部署也只会发布 Render 当前监听的分支，不能把另一个分支的提交带上线。

以上流程主要涉及正式 Demo 的静态站点。普通前端更新不需要重新部署 AI 后台或修改其环境变量。

2026-12-07 主线源码将默认远程 AI 地址改为 `https://masterlab-harmony-ai-2026.onrender.com`，与公网 Demo 共用公益额度。Render 中该网关监听 `codex/harmony-flash-max`。（2026-12-10 起两版前端已合并为一份。）主线的 `localhost` 和 `127.0.0.1` 开发预览默认连接 `http://127.0.0.1:10000`；如需指定网关，在加载 `ai-tutor.js` 前设置 `window.MASTER_LAB_API_URL`。跨域部署时，页面来源须在网关允许列表内。

## AI 网关发布（2026-12-11 起）

2026-12-11 用 Render 连接器核对的网关服务：

- 服务：`masterlab-harmony-ai-2026`，服务 ID `srv-daue6cflot8c73aq28l0`，地址 <https://masterlab-harmony-ai-2026.onrender.com>，新加坡区。
- 监听分支 `codex/harmony-flash-max`，**自动部署关闭**，部署都是手动触发。
- Root Directory 留空（仓库根目录），构建 `npm ci --prefix server`，启动 `npm start --prefix server`，健康检查 `/health`。服务端从仓库内引用 `web/tutor-figures.js`、`web/tutor-diagram.js`、`web/instant-scene.js`，所以不能把根目录改成 `server`。
- 已设置的环境变量（只列名称）：`ALLOWED_ORIGINS`、`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`、`DEEPSEEK_MAX_TOKENS`、`MAX_CONCURRENT_AI_REQUESTS`、`NODE_VERSION`、`PUBLIC_KIMI_API_KEY`、`PUBLIC_KIMI_END_AT`、`PUBLIC_MINIMAX_API_KEY`（2026-12-18 起，用户在 Render 上自行添加；可选 `PUBLIC_MINIMAX_END_AT`、`PUBLIC_MINIMAX_BASE_URL`）、`PUBLIC_GROK_API_KEY`（2026-12-25 起，需用户自行添加；可选 `PUBLIC_GROK_END_AT`、`PUBLIC_GROK_DAILY_LIMIT`）、`RATE_LIMIT_MAX`、`RATE_LIMIT_WINDOW_MS`、`THINKING_TIMEOUT_MS`。未设置的项使用 `server/src/config.js` 的默认值。
- `render.yaml` 里的 `master-lab-api` 条目是旧网关的说明，没有任何 Blueprint 使用该文件，也不代表线上网关的配置。旧网关 `master-lab-api` 已不在 Render 工作区中。

2026-12-11 起 `server/` 以线上网关（`58e85ec`）为准并入 `master`，网关分支与公网分支一样只作发布指针：

1. 服务端改动先在 `master` 上提交，`cd server && node --test` 通过。
2. 选定要上线的提交，快进推送：`git push origin <提交>:codex/harmony-flash-max`。不在网关分支单独提交，不强推。
3. 在 Render 手动部署（控制台 Manual Deploy → Deploy latest commit，或 Render API）。部署前记下当前 Live 的部署 ID 和提交，作为回滚目标。
4. 确认最新部署的提交 SHA 与推送一致且为 Live，`/health` 中 `aiConfigured` 为 `true`，再从公网页面实测一次 DeepSeek 问答、一次 Kimi 问答（`PUBLIC_KIMI_END_AT` 未到期时）、一次 MiniMax M4 问答（已设置 `PUBLIC_MINIMAX_API_KEY` 且未到期时）和一次拍照识题，并查看 Render 日志中这几次请求的状态码。实测会消耗公益额度。
5. 出问题时在 Render 控制台对上一次 Live 部署执行 Rollback；回滚不需要改分支。

网关部署与公网静态站点互相独立：只改 `server/` 时不需要发布静态站点；只改 `web/` 时也不会改变网关，但网关引用的三个共用网页文件改动后，要等网关重新部署才在服务端生效。

个人密钥直连路线使用前端自带的提示词和核验（`web/ai-tutor.js`、`web/tutor-checks.js`），与网关的提示词措辞和少数核验规则仍不相同，差异登记在 `server/test/web-tutor-checks.test.js`，统一放在大更新计划的后续步骤。

## 2026-10-20 比赛版斜面绘图

本地第 1、2 步将前端自由绘图收窄为条件明确的单物块粗糙斜面：前端独立抽取条件，程序推导受力并生成坐标，再复用现有渲染器。比赛版前端不再调用下文原型的 AI 坐标生成端点，因此本次静态更新不依赖重新部署公益服务；文字导师仍沿用各分支原有服务与个人密钥配置。光滑、外力、多物体及其他未实现类型保留文字。

这段记录仅说明源码变化，本次尚未推送或上线。后续获准发布时仍按前述流程核对静态分支、Live SHA 和实际带版本号资源。

## AI 即时科学示意图 V1 的额外依赖

2026-10-18 的本地原型新增 `/api/v1/scene/generate`。无个人密钥的即时绘图需要先升级对应网关；旧网关缺少端点时前端会转入原有文字导师。个人密钥路径直接调用 DeepSeek，服务端密钥仍只由环境变量提供。

共享场景校验器位于 `web/instant-scene.js`，Node 服务从仓库内引用同一份文件。Blueprint 的 Node 服务 Root Directory 因此改为仓库根目录 `.`，构建命令为 `npm ci --prefix server`，启动命令为 `npm start --prefix server`。手动创建的服务也需在获准发布时核对这三项配置，不能继续使用会隔离 `web/` 的 `server` 根目录。静态站点配置及两分支独立 AI 行为仍按前述流程保留。

本轮没有部署，以上是后续发布前置条件，不是公网已生效声明。功能与限制见 [即时图示验收](instant-engine-v1-acceptance.md)。

## 客户端地址与可信代理层数

网关使用 `TRUST_PROXY_HOPS` 指定实际部署路径中的可信代理层数（0–8 的整数）。默认 `0`：忽略 `X-Forwarded-For`，按 socket 对端限流。非零时从该头的右侧取第 N 个地址，忽略客户端可伪造的左侧前缀；可信后缀不完整或包含非法地址时回退到 socket 对端。非法配置也回退为 `0`。

获准部署时需依据实际入口确认层数。例如入口确实只有一层会追加客户端地址的代理，且服务不能被绕过该代理直接访问时，才设置为 `1`；前置 CDN 或多入口需要重新核实，不能根据服务名称猜测层数。默认 `0` 在共享代理后会把用户合并限流，安全但可能影响容量。本批仅修复源码，没有修改线上环境变量。

### 比赛绘图开关与预设（2026-10-20，本地源码）

静态站点更新上线后，问答页使用 /?diagram=0#/ai-tutor 关闭绘图；实验页使用 /?diagram=0。参数必须放在 # 之前。去掉参数或改为 diagram=1 后刷新可恢复显示。也可在图示脚本加载前设置 window.MASTER_LAB_DIAGRAM_ENABLED=false；该配置关闭时 diagram=1 不覆盖它。关闭后不出新图，不显示旧图，正常走原有文字导师，保留有效旧图数据。

4 道用户确认的题保存在 web/incline-presets.json，只含条件 JSON。原文精确命中后仍独立核对条件，再走同一推导与渲染。完整且核对通过的非预设题也允许出图。修改经用户确认的预设后执行 node server/scripts/build-incline-presets.js，同步提交生成的 web/incline-presets.js；npm test 会核对数据包与 JSON 一致。已提交的静态包可直接发布，无需修改 Render 构建命令或部署公益服务。

第 3、4 步资源版本分别为 20261020-incline-render-1、20261020-incline-competition-1。此记录不代表已经推送或上线；发布仍需核对远端、Live SHA 与带版本号的资源。

## 公益模型（2026-12-18 起三个）

- DeepSeek V4.1 Flash（max 思考）、Kimi K3.1 Pro Highspeed（high 思考，Kimi 只有 low / high / max 三档，high 为中档）、MiniMax M4（`MiniMax-M4`，medium 思考）。后两个在网页上标“限时免费”，网关 `/health` 的 `publicKimiModel`、`publicMinimaxModel` 不为 null 时网页才允许选择；调用失败时网页本次自动改用公益 DeepSeek。
- MiniMax 不设每小时上限，只受它自己的并发上限（2）约束；Kimi 仍为 `PUBLIC_KIMI_HOURLY_LIMIT`。
- MiniMax 国内平台（platform.minimaxi.com）的密钥只能在 `https://api.minimaxi.com/v1` 使用，国际平台密钥要把 `PUBLIC_MINIMAX_BASE_URL` 设为 `https://api.minimax.io/v1`。
- Grok 4.7（`grok-4.7`，medium 思考，2026-12-25 加入）限时免费，付费额度很小。设置 `PUBLIC_GROK_API_KEY` 后开放，网页才列出它；可选 `PUBLIC_GROK_END_AT`（带时区的 ISO 8601 时间），到期或时间无效就关闭，不填则一直开放到删除密钥。全站每 24 小时最多 `PUBLIC_GROK_DAILY_LIMIT` 次（默认 35），计数在内存里，服务重启会清零，所以真正的花费上限是 xAI 的预付余额，不要开自动充值。名额用完或调用失败时网页本次改用公益 DeepSeek。
- 密钥只放 Render 环境变量，仓库是公开的，不得写进代码或文档。
