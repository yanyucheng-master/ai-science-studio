import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { openSite } from "./helpers/page-harness.js";
const id = "ellipseDefinition",
  subject = "数学";
const site = await openSite(fileURLToPath(new URL("../../", import.meta.url)));
const errors = [],
  calls = [];
async function open(width, height, url = site.base) {
  const ctx = await site.browser.newContext({
    viewport: { width, height },
    hasTouch: width < 1000,
    reducedMotion: "reduce",
  });
  await ctx.route("**/*", (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (req.method() === "POST") calls.push(u.pathname);
    return req.url().startsWith(site.base + "/") && !u.pathname.startsWith("/api/")
      ? route.continue()
      : route.fulfill({ status: 503, body: "" });
  });
  await ctx.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (s) => {
          window.copyURL = s;
        },
      },
    }),
  );
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(url);
  await page.evaluate(() => clearTimeout(state.autoDemoTimer));
  return page;
}
const boundary = "已知椭圆两焦点和离心率，如何确定长轴长？";
const outside = [
  boundary,
  boundary.replace("确定", "求"),
  "已知椭圆中心在原点，焦点在x轴，长轴长10，短轴长8，求标准方程。",
  "椭圆的中心为原点，焦点在x轴上，半长轴a=5、半焦距c=3，求离心率。",
  "求椭圆与直线交点的弦长。",
  "椭圆的中心为原点，焦点在y轴上，半长轴a=5、半焦距c=3，求标准方程及面积。",
  "已知椭圆的焦点为(−2,0)、(2,0)，经过点(3,1)，求标准方程。",
  "椭圆的中心为原点，焦点在x轴上，半长轴a=5、焦距2c=6，求标准方程。",
];
async function clickAndMeasure(page, question) {
  await page.locator("#questionInput").fill(question);
  const issue = await page.evaluate(
    (q) => window.MasterLabQuestionConditions.templateInputIssue(q)?.code || "",
    question,
  );
  const start = calls.length;
  await page.locator("#generateButton").click();
  await page.waitForFunction(
    () =>
      !experimentConditionsPending &&
      !aiHandoffPending &&
      !state.generating &&
      !document.querySelector("#generateButton").classList.contains("loading") &&
      getComputedStyle(document.querySelector("#generationOverlay")).opacity === "0",
  );
  const feedback = await page.locator("#parseFeedback").textContent();
  const posts = calls.slice(start);
  console.log(JSON.stringify({ question, issue, posts, feedback }));
  return { issue, posts, feedback };
}
async function seniorMath() {
  const p = await open(1366, 900);
  await p.locator('.grade-switch:visible [data-grade="senior"]').first().click();
  await p.locator('.subject-tab[data-subject="数学"]').click();
  return p;
}
async function checkRouting() {
  const page = await seniorMath();
  for (const question of outside) {
    const { issue, posts, feedback } = await clickAndMeasure(page, question);
    assert.equal(issue, "", question);
    assert.deepEqual(posts, ["/api/v1/experiment/generate"], question);
    assert.match(feedback, /AI.*暂/);
  }
  const q = "椭圆的中心为原点，焦点在x轴上，半长轴a=5、半焦距c=3，求标准方程。";
  const valid = await clickAndMeasure(page, q);
  assert.equal(valid.issue, "");
  assert.deepEqual(valid.posts, []);
  await page.waitForSelector(".ell-lab");
  assert.equal(await page.locator("[data-equation]").getAttribute("aria-label"), "x²/25 + y²/16 = 1");
  await page.locator(".ell-position input").fill("25");
  const snapshot = () =>
    page.evaluate(() => ({
      template: activeGenericId(),
      original: state.generatedQuestion,
      time: state.time,
      values: [state.p1, state.p2],
      svg: document.querySelector(".ell-plot").outerHTML,
    }));
  const before = await snapshot();
  assert.equal(before.template, id);
  assert.equal(before.original, q);
  assert.ok(before.time > 0);
  for (const [from, to] of [
    ["c=3", "c=5"],
    ["c=3", "c=7"],
    ["c=3", "c=0"],
    ["a=5", "a=-1"],
    ["a=5", "a=10.01"],
    ["c=3", "c=2.001"],
    ["c=3", "c=2、c=3"],
  ]) {
    const text = q.replace(from, to);
    const { issue, posts, feedback } = await clickAndMeasure(page, text);
    assert.equal(issue, "INVALID_TEMPLATE_INPUT", text);
    assert.deepEqual(posts, [], text);
    assert.match(feedback, /c < a|不同数值/);
    assert.equal(await page.locator("#questionInput").inputValue(), text);
    assert.deepEqual(await snapshot(), before, text);
  }
  const alternate = await clickAndMeasure(page, q.replace("求标准方程", "求离心率"));
  assert.deepEqual(alternate.posts, ["/api/v1/experiment/generate"]);
  assert.deepEqual(await snapshot(), before);
  await page.context().close();
}

