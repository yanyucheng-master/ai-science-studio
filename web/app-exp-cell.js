/* 大师实验室 · 生物专用实验：细胞结构（2026-12-13 从 app.js 拆出，代码逐字未改）。
   细胞视图与剖面的本机设置、各学段的细胞结构文字、平面细胞模型的布局与绘制、3D 模型的切换与旋转、
   细胞器选择与悬停标注、实验内容生成，以及题目解析。动画状态 cellSweepDirection 和控件事件绑定仍在 app.js。
   普通脚本，在 index.html 里紧挨着先于 app.js 加载；拆分规则见 docs/app-split.md。 */

const CELL_VIEW_STORAGE_KEY = "masterLab.cellView.v1";
const CELL_CUTAWAY_STORAGE_KEY = "masterLab.cellCutaway.v1";
const CELL_3D_DEFAULT_VIEW = window.MasterLabCell3D?.defaultView || { yaw: -30, pitch: 10, zoom: 1 };
const cell3d = { viewer: null, loading: null, failed: false, modelKey: "" };

function loadCellView() {
  try { return localStorage.getItem(CELL_VIEW_STORAGE_KEY) === "2d" ? "2d" : "3d"; }
  catch { return "3d"; }
}

// 立体模型的剖切方式：half = 剖去上半（默认），quarter = 剖去前上方四分之一。
const normalizeCellCutaway = value => (value === "quarter" ? "quarter" : "half");
function loadCellCutaway() {
  try { return normalizeCellCutaway(localStorage.getItem(CELL_CUTAWAY_STORAGE_KEY)); }
  catch { return "half"; }
}

// Cell structures follow 人教版 textbooks: 七年级上册（光学显微镜下的基本结构）and
// 必修1《分子与细胞》第3章（电子显微镜下的亚显微结构）. Wording stays close to the textbooks.
const CELL_LEVEL_LABELS = {
  junior: "初中 · 显微结构",
  senior: "高中 · 亚显微结构"
};

const CELL_LEVEL_SOURCES = {
  junior: "人教版七年级上册",
  senior: "人教版必修1《分子与细胞》"
};

const CELL_STRUCTURE_TEXT = {
  cellWall: {
    name: "细胞壁",
    junior: {
      type: "植物细胞特有结构",
      function: "保护和支持细胞",
      memory: "植物细胞有细胞壁，动物细胞没有细胞壁"
    },
    senior: {
      type: "细胞最外层 · 全透性",
      function: "主要由纤维素和果胶构成，对细胞起支持与保护作用",
      memory: "细胞壁不是细胞的边界；细胞的边界是细胞膜"
    }
  },
  cellMembrane: {
    name: "细胞膜",
    junior: {
      type: "细胞的边界",
      function: "控制物质的进出，使细胞拥有比较稳定的内部环境",
      memory: {
        plant: "细胞膜很薄，紧贴细胞壁内侧，在光学显微镜下不易看清",
        animal: "动物细胞没有细胞壁，细胞膜是最外层结构"
      }
    },
    senior: {
      type: "细胞的边界",
      function: "将细胞与外界环境分隔开；控制物质进出细胞；进行细胞间的信息交流",
      memory: "细胞膜主要由脂质和蛋白质组成"
    }
  },
  cytoplasm: {
    name: "细胞质",
    junior: {
      type: "细胞膜以内、细胞核以外的部分",
      function: "细胞质能够流动，加快细胞与外界环境的物质交换",
      memory: {
        plant: "液泡、叶绿体和线粒体等结构都位于细胞质中",
        animal: "线粒体等结构位于细胞质中"
      }
    },
    senior: {
      type: "细胞质基质 + 细胞器",
      function: "细胞质基质呈溶胶状，是多种化学反应进行的场所",
      memory: "各种细胞器分布在细胞质基质中"
    }
  },
  nucleus: {
    name: "细胞核",
    junior: {
      type: "细胞生命活动的控制中心",
      function: "细胞核内含有遗传物质，控制着生物的发育和遗传",
      memory: "遗传物质 DNA 主要存在于细胞核中"
    },
    senior: {
      type: "遗传信息库 · 双层核膜",
      function: "细胞核是遗传信息库，是细胞代谢和遗传的控制中心",
      memory: "核膜为双层膜，核孔实现核质间物质交换和信息交流；核仁与某种 RNA 的合成及核糖体的形成有关；染色质主要由 DNA 和蛋白质组成"
    }
  },
  vacuole: {
    name: "液泡",
    junior: {
      type: "植物细胞特有（与动物细胞相比）",
      function: "液泡内含细胞液，溶解着多种物质，如糖分和色素等",
      memory: "成熟植物细胞中常有一个很大的中央液泡"
    },
    senior: {
      type: "单层膜细胞器",
      function: "内有细胞液，含糖类、无机盐、色素和蛋白质等，可以调节植物细胞内的环境，充盈的液泡还可以使植物细胞保持坚挺",
      memory: "液泡由单层液泡膜包围，主要存在于植物细胞中"
    }
  },
  chloroplast: {
    name: "叶绿体",
    junior: {
      type: "能量转换器",
      function: "光合作用的场所，能将光能转变为化学能储存在有机物中",
      memory: "叶绿体只存在于植物体的绿色部分，如叶肉细胞"
    },
    senior: {
      type: "双层膜细胞器",
      function: "绿色植物能进行光合作用的细胞含有叶绿体，是光合作用的场所",
      memory: "“养料制造车间”和“能量转换站”；内有许多由类囊体堆叠而成的基粒"
    }
  },
  mitochondrion: {
    name: "线粒体",
    junior: {
      type: "能量转换器",
      function: "呼吸作用的场所，能将有机物中的化学能释放出来，供细胞利用",
      memory: "动物细胞和植物细胞都有线粒体"
    },
    senior: {
      type: "双层膜细胞器",
      function: "细胞进行有氧呼吸的主要场所",
      memory: "“动力车间”；内膜向内折叠形成嵴，增大膜面积"
    }
  },
  endoplasmicReticulum: {
    name: "内质网",
    senior: {
      type: "单层膜细胞器",
      function: "由膜连接而成的网状结构，是细胞内蛋白质等大分子物质的合成、加工场所和运输通道",
      memory: "粗面内质网上附着有核糖体；内质网膜与外层核膜相连"
    }
  },
  golgi: {
    name: "高尔基体",
    senior: {
      type: "单层膜细胞器",
      function: "对来自内质网的蛋白质进行加工、分类和包装的“车间”及“发送站”",
      memory: {
        plant: "在植物细胞中，高尔基体与细胞壁的形成有关",
        animal: "分泌蛋白经内质网加工后以囊泡运到高尔基体，再以囊泡运往细胞膜"
      }
    }
  },
  ribosome: {
    name: "核糖体",
    senior: {
      type: "无膜细胞器",
      function: "“生产蛋白质的机器”，是合成蛋白质的场所",
      memory: "有的附着在内质网上，有的游离分布在细胞质中；体积很小，图中已放大"
    }
  },
  lysosome: {
    name: "溶酶体",
    senior: {
      type: "单层膜细胞器",
      function: "“消化车间”，内含多种水解酶，能分解衰老、损伤的细胞器，吞噬并杀死侵入细胞的病毒或细菌",
      memory: "主要分布在动物细胞中"
    }
  },
  centrosome: {
    name: "中心体",
    senior: {
      type: "无膜细胞器",
      function: "由两个互相垂直排列的中心粒及周围物质组成，与细胞的有丝分裂有关",
      memory: "见于动物和某些低等植物细胞，高等植物细胞没有中心体"
    }
  }
};

