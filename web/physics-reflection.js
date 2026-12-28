/* 探究光的反射定律（2026-12-21）。教材依据：人教版八年级上册第四章第2节（93–95 页）。
   器材按教材：平面镜平放，纸板 ENF 竖直立在镜面上，ON 垂直于镜面，NOF 可以向后折。 */
(() => {
  "use strict";
  const kit = window.MasterLabTemplateKit;
  if (!kit) return;
  const { fmt, fmtInput, miss, fact, tokensOf, leadOf, n2, diagram, caption, shell } = kit.helpers;
  const NEED = "反射定律实验需要入射角，例如：一束光射到平面镜上，入射角为 40°，求反射角。";
  const BOARDS = Object.freeze(["同一平面", "右半向后折"]);
  const folded = index => Math.round(Number(index)) === 2;

  function reflectionDiagram(model) {
    const [i, , r] = model.metrics;
    const O = { x: 320, y: 330 };
    const at = (deg, radius, side) => ({ x: n2(O.x + side * radius * Math.sin((deg * Math.PI) / 180)), y: n2(O.y - radius * Math.cos((deg * Math.PI) / 180)) });
    const start = at(i, 236, -1);
    const middle = at(i, 122, -1);
    const out = at(r, 236, 1);
    const outMiddle = at(r, 130, 1);
    const ticks = Array.from({ length: 17 }, (_, index) => index * 10 - 80).filter(deg => !model.folded || deg <= 0).map(deg => {
      const a = at(Math.abs(deg), 168, Math.sign(deg) || 1); const b = at(Math.abs(deg), deg % 30 ? 175 : 180, Math.sign(deg) || 1);
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#8ea2bb" stroke-width="1.3"/>`;
    }).join("");
    const arc = (deg, radius, side) => { const p = at(deg, radius, side); return `<path d="M${O.x} ${O.y - radius}A${radius} ${radius} 0 0 ${side > 0 ? 1 : 0} ${p.x} ${p.y}" fill="none" stroke="#445a78" stroke-width="1.8"/>`; };
    // 角很小时把文字移到光线外侧，避免压在法线和光线之间
    const label = (deg, side, text) => { const inside = deg >= 50; const p = at(inside ? deg / 2 : deg + 25, inside ? 96 : 100, side); return `<text class="dg-label" x="${p.x}" y="${p.y}" text-anchor="middle">${text}</text>`; };
    const back = model.folded
      ? `<path d="M320 74V330L452 304V112Z" fill="#dfe6ef" stroke="#8ea2bb" stroke-width="1.6"/><text class="dg-small" x="434" y="136" text-anchor="middle">F</text>`
      : `<path d="M320 74H556V330H320Z" fill="#fbfcfe" stroke="#8ea2bb" stroke-width="1.6"/><text class="dg-small" x="538" y="100" text-anchor="middle">F</text>`;
    return diagram("dg-reflection", model.folded
      ? `入射角 ${fmt(i)} 度，右半纸板向后折，纸板上看不到反射光` : `入射角 ${fmt(i)} 度，反射角 ${fmt(r)} 度，反射光线、入射光线分居法线两侧`, `
      ${caption(model.folded ? "右半纸板折向后面：纸板上看不到反射光" : "反射角等于入射角，两条光线分居法线两侧", 340, 34)}
      <path d="M84 74H320V330H84Z" fill="#fbfcfe" stroke="#8ea2bb" stroke-width="1.6"/><text class="dg-small" x="102" y="100" text-anchor="middle">E</text>
      ${back}${ticks}
      <path d="M64 332H576" stroke="#3f86c9" stroke-width="4"/><path d="M64 334H576V346H64Z" fill="url(#dgHatch)"/>
      <text class="dg-small" x="70" y="370">平面镜</text>
      <line x1="${O.x}" y1="${O.y}" x2="${O.x}" y2="62" stroke="#445a78" stroke-width="1.6" stroke-dasharray="9 6"/>
      <text class="dg-small" x="${O.x + 9}" y="70">N</text><text class="dg-small" x="${O.x}" y="370" text-anchor="middle">O</text>
      <path d="M${start.x} ${start.y}L${middle.x} ${middle.y}" stroke="#d9412f" stroke-width="3" marker-end="url(#dgArrowRed)"/><path d="M${middle.x} ${middle.y}L${O.x} ${O.y}" stroke="#d9412f" stroke-width="3"/>
      ${arc(i, 60, -1)}${label(i, -1, `i = ${fmt(i)}°`)}
      ${model.folded ? "" : `<path d="M${O.x} ${O.y}L${outMiddle.x} ${outMiddle.y}" stroke="#2563c9" stroke-width="3" marker-end="url(#dgArrowBlue)"/><path d="M${outMiddle.x} ${outMiddle.y}L${out.x} ${out.y}" stroke="#2563c9" stroke-width="3"/>${arc(r, 60, 1)}${label(r, 1, `r = ${fmt(r)}°`)}`}
      <g class="dg-table" transform="translate(590 104)"><rect width="160" height="134" rx="10"/><text x="12" y="30">入射角 ${fmt(i)}°</text><text class="dg-value-text" x="12" y="60">反射角 ${fmt(r)}°</text>
        <text x="12" y="90">${model.folded ? "反射光不在" : "r = i"}</text><text x="12" y="118">${model.folded ? "右半纸板上" : `夹角 ${fmt(i + r)}°`}</text></g>
      <text class="dg-note" x="750" y="392" text-anchor="end">做实验时注意：避免激光射入眼睛</text>`, 760, 402);
  }

  const lightReflection = {
    id: "lightReflection",
    subject: "物理",
    level: "junior",
    menuTitle: "反射角的计算",
    menuMeta: "反射角等于入射角 · 三线共面",
    stage: "初中核心",
    block: "光学",
    title: "光的反射：入射角与反射角",
    textbook: [{ book: "人教版 物理 八年级上册", edition: "2024 年审核通过", chapter: "第四章 光现象", section: "第2节 光的反射", pages: [93, 94, 95] }],
    defaults: [40, 1],
    keywords: /反射|入射角/,
    params: [
      { label: "入射角 i", desc: "改变光束射向镜面的角度", unit: "°", min: 10, max: 80, step: 5, value: 40 },
      { label: "纸板", desc: "把右半纸板 NOF 向后折，看还能不能看到反射光", unit: "", min: 1, max: 2, step: 1, value: 1, valueText: value => BOARDS[folded(value) ? 1 : 0], control: "select", options: BOARDS.map((label, index) => ({ value: index + 1, label })) }
    ],
    strict: {
      intent: {
        require: [/反射/],
        forbid: [/折射|透镜|玻璃(?!镜|板)|射向空气|射入空气|漫反射|镜面反射|水面|水中|玻璃砖|转过|转动|旋转|增大|减小|变大|变小|增加|减少|变为|两块|两个平面镜|潜望镜|作图|画出|完成光路|如图|表中|声|电磁|反射率|反射弧|反射活动|神经|条件反射|速度|时间|距离|竖直向|水平方向|太阳/]
      },
      sameConditions: true,
      preciseParams: true,
      caps: [[5, 85], [1, 2]],
      fixedDefaults: { from: "incidence" },
      values(source, tokens) {
        const board = /折/.test(source) ? 2 : 1;
        if (!tokens.length) return board === 2 ? { ok: true, p1: 40, p2: board, fixed: { from: "incidence" } } : miss(NEED); // 不给角度的“探究……”由 physics-inquiry-labs.js 动手做，这里只接折纸板的提问
        const angles = tokensOf(tokens, "angle");
        if (angles.length !== 1) return miss(NEED);
        const clause = leadOf(source, angles[0], 24).split(/[，,。；;：:]/).pop();
        if (/反射光线?与入射|入射光线?与反射|反射角|两条光线/.test(clause)) return miss("题目给的是反射角或两条光线的夹角，当前实验从入射角开始演示。");
        if (/镜面/.test(clause) && /夹角|成|角/.test(clause)) return { ok: true, p1: 90 - angles[0].value, p2: board, fixed: { from: "mirror" } };
        if (/入射角/.test(clause)) return { ok: true, p1: angles[0].value, p2: board, fixed: { from: "incidence" } };
        return miss(NEED);
      },
      used: (i, board, fixed) => [{ cls: "angle", value: fixed.from === "mirror" ? 90 - i : i }],
      asks: source => ({
        supported: /反射角|反射光|夹角|关系|规律|定律|入射角/,
        unsupported: /镜面[^。；]*(?:夹角|成)/.test(source) ? /偏折|像/ : /入射角(?:是|为)?多|偏折|像/
      })
    },
    failMessage: NEED,
    question: (i, board, fixed = {}) => `探究光的反射定律：一束光贴着纸板射到平面镜上，${fixed.from === "mirror" ? `入射光线与镜面的夹角为 ${fmtInput(90 - i)}°` : `入射角为 ${fmtInput(i)}°`}${folded(board) ? "，把右半纸板向后折" : ""}，求反射角。`,
    given: (i, board, fixed = {}) => `${fixed.from === "mirror" ? `入射光线与镜面夹角 ${fmtInput(90 - i)}°，入射角 i = 90° − ${fmtInput(90 - i)}° = ${fmtInput(i)}°` : `入射角 i = ${fmtInput(i)}°`}；纸板：${BOARDS[folded(board) ? 1 : 0]}`,
    model: (i, board, fixed = {}) => {
      const fold = folded(board);
      return {
        folded: fold,
        visual: "visual-reflection",
        metrics: [i, BOARDS[fold ? 1 : 0], i],
        metricUnit: "°",
        facts: [fact("反射角 r", `${fmt(i, 2)}°`), fact("两条光线的夹角", `${fmt(2 * i, 2)}°`), fact("纸板上的反射光", fold ? "看不到" : "能看到")],
        conclusion: `入射角为 ${fmt(i, 2)}° 时，反射角也是 ${fmt(i, 2)}°，反射光线、入射光线分别位于法线两侧。${fold ? "把右半纸板折向后面，纸板上看不到反射光：反射光线、入射光线和法线在同一平面内。" : "改变入射角，反射角总等于入射角。"}`,
        formula: "r = i",
        formulaDetail: `${fixed.from === "mirror" ? `i = 90° − ${fmtInput(90 - i)}° = ${fmtInput(i)}°；` : ""}r = i = ${fmtInput(i)}°`,
        readout: `r = ${fmt(i, 2)}°`,
        badge: "反射角等于入射角"
      };
    },
    visual: model => shell(model, reflectionDiagram(model)),
    recognition: model => `光的反射定律｜${model.formulaDetail}`,
    copy: model => ({
      steps: [
        ["安装器材", "平面镜平放，纸板竖直立在镜面上", "纸板上的 ON 垂直于镜面，就是法线。"],
        ["测量角度", model.formulaDetail, "用量角器量出 ON 两侧的 ∠i 和 ∠r，换几个角度多做几次。"],
        ["折转纸板", "把右半纸板向后折", "纸板上看不到反射光，说明三条线在同一平面内。"],
        ["得出结论", "三线共面，两线分居，反射角等于入射角", "反射角和入射角都是光线与法线的夹角，不是与镜面的夹角。"]
      ],
      mentor: "为什么要改变入射角<strong>多测几次</strong>？",
      hint: "小提示：先认清<strong>法线</strong>，入射角和反射角都从法线量起。",
      challenge: "试试看：把<strong>纸板</strong>改成“右半向后折”，看反射光还在不在纸板上。"
    })
  };

  kit.register({ lightReflection });
})();
