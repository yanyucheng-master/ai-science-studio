# 完整适用浏览器集合

候选应用b1bedbc；干净主线f6265e2。全部为Edge158独立配置与本地模拟，无live脚本。每组实际起止时间、失败前通过项、首个错误和未到达说明见[逐组数据](regression-matrix.json)。退出码1均为未通过；相同失败不能证明根因或覆盖未到达项目。

| 组 / 实际命令 | 候选退出码 | 基线退出码 | 对照 |
|---|---:|---:|---|
| `node scripts/verify-acceptance-fixes-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-ai-quality-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-animation-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-announcements-browser.js` | 0 | 0 | 两边通过 |
| `node scripts/verify-chemistry-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-chemistry-equilibria-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-custom-models-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-experiment-layout-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-formula-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-genetics-browser.js` | 0 | 0 | 两边通过 |
| `node scripts/verify-genetics-context-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-genetics-semantics-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-incline-diagram-browser.js --competition` | 0 | 0 | 两边通过 |
| `node scripts/verify-incline-diagram-browser.js --data` | 0 | 0 | 两边通过 |
| `node scripts/verify-incline-diagram-browser.js --guard-only` | 0 | 0 | 两边通过 |
| `node scripts/verify-incline-diagram-browser.js --render` | 0 | 0 | 两边通过 |
| `node scripts/verify-incline-diagram-browser.js` | 0 | 0 | 两边通过 |
| `node scripts/verify-instant-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-instant-routing-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-leaf-disks-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-math-experiments-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-mendel-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-microscope-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-integration-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-routing-browser.js --intent` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-learning-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-review-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-routing-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-photosynthesis-separators-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-population-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-population-background-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-question-bank-browser.js` | 0 | 0 | 两边通过 |
| `node scripts/verify-share-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-tutor-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-tutor-diagram-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-tutor-presentation-browser.js` | 0 | 0 | 两边通过 |
| `node scripts/verify-ui-interactions-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-unit-circle-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-week1-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
| `node scripts/verify-week2-browser.js` | 1 | 1 | 两边失败，同签名（不推定根因） |
