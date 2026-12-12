# 32组逐项归因

对照运行：候选007464a（42组）；干净主线f6265e2（41组）。原32组均失败，0个仅候选失败。下表不是“全是测试过时”：真实基线缺口、产品约定变化和夹具竞态分别说明；本轮限定修复焦耳新闭环的3项，不扩大为主线重写。

每行完整命令、退出码、首个错误/locator/行号、已报告计数在 [矩阵](regression-matrix.json) 相同id；后续实际/预期、展开/返回操作和再次停止位置在 [诊断](continuation-frontiers.json)。原fail-fast停止之后的动态断言总数无法静态准确计数，全部未到达均不算通过；聚合脚本按已报告failed cases/counters列明。诊断会捕获失败继续，因此诊断stdout的PASS不能用作验收。

| 组 | 归类 | 源码/实际路径解释 | 复核及未完成边界 |
|---|---|---|---|
| acceptance-fixes | 旧文案/折叠控件与异步复制夹具 | 反向加酸模型正确，旧断言要求已移除的“目标累计加酸20mL”字样；手机第二参数折叠，innerText不含隐藏标签。继续诊断又遇复制尚未完成即读URL。 | 当前可见控件专项独立核对 pH=12.301029995674838、等量pH=7及重置；分享等待实际剪贴板。原聚合14项PASS后仍失败，复制异常之后不计通过。 |
| ai-quality | 基线真实意图/待答取消缺口 | “请完整解答…”未被 continuesTopic 识为原题追问，followHost=false成为独立话题；实验变化不取消它，两个迟到模拟答仍显示。共享 ai-tutor 在旧交付与主线相同。 | 继续记录所有实际/预期和完成状态；本轮只修受检焦耳追问，不宣称通用意图已修。 |
| animation | 全局RAF计数约定与两调度器 | 原252行 maxPending 预期1、实际2；调用栈含 mobile-shell.runFrameTasks 的临时量测及 app/science-motion 帧，两个源文件与主线一致。 | 原断言保留失败，不能由同签名推出根因全部解决或性能无问题。独立种群D/S后台0RAF通过不代替全局上限断言。 |
| chemistry | 当前参数/手动步骤与旧夹具不符 | 先在caco3-390因隐藏折叠range的geometry失败；可见展开后，NaCl手动四步隐藏旧timeline，旧填充动作停止。 | 39项已报检查与后续停点分别保留；旧兼容专项通过实际可见控件、重置、分享，不代替后续未到达科学断言。 |
| chemistry-equilibria | 静态平衡比较与旧时间轴夹具 | 初段HCl检查11项后，KNO3已用 experiment-static-playback 的平衡状态比较，#timeline隐藏，旧脚本fill超时。 | 模型未改；后续结晶全部断言未到达不算通过。兼容专项覆盖当前状态和独立分享。 |
| custom-models | 基线实际延迟焦点竞态 | openCustomModelDialog 约40ms后聚焦key；若立即开供应商菜单，预定focus让trigger失焦并关闭选项。menu-select blur逻辑与主线相同。 | 严格变体只等 actualElement==customModelKey 后开菜单，原全部断言在两源码exit0。原29项后click超时仍记失败；未改模型配置来迎合测试。 |
| experiment-layout | 旧整体顺序断言 | 原断言要求scene后放parameters；当前桌面为parameters→统一步骤→scene，手机折叠第二参数。原UI顺序即与主线冲突。 | 继续诊断记录58处顺序/几何失败；不重新排列正式UI。原19项PASS和后续失败均保留。 |
| formula | 基线真实格式器缺口＋旧手机入口 | keepClosingPunctuation 生成 NOBR，但 safeFragment 白名单漏NOBR，ScienceFormula.html二次处理自身片段会转义出标签文字；DOM enhance自身幂等。旧脚本后段还点击隐藏学科tab。 | 独立最小复现记录于兼容报告 observations，未生成不安全DOM；并非将其泛称脚本过时。原隐藏tab之后不计通过，格式器未在本任务扩大修复。 |
| genetics-context | 手机入口变更 | 生成后的手机实验页隐藏顶层 #aiTutorEntryButton；正常入口为实验页的AI导师控件，旧脚本仍直接点隐藏顶层按钮。 | 原2项后停止，其后上下文断言未到达。当前102兼容验证图/重置/分享，不能替代所有旧遗传导师断言。 |
| genetics-semantics | 手机编辑入口与复制等待 | 第一次生成后旧脚本继续填已隐藏#questionInput。诊断通过正常返回改题进入后，后段还可能在复制完成前读取URL。 | 原7项之后停止；继续诊断另列，当前102严格等待实际剪贴板，不把探索继续执行记成原组通过。 |
| instant | 旧上下文归属断言＋手机入口 | 新斜面绘图已经是独立题，导师给它的题面和空parameters；旧断言还期待原刹车题及{initialSpeed:20,deceleration:5}。手机后段仍填隐藏输入框。 | 前12项和继续诊断实际/预期保留；不恢复旧题答案串入新图的行为来让测试通过。 |
| instant-routing | 旧映射回退预期 | 现有本地绘图/导师路径可直接处理，旧fixture硬要求经过AI mapping路由和对应次数；继续诊断两源码均有12条请求/映射预期不符。 | 不为过测恢复自动AI。普通概念的模拟回退独立验证；原后续动态分支按实际记录，不推成真实AI可用。 |
| leaf-disks | 基线可读性门槛＋手动步骤约定 | step2桌面场景caption/font与旧>=13px、所有button>=44px聚合要求不符，之后手动步骤隐藏旧play/reset。场景与样式与主线同源。 | 8项后首个真实几何失败仍保留；不能一概称旧断言无效，也未擅自接管生物视觉修改。后续旧播放器动作停止点另列。 |
| math-experiments | 旧播放/场景/参数顺序 | 勾股模板原脚本要求play→scene→parameters；当前共用外壳将参数前置。继续诊断的几何证明检查与顺序检查分开。 | 原5项后失败，不能因数学单测通过抹去界面失败；102当前可见入口补充原图/参数/恢复。 |
| mendel | 布局和参数类型更新 | 原要求scene包住内容并位于parameters前；当前参数前置且使用数值输入，旧range隐藏。 | 原1项后失败；当前102专项实际可见加号使样本400→401，重置及语义分享通过，不替代原全部科学检查。 |
| microscope | 可见number替代隐藏range | 当前参数数值控件可操作，旧script直接fill隐藏range。无本轮显微镜代码差异。 | 原4项后超时；补充可见加号、重置、分享通过，后续原具体显微镜科学断言仍未到达。 |
| photosynthesis | 基线可读性与第6步定位约定 | caption/触控聚合几何失败；原第6步要求开始帧未冲洗，当前统一手动seek用(index+.5)/count取代表帧，随后play/reset隐藏。 | 11项后原组失败；继续记录第6步真实差异，不称新回归或已通过，也不把教材预期当实测。 |
| photosynthesis-integration | 原播放器唯一性约定 | 原要求一个可见旧shared player；当前六步手动定位模式隐藏该播放控件。共享manual模式和生物文件与主线一致。 | 原3项后停止；后续播放器断言不计通过。 |
| photosynthesis-intent | 手机改题生命周期变化 | 原在实验页直接点隐藏数学tab；诊断点正常返回改题会进入waiting、hasGenerated=false，旧断言仍以原实验保持active为前提。 | 原34项后停止；所有诊断失败及后续停止另列，不能通过强行DOM显露冒称状态保持通过。 |
| photosynthesis-learning | 手动时间轴中点与开始点约定 | 旧预期(step-1)/6；当前共用定位(index+.5)/6。继续诊断两边12个时间点断言失败，后续旧timeline操作也不可见。 | 原学习断言未通过；没有以Node全过代替这些浏览器结果。 |
| photosynthesis-review | 基线真实缺题追问上下文缺口 | “请解释这道待确认题…”没有被识为host追问；请求originalQuestion变成这句指令，丢被拒题和缺项。记录未证明旧答案被发出。 | 原340项后失败。本轮新焦耳缺时间题同类缺口已复现并限定修复；光合作用通用问题仍保留，不假称全局已修。 |
| photosynthesis-routing | 手机学科/改题入口变化 | 实验页物理tab隐藏，原直接click超时；诊断正常返回改题后旧active断言与当前waiting生命周期不一致。 | 原12项后停止。631路由归属检查仅#37差异；不将动作适配的诊断当原路由验收全过。 |
| photosynthesis-separators | 手机连续输入入口变化 | 生成后#questionInput在正常手机全页实验模式隐藏。诊断用真实返回改题后能继续有限分隔符检查，没有再观测到失败断言。 | 原脚本仍超时失败；改入口后的诊断不是原组通过，未恢复自动发送固定流程缺题给AI。 |
| population | D/S可见参数类型不一致 | 旧脚本始终填第二range，当前D模式时间是number，S有其实际range；原隐藏控件处停止。 | 原5项后停止；102当前入口确认参数/重置/分享。后台生命周期另用严格变体核实。 |
| population-background | 旧夹具填隐藏D模式range | 原未进入真正后台检查就停在第二range。逐模式选择当前可见number并Tab提交或原range，其余断言完全未改。 | 严格变体两源码都真实切标签，D/S暂停后pendingRAF=0且状态保持。旧历史“1”不能说是本轮修好；原未到达的断言由变体补证，仍不将原失败改绿。 |
| share | 过时scrollY等待 | 原301行要求hasGenerated、p1=25且scrollY>0；当前手机全页实验保持scrollY=0，p1=25有效，因滚动条件超时。 | 严格变体仅把该wait换为当前phone-back与experiment-card实际可见，保留原断言；两源码剩余分享、刷新、真实BFCache、拒绝路径全部通过。原13项后失败仍保留。 |
| tutor | 基线真实展示缺口＋旧配置预期 | 构造的本地mock summary包含context.mode/parameters/deterministicResult，页面照显，旧249行拒绝内部字样失败。另有旧max/enabled预期与现有high/disabled不符。 | 仅证明模拟响应的展示缺口，不声称真实AI泄露。继续诊断约21场景36条失败逐条保留；不改后端配置迎合旧预期。 |
| tutor-diagram | 推荐数量/DOM结构约定变化 | 原要求3条方向，当前normalizer/schema限制0–2故为2；旧.ai-teaching-figure svg选择器不匹配当前.ai-figure/.ai-figure-svg，legacy plot桥仍存在。 | 原21项后聚合失败，继续诊断4条失败保留；不能由旧selector=0推断没有图。 |
| ui-interactions | 多处旧UI约定及隐藏入口 | 旧三tick/播放器/菜单/模型弹窗publicAiPersonal入口已变；原最终在手机隐藏announcementsButton处超时，继续诊断保留所有较早聚合失败。 | 原76项PASS不是整组通过；停止后公告及其他未到达断言不计通过。 |
| unit-circle | 旧外壳顺序/折叠控件约定 | 要求旧play→scene→parameters；当前参数前置，手机折叠。继续诊断两边16条顺序/几何失败。 | 原10项后失败，单位圆科学模型未改；当前专项只补见控件和状态，不替代全部原数学交互验收。 |
| week1 | 旧range和预设入口 | 手机原#speedRange被折叠；诊断正常返回改题后，原#menuPresetToggle也不是当前手机实验库入口。 | 原隐藏range后未到达的题例保留，102专项按当前正常入口补证，不绕过不可见控件计绿。 |
| week2 | 摩擦双学段参数控件类型变化 | 当前choice/number与旧#accelRange等range假设不一致，原在摩擦双学段fill隐藏range超时。 | 原报告33检查、32通过1失败；聚合已继续其他场景。失败场景后未到达部分不计通过；旧摩擦模型无本轮改动。 |