const CELL_STRUCTURE_SETS = {
  plant: {
    junior: ["cellWall", "cellMembrane", "cytoplasm", "nucleus", "vacuole", "chloroplast", "mitochondrion"],
    senior: ["cellWall", "cellMembrane", "cytoplasm", "nucleus", "vacuole", "chloroplast", "mitochondrion", "endoplasmicReticulum", "golgi", "ribosome"]
  },
  animal: {
    junior: ["cellMembrane", "cytoplasm", "nucleus", "mitochondrion"],
    senior: ["cellMembrane", "cytoplasm", "nucleus", "mitochondrion", "endoplasmicReticulum", "golgi", "ribosome", "lysosome", "centrosome"]
  }
};

function normalizeCellLevel(level) {
  return level === "junior" ? "junior" : "senior";
}

function cellStructureEntry(id, type = "plant", level = "senior") {
  const source = CELL_STRUCTURE_TEXT[id];
  if (!source) return null;
  const detail = source[normalizeCellLevel(level)] || source.senior || source.junior;
  const pick = value => (value && typeof value === "object" ? value[type] || value.plant : value);
  return {
    id,
    name: source.name,
    type: pick(detail.type),
    function: pick(detail.function),
    memory: pick(detail.memory)
  };
}

function cellStructureList(type = "plant", level = "senior") {
  const set = CELL_STRUCTURE_SETS[type] || CELL_STRUCTURE_SETS.plant;
  return set[normalizeCellLevel(level)].map(id => cellStructureEntry(id, type, level));
}

const CELL_TYPE_LABELS = {
  plant: "植物细胞",
  animal: "动物细胞"
};

const CELL_ORGANELLE_MAP = new Map(
  Object.keys(CELL_STRUCTURE_TEXT).map(id => [id, cellStructureEntry(id, "plant", "senior")])
);

/* ---------- Cell model drawing (SVG, viewBox 500 × 300) ---------- */

const CELL_SHAPES = {
  plant: {
    wall: "M80 30 L418 26 Q444 28 446 56 L442 246 Q440 272 412 274 L88 272 Q60 270 58 244 L60 58 Q62 32 80 30 Z",
    membrane: "M86 39.5 L414 35.5 Q435.5 37.5 436.5 60 L432.5 242 Q430.5 263.5 408 264.5 L92 262.5 Q69.5 260.5 68.5 240 L70 62 Q71.5 41.5 86 39.5 Z",
    vacuole: "M190 70 C250 58 350 60 392 74 C412 84 412 140 408 186 C404 226 376 238 310 238 C250 240 196 238 176 214 C160 194 158 110 190 70 Z"
  },
  animal: {
    membrane: "M104 94 C116 50 196 38 262 42 C330 34 396 54 414 102 C434 150 424 216 370 242 C314 266 250 254 194 262 C132 270 86 240 80 188 C74 150 84 120 104 94 Z"
  }
};

const CELL_LAYOUTS = {
  plant: {
    nucleus: { cx: 112, cy: 150, r: 26 },
    chloroplasts: [[200, 51, -4], [318, 50, 3], [422, 116, 88], [322, 250, -2], [208, 251, 3], [100, 74, -32]],
    mitochondria: [[262, 51, 2], [421, 176, 90], [265, 251, 0]],
    erArcs: [{ r: 35, from: -160, to: -18 }, { r: 42, from: -150, to: -28 }],
    golgi: { cx: 116, cy: 216, rot: 0, scale: 0.9 },
    ribosomes: [[150, 44], [236, 45], [352, 46], [396, 44], [424, 84], [428, 146], [426, 222], [392, 254], [356, 256], [238, 257], [176, 256], [146, 246], [84, 190], [150, 186], [88, 108], [140, 76], [428, 238], [288, 46], [172, 62]],
    labels: {
      junior: [
        ["cellWall", 61, 64, "left", 48],
        ["chloroplast", 94, 70, "left", 84],
        ["nucleus", 98, 150, "left", 150],
        ["cellMembrane", 69.2, 222, "left", 214],
        ["cytoplasm", 142, 238, "left", 262],
        ["vacuole", 356, 150, "right", 132],
        ["mitochondrion", 421, 176, "right", 196]
      ],
      senior: [
        ["cellWall", 61, 60, "left", 38],
        ["chloroplast", 94, 70, "left", 72],
        ["endoplasmicReticulum", 96, 112, "left", 108],
        ["nucleus", 100, 150, "left", 148],
        ["golgi", 104, 216, "left", 190],
        ["cellMembrane", 69.2, 232, "left", 228],
        ["cytoplasm", 146, 236, "left", 264],
        ["ribosome", 424, 84, "right", 70],
        ["vacuole", 356, 150, "right", 132],
        ["mitochondrion", 421, 176, "right", 196]
      ]
    }
  },
  animal: {
    nucleus: { cx: 220, cy: 150, r: 38 },
    mitochondria: [[128, 116, 30], [376, 150, 80], [268, 234, -8], [132, 198, -40]],
    erArcs: [{ r: 48, from: 8, to: 112 }, { r: 56, from: 12, to: 104 }, { r: 64, from: 18, to: 96 }],
    smoothEr: "M300 204 C310 196 318 212 328 204 S344 196 350 208 M306 216 C316 210 326 224 336 218",
    golgi: { cx: 322, cy: 124, rot: 90, scale: 1 },
    lysosomes: [[340, 232, 6.5], [150, 232, 6], [360, 88, 5.5]],
    centrosome: { cx: 262, cy: 84 },
    ribosomes: [[160, 70], [206, 62], [300, 62], [330, 170], [398, 176], [300, 244], [232, 246], [180, 240], [110, 160], [150, 96], [392, 112], [404, 206], [240, 60], [338, 58], [112, 226], [300, 176], [180, 104], [372, 222]],
    labels: {
      junior: [
        ["mitochondrion", 122, 112, "left", 96],
        ["nucleus", 196, 150, "left", 150],
        ["cellMembrane", 80.5, 196, "left", 204],
        ["cytoplasm", 150, 236, "left", 262]
      ],
      senior: [
        ["mitochondrion", 122, 112, "left", 84],
        ["nucleus", 196, 150, "left", 126],
        ["cellMembrane", 80.5, 196, "left", 212],
        ["cytoplasm", 190, 250, "left", 266],
        ["centrosome", 262, 84, "right", 34],
        ["golgi", 322, 124, "right", 84],
        ["ribosome", 398, 176, "right", 138],
        ["endoplasmicReticulum", 262, 186, "right", 196],
        ["lysosome", 340, 232, "right", 250]
      ]
    }
  }
};

// Which depth layer each structure is drawn in (base → mid → top).
const CELL_STRUCTURE_LAYER = {
  cellWall: "base",
  cellMembrane: "base",
  cytoplasm: "base",
  vacuole: "mid",
  nucleus: "mid",
  endoplasmicReticulum: "mid",
  golgi: "mid",
  chloroplast: "top",
  mitochondrion: "top",
  ribosome: "top",
  lysosome: "top",
  centrosome: "top"
};

const cellNum = value => Number(value.toFixed(2));

function cellOrganelleGroup(id, inner, extra = "") {
  const name = CELL_STRUCTURE_TEXT[id]?.name || "细胞结构";
  return `<g class="cell-organelle cell-${id}" data-organelle="${id}" role="button" tabindex="0" aria-label="${name}"${extra}>${inner}</g>`;
}

