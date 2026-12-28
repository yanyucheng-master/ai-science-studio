import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { openSite } from "./helpers/page-harness.js";
const id = "plantPlasmolysis",
  subject = "生物";
const site = await openSite(fileURLToPath(new URL("../../", import.meta.url)));
const errors = [],
  calls = [];
async function open(width, height, url = site.base, reducedMotion = "reduce") {
  const ctx = await site.browser.newContext({
    viewport: { width, height },
    hasTouch: width < 1000,
    reducedMotion,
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

// 只用可见的 menu-select 触发器。原生 select 仅用于读回数据和核对可访问名称。
async function pick(page, key, value, keyboard = false) {
  const select = page.locator('[data-bio-record="' + key + '"]');
  const field = page.locator(".pl-field").filter({ has: select });
  const trigger = field.locator(".menu-select-trigger");
  const panel = field.locator("[role=listbox]");
  const touch = page.viewportSize().width < 1000;
  const activate = async (node) => (touch ? node.tap() : node.click());
  assert.equal(await trigger.count(), 1);
  await trigger.scrollIntoViewIfNeeded();
  if (keyboard) {
    await trigger.focus();
    await page.keyboard.press("Enter");
  } else await activate(trigger);
  await panel.waitFor({ state: "visible" });
  assert.equal(await trigger.getAttribute("aria-expanded"), "true");
  const option = panel.getByRole("option", { name: value || "请选择", exact: true });
  await option.scrollIntoViewIfNeeded();
  await page.waitForFunction((key) => {
    const row = document.querySelector('[data-bio-record="' + key + '"]').closest(".pl-field");
    const list = row.querySelector("[role=listbox]");
    return list.getAnimations().every((a) => a.playState !== "running");
  }, key);
  const bounds = await option.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const list = el.closest("[role=listbox]").getBoundingClientRect();
    const trigger = el.closest(".menu-select").querySelector("button").getBoundingClientRect();
    return {
      within: list.x >= -1 && list.y >= -1 && list.right <= innerWidth + 1 && list.bottom <= innerHeight + 1,
      anchored: Math.min(Math.abs(list.top - trigger.bottom - 6), Math.abs(trigger.top - list.bottom - 6)) < 2,
      accessible: [0.12, 0.5, 0.88].every((u) =>
        el.contains(document.elementFromPoint(rect.x + u * rect.width, rect.y + rect.height / 2)),
      ),
    };
  });
  assert.deepEqual(
    bounds,
    { within: true, anchored: true, accessible: true },
    key + " " + value + " 菜单定位及选项命中 " + JSON.stringify(bounds),
  );
  if (keyboard) {
    await page.keyboard.press("Home");
    const index = Number(await option.getAttribute("data-index"));
    for (let i = 0; i < index; i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert.ok(await trigger.evaluate((el) => el === document.activeElement));
  } else await activate(option);
  assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  assert.equal(await select.inputValue(), value);
  assert.equal(await field.locator(".menu-select-value").textContent(), value || "请选择");
  assert.equal(await panel.locator('[aria-selected="true"]').textContent(), value || "请选择");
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
  await pick(page, "vacuole", "变小");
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

// 在正常动效下记录浏览器每次实际绘制的 SVG 结构，测量轮廓而非只核对步骤编号。
function sampleFrames() {
  const image = document.querySelector("[data-pl-image]");
  const cells = [...image.querySelectorAll("[data-cell]")];
  const marker = cells[6];
  const history = Array.from({ length: 6 }, () => []);
  const get = (name) => image.querySelector("[data-" + name + "]");
  function record() {
    const step = Number(image.closest(".pl-lab").dataset.stage);
    const width = (selector) => marker.querySelector(selector).getBBox().width;
    const sample = {
      same: cells.length === 12 && cells.every((el, i) => get('cell="' + i + '"') === el),
      progress: Number(image.dataset.progress),
      volume: Number(get("liquid").getAttribute("width")),
      paper: Number(get("wick").getAttribute("width")),
      drop: get("drop").getAttribute("visibility") === "visible",
      flow:
        get("stream").getAttribute("visibility") === "visible" && get("flow").getAttribute("visibility") === "visible",
      wall: width(".pl-wall"),
      layer: width(".pl-layer"),
      vacuole: width(".pl-vacuole"),
      lens: Number(get("lens").getAttribute("opacity")),
      covered: Number(get("cover").getAttribute("opacity")),
      disabled: image.closest(".pl-lab").querySelector(".menu-select-trigger")?.disabled,
    };
    history[step].push(sample);
  }
  // menu-select 在它自己的 MutationObserver 中同步 disabled，等本批变更都送达。
  const observer = new MutationObserver(() => queueMicrotask(record));
  observer.observe(image, { attributes: true, attributeFilter: ["data-progress"] });
  window.plTrace = history;
  record();
}
async function motion(width, height) {
  const p = await open(width, height, site.base, "no-preference");
  const press = async (selector) => {
    const node = p.locator(selector).first();
    if (width < 1000) await node.tap();
    else await node.click();
  };
  await press('.grade-switch:visible [data-grade="senior"]');
  await press('.subject-tab[data-subject="生物"]');
  await press("#physicsPresetToggle");
  await press('[data-preset="' + id + '"]');
  await press("#generateButton");
  await p.waitForSelector("[data-pl-image]");
  await p.waitForFunction(
    () => !state.generating && !document.querySelector("#generationOverlay").classList.contains("show"),
  );
  await p.evaluate(sampleFrames);
  const step = (i) => press('.pl-lab [data-experiment-step="' + i + '"]');
  const settled = (i) =>
    p.waitForFunction(
      (i) => {
        const img = document.querySelector("[data-pl-image]");
        return img.closest(".pl-lab").dataset.stage === String(i) && Number(img.dataset.progress) === 1 && !img.raf;
      },
      i,
      { timeout: 16000 },
    );
  for (let i = 0; i < 6; i++) {
    if (i) await step(i);
    await settled(i);
    if (i === 3 || i === 5) assert.equal(await p.locator(".pl-record .menu-select-trigger:enabled").count(), 3);
    if (!i) {
      await press('[data-bio-prediction][value="净失水"]');
      await press("[data-check-prediction]");
    }
  }
  const history = await p.evaluate(() => window.plTrace);
  for (const [i, frames] of history.entries()) {
    assert.ok(
      frames.every((f) => f.same),
      "保持同组细胞",
    );
    const last = frames.at(-1);
    assert.equal(last.progress, 1);
    assert.equal(last.lens, i === 0 ? 0 : 1);
    assert.ok(
      frames.some((f) => f.progress > 0 && f.progress < 1),
      "每步都有中间画面 " + i,
    );
    if (!i) assert.ok(frames.some((f) => f.covered > 0 && f.covered < 1));
    if (i === 1) assert.ok(frames.some((f) => f.lens > 0 && f.lens < 1));
    const count = (property) => new Set(frames.map((f) => f[property])).size;
    const monotone = (property, direction) =>
      frames.every((f, j) => !j || (f[property] - frames[j - 1][property]) * direction >= -1e-4);
    if (i === 2 || i === 4) {
      const runs = frames.filter((f, j) => f.drop && !frames[j - 1]?.drop).length;
      assert.equal(runs, 3, "三次示意滴液");
      assert.ok(frames.some((f) => f.flow && f.paper > 0) && count("paper") > 10 && monotone("paper", 1));
      assert.ok(count("volume") > 10 && monotone("volume", i === 2 ? 1 : -1));
      const moved = (prop) => frames.findIndex((f) => f[prop] !== frames[0][prop]);
      assert.ok(moved("volume") > 0 && moved("vacuole") > moved("volume"), "先换液再出现细胞反应");
    }
    if (i === 3 || i === 5) {
      assert.ok(frames.some((f) => f.disabled) && !last.disabled);
      const change = (name) => Math.abs(last[name] - frames[0][name]);
      assert.ok(change("wall") > 0 && change("layer") > change("wall") * 5);
      for (const key of ["layer", "vacuole", "wall"]) {
        assert.ok(monotone(key, i === 3 ? -1 : 1) && count(key) > 10);
        assert.ok(Math.abs(frames[0][key] - history[i - 1].at(-1)[key]) < 0.001, "相邻步骤轮廓连续");
      }
    }
  }
  const table = history.map((rows) => {
    const f = rows.at(-1);
    return [rows.length, f.volume, f.wall, f.layer, f.vacuole].map((v) => Number(v.toFixed(2)));
  });
  console.log(width, "六步采样数、溶液标记宽度、壁/原生质层/液泡 SVG 宽度", JSON.stringify(table));
  assert.deepEqual(table[1].slice(1), table[5].slice(1));
  await step(1);
  await settled(1);
  await step(2);
  await p.waitForFunction(() => Number(document.querySelector("[data-pl-image]").dataset.progress) > 0.1);
  await step(5);
  await settled(5);
  await step(3);
  await settled(3);
  await press("[data-replay]");
  await p.waitForFunction(() => {
    const t = Number(document.querySelector("[data-pl-image]").dataset.progress);
    return t > 0.1 && t < 0.9;
  });
  await press("[data-experiment-reset]");
  await settled(0);
  await p.waitForTimeout(300);
  const reset = await p.evaluate(() => {
    const image = document.querySelector("[data-pl-image]");
    return [
      image.dataset.loss,
      image.dataset.solution,
      image.raf,
      document.querySelectorAll(".pl-lab .menu-select, [data-bio-prediction]:checked").length,
    ];
  });
  assert.deepEqual(reset, ["0.0000", "0.0000", 0, 0]);
  if (width === 390) {
    // 演示到一半返回改题并切学段：旧装片停下，再进来时当前步是画好的，菜单仍可用
    await step(3);
    await settled(3);
    await press("[data-replay]");
    await p.waitForFunction(() => Number(document.querySelector("[data-pl-image]").dataset.progress) > 0.1);
    await press(".phone-back");
    await p.waitForFunction(() => !state.hasGenerated);
    await press('.grade-switch:visible [data-grade="junior"]');
    await p.waitForTimeout(200);
    const left = () => p.evaluate(() => [document.querySelector("[data-pl-image]")?.raf ?? 0, document.querySelector("[data-pl-image]")?.dataset.progress]);
    const [raf, progress] = await left();
    assert.equal(raf, 0, "离开后不再逐帧绘制");
    await p.waitForTimeout(300);
    assert.equal((await left())[1], progress);
    await press('.grade-switch:visible [data-grade="senior"]');
    await press('.subject-tab[data-subject="生物"]');
    await press("#physicsPresetToggle");
    await press('[data-preset="' + id + '"]');
    await press("#generateButton");
    await p.waitForFunction(
      () => state.hasGenerated && !state.generating && !document.querySelector("#generationOverlay").classList.contains("show"),
    );
    await step(3);
    await settled(3);
    await pick(p, "vacuole", "变小");
  }
  await p.context().close();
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

  const empty = async (page) => {
    assert.equal(await page.locator("[data-bio-prediction]:checked").count(), 0);
    assert.ok(await page.locator("[data-bio-record]").evaluateAll((nodes) => nodes.every((n) => n.value === "")));
    assert.equal(await page.locator("[data-verdict]:not(:empty)").count(), 0);
  };
  const record = (k) => p.locator('[data-bio-record="' + k + '"]');
  const check = () => hit("[data-bio-check]");
  const outcomes = () => p.locator("[data-verdict]").evaluateAll((els) => els.map((el) => el.dataset.outcome));
  const noRecords = async () => {
    assert.equal(await p.locator(".pl-record, [data-bio-check]").count(), 0);
    assert.equal(await p.locator(".pl-lab .menu-select-trigger").count(), 0);
  };
  await noRecords();
  await empty(p);
  assert.equal(await p.locator(".pl-lab details[open]").count(), 0);
  assert.equal(
    await p.locator("#reasoning-card .formula-spotlight:visible, #genericPhysicsDescription:visible").count(),
    0,
  );
  assert.equal(await p.locator(".reason-step:not(.active) p:visible").count(), 0);
  assert.equal(
    await p
      .locator(".pl-svg text")
      .first()
      .evaluate((el) => getComputedStyle(el).stroke),
    "none",
  );
  await hit("[data-check-prediction]");
  assert.match(await p.locator("[data-forecast]").textContent(), /先选择/);
  await hit('[data-bio-prediction][value="净吸水"]');
  assert.equal(await p.locator("[data-forecast]").textContent(), "");
  await hit("[data-check-prediction]");
  assert.match(await p.locator("[data-forecast]").textContent(), /再想.*净流出/);
  await hit('[data-bio-prediction][value="净失水"]');
  await hit("[data-check-prediction]");
  assert.match(await p.locator("[data-forecast]").textContent(), /正确.*净流出/);
  const size = () => p.locator('[data-vacuole="6"]').evaluate((el) => el.getBBox().width);
  const initial = await size();
  const quiet = async () => {
    assert.equal(await p.locator("[data-pl-image]").getAttribute("data-progress"), "1.0000");
    assert.equal(await p.locator("[data-pl-image]").evaluate((el) => el.raf), 0);
  };
  const stateOf = async (i) => {
    await fits();
    await quiet();
    assert.ok((await ctx()).currentStep.includes(["装片", "清水", "引流", "失水", "清水", "复原"][i]));
    assert.equal(await p.locator("#reasonProgress").textContent(), String(i + 1));
    assert.equal(await p.locator("[data-bio-prediction]").count(), i === 0 ? 2 : 0);
    if (i !== 3 && i !== 5) await noRecords();
  };
  for (let i = 0; i <= 3; i++) {
    await step(i);
    await stateOf(i);
    if (i === 1) {
      await hit("[data-bio-focus=wall]");
      assert.equal(await p.locator("[data-pl-image]").getAttribute("data-highlight"), "wall");
      await hit("[data-bio-focus=wall]");
    }
  }
  const menuGeometry = async () => {
    const rows = p.locator(".pl-record");
    assert.ok(
      await rows.evaluateAll(
        (nodes) =>
          nodes.length === 3 &&
          nodes.every((el) => {
            const t = el.querySelector(".menu-select-trigger"),
              svg = t.querySelector("svg");
            const r = svg.getBoundingClientRect();
            return (
              el.querySelectorAll(".menu-select").length === 1 &&
              r.width >= 9 &&
              r.width <= 13 &&
              r.height <= 13 &&
              el.getBoundingClientRect().height <= 60 &&
              t.getBoundingClientRect().height >= 40 &&
              el.querySelector("select").getAttribute("aria-hidden") === "true"
            );
          }),
      ),
      "三项各有一个菜单，箭头、焦点与收起高度正常",
    );
    assert.equal(await p.locator(".pl-lab .menu-select-trigger").count(), 3);
    assert.equal(await p.locator("[data-verdict]:not(:empty)").count(), 0);
  };
  await menuGeometry();
  if (width === 390 || width === 844) {
    const trigger = p.locator(".pl-record .menu-select-trigger").first();
    await trigger.scrollIntoViewIfNeeded();
    await trigger.tap();
    assert.equal(await trigger.getAttribute("aria-expanded"), "true");
    // 找到布局实际使用的滚动层。滚动后菜单必须关闭，不能留在旧坐标。
    const moved = await trigger.evaluate((el) => {
      const top = el.getBoundingClientRect().top;
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        if (parent.scrollHeight - parent.clientHeight < 18) continue;
        parent.scrollBy({ top: parent.scrollTop > 18 ? -16 : 16, behavior: "instant" });
        if (Math.abs(top - el.getBoundingClientRect().top) > 5) return true;
      }
      return false;
    });
    assert.ok(moved);
    await p.waitForFunction(() => !window.MasterLabMenuSelect.open);
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
  }
  assert.ok((await size()) < initial);
  assert.match(await p.locator("[data-record-reference]").textContent(), /初始清水/);
  const feedback = p.locator("[data-bio-feedback]");
  await pick(p, "vacuole", "变大", width === 1366);
  await check();
  assert.deepEqual(await outcomes(), ["wrong", "missing", "missing"]);
  assert.match(await feedback.textContent(), /原生质层、细胞大小/);
  assert.match(await p.locator("[data-verdict=vacuole]").textContent(), /变小.*净流出/);
  await hit("[data-reference]");
  assert.deepEqual(await outcomes(), ["answer", "answer", "answer"]);
  assert.equal(await record("vacuole").inputValue(), "变大");
  await hit("[data-retry]");
  await empty(p);
  for (const [key, value] of [
    ["vacuole", "变小"],
    ["layer", "与细胞壁分离"],
    ["cell", "变化较小"],
  ])
    await pick(p, key, value, width === 1366);
  await check();
  assert.deepEqual(await outcomes(), ["correct", "correct", "correct"]);
  assert.match(await feedback.textContent(), /与教材预期一致/);
  assert.match(await p.locator("[data-verdict=layer]").textContent(), /收缩/);
  await step(4);
  await stateOf(4);
  await step(5);
  await stateOf(5);
  await menuGeometry();
  assert.equal(await size(), initial);
  assert.match(await p.locator("[data-record-reference]").textContent(), /刚经历蔗糖/);
  await pick(p, "layer", "逐渐靠近细胞壁");
  await pick(p, "cell", "变化较小");
  await pick(p, "vacuole", "变大");
  await check();
  assert.deepEqual(await outcomes(), ["correct", "correct", "correct"]);
  assert.match(await p.locator("[data-verdict=layer]").textContent(), /吸水/);
  await pick(p, "vacuole", "变小");
  assert.equal(await feedback.textContent(), "");
  assert.deepEqual(await outcomes(), ["", "", ""]);
  await check();
  assert.deepEqual(await outcomes(), ["wrong", "correct", "correct"]);
  assert.match(await feedback.textContent(), /不同/);
  await pick(p, "vacuole", "");
  assert.equal(await feedback.textContent(), "");
  await step(3);
  assert.equal(await record("vacuole").inputValue(), "变小");
  assert.deepEqual(await outcomes(), ["correct", "correct", "correct"]);
  await step(5);
  const vac = record("vacuole");
  assert.equal(await vac.inputValue(), "");
  await check();
  assert.match(await feedback.textContent(), /填写中央液泡/);
  await pick(p, "vacuole", "变大");
  if (width === 1366) {
    await submit(q.replace("0.3", "0.5"));
    await p.waitForTimeout(250);
    assert.equal(await vac.inputValue(), "变大");
    assert.equal(await p.locator("[data-bio-check]").count(), 1);
    await entry.fill(q);
  }
  const first = p.locator(".pl-record .menu-select-trigger").first();
  await first.focus();
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Escape");
  assert.equal(await first.getAttribute("aria-expanded"), "false");
  assert.ok(await first.evaluate((el) => el === document.activeElement));
  await fits();
  await hit("#favoriteButton");
  await hit("#shareButton");
  await p.waitForFunction(() => window.copyURL?.startsWith(location.origin));
  const url = await p.evaluate(() => window.copyURL);
  const other = await open(width, height, url);
  await ready(other);
  const verify = async (page) => {
    await empty(page);
    await page.locator('.pl-lab [data-experiment-step="5"]').click();
    await empty(page);
    await page.locator('.pl-lab [data-experiment-step="3"]').click();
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
  await empty(p);
  await step(5);
  await empty(p);
  await pick(p, "vacuole", "变大");
  await pick(p, "layer", "逐渐靠近细胞壁");
  await pick(p, "cell", "变化较小");
  await check();
  assert.deepEqual(await outcomes(), ["correct", "correct", "correct"], "未填第4步也可以独立核对第6步");
  await step(3);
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
  await motion(1366, 900);
  await motion(390, 844);
  await motion(844, 390);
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