## 归因依据

1. [source-attribution.json](source-attribution.json)给出相关共享文件在旧交付C179和F626的相同Git blob、41个原脚本最终候选与主线相同blob。app内新增焦耳分支不重写旧参数控件、手动seek或手机壳；已有模型、主题和公式源文件保持原文。
2. [positive-runs.json](positive-runs.json)的旧模板102场景按当前可见正常入口真实生成、改变控件、重置、等待剪贴板并独立打开分享，两边结果一致；语义比较不强加焦耳“原题/重置”规则到所有历史实验。它是补充证据，不代替原未到达断言。
3. [strict-fixture-variants.json](strict-fixture-variants.json)记录三对原/派生/断言行哈希。只变更明确失配的交互或一个等待条件，所有assert行相同；原脚本失败保留。种群与分享的真实BFCache/后台断言未被mock。
4. 路由631条含localOnly仅电炉#37从非本地改本地，其余相同。不是只看相同失败签名便推断没有新增问题。

## 本次焦耳3项实际接入缺口

| 缺口 | 修复前实际 | 修复后正常按钮证据 |
|---|---|---|
| 当前图追问 | 原题丢失，比较量未进入当次上下文/回答快照 | 保留原题；2A/5Ω/60s为1200J，问法变体仍读当前保持量；明确新题/脱离实验对话不串入 |
| 待答时改参 | 2A旧1200J延迟答复在改1A后仍插入 | 改参数取消旧待答，下一问为300J；只切步骤不取消有效请求，无额外动画循环 |
| 拒绝新题后主动问缺口 | 请求只有“解释这道待确认题”指令，丢缺时间题 | 保留缺时间的新题及具体本地缺项，图/原参数仍在，不带旧题答案；题目拒绝本身0自动AI，只有主动导师按钮请求本机mock |

16条=8类×1366/390，Edge和Chromium分别全过；请求体、取消、当前/原题快照和API边界逐例保留在正向报告。未修改真实AI、模型配置或泛化整个continuesTopic。最终仍需维护方综合验收。
