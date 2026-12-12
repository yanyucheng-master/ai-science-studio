# 首版预览的实际验证与可阅证据

2026-12-11，关联[Issue #17](https://github.com/yanyucheng-master/ai-science-studio/issues/17)。本次交的是教材与交互预览，**正式生成入口、菜单、收藏分享和导师尚未接入，不能算产品验收完成**。

## 实际执行版本

- 开工/再次fetch确认的master：`148a92c6cca6ebcd56748a60a16aeaa3f811d617`。
- 实际执行的源码提交：`1c79c37c016ec367a96dd3d87c69daf6a39d9d76`，树`74a9300620cf5df71a0c176abe455bd73c45b2b2`。交付随后只追加本证据、索引和公告文字，未更改预览或检查程序；最终PR head另在送审评论列出。
- 独立分支`codex/joule-heating-v1`，不依赖PR #16。相对master，正式`web/`、`server/`、`android-public/`仅公告有变化；未修改题库或方案基线。
- Windows 11，Node24.22.1，Python3.12.14；独立临时浏览器配置、本地静态服务器。外站请求阻断，API和非GET请求为0，不读取真实密钥或个人浏览器数据。

## 命令、退出码与计数

| 实际命令与工作目录 | 退出码 | 结果 |
|---|---|---|
| `node --test`，`server/` | 0 | 1358/1358；失败、跳过、取消、待办均0 |
| `node --test docs/joule-heating-v1/checks/model.test.cjs`，根目录 | 0 | 12/12 |
| `python -X utf8 docs/joule-heating-v1/checks/hand-calculation.py`，根目录 | 0 | 13/13；有理数手算，不导入JS模型 |
| `node docs/joule-heating-v1/checks/verify-preview.cjs`，Edge158.0.4370.61 | 0 | 142/142；未到达0、页面异常0、API/非GET0 |
| 同一预览检查，Chromium151.0.7922.34 | 0 | 142/142；未到达0、页面异常0、API/非GET0 |
| `node scripts/snapshot-local-plans.js --out <本地快照>`，`server/` | **1** | 完成631项，630匹配、1处既有不匹配，未到达0；不是通过 |

环境没有npm CLI，最后一项直接运行`package.json`的`check:plans`原脚本，包含其内置重试，未用`--write`、未更新预期或弱化断言。[方案对照](plans-comparison.json)包含本次执行与同日干净master148a92的实际运行记录。两份完整输出相等；#267「解方程组0.5x+y=2，x−y=1」仅文本哈希不同于仓库存储值，方案哈希相同，仍不据此认定根因。保留退出码1。

可核对[全量Node摘要](node-results.json)、[模型/手算摘要](arithmetic-results.json)、[独立手算逐例](hand-calculations.json)、[Edge逐项](edge-preview.json)、[Chromium逐项](chromium-preview.json)及[源码和PNG哈希](manifest.json)。原始控制台日志、其余截图和整本教材只留本地。

## 正常预览控件覆盖

不是内部调用代替点击：检查通过预览的真实按钮、输入框和移动端tap操作。

- 1366×1000、820×1180、390×844、360×844、844×390；页面无横向溢出，装置文字边界在SVG内。手机/横屏模拟触控，桌面鼠标。
- 未预选预测；观察后核对理由，修改预测立即撤下旧判定；重置恢复初始开关、预测和步骤。直接选择四步。
- 同I、t时5Ω/10Ω给定计算200/400J；同R、t时左2A/右1A给定计算200/50J，外置5Ω不在右容器内。不从液面高度差反推焦耳，也不把两组定性比较当成I²的证明。
- 2A/5Ω/60s=1200J；数值框未失焦直接单次应用1A=300J，120s=2400J；重置1200J。固定I下5→10Ω为200→400J；明确切到10V后为200→100J。
- 原电炉题文字逐字保留；10min明确换600s，电流5A、热量660000J。R=0及时间空白拒绝，旧合法图和结果保留，不补演示值。

这里的“正常按钮”特指独立预览。主应用的「生成实验」、旧欧姆定律/小灯泡、收藏/分享/导师/BFCache和自由题严格解析仍未实施及未执行，不混称已通过。相应计划见[后续范围和逐文件计划](../cases-and-plan.md)。

## 精选页面图

同一实际执行SHA的Edge截图；820、360和横屏已检查，精选保留桌面/390。PNG尺寸、哈希和来源见manifest。

| 场景 | 桌面 | 390px |
|---|---|---|
| 同电流同时间，改变电阻 | [查看](resistance-1366.png) | [查看](resistance-390.png) |
| 同电阻同时间，改变电流 | [查看](current-1366.png) | [查看](current-390.png) |
| 电炉原题的分钟换秒与答案 | [查看](stove-1366.png) | [查看](stove-390.png) |

![同电阻同时间的390px预览](current-390.png)

## 教材和未执行边界

已核对人教版《义务教育教科书 物理 九年级 全一册》2024审核体系正文p120–124，精确印次/版次仍无可核对版权值；[来源、实际定位和实现简化](../textbook-map.md)逐项说明，不编造出版年份。教材整页不提交。

GitHub Actions/check-runs/status须按推送后实际记录报告，本地通过不能替代CI/安全扫描。Firefox、Safari、真机、真实AI、部署和产品完整浏览器回归均未执行；本预览无动画时间推进，观察按钮展示给定时间后的教学状态，不声称真实发热或冷却过程。保持Draft，由维护方审查接纳和发布。
