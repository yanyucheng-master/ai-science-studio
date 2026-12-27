(() => {
  "use strict";

  // 人教版数学 A 版选择性必修第一册第105–107页，2019 年审核体系。
  const textbook = [
    {
      book: "人教版 数学 A版 选择性必修 第一册",
      edition: "2019 年审核通过",
      chapter: "第3章 圆锥曲线的方程",
      section: "3.1.1 椭圆及其标准方程",
      pages: [105, 106, 107],
    },
  ];
  const defaultQuestion =
    "在平面直角坐标系中，椭圆的中心为原点，焦点在x轴上，半长轴a=5、半焦距c=3，长度采用坐标单位。求标准方程、焦点和动点到两焦点的距离和，说明定长绳如何确定该轨迹。";
  const example = "椭圆的焦点为(−2,0)、(2,0)，经过点(5/2,−3/2)，求标准方程。";

  const kit = window.MasterLabTemplateKit;
  const { fact, stages } = kit.helpers;
  const failMessage = "请给出中心在原点的椭圆、焦点所在轴、半长轴 a 和半焦距 c，并明确所求标准方程。";
  const invalid = "请输入最多两位小数，满足 1 ≤ a ≤ 10、0.01 ≤ c ≤ 9.99 且 c < a。";
  const base = { axis: "x", kind: "rope", ask: "full" };
  const num = /^\d{1,2}(?:\.\d{1,2})?$/;
  function issue(f, a, c) {
    if (!["x", "y"].includes(f.axis) || !["full", "equation"].includes(f.ask)) return failMessage;
    // 教材例 1 的第一个槽保存 a²，避免把无理数当作滑块小数存取。
    if (f.kind === "book")
      return a === 10 && c === 2 && f.axis === "x" && f.ask === "equation" ? "" : "教材例题的焦点与经过点固定。";
    return f.kind === "rope" &&
      [a, c].every((n) => Number.isFinite(n) && num.test(String(n))) &&
      a >= 1 &&
      a <= 10 &&
      c >= 0.01 &&
      c <= 9.99 &&
      c < a
      ? ""
      : invalid;
  }
  function question(a, c, f = base) {
    if (f.kind === "book") return example;
    const body = defaultQuestion
      .split("求")[0]
      .replace("x轴", f.axis + "轴")
      .replace("a=5", "a=" + a)
      .replace("c=3", "c=" + c);
    return (
      body +
      (f.ask === "equation" ? "求标准方程。" : "求标准方程、焦点和动点到两焦点的距离和，说明定长绳如何确定该轨迹。")
    );
  }
  const cleanText = (text) =>
    text
      .replace(/\s+/g, "")
      .replace(/[−－]/g, "-")
      .replace(/（/g, "(")
      .replace(/）/g, ")")
      .replace(/，/g, ",")
      .replace(/[。？?]$/, "");
  function parse(text) {
    const source = cleanText(text);
    if (source.replace(/\)[:、,]?(?:和)?\(/, ")、(") === cleanText(example))
      return { ok: true, p1: 10, p2: 2, fixed: { kind: "book", axis: "x", ask: "equation" } };
    const reject = (message) => ({ ok: false, message });
    // 预检发生在全站分流之前。只有整题属于本模板、且数值条件确实有误时才能拦截。
    // 例如给长短轴、用根式给参、改求离心率都只是此模板不支持。
    let parameterError = "";
    if (/切线|斜率|交点|面积|离心率/.test(source))
      return reject("本实验仅求标准方程、焦点和距离和，不包含切线、离心率或交点等其他问题。");
    const parts = source.split(/[,、。；;：]/);
    let axis,
      a,
      c,
      center = false,
      units = false,
      eq = false,
      full = false,
      explain = false,
      coords = false;
    for (const item of parts) {
      if (!coords && item === "在平面直角坐标系中") {
        coords = true;
        continue;
      }
      if (!center && /^(?:已知)?椭圆(?:的)?中心(?:为|是|在)原点$/.test(item)) {
        center = true;
        continue;
      }
      const dir = item.match(/^(?:两)?焦点(?:位于|在)([xy])轴(?:上)?$/);
      if (!axis && dir) {
        axis = dir[1];
        continue;
      }
      const given = item.match(/^(半长轴a?|a|半焦距c?|c)(?:=|＝|为)(.+)$/);
      if (given) {
        const [, role, literal] = given;
        if (!/^-?\d+(?:\.\d+)?$/.test(literal)) return reject(failMessage);
        const major = /长轴|a/.test(role);
        const previous = major ? a : c;
        const value = Number(literal);
        if (!num.test(literal)) parameterError = invalid;
        if (previous !== undefined) {
          if (value === previous) return reject("同一参数不能重复给出。");
          parameterError = "同一参数给出了不同数值，请核对。";
        }
        if (major) a = value;
        else c = value;
        continue;
      }
      if (!units && item === "长度采用坐标单位") {
        units = true;
        continue;
      }
      if (!eq && /^(?:请)?求(?:椭圆的)?标准方程$/.test(item)) {
        eq = true;
        continue;
      }
      if (!full && item === "焦点和动点到两焦点的距离和") {
        full = true;
        continue;
      }
      if (!explain && item === "说明定长绳如何确定该轨迹") {
        explain = true;
        continue;
      }
      return reject("请核对条件与所问。半焦距是 c，焦距是 2c。经过点反求仅限教材例 1。");
    }
    if (!center || !axis || a === undefined || c === undefined || !eq || full !== explain) return reject(failMessage);
    const fixed = { ...base, axis, ask: full ? "full" : "equation" };
    const message = parameterError || issue(fixed, a, c);
    return message ? { ok: false, message, invalidParameter: true } : { ok: true, p1: a, p2: c, fixed };
  }

  function inputProblem(text) {
    if (!text.includes("椭圆")) return "";
    const result = parse(text);
    return result.invalidParameter ? result.message : "";
  }
  const round = (n) => Number(n.toFixed(4));
  const fmt = (n) => String(Number(n.toFixed(3)));
  function model(p1, c, f = base) {
    const error = issue(f, p1, c);
    if (error) throw new RangeError(error);
    const book = f.kind === "book",
      a = book ? Math.sqrt(10) : p1,
      A = book ? 10 : round(a * a),
      B = round(A - c * c),
      b = Math.sqrt(B);
    const xAxis = f.axis === "x",
      foci = xAxis ? "(±" + c + ", 0)" : "(0, ±" + c + ")";
    const sum = book ? "2√10" : String(round(2 * a));
    const equation = "x²/" + (xAxis ? A : B) + " + y²/" + (xAxis ? B : A) + " = 1";
    const conclusion =
      f.ask === "full"
        ? equation + "，焦点 " + foci + "，距离和 " + sum + "。绳长固定且大于焦距，绷紧时笔尖的轨迹就是椭圆。"
        : equation;
    return {
      ...f,
      A,
      B,
      a,
      b,
      c,
      sum,
      equation,
      foci,
      level: "senior",
      metrics: [A, B, 2 * a],
      metricUnit: "",
      facts: [fact("焦点", foci), fact("距离和", sum), fact("标准方程", equation)],
      formula: equation,
      formulaDetail:
        "b² = a² − c² = " + A + " − " + round(c * c) + " = " + B + "。较大的分母对应焦点所在的 " + f.axis + " 轴。",
      conclusion,
      readout: equation,
      badge: "定长绳与双焦点",
      contextParameters:
        "中心在原点，焦点 " +
        foci +
        "，a = " +
        (book ? "√10" : a) +
        "，c = " +
        c +
        "，b² = " +
        B +
        "，距离和 " +
        sum +
        "。" +
        (book ? "过点 (5/2, −3/2)，显示小数只用于读图。" : "长度采用坐标单位。"),
    };
  }
  function copy(m) {
    const u = m.axis,
      v = u === "x" ? "y" : "x";
    return {
      steps: [
        [
          "确定两个焦点",
          "中心在原点，焦点 " + m.foci + "，焦距 2c = " + round(2 * m.c) + "。",
          "焦距是两个焦点间的距离。",
        ],
        [
          "绷紧绳子",
          m.kind === "book"
            ? "题给点到左右焦点的距离分别是 √(45/2) = 3√10/2 和 √(5/2) = √10/2。所以 2a = 2√10，a² = 10。"
            : "两段绳长之和 2a = " + m.sum + "，大于焦距。移动 M，观察一段变长、另一段变短。",
          "绳长等于焦距时只得到线段，小于焦距时不能绷成这样的折线。",
        ],
        [
          "由定义建方程",
          "√((" +
            u +
            " + c)² + " +
            v +
            "²) + √((" +
            u +
            " − c)² + " +
            v +
            "²) = 2a。移项平方得到 a√((" +
            u +
            " − c)² + " +
            v +
            "²) = a² − c" +
            u +
            "。再平方整理得 (a² − c²)" +
            u +
            "² + a²" +
            v +
            "² = a²(a² − c²)。",
          m.formulaDetail,
        ],
        [
          "核对所问",
          m.conclusion,
          "方程中 |" + u + "| ≤ a，故 a² ± c" + u + " 都为正，两个距离可还原为 a ± c" + u + "/a，和为 2a。",
        ],
      ],
      hint: "焦距是 2c，绳长是 2a。",
      mentor: "绳长不变，把两个焦点拉开，短轴会怎样变化？",
      challenge: "把焦点换到另一条坐标轴，方程中的哪两项会交换？",
      sceneTip: "拖动 M 查看两段绳长，或点播放描迹。",
      generationStages: stages("核对焦点与条件", "由定长绳建立方程", "定位动点和轨迹"),
    };
  }
  function geometry(s) {
    const { a, b, c, axis } = s;
    const t = (s.kind === "book" ? Math.atan2(-1.5 / b, 2.5 / a) : 0) + (s.probe * Math.PI) / 50;
    const u = a * Math.cos(t),
      v = b * Math.sin(t),
      x = axis === "x" ? u : v,
      y = axis === "x" ? v : u;
    const F1 = axis === "x" ? [-c, 0] : [0, -c],
      F2 = axis === "x" ? [c, 0] : [0, c];
    return { ...s, x, y, F1, F2, d1: Math.hypot(x - F1[0], y - F1[1]), d2: Math.hypot(x - F2[0], y - F2[1]) };
  }
  // 在 viewBox 中为文字预留空间。按 16px 字体留白，避免在每一帧强制浏览器测量布局。
  // 只移动文字和引线；点、绳端、命中区域始终使用真实的投影坐标。
  function labelLayout(axis, origin, left, right, point, given) {
    const horizontal = axis === "x";
    const occupied = [origin, left, right, point, given].filter(Boolean).map(([x, y]) => ({ x, y, w: 11, h: 11 }));
    const labels = [];
    const leaders = [];
    function put(name, anchor, offsets, color = "var(--ink)") {
      const [x0, y0] = anchor;
      const w = name === "题给点" ? 30 : 13;
      const h = 16;
      function free([dx, dy]) {
        const x = x0 + dx,
          y = y0 + dy;
        return (
          x >= w + 5 &&
          x <= 415 - w &&
          y >= h + 5 &&
          y <= 335 - h &&
          occupied.every((r) => Math.abs(x - r.x) >= w + r.w || Math.abs(y - r.y) >= h + r.h)
        );
      }
      // 优先使用与该点相邻且朝图外的一侧。动点靠近其他标记时再换边。
      const candidates = offsets.concat([
        [0, -31],
        [0, 31],
        [-32, 0],
        [32, 0],
        [-30, -27],
        [30, -27],
        [-30, 27],
        [30, 27],
      ]);
      let delta = candidates.find(free);
      for (let distance = 44; !delta && distance <= 92; distance += 16) {
        delta = [
          [distance, 0],
          [-distance, 0],
          [0, distance],
          [0, -distance],
          [distance, distance],
          [-distance, distance],
          [distance, -distance],
          [-distance, -distance],
        ].find(free);
      }
      // 极端拥挤时在视口两侧留白内寻找位置，搜索有界，不影响动画循环。
      if (!delta) {
        const edge = x0 < 210 ? 40 : 380;
        delta = [48, 88, 128, 168, 208, 248, 288].map((y) => [edge - x0, y - y0]).find(free);
      }
      const [dx, dy] = delta;
      const x = x0 + dx,
        y = y0 + dy;
      occupied.push({ x, y, w, h });
      const focus = name === "F₁" || name === "F₂";
      if (focus || Math.hypot(dx, dy) > 40) {
        // 焦点极近时两条引线分别指向自己的焦点，不把焦点人为拉开。
        leaders.push(`<line x1="${x0}" y1="${y0}" x2="${x0 + dx * 0.62}" y2="${y0 + dy * 0.62}"
          stroke="#7c91ad" stroke-width="1" />`);
      }
      labels.push(`<text class="ell-label" x="${x}" y="${y}" style="fill:${color}">${name}</text>`);
    }

    put("x", [388, 146], [[0, 0]]);
    put("y", [246, 23], [[0, 0]]);
    put(
      "O",
      origin,
      horizontal
        ? [
            [0, 29],
            [0, -29],
          ]
        : [
            [-29, 0],
            [29, 0],
          ],
    );
    put(
      "F₁",
      left,
      horizontal
        ? [
            [-23, -28],
            [-28, 20],
          ]
        : [
            [28, 19],
            [-28, 19],
          ],
    );
    put(
      "F₂",
      right,
      horizontal
        ? [
            [23, -28],
            [28, 20],
          ]
        : [
            [28, -19],
            [-28, -19],
          ],
    );
    if (given)
      put(
        "题给点",
        given,
        [
          [12, 31],
          [45, 0],
          [-13, 34],
        ],
        "#9d6119",
      );
    const side = point[0] < origin[0] ? -1 : 1;
    const up = point[1] <= origin[1] ? -1 : 1;
    put(
      "M",
      point,
      [
        [side * 26, up * 19],
        [side * 26, -up * 19],
        [0, up * 30],
      ],
      "#2262f3",
    );
    return { leaders: leaders.join(""), labels: labels.join("") };
  }

  function drawing(s, g) {
    const k = 126 / (s.a + 1),
      cx = 210,
      cy = 165;
    const project = ([x, y]) => [cx + k * x, cy - k * y];
    const f1 = project(g.F1),
      f2 = project(g.F2),
      m = project([g.x, g.y]);
    const given = s.kind === "book" ? project([2.5, -1.5]) : null;
    const [rx, ry] = s.axis === "x" ? [s.a, g.b] : [g.b, s.a];
    const { leaders, labels } = labelLayout(s.axis, [cx, cy], f1, f2, m, given);
    const orbit = s.trace
      ? `
      <ellipse data-ellipse fill="none" rx="${rx * k}" ry="${ry * k}"
        cx="${cx}" cy="${cy}" stroke="#81a5ec" stroke-width="2" />`
      : "";
    const bookMarker = given
      ? `
      <circle cx="${given[0]}" cy="${given[1]}" r="4" fill="#d38235" />`
      : "";
    const ring =
      s.dragTarget === "focus"
        ? `
      <circle cx="${f2[0]}" cy="${f2[1]}" r="10" fill="none" stroke="#2262f3" stroke-width="2" />`
        : "";
    const handle = (target, [x, y]) => `
      <circle data-drag="${target}" pointer-events="${s.dragTarget === target ? "all" : "none"}"
        cx="${x}" cy="${y}" r="32" fill="transparent" />`;
    return `
      <svg id="ellipse-svg" data-no-formula class="ell-svg ell-plot" viewBox="0 0 420 340" role="img"
        aria-label="焦点在${s.axis}轴上的椭圆，${given ? "可拖动 M" : "可选择拖动 M 或 F₂"}">
        <defs>
          <pattern id="ell-grid" width="${k}" height="${k}" patternUnits="userSpaceOnUse" x="${cx}" y="${cy}">
            <path d="M ${k} 0 L0 0 0 ${k}" fill="none" stroke="#e7edf8" stroke-width=".7" />
          </pattern>
        </defs>
        <g pointer-events="none">
          <rect x="12" y="14" width="396" height="308" rx="12" fill="url(#ell-grid)" />
          <path d="M25 ${cy} H395 M${cx} 22 V312" stroke="#95a5bf" stroke-width="1.2" />
          ${orbit}
          <line x1="${f1[0]}" y1="${f1[1]}" x2="${f2[0]}" y2="${f2[1]}" stroke="#a7b7d3" stroke-dasharray="4 5" />
          <path data-rope d="M${f1} L${m} L${f2}" stroke="#dc9c47" stroke-width="3" fill="none" />
          ${leaders}
          <circle data-focus="1" cx="${f1[0]}" cy="${f1[1]}" r="4" fill="#647a9e" />
          <circle data-focus="2" cx="${f2[0]}" cy="${f2[1]}" r="4" fill="#647a9e" />
          <circle data-moving cx="${m[0]}" cy="${m[1]}" r="7" fill="#2262f3" />
          ${bookMarker}
          ${ring}
          ${labels}
        </g>
        ${s.kind === "rope" ? handle("focus", f2) : ""}
        ${handle("point", m)}
      </svg>`;
  }

  function visual() {
    return `
      <section class="ell-lab" aria-label="定长绳画椭圆">
        <nav aria-label="切换例题">
          <button type="button" data-example="x">焦点在 x 轴</button>
          <button type="button" data-example="y">焦点在 y 轴</button>
          <button type="button" data-example="book">教材例 1</button>
        </nav>
        <div class="ell-pair">
          <div>
            <div class="ell-tools" role="group" aria-label="选择拖动对象">
              拖动对象
              <button type="button" data-math-drag="point">M 动点</button>
              <button type="button" data-math-drag="focus">F₂ 焦点</button>
            </div>
            <div class="ell-plotbox"></div>
            <label class="ell-position">
              M 的位置
              <input type="range" min="0" max="100" step="0.1" aria-label="动点位置">
              <output></output>
            </label>
          </div>
          <div>
            <strong data-equation></strong>
            <p data-coordinates></p>
            <div class="ell-lengths"></div>
            <div data-edit>
              <label>半长轴 a<input type="text" inputmode="decimal" data-length="a"></label>
              <label>半焦距 c<input type="text" inputmode="decimal" data-length="c"></label>
              <button type="button" data-apply>应用</button>
            </div>
            <div role="status"></div>
            <p data-rule></p>
            <p>橙线是绷紧的绳。位置百分比表示参数角在一周中的进度，图上小数为近似读数。</p>
          </div>
        </div>
      </section>`;
  }
  function bind(box) {
    const find = (q) => box.querySelector(q);
    const plot = find(".ell-plotbox"),
      msg = find("[role=status]"),
      slider = find("input[type=range]");
    function apply(a, c) {
      const reason = issue(box.current, a, c);
      msg.textContent = reason;
      if (reason) return;
      pauseExperiment();
      // 将已经通过联合校验的两个值一起提交，避免更新中间出现 a ≤ c。
      elements.ranges[0].value = String(a);
      elements.ranges[1].value = String(c);
      updateParameters(false);
      updateScene();
      saveCurrentSubjectSnapshot();
    }
    function seek(percent) {
      pauseExperiment();
      state.time = (duration() * percent) / 100;
      updateScene();
    }
    slider.oninput = () => seek(Number(slider.value));
    box.onclick = (e) => {
      const action = e.target.closest("button");
      if (!action) return;
      const m = box.current;
      if (action.dataset.example) {
        const key = action.dataset.example;
        const next =
          key === "book"
            ? example
            : question(m.kind === "book" ? 5 : m.a, m.kind === "book" ? 3 : m.c, { ...base, axis: key });
        document.querySelector("#questionInput").value = next;
        generateExperiment({ allowAiFallback: false });
        return;
      }
      if (action.dataset.mathDrag) {
        box.dragTarget = action.dataset.mathDrag;
        paint(box);
        find('[data-math-drag="' + box.dragTarget + '"]').focus({ preventScroll: true });
      }
      if (action.hasAttribute("data-apply")) {
        const values = ["a", "c"].map((k) => find("[data-length=" + k + "]").value.trim());
        if (!values.every((v) => num.test(v))) {
          msg.textContent = invalid;
          return;
        }
        apply(...values.map(Number));
      }
    };
    let pointer = null;
    plot.onpointerdown = (e) => {
      const handle = e.target.closest("[data-drag]");
      if (!handle || e.button !== 0 || pointer !== null) return;
      e.preventDefault();
      pauseExperiment();
      pointer = e.pointerId;
      plot.setPointerCapture(pointer);
    };
    plot.onlostpointercapture = () => {
      pointer = null;
    };
    plot.onpointermove = (e) => {
      if (e.pointerId !== pointer) return;
      const svg = find("svg"),
        pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const pos = pt.matrixTransform(svg.getScreenCTM().inverse());
      const m = box.current,
        k = 126 / (m.a + 1),
        x = (pos.x - 210) / k,
        y = (165 - pos.y) / k;
      const [u, v] = m.axis === "x" ? [x, y] : [y, x];
      if (box.dragTarget === "focus") {
        if (u < 0.01 || u >= m.a || u > 9.99) {
          msg.textContent = invalid;
          return;
        }
        apply(m.a, Math.round(u * 100) / 100);
      } else {
        const angle = Math.atan2(v / m.b, u / m.a) - (m.kind === "book" ? Math.atan2(-1.5 / m.b, 2.5 / m.a) : 0);
        seek(((angle / (2 * Math.PI) + 1) % 1) * 100);
      }
    };
  }
  function paint(box) {
    const m = box.current,
      s = { ...m, probe: box.probe, dragTarget: box.dragTarget, trace: true };
    const g = geometry(s);
    const plot = box.querySelector(".ell-plotbox");
    box.querySelector(".ell-tools").hidden = s.kind === "book";
    box
      .querySelectorAll("[data-math-drag]")
      .forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.mathDrag === s.dragTarget)));
    const markup = drawing(s, g);
    plot.innerHTML = markup;
    const orbit = plot.querySelector("[data-ellipse]");
    if (orbit && box.progress > 0) {
      const trail = orbit.ownerDocument.createElementNS(orbit.namespaceURI, "polyline");
      const samples = Math.ceil(box.progress * 160);
      const points = [],
        k = 126 / (m.a + 1);
      for (let i = 0; i <= samples; i++) {
        const pt = geometry({ ...s, probe: (box.probe * i) / samples });
        points.push(210 + k * pt.x + "," + (165 - k * pt.y));
      }
      trail.setAttribute("points", points.join(" "));
      trail.setAttribute("stroke", "#2262f3");
      trail.setAttribute("stroke-width", "2.5");
      trail.setAttribute("fill", "none");
      orbit.after(trail);
    }
    box.querySelector("input[type=range]").value = s.probe;
    box.querySelector("output").textContent = Number(s.probe.toFixed(1)) + "%";
    box.querySelector("[data-coordinates]").textContent = "M ≈ (" + fmt(g.x) + ", " + fmt(g.y) + ")";
    box.querySelector(".ell-lengths").textContent =
      "MF₁ ≈ " + fmt(g.d1) + "　MF₂ ≈ " + fmt(g.d2) + "　两段之和 = " + m.sum;
  }
  function renderFrame(root, m, progress) {
    const box = root.querySelector(".ell-lab");
    if (!box) return;
    const key = state.extraFixed.ellipseDefinition;
    const changed = box.key !== key || !box.current;
    if (!box.current) bind(box);
    if (changed) {
      box.key = key;
      box.dragTarget = "point";
      box.querySelector("[role=status]").textContent = "";
    }
    const book = m.kind === "book";
    if (changed || box.current.a !== m.a || box.current.c !== m.c) {
      box.querySelector("[data-edit]").hidden = book;
      for (const key of ["a", "c"]) box.querySelector("[data-length=" + key + "]").value = book ? "" : m[key];
      box.querySelector("[data-rule]").textContent = book
        ? "教材例 1 · 过点 (5/2, −3/2)，a = √10，b = √6。焦点和经过点固定。"
        : "1 ≤ a ≤ 10，0.01 ≤ c < a。选择 F₂ 拖动时，两焦点关于原点对称移动。";
      box.querySelector("[data-equation]").textContent = m.equation;
      box.querySelector("[data-equation]").setAttribute("aria-label", m.equation);
      box
        .querySelectorAll("[data-example]")
        .forEach((el) => el.setAttribute("aria-pressed", String(el.dataset.example === (book ? "book" : m.axis))));
    }
    box.current = m;
    box.progress = progress;
    box.probe = 100 * progress;
    paint(box);
  }
  kit.register({
    ellipseDefinition: {
      id: "ellipseDefinition",
      subject: "数学",
      level: "senior",
      block: "几何",
      stage: "圆锥曲线",
      title: "椭圆的定义与轨迹",
      menuTitle: "椭圆的定义与轨迹",
      menuMeta: "定长绳 · 双焦点 · 标准方程",
      textbook,
      defaults: [5, 3],
      resetToQuestion: true,
      motion: { duration: 12 },
      keywords: /椭圆/,
      failMessage,
      params: [
        { label: "半长轴 a", desc: "绳长的一半", unit: "", min: 1, max: 10, value: 5, step: 0.01 },
        { label: "半焦距 c", desc: "两焦点距离的一半", unit: "", min: 0.01, max: 9.99, value: 3, step: 0.01 },
      ],
      parameter: (p, i, f) =>
        f?.kind === "book" ? { ...p, label: i ? "半焦距 c" : "半长轴平方 a²", locked: true, lockText: "教材例 1" } : p,
      inputProblem,
      strict: {
        intent: { require: [/椭圆/] },
        originalText: true,
        sameConditions: true,
        preciseParams: true,
        caps: [
          [1, 10],
          [0.01, 9.99],
        ],
        fixedDefaults: base,
        checkFixed: issue,
        values: parse,
        used: (a, c, f) =>
          f.kind === "book"
            ? [
                { cls: "fraction", value: 2.5 },
                { cls: "fraction", value: 1.5 },
              ]
            : [],
        asks: { supported: /标准方程|方程|焦点|距离和|定长绳|轨迹/ },
      },
      question,
      model,
      visual,
      renderFrame,
      geometry,
      copy,
      formatMetric: fmt,
      recognition: (m) => m.equation,
      given: (m) => "焦点 " + m.foci + "，距离和 " + m.sum,
      stepContext: (progress) => "动点完成一周的 " + fmt(100 * progress) + "%，绳长保持不变。",
    },
  });
})();
