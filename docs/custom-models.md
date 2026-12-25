# 个人模型（添加其他模型）

2026-12-11 起，电脑端的模型弹窗在公益模型（DeepSeek V4.1 Flash、Kimi K3.1 Pro Highspeed，2026-12-18 起加 MiniMax M4，2026-12-25 起活动期间加 Grok 4.7）之后提供“我的模型”分组和“＋ 添加其他模型…”。面向熟悉 AI、有自己 API Key 的用户。原来的“个人密钥”弹窗（三个固定模型）并入这里，不再单独存在。

## 入口与界面

- 烧瓶图标（点击或右键）、AI 问答“更多”里的“AI 模型”都打开 `#publicAiDialog`。电脑端标题为“AI 模型”，下拉分“公益 AI · 免费”和“我的模型 · 个人 API Key”两组（`menu-select.js` 把 `<optgroup>` 显示为分组标题）。
- 选“＋ 添加其他模型…”打开叠在上面的 `#customModelDialog`：供应商（仅支持 OpenAI 兼容协议 API）、API Key（可显示 / 隐藏）+ 测试连接、模型名称（测试连接后可从列表选择）、取消 / 保存。供应商选“自定义”时多出 Base URL。
- 保存即启用该模型并关闭两个弹窗。下拉选中“我的模型”中的一项时显示平台、模型、密钥尾号和“编辑”“删除”（删除需再点一次确认）。
- 电脑端选公益模型并点“使用此模型”即停用个人模型（模型仍在列表中）。手机端下拉只有两个公益模型、标题仍为“公益 AI”，行为与原来相同（只在本页改用公益模型）。

## 存储（只在本机浏览器）

- `masterLab.customAiModels.v1`：数组，每项 `{ id, provider, baseUrl, model, apiKey }`，最多 20 项。读取时逐项校验，预设平台的地址总是取代码里的值，自定义地址必须是 https、不带账号、查询串和锚点。
- `masterLab.activeAiModel.v1`：当前启用的个人模型 `id`；为空即公益模型。
- 旧键 `masterLab.deepseekApiKey`、`masterLab.kimiApiKey`、`masterLab.personalAiModel` 在读取时迁移为列表项（保留原来的当前模型；原来选了 Kimi 却没有 Kimi 密钥时仍是公益模型），迁移成功后删除旧键。存储只读时按旧键使用、不删除。

## 请求

- 浏览器直连 `{baseUrl}/chat/completions`，`Authorization: Bearer <key>`，不经过网关。问答与 AI 生成实验都走当前个人模型；拍照识题始终走网关。失败时照旧自动转用公益 AI。
- 原来的三个模型（DeepSeek `deepseek-flash`、Kimi `kimi-k3.1-pro`、`kimi-k3.1-pro-highspeed`）请求参数与原来完全相同。DeepSeek 平台的其他模型沿用 DeepSeek 参数，Kimi 的 `kimi-k3*` 沿用 Kimi 参数，其余只发 `model`、`messages`、`stream`、`response_format`、`max_tokens`（快速模式加 `temperature`）。
- 用户添加的模型返回 400 / 422 时，去掉可选字段只发 `model`、`messages`、`stream` 重试一次；成功后本页后续请求直接用基础参数。原来的三个模型不做这种重试。
- 来源标记：DeepSeek / Kimi 参数的为 `deepseek-browser` / `kimi-browser`，其余为 `custom-browser`，界面都显示“大师 · AI 导师”。

## 供应商列表怎么定的

2026-12-11 在用户电脑的内置浏览器里，从公网页面 `https://ai-science-studio.onrender.com` 对各平台 `/chat/completions` 发带假密钥的请求：能读到 401 / 400 回应的说明允许网页跨域调用，列入；请求直接失败（TypeError）而同一地址用 no-cors 能连通的，说明平台不放行网页调用，不列入。

| 结果 | 平台 |
|---|---|
| 放行，已列入 | DeepSeek、Kimi、通义千问（DashScope 兼容模式）、硅基流动、百度千帆、MiniMax、阶跃星辰、OpenRouter、Google Gemini、xAI、Mistral、Groq |
| 不放行，未列入 | 智谱 BigModel、火山方舟、腾讯混元、OpenAI 官方接口 |
| 未列入 | 零一万物（当天返回 410 服务不可用） |

平台政策可能变化。要增删平台，先用同样的方法从公网页面复测，再改 `web/ai-tutor.js` 的 `MODEL_PROVIDERS` 和 `server/test/web-custom-models.test.js`。

## 测试连接

1. `GET {baseUrl}/models`：401 / 403 报密钥无效；200 时把模型 ID 填进“模型名称”的候选列表；其他状态（不支持列表）忽略。
2. 填了模型名称时再发一条很短的请求，要求只返回 `{"ok":true}`：通过、没按要求返回 JSON（提醒导师回答可能常被拦截）、推理模型在测试长度内没给结果、404（模型名称或地址不对，并对照模型列表）、402 余额不足、429 受限分别提示，附上平台自己的错误说明（截断到 160 字）。请求失败时提示可能是跨域限制或地址、网络问题。

## 测试

- 单元测试 `server/test/web-custom-models.test.js`：地址规范化、存储校验、迁移、请求参数、兼容重试、测试连接的各种结果。
- 浏览器回归 `server/scripts/verify-custom-models-browser.js`：添加、测试、保存、问答直连、编辑、删除、迁移、跨域失败提示、手机端。截图默认写到 `outputs/custom-models/`（不入库）。
