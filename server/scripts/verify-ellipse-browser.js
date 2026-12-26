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
  const waitEq = async (expected) =>
    p.waitForFunction((s) => document.querySelector("[data-equation]")?.getAttribute("aria-label") === s, expected);
  const choose = async (name, result) => {
    await hit("[data-example=" + name + "]");
    await waitEq(result);
    await ready(p);
    await fits();
  };
  await choose("book", "x²/10 + y²/6 = 1");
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
  await apply("5", "5");
  await initial(p);
  assert.match(await p.locator(scene + " [role=status]").textContent(), /c < a/);
  await apply("10", "9.99");
  await waitEq("x²/100 + y²/0.1999 = 1");
  await slider.fill("0");
  async function drag(start, end) {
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
  console.log("页面无异常，生成或导师请求为零");
} finally {
  await site.close();
}
