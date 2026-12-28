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
const generatePath = "/api/v1/experiment/generate";
const boundary = "怎样测定紫色洋葱细胞发生质壁分离的临界蔗糖浓度？";
const independent = [
  boundary,
  "请说明" + boundary,
  "将洋葱表皮细胞浸入一系列不同浓度的蔗糖溶液中，观察质壁分离比例，怎样估算细胞液浓度？",
  "不同温度下的质壁分离复原速率如何计算？",
  "观察洋葱表皮时，为什么原生质层的伸缩性比细胞壁大？",
  "请比较不同质量分数的蔗糖溶液中洋葱细胞发生质壁分离的比例。",
];
async function clickAndMeasure(page, question) {
  const input = page.locator("#questionInput");
  await input.fill(question);
  const plan = await page.evaluate((q) => {
    const p = planLocalExperiment(q);
    return p.ok ? p.templateId : p.localOnly ? "blocked" : "fallback";
  }, question);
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
  const posts = calls.slice(start);
  const feedback = await page.locator("#parseFeedback").textContent();
  console.log(JSON.stringify({ question, plan, posts, feedback }));
  return { plan, posts, feedback };
}
async function seniorBiology() {
  const page = await open(1366, 900);
  await page.locator('.grade-switch:visible [data-grade="senior"]').first().click();
  await page.locator('.subject-tab[data-subject="生物"]').click();
  return page;
}
async function routing() {
  // 由真实的生成按钮发起；open() 中的本地拦截器记录 POST 并返回 503。
  // 失败的规划既可能是本地澄清，也可能继续请求 AI，二者必须分开核对。
  const page = await seniorBiology();
  const normal = await page.evaluate(() => MASTER_LAB_TEMPLATES.plantPlasmolysis.question(1, 1));
  const operations = normal.slice(0, normal.indexOf("比较中央液泡"));
  for (const question of [...independent, operations + boundary, boundary + operations]) {
    const result = await clickAndMeasure(page, question);
    assert.equal(result.plan, "fallback", question);
    assert.deepEqual(result.posts, [generatePath], question);
    assert.match(result.feedback, /AI.*暂/);
    assert.doesNotMatch(result.feedback, /请选用新鲜|请明确使用/);
  }
  for (const [ask, question] of [
    ["flow", operations + "说明两次引流的目的。"],
    ["layer", operations + "说明原生质层的组成和质壁分离的原因。"],
    ["compare", normal],
  ]) {
    const valid = await clickAndMeasure(page, question);
    assert.equal(valid.plan, id);
    assert.deepEqual(valid.posts, []);
    assert.equal(await page.evaluate(() => state.extraFixed.plantPlasmolysis.ask), ask);
    assert.equal(await page.evaluate(() => state.generatedQuestion), question);
  }
  await page.waitForSelector(".pl-lab");
  await page.locator('.pl-lab [data-experiment-step="3"]').click();
  const record = page.locator('[data-bio-record="vacuole"]');
  await page.locator(".pl-record .menu-select-trigger").first().click();
  await page.getByRole("option", { name: "变小", exact: true }).click();
  const snapshot = () =>
    page.evaluate(() => ({
      template: activeGenericId(),
      generated: state.generatedQuestion,
      time: state.time,
      step: document.querySelector(".pl-lab [aria-current=step]").dataset.experimentStep,
      diagram: document.querySelector(".pl-svg").outerHTML,
      record: document.querySelector('[data-bio-record="vacuole"]').value,
    }));
  const before = await snapshot();
  assert.equal(before.template, id);
  assert.equal(before.generated, normal);
  assert.equal(before.step, "3");
  assert.equal(before.record, "变小");
  for (const [question, reason] of [
    [normal.replace("0.3", "0.5"), /0\.3 g\/mL/],
    [normal.replace("新鲜", "煮熟"), /活细胞/],
    [normal.replace("再用清水同样引流并观察。", ""), /换回清水/],
    [normal.replace("另一侧", "同一侧"), /另一侧/],
    [normal + "再求失水体积。", /失水体积/],
    [operations, /请单独提出/],
  ]) {
    const result = await clickAndMeasure(page, question);
    assert.equal(result.plan, "blocked", question);
    assert.deepEqual(result.posts, [], question);
    assert.match(result.feedback, reason);
    assert.equal(await page.locator("#questionInput").inputValue(), question);
    assert.deepEqual(await snapshot(), before, question);
  }
  // 已有观察时再问独立问题，模拟服务失败后也不能把记录覆盖成新结果。
  const followUp = await clickAndMeasure(page, independent[1]);
  assert.equal(followUp.plan, "fallback");
  assert.deepEqual(followUp.posts, [generatePath]);
  assert.deepEqual(await snapshot(), before);
  await page.context().close();
  console.log("独立问答、完整流程、非法或缺项流程三类按钮分流通过");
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
  async function choose(key, value) {
    const trigger = `[data-bio-record="${key}"] + .menu-select button`;
    await hit(trigger);
    const item = p.getByRole("option", { name: value || "请选择", exact: true });
    if (width < 1000) await item.tap();
    else await item.click();
    assert.equal(await p.locator(`[data-bio-record="${key}"]`).inputValue(), value);
  }
  assert.equal(
    await p
      .locator(".pl-svg text")
      .first()
      .evaluate((el) => getComputedStyle(el).stroke),
    "none",
  );
  const empty = async (page) => {
    const observation = await page.locator(".pl-lab [aria-current=step]").getAttribute("data-experiment-step");
    if (!["3", "5"].includes(observation)) {
      assert.equal(await page.locator("[data-bio-record]").count(), 0);
      await page.locator('.pl-lab [data-experiment-step="3"]').click();
    }
    assert.deepEqual(await page.locator("[data-bio-record]").evaluateAll((els) => els.map((el) => el.value)), [
      "",
      "",
      "",
    ]);
    assert.equal(await page.locator("[data-bio-prediction]:checked").count(), 0);
  };
  assert.doesNotMatch(await p.locator(".reasoning-card").innerText(), /净失水|净吸水|失水观察|液泡变[大小]/);
  await empty(p);
  await step(0);
  await hit("[data-bio-prediction]");
  assert.match(await p.locator("[data-prediction-result]").textContent(), /净流出/);
  await hit("[data-bio-focus=wall]");
  const size = () => p.locator('[data-vacuole="0"]').getAttribute("width").then(Number);
  const initial = await size();
  if (width === 1366 || width === 390) {
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.evaluate(() => {
      window.specimen = [...document.querySelectorAll(".pl-lab :is([data-slide],[data-cover],[data-cell])")];
    });
    await step(1);
    for (const i of [2, 4]) {
      await step(i);
      await p.waitForFunction(() => Number(document.querySelector("[data-flow]")?.getAttribute("width")) > 40);
      await step(i + 1);
      await p.waitForFunction((initial) => {
        const w = Number(document.querySelector('[data-vacuole="0"]').getAttribute("width"));
        return w < initial - 1 && w > initial - 37;
      }, initial);
      await p.waitForFunction(({ initial, i }) =>
        Number(document.querySelector('[data-vacuole="0"]').getAttribute("width")) === initial - (i === 2 ? 38 : 0),
        { initial, i });
    }
    assert.equal(await p.evaluate(() => window.specimen.length === 6 && window.specimen.every(n => n.isConnected)), true);
    await step(2);
    await step(3);
    await step(0);
    await step(5);
    await p.waitForTimeout(2200);
    assert.equal(await size(), initial);
    assert.equal(await p.locator("[data-flow]").count(), 0);
    await p.emulateMedia({ reducedMotion: "reduce" });
  }

  for (let i = 0; i < 6; i++) {
    await step(i);
    await fits();
    assert.ok((await ctx()).currentStep.includes(["装片", "清水", "引流", "失水", "清水", "复原"][i]));
    if (i === 3 || i === 5) {
      assert.ok(
        await p
          .locator(".pl-record")
          .evaluateAll((rows) => rows.length === 3 && rows.every((el) => el.getBoundingClientRect().height <= 60)),
        "每行记录应保持紧凑，避免全局 SVG 样式放大下拉箭头",
      );
      assert.equal(await p.locator(".pl-record .menu-select-trigger").count(), 3);
      if (width === 1366) {
        const first = p.locator(".pl-record .menu-select-trigger").first();
        await first.press("Enter");
        await first.press("ArrowDown");
        await first.press("Enter");
        assert.equal(await p.locator("[data-bio-record=vacuole]").inputValue(), "变小");
        await hit("[data-retry]");
      }
      await hit("[data-bio-check]");
      assert.equal(await p.locator("[data-result]").filter({ hasText: "请填写" }).count(), 3);
      await hit("[data-reference]");
      assert.equal(await p.locator("[data-result]").filter({ hasText: "未填写" }).count(), 3);
      await hit("[data-retry]");
      assert.equal((await size()) < initial, i === 3);
      assert.match(await p.locator("[data-record-reference]").textContent(), i === 3 ? /初始清水/ : /刚经历蔗糖/);
      for (const [k, v] of Object.entries({
        layer: i === 3 ? "与细胞壁分离" : "逐渐靠近细胞壁",
        cell: "变化较小",
        vacuole: i === 3 ? "变小" : "变大",
      }))
        await choose(k, v);
      await hit("[data-bio-check]");
      assert.equal(await p.locator("[data-result]").filter({ hasText: "正确" }).count(), 3);
    }
  }
  const feedback = p.locator("[data-bio-feedback]");
  await hit("[data-bio-check]");
  assert.match(await feedback.textContent(), /与教材预期一致/);
  const vac = p.locator("[data-bio-record=vacuole]");
  await choose("vacuole", "变小");
  assert.equal(await feedback.textContent(), "");
  await hit("[data-bio-check]");
  assert.match(await feedback.textContent(), /不同/);
  await choose("vacuole", "");
  await step(4);
  await step(5);
  assert.equal(await vac.inputValue(), "");
  await hit("[data-bio-check]");
  assert.match(await feedback.textContent(), /填写/);
  await choose("vacuole", "变大");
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
  if (width === 390) {
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await step(3);
    await step(4);
    assert.equal(await p.evaluate(() => document.querySelector(".pl-lab").motion != null), true);
    await hit(".phone-back");
    await p.waitForFunction(() => !state.hasGenerated);
    await hit('.grade-switch:visible [data-grade="junior"]');
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await p.evaluate(() => document.querySelector(".pl-lab")?.motion ?? null), null);
  }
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
  console.log("六步交互页面无异常，生成或导师请求为零");
  await routing();
  assert.deepEqual(errors, []);
} finally {
  await site.close();
}
