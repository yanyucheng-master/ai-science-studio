import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { openSite } from "./helpers/page-harness.js";
const id = "plantPlasmolysis",
  subject = "生物";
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
  const scene = ".pl-lab";
  await hit('.grade-switch:visible [data-grade="senior"]');
  await hit('.subject-tab[data-subject="' + subject + '"]');
  await hit("#physicsPresetToggle");
  await hit('[data-preset="' + id + '"]');
  const q = await entry.inputValue();
  assert.ok(q.includes("洋葱"));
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
  const step = async (i) => {
    await hit(scene + ' [data-experiment-step="' + i + '"]');
    await p.waitForFunction(
      (i) => document.querySelector(".pl-lab [aria-current=step]")?.dataset.experimentStep === String(i),
      i,
    );
  };
  assert.ok(
    await p
      .locator(".pl-record")
      .evaluateAll((rows) => rows.length === 3 && rows.every((el) => el.getBoundingClientRect().height <= 60)),
    "每行记录应保持紧凑，避免全局 SVG 样式放大下拉箭头",
  );
  assert.equal(
    await p
      .locator(".pl-svg text")
      .first()
      .evaluate((el) => getComputedStyle(el).stroke),
    "none",
  );
  const empty = async (page) => {
    assert.deepEqual(await page.locator("[data-bio-record]").evaluateAll((els) => els.map((el) => el.value)), [
      "",
      "",
      "",
    ]);
    assert.equal(await page.locator("[data-bio-prediction]:checked").count(), 0);
  };
  await empty(p);
  await hit("[data-bio-prediction]");
  await hit("[data-bio-focus=wall]");
  const size = () => p.locator('[data-vacuole="0"]').getAttribute("width").then(Number);
  const initial = await size();
  for (let i = 0; i < 6; i++) {
    await step(i);
    await fits();
    assert.ok((await ctx()).currentStep.includes(["装片", "清水", "引流", "失水", "清水", "复原"][i]));
    if (i === 3 || i === 5) {
      assert.equal((await size()) < initial, i === 3);
      assert.match(await p.locator("[data-record-reference]").textContent(), i === 3 ? /初始清水/ : /刚经历蔗糖/);
      for (const [k, v] of Object.entries({
        layer: i === 3 ? "与细胞壁分离" : "逐渐靠近细胞壁",
        cell: "变化较小",
        vacuole: i === 3 ? "变小" : "变大",
      }))
        await p.locator("[data-bio-record=" + k + "]").selectOption(v);
    }
  }
  const feedback = p.locator("[data-bio-feedback]");
  await hit("[data-bio-check]");
  assert.match(await feedback.textContent(), /与教材预期一致/);
  const vac = p.locator("[data-bio-record=vacuole]");
  await vac.selectOption("变小");
  assert.equal(await feedback.textContent(), "");
  await hit("[data-bio-check]");
  assert.match(await feedback.textContent(), /不同/);
  await vac.selectOption("");
  await step(4);
  await step(5);
  assert.equal(await vac.inputValue(), "");
  await hit("[data-bio-check]");
  assert.match(await feedback.textContent(), /填写/);
  await vac.selectOption("变大");
  if (width === 1366) {
    await submit(q.replace("0.3", "0.5"));
    await p.waitForTimeout(250);
    assert.equal(await vac.inputValue(), "变大");
    assert.equal(await p.locator("[data-bio-check]").count(), 1);
    await entry.fill(q);
  }
  await fits();
  await hit("#favoriteButton");
  await hit("#shareButton");
  await p.waitForFunction(() => window.copyURL?.startsWith(location.origin));
  const url = await p.evaluate(() => window.copyURL);
  const other = await open(width, height, url);
  await ready(other);
  const verify = async (page) => {
    await empty(page);
    assert.equal(await page.locator("#questionInput").inputValue(), q);
  };
  await verify(other);
  await other.reload();
  await ready(other);
  await verify(other);
  await other.context().close();
  await hit("[data-experiment-reset]");
  assert.equal(await p.locator(scene + " [aria-current=step]").getAttribute("data-experiment-step"), "0");
  await step(5);
  await empty(p);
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