function cellChloroplast(cx, cy, rot, level) {
  const body = level === "senior"
    ? `<ellipse class="chl-outer" rx="17" ry="8.2"/><ellipse class="chl-inner" rx="15.2" ry="6.6"/>
       <path class="chl-lamella" d="M-12 0H12M-8 -2.4L-3 1.6M3 -1.6L8 2.4"/>
       ${[-10, -3.5, 3.5, 10].map((x, index) => `<g transform="translate(${x} ${index % 2 ? 0.6 : -0.6})">${[-3.4, -1.7, 0, 1.7].map(y => `<rect class="chl-granum" x="-2.3" y="${y}" width="4.6" height="1" rx="0.45"/>`).join("")}</g>`).join("")}`
    : `<ellipse class="chl-outer junior" rx="17" ry="8.2"/>
       ${[[-10, -2], [-4, 2], [2, -2.4], [8, 1.6], [12, -1], [-13, 2.2]].map(([x, y]) => `<circle class="chl-grain" cx="${x}" cy="${y}" r="1.7"/>`).join("")}`;
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><ellipse class="cell-hit" rx="21" ry="12"/>${body}</g>`;
}

function cellMitochondrion(cx, cy, rot) {
  const cristae = [-7, -3.4, 0.2, 3.8, 7.2].map((x, index) => (
    index % 2 ? `<path class="mito-crista" d="M${x} 3.9V-0.6"/>` : `<path class="mito-crista" d="M${x} -3.9V0.6"/>`
  )).join("");
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})"><ellipse class="cell-hit" rx="15" ry="9"/>
    <ellipse class="mito-outer" rx="11.5" ry="5.6"/><ellipse class="mito-inner" rx="9.8" ry="4.1"/>${cristae}</g>`;
}

function cellNucleus({ cx, cy, r }, level) {
  if (level !== "senior") {
    return `<g transform="translate(${cx} ${cy})"><circle class="cell-hit" r="${r + 4}"/>
      <circle class="nuc-body junior" r="${r}"/>
      ${[[-9, -8], [8, -10], [-11, 7], [10, 9], [0, 12], [-2, -14], [13, -1]].map(([x, y]) => `<circle class="nuc-grain" cx="${cellNum(x * r / 26)}" cy="${cellNum(y * r / 26)}" r="1.3"/>`).join("")}
      <circle class="nuc-core junior" cx="${cellNum(r * 0.12)}" cy="${cellNum(-r * 0.08)}" r="${cellNum(r * 0.26)}"/></g>`;
  }
  const pores = [20, 70, 125, 170, 215, 262, 312, 345].map(angle => {
    const rad = (angle * Math.PI) / 180;
    const x = cellNum(Math.cos(rad) * (r - 1.2));
    const y = cellNum(Math.sin(rad) * (r - 1.2));
    return `<rect class="nuc-pore" x="-1.2" y="-2.6" width="2.4" height="5.2" transform="translate(${x} ${y}) rotate(${angle})"/>`;
  }).join("");
  const s = r / 26;
  const chromatin = [
    "M-14 -6 C-10 -12 -4 -8 -6 -2 S-12 4 -8 8",
    "M4 -14 C10 -12 12 -6 8 -4",
    "M10 6 C16 8 14 14 8 14 S2 12 4 16",
    "M-16 10 C-12 8 -8 14 -12 16"
  ].map(d => `<path class="nuc-chromatin" d="${d}" transform="scale(${cellNum(s)})"/>`).join("");
  return `<g transform="translate(${cx} ${cy})"><circle class="cell-hit" r="${r + 4}"/>
    <circle class="nuc-envelope" r="${r}"/><circle class="nuc-envelope-inner" r="${cellNum(r - 2.6)}"/>${pores}${chromatin}
    ${[[-4, 8], [12, -8], [-8, -12], [0, -16], [14, 2]].map(([x, y]) => `<circle class="nuc-grain" cx="${cellNum(x * s)}" cy="${cellNum(y * s)}" r="1.2"/>`).join("")}
    <circle class="nuc-core" cx="${cellNum(2 * s)}" cy="${cellNum(-1 * s)}" r="${cellNum(r * 0.25)}"/></g>`;
}