// 用渲染后的字形边界检查画布内部。观察器在指针移动、切换例题和播放更新后取样。
// 另用滑块遍历完整一周，避免只在一帧碰巧没有交叠。
function installLabelChecks() {
  const report = { frames: 0, errors: [] };
  const inspect = () => {
    const lab = document.querySelector(".ell-lab");
    const svg = lab?.querySelector(".ell-plot");
    if (!svg || svg.getBoundingClientRect().width === 0) return;
    report.frames++;
    const fail = (message) => {
      if (report.errors.length < 5)
        report.errors.push({
          message,
          axis: lab.current.axis,
          a: lab.current.a,
          c: lab.current.c,
          probe: lab.probe,
        });
    };
    const text = Array.from(svg.querySelectorAll("text"));
    const book = lab.current.kind === "book";
    const names = ["x", "y", "O", "M", "F₁", "F₂"];
    if (book) names.push("题给点");
    if (text.length !== names.length || !names.every((n) => text.some((t) => t.textContent === n)))
      fail("标签缺失或重复");
    const boxes = text.map((t) => {
      const b = t.getBBox();
      const style = getComputedStyle(t);
      if (
        !t.classList.contains("ell-label") ||
        !b.width ||
        !b.height ||
        style.visibility === "hidden" ||
        style.display === "none" ||
        Number(style.opacity) === 0
      )
        fail("不可见 " + t.textContent);
      const pad = parseFloat(style.strokeWidth) / 2;
      return {
        name: t.textContent,
        x: b.x - pad,
        y: b.y - pad,
        right: b.x + b.width + pad,
        bottom: b.y + b.height + pad,
      };
    });
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b.x < 0 || b.y < 0 || b.right > 420 || b.bottom > 340) fail("越界 " + b.name);
      for (const other of boxes.slice(i + 1)) {
        if (other.x < b.right && other.right > b.x && other.y < b.bottom && other.bottom > b.y)
          fail("相交 " + b.name + " / " + other.name);
      }
      for (const circle of svg.querySelectorAll("circle:not([data-drag])")) {
        const dx = Math.max(b.x - circle.cx.baseVal.value, 0, circle.cx.baseVal.value - b.right);
        const dy = Math.max(b.y - circle.cy.baseVal.value, 0, circle.cy.baseVal.value - b.bottom);
        if (Math.hypot(dx, dy) < circle.r.baseVal.value) fail("压住标记 " + b.name);
      }
    }
    // 焦点不能因避让标签而移动；用 SVG 的长半轴反推投影比例，独立核对两轴及动点。
    const { a, c, axis } = lab.current;
    const orbit = svg.querySelector("[data-ellipse]");
    const k = Number(orbit.getAttribute(axis === "x" ? "rx" : "ry")) / a;
    const coords = (el) => [(Number(el.getAttribute("cx")) - 210) / k, (165 - Number(el.getAttribute("cy"))) / k];
    for (const sign of [-1, 1]) {
      const [x, y] = coords(svg.querySelector('[data-focus="' + (sign < 0 ? 1 : 2) + '"]'));
      const [u, v] = axis === "x" ? [x, y] : [y, x];
      if (Math.abs(u - sign * c) > 1e-9 || Math.abs(v) > 1e-9) fail("焦点偏移");
    }
    const [x, y] = coords(svg.querySelector("[data-moving]"));
    const [u, v] = axis === "x" ? [x, y] : [y, x];
    if (Math.abs(Math.hypot(u + c, v) + Math.hypot(u - c, v) - 2 * a) > 1e-9) fail("定长绳长度不符");
  };
  const observer = new MutationObserver((records) => {
    if (records.some((r) => r.target.classList?.contains("ell-plotbox"))) inspect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
  inspect();
  window.labelChecks = { report, inspect };
}
async function sweep(page, axis, a, c) {
  const result = await page.evaluate(() => {
    const { report, inspect } = window.labelChecks;
    const lab = document.querySelector(".ell-lab");
    const slider = lab.querySelector("input[type=range]");
    const start = report.frames;
    for (let percent = 0; percent <= 100; percent++) {
      slider.value = String(percent);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      if (Math.abs(lab.probe - percent) > 1e-6) throw new Error("滑块未更新画面");
      inspect();
    }
    const { axis, a, c } = lab.current;
    return { axis, a, c, count: report.frames - start, errors: report.errors };
  });
  assert.deepEqual(result, { axis, a, c, count: 101, errors: [] });
}

async function exercise(width, height) {
  const p = await open(width, height);
  const hit = async (s) => (width < 1000 ? p.locator(s).first().tap() : p.locator(s).first().click());
  const ready = async (page) =>
    page.waitForFunction(
      (id) =>
        state.hasGenerated &&
        activeGenericId() === id &&
        !state.generating &&
        getComputedStyle(document.querySelector("#generationOverlay")).opacity === "0",
      id,
    );
  const ctx = () => p.evaluate(() => buildMasterLabAIContext());
  const entry = p.locator("#questionInput");
  async function submit(text) {
    if (!(await entry.isVisible())) await hit(".phone-back");
    await entry.fill(text);
    await hit("#generateButton");
  }
  const scene = ".ell-lab";
  await hit('.grade-switch:visible [data-grade="senior"]');
  await hit('.subject-tab[data-subject="' + subject + '"]');
  await hit("#physicsPresetToggle");
  await hit('[data-preset="' + id + '"]');
  const q = await entry.inputValue();
  assert.ok(q.includes("椭圆"));
  await submit(q);
  await ready(p);
  console.log(width, "预设及题面", q);
  const fits = async () =>
    assert.ok(
      await p.evaluate(
        (s) =>
          document.documentElement.scrollWidth <= innerWidth + 1 &&
          [...document.querySelectorAll(s + " :is(svg,button,input,select)")].every((el) => {
            const b = el.getBoundingClientRect();
            return !b.width || (b.left >= -1 && b.right <= innerWidth + 1);
          }),
        scene,
      ),
      "布局溢出",
    );
  await fits();
  const eq = (page) => page.locator("[data-equation]").getAttribute("aria-label");
  const initial = async (page) => assert.equal(await eq(page), "x²/25 + y²/16 = 1");
  await initial(p);
  await p.evaluate(installLabelChecks);
  const sampleOrbit = width === 1366 || width === 390;
  const waitEq = async (expected) =>
    p.waitForFunction((s) => document.querySelector("[data-equation]")?.getAttribute("aria-label") === s, expected);
  const choose = async (name, result) => {
    await hit("[data-example=" + name + "]");
    await waitEq(result);
    await ready(p);
    await fits();
  };
  await choose("book", "x²/10 + y²/6 = 1");
  if (sampleOrbit) await sweep(p, "x", Math.sqrt(10), 2);
  assert.match(await p.locator(".ell-lengths").textContent(), /2√10/);
  assert.equal(await p.locator("[data-apply]").isVisible(), false);
  await choose("y", "x²/16 + y²/25 = 1");
  await choose("x", "x²/25 + y²/16 = 1");
  const slider = p.locator(".ell-position input");
  const a = p.locator("[data-length=a]"),
    c = p.locator("[data-length=c]");
  async function apply(A, C) {
    await a.fill(A);
    await c.fill(C);
    assert.ok(await c.evaluate((el) => el === el.ownerDocument.activeElement));
    await hit("[data-apply]");
  }
  if (sampleOrbit) {
    for (const axis of ["x", "y"]) {
      if (axis === "y") await choose("y", "x²/16 + y²/25 = 1");
      for (const [A, C] of [
        [5, 0.01],
        [1, 0.01],
        [10, 9.99],
        [5, 3],
      ]) {
        await apply(String(A), String(C));
        await sweep(p, axis, A, C);
      }
    }
    await choose("x", "x²/25 + y²/16 = 1");
  }
  await apply("5", "5");
  await initial(p);
  assert.match(await p.locator(scene + " [role=status]").textContent(), /c < a/);
  await apply("10", "9.99");
  await waitEq("x²/100 + y²/0.1999 = 1");
  await slider.fill("0");
  async function drag(start, end) {
    const before = await p.evaluate(() => window.labelChecks.report.frames);
    await movePointer(start, end);
    const report = await p.evaluate(() => window.labelChecks.report);
    assert.deepEqual(report.errors, []);
    assert.ok(report.frames - before > 1, "拖动过程中未采到连续画面");
  }
  async function movePointer(start, end) {
    if (width === 1366) {
      await p.mouse.move(start.x, start.y);
      await p.mouse.down();
      await p.mouse.move(end.x, end.y, { steps: 15 });
      await p.mouse.up();
      return;
    }
    const session = await p.context().newCDPSession(p);
    for (let i = 0; i <= 15; i++)
      await session.send("Input.dispatchTouchEvent", {
        type: i ? "touchMove" : "touchStart",
        touchPoints: [{ x: start.x + ((end.x - start.x) * i) / 15, y: start.y + ((end.y - start.y) * i) / 15 }],
      });
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await session.detach();
    await p.waitForTimeout(220);
  }
  await slider.fill("18");
  await slider.scrollIntoViewIfNeeded();
  const r = await slider.boundingBox();
  await drag(
    { x: r.x + 8 + 0.18 * (r.width - 16), y: r.y + r.height / 2 },
    { x: r.x + 8 + 0.8 * (r.width - 16), y: r.y + r.height / 2 },
  );
  assert.ok(Math.abs(Number(await slider.inputValue()) - 80) < 4, "连续拖动滑块 " + (await slider.inputValue()));
  await slider.fill("0");
  for (const target of ["focus", "point"]) {
    await hit("[data-math-drag=" + target + "]");
    await p.waitForFunction((t) => document.querySelector(".ell-lab").dragTarget === t, target);
    const node = p.locator("[data-drag=" + target + "]");
    await node.scrollIntoViewIfNeeded();
    const b = await node.boundingBox(),
      start = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    const oldC = await c.inputValue();
    await drag(start, { x: start.x - 24, y: start.y + (target === "point" ? -36 : 0) });
    if (target === "focus") {
      assert.ok(Number(await c.inputValue()) < 9.99);
      assert.equal(await slider.inputValue(), "0");
    } else {
      assert.equal(await c.inputValue(), oldC);
      assert.ok(Number(await slider.inputValue()) > 0);
    }
  }
  await hit("#playButton");
  await p.waitForFunction(() => state.playing);
  await hit("#playButton");
  assert.ok(!(await p.evaluate(() => state.playing)));
  if (width === 1366) {
    const before = await eq(p);
    await submit(q.replace("c=3", "c=5"));
    await p.waitForTimeout(300);
    assert.equal(await eq(p), before);
    await entry.fill(q);
  }
  await apply("6", "2");
  await waitEq("x²/36 + y²/32 = 1");
  const ai = await ctx();
  assert.equal(ai.originalQuestion, q);
  assert.ok(JSON.stringify(ai).includes("32"));
  await fits();
  const report = await p.evaluate(() => window.labelChecks.report);
  assert.deepEqual(report.errors, []);
  console.log(width, "SVG 标签、点位与距离和检查帧数", report.frames);
  await hit("#favoriteButton");
  await hit("#shareButton");
  await p.waitForFunction(() => window.copyURL?.startsWith(location.origin));
  const url = await p.evaluate(() => window.copyURL);
  const other = await open(width, height, url);
  await ready(other);
  const verify = async (page) => {
    assert.equal(await eq(page), "x²/36 + y²/32 = 1");
  };
  await verify(other);
  await other.reload();
  await ready(other);
  await verify(other);
  await other.context().close();
  await hit("#resetButton");
  await initial(p);
  if (!(await p.locator("#favoriteList .favorite-item").isVisible()) && (await p.locator(".phone-back").isVisible()))
    await hit(".phone-back");
  await hit("#favoriteList .favorite-item");
  await submit(await entry.inputValue());
  await ready(p);
  await verify(p);
  await p.context().close();
  console.log(width, height, "布局、交互、上下文、重置、收藏、独立分享及刷新通过");
}
try {
  for (const [w, h] of [
    [1366, 900],
    [390, 844],
    [360, 844],
    [844, 390],
  ])
    await exercise(w, h);
  assert.deepEqual(errors, []);
  assert.deepEqual(
    calls.filter((s) => /experiment|tutor|chat/.test(s)),
    [],
  );
  console.log("页面无异常，本地交互路径生成或导师请求为零");
  await checkRouting();
  assert.deepEqual(errors, []);
  console.log("真实按钮，本地成功、非法参数和范围外模拟回退均符合预期");
} finally {
  await site.close();
}