function cellArcPath(cx, cy, r, from, to) {
  const point = angle => {
    const rad = (angle * Math.PI) / 180;
    return [cellNum(cx + Math.cos(rad) * r), cellNum(cy + Math.sin(rad) * r)];
  };
  const [x1, y1] = point(from);
  const [x2, y2] = point(to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  const sweep = to > from ? 1 : 0;
  return `M${x1} ${y1}A${r} ${r} 0 ${large} ${sweep} ${x2} ${y2}`;
}

function cellRoughEr(nucleus, arcs, extra = "") {
  const { cx, cy, r } = nucleus;
  const sheets = arcs.map(arc => {
    const d = cellArcPath(cx, cy, arc.r, arc.from, arc.to);
    const dots = [];
    for (let angle = arc.from + 6; angle < arc.to - 3; angle += 11) {
      [arc.r - 3.3, arc.r + 3.3].forEach((radius, side) => {
        const rad = ((angle + side * 5) * Math.PI) / 180;
        dots.push(`<circle class="ribo-bound" cx="${cellNum(cx + Math.cos(rad) * radius)}" cy="${cellNum(cy + Math.sin(rad) * radius)}" r="1.05"/>`);
      });
    }
    return `<path class="er-sheet" d="${d}"/><path class="er-lumen" d="${d}"/>${dots.join("")}`;
  }).join("");
  const mid = (arcs[0].from + arcs[0].to) / 2;
  const rad = (mid * Math.PI) / 180;
  const link = `M${cellNum(cx + Math.cos(rad) * r)} ${cellNum(cy + Math.sin(rad) * r)}L${cellNum(cx + Math.cos(rad) * arcs[0].r)} ${cellNum(cy + Math.sin(rad) * arcs[0].r)}`;
  const hit = cellArcPath(cx, cy, (arcs[0].r + arcs[arcs.length - 1].r) / 2, arcs[0].from, arcs[0].to);
  return `<path class="cell-hit-stroke" d="${hit}" style="stroke-width:${arcs[arcs.length - 1].r - arcs[0].r + 16}"/>
    <path class="er-sheet" d="${link}"/><path class="er-lumen" d="${link}"/>${sheets}${extra}`;
}

function cellGolgi({ cx, cy, rot, scale }) {
  const cisternae = [[-12, 30], [-6, 26], [0, 22], [6, 18], [12, 13]].map(([y, w]) => {
    const d = `M${-w / 2} ${y}Q0 ${y + 7} ${w / 2} ${y}`;
    return `<path class="golgi-sac" d="${d}"/><path class="golgi-lumen" d="${d}"/>`;
  }).join("");
  const vesicles = [[-18, -9, 2.4], [18, -7, 2.2], [-15, 4, 2], [14, 8, 2.3], [0, 21, 2.6], [-8, 24, 1.9]].map(([x, y, rr]) => `<circle class="golgi-vesicle" cx="${x}" cy="${y}" r="${rr}"/>`).join("");
  return `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${scale})"><ellipse class="cell-hit" rx="22" ry="22"/>${cisternae}${vesicles}</g>`;
}

function cellFreeRibosomes(points) {
  return points.map(([x, y]) => `<circle class="cell-hit" cx="${x}" cy="${y}" r="5"/><circle class="ribo-free" cx="${x}" cy="${y}" r="1.15"/>`).join("");
}

function cellLysosome(cx, cy, r) {
  return `<g transform="translate(${cx} ${cy})"><circle class="cell-hit" r="${r + 4}"/><circle class="lyso-body" r="${r}"/>
    ${[[-2, -2], [2, 1], [-1, 2.5], [2.5, -2.5]].map(([x, y]) => `<circle class="lyso-grain" cx="${cellNum(x * r / 6.5)}" cy="${cellNum(y * r / 6.5)}" r="0.9"/>`).join("")}</g>`;
}

function cellCentrosome({ cx, cy }) {
  const stripes = "M-4 -2.6V2.6M0 -2.6V2.6M4 -2.6V2.6";
  return `<g transform="translate(${cx} ${cy})"><circle class="cell-hit" r="15"/><circle class="centro-matrix" r="12"/>
    <g transform="translate(-3 -2)"><rect class="centriole" x="-7" y="-3" width="14" height="6" rx="1.2"/><path class="centriole-line" d="${stripes}"/></g>
    <g transform="translate(5 3) rotate(90)"><rect class="centriole" x="-7" y="-3" width="14" height="6" rx="1.2"/><path class="centriole-line" d="${stripes}"/></g></g>`;
}

function cellLabelMarkup([id, ax, ay, side, ly]) {
  const name = CELL_STRUCTURE_TEXT[id]?.name || "";
  const textX = side === "left" ? 52 : 448;
  const lineX = side === "left" ? 55 : 445;
  // 四个字的名称（高尔基体）在窄屏放大字号后会超出图边，样式里单独缩小
  const long = [...name].length > 3 ? ' class="is-long"' : "";
  return `<g class="cell-label" data-organelle="${id}" aria-hidden="true">
    <path class="cell-label-line" d="M${lineX} ${ly - 4}L${ax} ${ay}"/>
    <text${long} x="${textX}" y="${ly}" text-anchor="${side === "left" ? "end" : "start"}">${name}</text></g>`;
}

function buildCellLayers(type = "plant", level = "senior") {
  const lvl = normalizeCellLevel(level);
  const layout = CELL_LAYOUTS[type] || CELL_LAYOUTS.plant;
  const available = new Set(CELL_STRUCTURE_SETS[type][lvl]);
  const layers = { slab: "", base: "", mid: "", top: "" };
  const add = (id, layer, markup) => {
    if (available.has(id)) layers[layer] += cellOrganelleGroup(id, markup);
  };

  if (type === "plant") {
    const shape = CELL_SHAPES.plant;
    layers.slab = `<path class="cell-slab plant" d="${shape.wall}"/>`;
    add("cellWall", "base", `<path class="wall-body" d="${shape.wall}"/><path class="wall-texture" d="${shape.wall}"/>`);
    add("cytoplasm", "base", `<path class="cyto-body plant" d="${shape.membrane}"/>`);
    add("cellMembrane", "base", `<path class="cell-hit-stroke" d="${shape.membrane}" style="stroke-width:9"/><path class="membrane-line plant" d="${shape.membrane}"/>`);
    add("vacuole", "mid", `<path class="vacuole-body" d="${shape.vacuole}"/><path class="vacuole-shine" d="M206 86 C250 74 318 74 356 84"/>`);
    add("nucleus", "mid", cellNucleus(layout.nucleus, lvl));
    add("endoplasmicReticulum", "mid", cellRoughEr(layout.nucleus, layout.erArcs));
    add("golgi", "mid", cellGolgi(layout.golgi));
    add("chloroplast", "top", layout.chloroplasts.map(([x, y, r]) => cellChloroplast(x, y, r, lvl)).join(""));
    add("mitochondrion", "top", layout.mitochondria.map(([x, y, r]) => cellMitochondrion(x, y, r)).join(""));
    add("ribosome", "top", cellFreeRibosomes(layout.ribosomes));
  } else {
    const shape = CELL_SHAPES.animal;
    layers.slab = `<path class="cell-slab animal" d="${shape.membrane}"/>`;
    add("cytoplasm", "base", `<path class="cyto-body animal" d="${shape.membrane}"/>`);
    add("cellMembrane", "base", `<path class="cell-hit-stroke" d="${shape.membrane}" style="stroke-width:10"/><path class="membrane-line animal" d="${shape.membrane}"/>`);
    add("nucleus", "mid", cellNucleus(layout.nucleus, lvl));
    add("endoplasmicReticulum", "mid", cellRoughEr(layout.nucleus, layout.erArcs, `<path class="er-smooth" d="${layout.smoothEr}"/><path class="er-smooth-lumen" d="${layout.smoothEr}"/>`));
    add("golgi", "mid", cellGolgi(layout.golgi));
    add("mitochondrion", "top", layout.mitochondria.map(([x, y, r]) => cellMitochondrion(x, y, r)).join(""));
    add("ribosome", "top", cellFreeRibosomes(layout.ribosomes));
    add("lysosome", "top", layout.lysosomes.map(([x, y, r]) => cellLysosome(x, y, r)).join(""));
    add("centrosome", "top", cellCentrosome(layout.centrosome));
  }

  (layout.labels[lvl] || []).forEach(label => {
    if (!available.has(label[0])) return;
    const layer = CELL_STRUCTURE_LAYER[label[0]] || "top";
    layers[layer] += cellLabelMarkup(label);
  });
  return layers;
}

function renderCellModelMarkup(type = state.cellType, level = state.cellLevel) {
  const model = elements.plantCellModel;
  if (!model) return;
  const key = `${type}:${normalizeCellLevel(level)}`;
  if (model.dataset.rendered === key) return;
  const layers = buildCellLayers(type, level);
  const svg = (name, body) => `<svg class="cell-layer layer-${name}" viewBox="0 0 500 300" aria-hidden="${name === "slab"}" focusable="false">${body}</svg>`;
  model.innerHTML = `
    <svg class="cell-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs>
      <filter id="cellActiveGlow" x="-40%" y="-40%" width="180%" height="180%">
        <feMorphology in="SourceAlpha" operator="dilate" radius="1.6" result="grow"/>
        <feFlood flood-color="#2f6fd6" flood-opacity="0.9"/><feComposite in2="grow" operator="in" result="ring"/>
        <feGaussianBlur in="ring" stdDeviation="1.4" result="soft"/>
        <feMerge><feMergeNode in="soft"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs></svg>
    ${svg("slab", layers.slab)}${svg("base", layers.base)}${svg("mid", layers.mid)}${svg("top", layers.top)}`;
  model.dataset.rendered = key;
}

function normalizeBiologyCellType(text = "") {
  return /动物|animal/i.test(text) ? "animal" : "plant";
}

// 人教版：七年级上册只要求光学显微镜下的基本结构；亚显微结构（内质网、高尔基体等）属于必修1。
// 题目写明学段线索时返回该学段，否则返回空字符串（由全局学段决定）
function explicitCellLevel(text = "") {
  const source = String(text || "");
  // “电子显微镜下观察”含有“显微镜下观察”：先判断亚显微结构的说法
  if (/亚显微|电子显微镜|电镜|内质网|高尔基体|核糖体|溶酶体|中心体/.test(source)) return "senior";
  if (/初中|七年级|光学显微镜|显微镜下观察/.test(source)) return "junior";
  if (/高中|必修|细胞器|核膜|核孔|核仁|染色质/.test(source)) return "senior";
  return "";
}

function normalizeBiologyCellLevel(text = "", fallback = "junior") {
  return explicitCellLevel(text) || normalizeCellLevel(fallback);
}

function currentCellOrganelles(type = state.cellType, level = state.cellLevel) {
  return cellStructureList(type, level);
}

function currentCellOrganelleMap(type = state.cellType, level = state.cellLevel) {
  return new Map(currentCellOrganelles(type, level).map(item => [item.id, item]));
}

function defaultOrganelleForCellType(type = state.cellType) {
  return type === "animal" ? "cellMembrane" : "nucleus";
}

function cellStructureNames(type = state.cellType, level = state.cellLevel) {
  return currentCellOrganelles(type, level).map(item => item.name).join("、");
}

function buildBiologyQuestionText(type = state.cellType, level = state.cellLevel) {
  const label = CELL_TYPE_LABELS[type] || CELL_TYPE_LABELS.plant;
  if (normalizeCellLevel(level) === "junior") {
    return `请观察${label}结构示意图，识别${cellStructureNames(type, "junior")}，并说明它们的主要功能。`;
  }
  return `请观察${label}的亚显微结构模式图，识别${cellStructureNames(type, "senior")}等结构，并说明它们的主要功能。`;
}

function biologyRecognitionText(type = state.cellType, level = state.cellLevel) {
  const label = CELL_TYPE_LABELS[type] || CELL_TYPE_LABELS.plant;
  const lvl = normalizeCellLevel(level);
  return `${label}结构识别题｜${CELL_LEVEL_LABELS[lvl]}（${CELL_LEVEL_SOURCES[lvl]}）｜可点击结构：${cellStructureNames(type, lvl)}`;
}

function selectedOrganelle() {
  const map = currentCellOrganelleMap();
  return map.get(state.selectedOrganelle) || map.get(defaultOrganelleForCellType()) || CELL_ORGANELLE_MAP.get("nucleus");
}

function buildBiologyContent(type = state.cellType, level = state.cellLevel) {
  const lvl = normalizeCellLevel(level);
  const label = CELL_TYPE_LABELS[type] || CELL_TYPE_LABELS.plant;
  const structures = cellStructureNames(type, lvl);
  const count = currentCellOrganelles(type, lvl).length;
  const levelName = CELL_LEVEL_LABELS[lvl];
  const params = [
    biologyAngleParam(),
    { label: "结构数量", desc: `${levelName}要求识别的结构`, unit: "个", min: 1, max: 12, step: 1, value: count }
  ];
  const generationStages = [
    { label: "识别题型", text: `识别${label}结构识别题（${levelName}）`, progress: 28 },
    { label: "生成截面", text: `按${CELL_LEVEL_SOURCES[lvl]}构建${label}结构模式图`, progress: 63 },
    { label: "绑定标注", text: `绑定 ${count} 个可点击结构与功能解析`, progress: 100 }
  ];
  if (type === "animal") {
    const senior = lvl === "senior";
    return {
      question: buildBiologyQuestionText("animal", lvl),
      title: senior ? "动物细胞：亚显微结构与功能" : "动物细胞：基本结构与功能",
      description: senior
        ? "按必修1模式图：细胞膜、细胞核与各种细胞器，点击结构查看功能。"
        : "按七年级上册：细胞膜、细胞质、细胞核和线粒体，点击结构查看功能。",
      ar: "移动端扩展可继续展示动物细胞截面、结构标注与倾转观察。",
      params,
      steps: senior ? [
        ["观察截面", "先找细胞膜、细胞核，再看细胞质中的细胞器", "动物细胞没有细胞壁，细胞的边界是细胞膜。"],
        ["识别结构", "区分双层膜（线粒体、核膜）、单层膜（内质网、高尔基体、溶酶体）与无膜结构（核糖体、中心体）", "按膜结构分类，便于记忆各细胞器的形态。"],
        ["关联功能", "线粒体是有氧呼吸的主要场所，核糖体是合成蛋白质的场所", "把结构与“动力车间”“生产蛋白质的机器”等功能对应起来。"],
        ["对比记忆", "与高等植物细胞相比：有中心体，无细胞壁、叶绿体和大液泡", "用动植物细胞的差异形成记忆抓手。"]
      ] : [
        ["观察截面", "先找细胞膜、细胞质和细胞核", "动物细胞没有细胞壁，最外层是细胞膜。"],
        ["识别结构", "点击模型或结构名称，查看对应功能", "把示意图中的结构与名称对应起来。"],
        ["关联功能", "线粒体是呼吸作用的场所，为细胞生命活动提供能量", "线粒体是动植物细胞共有的能量转换器。"],
        ["对比记忆", "动物细胞没有细胞壁、叶绿体和液泡", "与植物细胞对比形成记忆抓手。"]
      ],
      mentor: senior
        ? "动物细胞和高等植物细胞在亚显微结构上有什么区别？重点看<strong>中心体、细胞壁、叶绿体和液泡</strong>。"
        : "动物细胞和植物细胞有什么区别？重点看有没有<strong>细胞壁、叶绿体和液泡</strong>。",
      hint: senior
        ? "动物细胞的边界是细胞膜；中心体见于动物和某些低等植物细胞，与有丝分裂有关；溶酶体主要分布在动物细胞中。"
        : "动物细胞最外层是细胞膜，没有细胞壁；也没有叶绿体和液泡。动植物细胞都有细胞膜、细胞质、细胞核和线粒体。",
      challenge: "切换到 <strong>植物细胞</strong>，对比哪些结构是植物细胞特有的。",
      generationStages,
      recognitionText: biologyRecognitionText("animal", lvl),
      structures,
      label
    };
  }
  const senior = lvl === "senior";
  return {
    question: buildBiologyQuestionText("plant", lvl),
    title: senior ? "植物细胞：亚显微结构与功能" : "植物细胞：基本结构与功能",
    description: senior
      ? "按必修1模式图：细胞壁、细胞膜、中央大液泡与各种细胞器，点击结构查看功能。"
      : "按七年级上册：细胞壁、细胞膜、细胞质、细胞核、液泡、叶绿体和线粒体，点击结构查看功能。",
    ar: "移动端扩展可继续展示植物细胞截面、结构标注与倾转观察。",
    params,
    steps: senior ? [
      ["观察截面", "先看细胞壁与紧贴其内侧的细胞膜，再看中央大液泡", "细胞壁全透性，细胞的边界是细胞膜。"],
      ["识别结构", "区分双层膜（叶绿体、线粒体、核膜）、单层膜（内质网、高尔基体、液泡）与无膜结构（核糖体）", "按膜结构分类，便于记忆各细胞器的形态。"],
      ["关联功能", "叶绿体是光合作用的场所，线粒体是有氧呼吸的主要场所", "把结构与“养料制造车间”“动力车间”等功能对应起来。"],
      ["对比记忆", "高等植物细胞有细胞壁、叶绿体和液泡，没有中心体", "用与动物细胞的差异形成记忆抓手。"]
    ] : [
      ["观察截面", "先区分细胞壁、细胞膜和中央的大液泡", "细胞膜很薄，紧贴在细胞壁内侧。"],
      ["识别结构", "点击模型或结构名称，查看对应功能", "把示意图中的结构与名称对应起来。"],
      ["关联功能", "叶绿体和线粒体都是细胞中的能量转换器", "叶绿体是光合作用的场所，线粒体是呼吸作用的场所。"],
      ["对比记忆", "植物细胞有细胞壁、叶绿体和液泡，动物细胞没有", "用与动物细胞的差异形成记忆抓手。"]
    ],
    mentor: senior
      ? "植物细胞的亚显微结构和动物细胞有什么区别？重点看<strong>细胞壁、叶绿体、液泡和中心体</strong>。"
      : "植物细胞结构和动物细胞有什么区别？重点看<strong>细胞壁、叶绿体和液泡</strong>。",
    hint: senior
      ? "高等植物细胞有细胞壁、叶绿体和中央大液泡，没有中心体；植物细胞同样有内质网、高尔基体、核糖体和线粒体。"
      : "植物细胞有细胞壁、叶绿体和液泡；叶绿体只存在于植物体的绿色部分。动物细胞没有细胞壁、叶绿体和液泡。",
    challenge: "切换到 <strong>动物细胞</strong>，观察它和植物细胞相比少了哪些结构。",
    generationStages,
    recognitionText: biologyRecognitionText("plant", lvl),
    structures,
    label
  };
}

function syncBiologyContent(type = state.cellType, level = state.cellLevel) {
  setSubjectTemplate("生物", "");
  restoreSubjectBaseFields("生物");
  state.cellType = type;
  state.cellLevel = normalizeCellLevel(level);
  const content = buildBiologyContent(type, state.cellLevel);
  const biology = SUBJECTS["生物"];
  biology.question = content.question;
  biology.title = content.title;
  biology.description = content.description;
  biology.ar = content.ar;
  biology.params = content.params;
  biology.steps = content.steps;
  biology.mentor = content.mentor;
  biology.hint = content.hint;
  biology.challenge = content.challenge;
  biology.generationStages = content.generationStages;
  biology.recognitionText = content.recognitionText;
  return content;
}

function cellViewMode() {
  return window.MasterLabCell3D && !cell3d.failed && state.cellView === "3d" ? "3d" : "2d";
}

function cell3dActive() {
  return state.hasGenerated && state.subject === "生物" && !activeGenericTemplate()
    && cellViewMode() === "3d" && Boolean(cell3d.viewer);
}

function currentCellAngle() {
  return Math.round(cellViewMode() === "3d" ? state.cellYaw : state.cellRotateY);
}

function biologyAngleParam() {
  return cellViewMode() === "3d"
    ? { label: "水平转角", desc: "拖动翻转立体模型，双指或 Ctrl + 滚轮缩放", unit: "°", min: -180, max: 180, step: 5, value: currentCellAngle() }
    : { label: "观察角度", desc: "拖动倾转平面模式图", unit: "°", min: -45, max: 45, step: 5, value: currentCellAngle() };
}

function syncBiologyAngleControl() {
  if (state.subject !== "生物" || activeGenericTemplate()) return;
  const param = biologyAngleParam();
  SUBJECTS["生物"].params[0] = param;
  state.p1 = param.value;
  elements.paramLabels[0].textContent = param.label;
  elements.paramDescriptions[0].textContent = parameterNote(param);
  elements.paramUnits[0].textContent = param.unit;
  setRange(elements.ranges[0], param);
  elements.paramValues[0].textContent = formatParam(param, param.value);
}

function setCellView3d(view, { animate = false } = {}) {
  if (animate && cell3dActive()) {
    cell3d.viewer.setView(view, "reset", { animate: true });
    return;
  }
  if (Number.isFinite(view.yaw)) state.cellYaw = ((view.yaw + 180) % 360 + 360) % 360 - 180;
  if (Number.isFinite(view.pitch)) state.cellPitch = ((view.pitch + 180) % 360 + 360) % 360 - 180;
  if (Number.isFinite(view.zoom)) state.cellZoom = clamp(view.zoom, 0.65, 1.65);
  cell3d.viewer?.setView({ yaw: state.cellYaw, pitch: state.cellPitch, zoom: state.cellZoom });
}

function applyCellAngle(angle) {
  if (cellViewMode() === "2d") setCellRotation(-8, angle);
  else {
    const distance = Math.abs(((state.cellYaw - angle + 540) % 360) - 180);
    if (distance > 2.5) setCellView3d({ yaw: angle });
  }
}

function onCell3dUnavailable() {
  cell3d.failed = true;
  cell3d.viewer?.dispose();
  cell3d.viewer = null;
  cell3d.modelKey = "";
  setCellAutoRotate(false);
  syncBiologyAngleControl();
  updateCellModelMode();
  if (state.subject === "生物" && state.hasGenerated && !activeGenericTemplate()) {
    showToast("立体模型暂时无法显示，已切换平面图。刷新页面后可重试。");
  }
}

function ensureCell3d() {
  if (cell3d.viewer || cell3d.loading || cell3d.failed || !window.MasterLabCell3D || !elements.cellModel3d) return;
  cell3d.loading = window.MasterLabCell3D.create(elements.cellModel3d, {
    isActive: () => cell3dActive() && !document.hidden && !location.hash.startsWith("#/ai-tutor"),
    onSelect: selectBioOrganelle,
    onHover: id => {
      clearBioHoverLabels();
      if (id) $$(`.cell-structure-tag[data-organelle="${id}"]`).forEach(node => node.classList.add("hover"));
    },
    onView: view => {
      state.cellYaw = view.yaw;
      state.cellPitch = view.pitch;
      state.cellZoom = view.zoom;
      if (view.source !== "api") syncBiologyRotationUi();
    },
    onBusy: () => animationClock.reconcile(),
    onInteract: () => { clearReasoningTimers(); setCellAutoRotate(false); },
    onLost: onCell3dUnavailable
  }).then(viewer => {
    cell3d.loading = null;
    cell3d.viewer = viewer;
    setCellView3d({ yaw: state.cellYaw, pitch: state.cellPitch, zoom: state.cellZoom });
    updateCellModelMode();
    viewer.setSelected(state.selectedOrganelle);
  }).catch(() => {
    cell3d.loading = null;
    onCell3dUnavailable();
  });
}

function syncCellViewSurface() {
  const onCell = state.hasGenerated && state.subject === "生物" && !activeGenericTemplate();
  if (onCell && cellViewMode() === "3d") ensureCell3d();
  const live = onCell && cell3dActive();
  if (!live) cell3d.viewer?.cancelInteraction();
  if (!live && elements.cellModel3d?.contains(document.activeElement)) elements.plantCellViewport.focus();
  elements.plantCellModel.hidden = live;
  if (elements.cellModel3d) elements.cellModel3d.hidden = !live;
  elements.plantCellViewport.dataset.view = live ? "3d" : "2d";
  $$(".cell-view-toggle button").forEach(button => {
    const on = button.dataset.view === cellViewMode();
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", String(on));
    button.disabled = button.dataset.view === "3d" && (cell3d.failed || !window.MasterLabCell3D);
    button.title = button.disabled ? "立体模型不可用，刷新页面后可重试" : "";
  });
  $$(".cell-cut-toggle button").forEach(button => {
    const on = button.dataset.cutaway === state.cellCutaway;
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", String(on));
    button.disabled = cellViewMode() !== "3d";
    button.title = button.disabled ? "剖切方式用于立体模型"
      : button.dataset.cutaway === "half" ? "剖去上半：完整呈现水平剖面" : "剖去前上方四分之一：同时呈现水平与竖直剖面";
  });
  const status = $("#cellRenderStatus");
  if (status) {
    const loading = cellViewMode() === "3d" && Boolean(cell3d.loading);
    status.hidden = !onCell || (!loading && !cell3d.failed);
    status.textContent = cell3d.failed ? "立体模型暂时无法显示，当前使用平面图。刷新页面后可重试。" : "正在载入立体模型…";
  }
  const hint = $(".cell-interaction-hint");
  // 触屏只提示手势，桌面只提示鼠标与键盘（2026-12-06）
  const touchFirst = window.matchMedia?.("(hover: none) and (pointer: coarse)").matches;
  if (hint) hint.textContent = live
    ? (touchFirst ? "拖动翻转 · 双指缩放 · 点按结构查看功能" : "拖动翻转 · Ctrl + 滚轮缩放 · 点击结构查看功能")
    : (touchFirst ? "拖动调整视角 · 点按模型或名称查看功能" : "拖动调整视角 · 点击模型或名称查看功能");
  if (!live) return;
  const key = `${state.cellType}:${normalizeCellLevel(state.cellLevel)}:${state.cellCutaway}`;
  try {
    if (key !== cell3d.modelKey) {
      cell3d.viewer.setModel(state.cellType, currentCellOrganelles().map(({ id, name }) => ({ id, name })), { cutaway: state.cellCutaway });
      cell3d.modelKey = key;
    }
    cell3d.viewer.setLabelsVisible(state.cellLabelsVisible);
    cell3d.viewer.setSelected(state.selectedOrganelle);
    elements.cellModel3d.setAttribute("aria-label", `${CELL_TYPE_LABELS[state.cellType]}立体剖开模型（${state.cellCutaway === "half" ? "剖去上半" : "剖去四分之一"}）。拖动或方向键翻转，加减号缩放，Home 重置。结构名称可用下方按钮选择。`);
  } catch { onCell3dUnavailable(); }
}

function setCellView(view) {
  if (view === "3d" && (cell3d.failed || !window.MasterLabCell3D)) return;
  clearReasoningTimers();
  setCellAutoRotate(false);
  if (state.cellDrag) {
    const id = state.cellDrag.pointerId;
    state.cellDrag = null;
    if (elements.plantCellViewport.hasPointerCapture(id)) elements.plantCellViewport.releasePointerCapture(id);
  }
  state.cellView = view === "2d" ? "2d" : "3d";
  try { localStorage.setItem(CELL_VIEW_STORAGE_KEY, state.cellView); } catch { /* View remains available for this page. */ }
  syncBiologyAngleControl();
  updateCellModelMode();
  if (state.hasGenerated) saveCurrentSubjectSnapshot();
}

function setCellCutaway(cutaway) {
  const next = normalizeCellCutaway(cutaway);
  if (next === state.cellCutaway || cellViewMode() !== "3d") return;
  clearReasoningTimers();
  setCellAutoRotate(false);
  state.cellCutaway = next;
  try { localStorage.setItem(CELL_CUTAWAY_STORAGE_KEY, next); } catch { /* Choice remains available for this page. */ }
  updateCellModelMode();
  if (state.hasGenerated) saveCurrentSubjectSnapshot();
}

function setCellRotation(x = state.cellRotateX, y = state.cellRotateY) {
  state.cellRotateX = Math.max(-28, Math.min(18, x));
  state.cellRotateY = clamp(y, -45, 45);
  if (elements.plantCellModel) {
    elements.plantCellModel.style.setProperty("--cell-rotate-x", `${state.cellRotateX}deg`);
    elements.plantCellModel.style.setProperty("--cell-rotate-y", `${state.cellRotateY}deg`);
  }
}

function setCellAutoRotate(enabled) {
  cell3d.viewer?.stopMotion();
  state.cellAutoRotate = Boolean(enabled) && !motionPreference.matches;
  cellSweepDirection = state.cellRotateY >= 45 ? -1 : 1;
  if (elements.plantCellModel) elements.plantCellModel.classList.toggle("auto-rotate", state.cellAutoRotate);
  if (elements.cellAutoButton) {
    elements.cellAutoButton.classList.toggle("active", state.cellAutoRotate);
    elements.cellAutoButton.textContent = state.cellAutoRotate ? "停止观察" : "自动观察";
    elements.cellAutoButton.setAttribute("aria-pressed", String(state.cellAutoRotate));
    elements.cellAutoButton.disabled = motionPreference.matches;
  }
  animationClock.reconcile();
}

function updateCellModelMode() {
  if (!elements.plantCellModel) return;
  const isAnimal = state.cellType === "animal";
  const level = normalizeCellLevel(state.cellLevel);
  renderCellModelMarkup(state.cellType, level);
  elements.plantCellModel.classList.toggle("animal-cell-mode", isAnimal);
  elements.plantCellModel.classList.toggle("plant-cell-mode", !isAnimal);
  elements.plantCellModel.classList.toggle("labels-hidden", !state.cellLabelsVisible);
  elements.plantCellModel.dataset.level = level;
  elements.plantCellModel.setAttribute("aria-label", `${CELL_TYPE_LABELS[state.cellType]}${level === "senior" ? "亚显微结构模式图" : "结构示意图"}`);
  elements.plantCellModel.dataset.selected = state.selectedOrganelle;
  syncCellViewSurface();
  const title = $(".cell-viewer-head > span");
  if (title) {
    const detail = document.createElement("span");
    detail.className = "cell-title-detail";
    detail.textContent = ` · ${level === "senior" ? "亚显微结构" : "结构示意"}`;
    title.replaceChildren(CELL_TYPE_LABELS[state.cellType], detail);
  }
  $$(".cell-level-toggle button").forEach(button => {
    const on = button.dataset.level === level;
    button.classList.toggle("active", on);
    button.setAttribute("aria-pressed", String(on));
  });
  if (elements.cellLabelButton) {
    elements.cellLabelButton.classList.toggle("active", state.cellLabelsVisible);
    elements.cellLabelButton.setAttribute("aria-pressed", String(state.cellLabelsVisible));
    elements.cellLabelButton.textContent = state.cellLabelsVisible ? "隐藏标注" : "显示标注";
  }
  if (elements.cellSourceNote) elements.cellSourceNote.textContent = `依据：${CELL_LEVEL_SOURCES[level]}`;
  const map = currentCellOrganelleMap();
  $$(".cell-organelle").forEach(node => {
    const allowed = map.has(node.dataset.organelle);
    node.classList.toggle("unavailable", !allowed);
    node.setAttribute("aria-hidden", String(!allowed));
    node.setAttribute("aria-label", map.get(node.dataset.organelle)?.name || "细胞结构");
    node.setAttribute("tabindex", allowed ? "0" : "-1");
  });
  $$(".cell-structure-tag").forEach(node => {
    const allowed = map.has(node.dataset.organelle);
    node.classList.toggle("unavailable", !allowed);
    node.setAttribute("aria-hidden", String(!allowed));
    node.tabIndex = allowed ? 0 : -1;
  });
}

function renderCellDetail(id = state.selectedOrganelle) {
  updateCellModelMode();
  const map = currentCellOrganelleMap();
  const organelle = map.get(id) || map.get(defaultOrganelleForCellType());
  state.selectedOrganelle = organelle.id;
  elements.plantCellModel.dataset.selected = organelle.id;
  cell3d.viewer?.setSelected(organelle.id);

  $$(".cell-organelle").forEach(node => {
    node.classList.toggle("active", node.dataset.organelle === organelle.id);
    node.setAttribute("aria-pressed", String(node.dataset.organelle === organelle.id));
  });
  $$(".cell-label").forEach(node => node.classList.toggle("active", node.dataset.organelle === organelle.id));
  $$(".cell-structure-tag").forEach(node => {
    node.classList.toggle("active", node.dataset.organelle === organelle.id);
    node.setAttribute("aria-pressed", String(node.dataset.organelle === organelle.id));
  });

  if (elements.cellDetailName) elements.cellDetailName.textContent = organelle.name;
  if (elements.cellDetailType) elements.cellDetailType.textContent = organelle.type;
  if (elements.cellDetailFunction) elements.cellDetailFunction.textContent = organelle.function;
  if (elements.cellDetailMemory) elements.cellDetailMemory.textContent = organelle.memory;
  if (elements.cellSelectionName) elements.cellSelectionName.textContent = organelle.name;
  if (elements.cellSelectionFunction) elements.cellSelectionFunction.textContent = organelle.function;
  if ($("#bioFluidity")) $("#bioFluidity").textContent = organelle.name;

  if (state.subject === "生物" && state.hasGenerated) {
    elements.sceneTip.innerHTML = `<span>结构解析</span>${organelle.name}：${organelle.function}`;
  }
}

function selectBioOrganelle(id) {
  if (state.subject !== "生物" || !state.hasGenerated) return;
  if (!currentCellOrganelleMap().has(id)) return;
  clearReasoningTimers();
  setCellAutoRotate(false);
  renderCellDetail(id);
  setReasoningStep(2, `<span>结构识别</span>已选中${selectedOrganelle().name}，继续关联它的主要功能。`);
  showToast(`已选中：${selectedOrganelle().name}`);
}

function resetBiologyCellModel({ animate = false } = {}) {
  setCellAutoRotate(false);
  setCellRotation(-4, -10);
  setCellView3d(CELL_3D_DEFAULT_VIEW, { animate });
  syncBiologyAngleControl();
  updateCellModelMode();
  renderCellDetail(state.selectedOrganelle || defaultOrganelleForCellType());
}

function switchBiologyCellType(type, options = {}) {
  if (state.subject !== "生物") return;
  state.cellType = type;
  if (options.level) state.cellLevel = normalizeCellLevel(options.level);
  const content = syncBiologyContent(type, state.cellLevel);
  const keepSelection = options.keepSelection && currentCellOrganelleMap().has(state.selectedOrganelle);
  if (!keepSelection) state.selectedOrganelle = defaultOrganelleForCellType(type);
  state.p2 = currentCellOrganelles().length;
  if (options.keepView) {
    updateCellModelMode();
    renderCellDetail(state.selectedOrganelle);
  } else {
    resetBiologyCellModel();
  }
  refreshGeneratedSubjectSurface("生物", { preserveProblemText: true });
  updateFormulaSpotlight("生物");
  renderReasoning();
  elements.mentorMessage.innerHTML = config().mentor;
  setRecognitionFeedback(biologyTemplateRecognition());
  $("#experimentTitle").textContent = content.title;
  $("#problemText").textContent = options.problemText || content.question;
  if ($("#arDescription")) $("#arDescription").textContent = content.ar;
  if (options.updateQuestion !== false) $("#questionInput").value = content.question;
  state.generatedQuestion = $("#questionInput").value || content.question;
  if (state.hasGenerated) saveCurrentSubjectSnapshot();
}

// options.updateQuestion：只有本站写出的题目才随学段改写；学生输入的题目保持原样
function switchBiologyCellLevel(level, options = {}) {
  if (state.subject !== "生物") return;
  const next = normalizeCellLevel(level);
  if (next === state.cellLevel) return;
  clearReasoningTimers();
  const keepQuestion = options.updateQuestion === false && state.generatedQuestion;
  switchBiologyCellType(state.cellType, {
    level: next,
    keepSelection: true,
    keepView: true,
    ...(keepQuestion ? { updateQuestion: false, problemText: state.generatedQuestion } : {})
  });
  if (keepQuestion) {
    $("#questionInput").value = keepQuestion;
    state.generatedQuestion = keepQuestion;
    saveCurrentSubjectSnapshot();
  }
  updateGradeTag();
  if (state.hasGenerated) dispatchAIContextChanged("parameters");
  setReasoningStep(2, `<span>学段切换</span>已切换到${CELL_LEVEL_LABELS[next]}（${CELL_LEVEL_SOURCES[next]}），共 ${currentCellOrganelles().length} 个结构。`);
  if (options.announce !== false) showToast(`已切换到${CELL_LEVEL_LABELS[next]}`);
}

function biologyTemplateRecognition() {
  return {
    ok: true,
    subject: "生物",
    type: `${state.cellType}_cell_structure_identification`,
    recognitionText: biologyRecognitionText(state.cellType)
  };
}

// 只认“植物细胞/叶肉细胞”和“动物细胞/口腔上皮细胞/人体细胞”的结构识别题；比较题、特化细胞和其他生物知识点交给 AI
function parseBiologyCellQuestion(text, context = {}) {
  const failMessage = "当前生物演示支持植物细胞或动物细胞的结构识别题。";
  const guard = questionGuard();
  if (!guard) return { ok: false, message: failMessage };
  const source = guard.normalize(text);
  if (!/细胞/.test(source)) return { ok: false, message: failMessage };
  if (!/结构|细胞器|亚显微|显微|模式图|示意图|截面|识别|观察|功能|作用|组成|名称|部位|特点/.test(source)) return { ok: false, message: failMessage };
  const blocked = source.match(/区别|异同|比较|不同点|相同点|对比|分裂|分化|癌|衰老|凋亡|呼吸作用|光合作用的(?:原料|产物|过程|反应式|条件)|物质运输|渗透|吸水|失水|质壁分离|遗传|DNA复制|基因|染色体数|有丝分裂|减数分裂|细菌|病毒|原核|真菌|酵母|血液|循环|消化|神经|激素|免疫|生态|种群|群落|洋葱|根毛|保卫细胞|红细胞|白细胞|精子|卵细胞|肌细胞|肌肉细胞|神经细胞|上皮组织/);
  if (blocked) return { ok: false, message: `题目包含“${blocked[0]}”，超出细胞结构模板的范围。` };
  const plant = /植物细胞|叶肉细胞/.test(source);
  const animal = /动物细胞|口腔上皮细胞|人体细胞|人的细胞/.test(source);
  if (plant === animal) return { ok: false, message: plant ? "题目同时涉及植物细胞和动物细胞，当前模板一次只展示一种细胞。" : failMessage };
  // 动物细胞没有细胞壁、叶绿体和中央大液泡：问它们在动物细胞中的功能是错误前提，交给 AI 讲解
  if (animal && /细胞壁|叶绿体|液泡/.test(source) && !/有没有|是否(?:有|具有|含有)|有无|没有|不含|不具有|无/.test(source)) {
    return { ok: false, message: "动物细胞没有细胞壁、叶绿体和中央大液泡，题目前提需要 AI 讲解。" };
  }
  if (guard.extractQuantities(source).length) return { ok: false, message: "题目中的数量不在细胞结构模板的范围内。" };
  const asks = guard.checkAsks(source, QUESTION_SPECS.biology.asks.supported, QUESTION_SPECS.biology.asks.unsupported);
  if (!asks.ok) return { ok: false, message: `细胞结构模板不能直接回答“${asks.item}”。` };
  // 题目没写学段线索时跟随全局学段；写了（亚显微、电子显微镜、七年级……）就按题目的学段并锁定
  return {
    ok: true,
    subject: "生物",
    cellType: plant ? "plant" : "animal",
    cellLevel: normalizeBiologyCellLevel(text, context.gradeLevel || state.gradeLevel),
    cellLevelLocked: Boolean(explicitCellLevel(text))
  };
}

function syncBiologyRotationUi() {
  if (state.subject !== "生物" || activeGenericTemplate()) return;
  state.p1 = currentCellAngle();
  if (elements.ranges[0]) elements.ranges[0].value = state.p1;
  if (elements.paramValues[0]) elements.paramValues[0].textContent = `${state.p1}`;
  if (state.hasGenerated && !cell3dActive()) updateScene();
  else if (state.hasGenerated && elements.metricValues[1]) elements.metricValues[1].textContent = formatMetricValue(state.p1, 1);
}

function cellTargetAt(clientX, clientY) {
  const hit = document.elementFromPoint(clientX, clientY);
  const node = hit?.closest?.(".cell-organelle, .cell-label, .cell-structure-tag");
  return node && !node.classList.contains("unavailable") ? node : null;
}

function selectNearestBioOrganelle(clientX, clientY) {
  const direct = cellTargetAt(clientX, clientY);
  if (direct) {
    selectBioOrganelle(direct.dataset.organelle);
    return;
  }
  // Distance to the nearest drawn instance (not the group's bounding box, which may span the cell).
  const map = currentCellOrganelleMap();
  let best = null;
  $$(".cell-organelle").forEach(node => {
    if (!map.has(node.dataset.organelle)) return;
    const parts = node.querySelectorAll(".cell-hit, .cell-hit-stroke");
    (parts.length ? [...parts] : [node]).forEach(part => {
      const rect = part.getBoundingClientRect();
      if (!rect.width && !rect.height) return;
      const dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
      const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
      const distance = Math.hypot(dx, dy);
      if (!best || distance < best.distance) best = { node, distance };
    });
  });
  if (best && best.distance < 28) selectBioOrganelle(best.node.dataset.organelle);
}

function clearBioHoverLabels() {
  $$(".cell-organelle.hover, .cell-structure-tag.hover, .cell-label.hover").forEach(node => node.classList.remove("hover"));
}

function updateBioHoverLabel(clientX, clientY) {
  if (state.subject !== "生物" || !state.hasGenerated) return;
  const hovered = cellTargetAt(clientX, clientY);
  clearBioHoverLabels();
  if (!hovered) return;
  const id = hovered.dataset.organelle;
  $$(`.cell-organelle[data-organelle="${id}"], .cell-label[data-organelle="${id}"], .cell-structure-tag[data-organelle="${id}"]`)
    .forEach(node => node.classList.add("hover"));
}
