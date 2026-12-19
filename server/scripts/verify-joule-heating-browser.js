// Local-only smoke and state checks. No profiles, credentials or AI providers.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../../", import.meta.url)),
  web = resolve(root, "web"),
  out = process.env.JOULE_QA_OUTPUT || resolve(root, "artifacts/joule-heating");
await mkdir(out, { recursive: true });
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://local").pathname;
  if (pathname.startsWith("/api/")) {
    report.api.push(pathname);
    res.writeHead(503);
    res.end();
    return;
  }
  if (pathname === "/health") {
    res.setHeader("Content-Type", "application/json");
    res.end('{"ok":true,"aiConfigured":false}');
    return;
  }
  if (pathname === "/away") {
    res.setHeader("Content-Type", "text/html");
    res.end("<title>Local away</title>BFCache navigation");
    return;
  }
  const p = resolve(web, pathname.slice(1) || "index.html");
  if (!p.startsWith(web + sep)) {
    res.writeHead(400);
    res.end();
    return;
  }
  try {
    let data = await readFile(p);
    if (extname(p) === ".html")
      data = data
        .toString()
        .replace(/<link\b[^>]*href="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>/g, "");
    if (extname(p) === ".css")
      data = data.toString().replace(/@import\s+url\([^)]*fonts\.googleapis\.com[^)]*\);?/g, "");
    res.writeHead(200, {
      "Content-Type":
        {
          ".js": "text/javascript",
          ".css": "text/css",
          ".html": "text/html",
          ".json": "application/json",
          ".svg": "image/svg+xml",
          ".png": "image/png",
          ".woff2": "font/woff2",
          ".ico": "image/x-icon",
        }[extname(p)] || "application/octet-stream",
      "Content-Security-Policy":
        "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; font-src 'self'",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
  }),
  report = {
    sourceSHA: process.env.JOULE_SOURCE_SHA || "uncommitted",
    browser: browser.version(),
    checks: [],
    errors: [],
    api: [],
    screenshots: [],
    layouts: [],
  };
let secondary;
const contexts = [];
const check = (v, s) => {
  assert.ok(v, s);
  report.checks.push(s);
  console.log("PASS", s);
};
async function context(width = 1366, height = 1000, { engine = browser, routing = true } = {}) {
  const c = await engine.newContext({
    viewport: { width, height },
    hasTouch: width <= 844,
    isMobile: width <= 844,
    reducedMotion: "reduce",
  });
  contexts.push(c);
  if (routing)
    await c.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.pathname.startsWith("/api/")) {
        report.api.push(u.pathname);
        return r.fulfill({ status: 503, body: "" });
      }
      return u.origin === base ? r.continue() : r.fulfill({ status: 204, body: "" });
    });
  await c.addInitScript((base) => {
    window.MASTER_LAB_API_URL = base;
    window.MASTER_LAB_SHORT_SHARE_API = "";
    window.__copies = [];
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text) => window.__copies.push(text) },
    });
    window.addEventListener("pageshow", (e) => (window.__persisted = e.persisted));
  }, base);
  c.on("page", (p) => {
    p.on("pageerror", (e) => {
      (report.uncaught ||= []).push(e.message);
      report.errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") report.errors.push(m.text());
    });
  });
  return c;
}

const stove = "一只电炉接在 220V 电路中，电阻为 44Ω，通电 10 分钟产生多少热量？";
async function generate(p, q) {
  if (!(await p.locator("#questionInput").isVisible()) && (await p.locator(".phone-back").isVisible()))
    await p.locator(".phone-back").click();
  await p.locator("#questionInput").fill(q);
  await p.locator("#generateButton").click();
  await p.waitForFunction(
    (q) =>
      state.hasGenerated &&
      state.generatedQuestion === q &&
      !document.querySelector("#generateButton").classList.contains("loading") &&
      !document.querySelector("#generationOverlay").classList.contains("show"),
    q,
  );
}
async function seek(p, i) {
  await p.locator(`[data-experiment-step="${i}"]`).click();
  await p.waitForFunction(
    (i) => document.querySelector("[data-joule-step]").textContent.includes("第" + (i + 1) + "步"),
    i,
  );
}
const model = (p) => p.evaluate(() => buildGenericContent().model);
async function copy(p) {
  const before = await p.evaluate(() => __copies.length);
  await p.locator("#shareButton").click();
  await p.waitForFunction((n) => __copies.length > n, before);
  return p.evaluate(() => __copies.at(-1));
}
async function apply(p, { drive, R, time, unit, constraint } = {}) {
  const d = p.locator(".jl-compare");
  if (!(await d.getAttribute("open"))) await d.locator("summary").click();
  const f = p.locator("[data-joule-form]");
  if (constraint) await f.locator("[name=constraint]").selectOption(constraint);
  for (const [name, v] of Object.entries({ drive, resistance: R, time }))
    if (v !== undefined) await f.locator(`[name=${name}]`).fill(String(v));
  if (unit) await f.locator("[name=unit]").selectOption(unit);
  const touch = await p.evaluate(() => navigator.maxTouchPoints > 0);
  await (touch ? f.locator("button[type=submit]").tap() : f.locator("button[type=submit]").click());
}
try {
  const c = await context(),
    p = await c.newPage();
  await p.goto(base);
  await p.waitForFunction(() => !!window.MasterLabJouleHost);
  await p.locator('[data-grade="junior"]').first().click();
  for (const [q, want] of [
    ["一个纯电阻，电阻10Ω，电流恒定为2 A，通电10 s，求产生的热量。", 400],
    ["一个纯电阻，电阻为10Ω，电流恒定为2 A，通电10 s，求产生的热量。", 400],
    ["恒定电流2 A通过阻值不变的2 Ω电阻丝，通电1 min，求该电阻丝产生的热量。", 480],
    ["电流2A，电阻2Ω，通电1min，求热量。", 480],
    ["求热量。电压=12V，电阻16Ω，通电20s。", 180],
    ["恒定2A通过5Ω电阻，通电60s，求该电阻产生的热量。", 1200],
    ["恒定1A通过5Ω电阻，通电60s，求该电阻产生的热量。", 300],
    ["恒定2A通过5Ω电阻，通电120s，求该电阻产生的热量。", 2400],
    [stove, 660000],
  ]) {
    await generate(p, q);
    await seek(p, 3);
    const tutor = await p.evaluate(() => buildMasterLabAIContext());
    check(
      tutor.originalQuestion === q && tutor.deterministicResult.resultText.includes(want + " J"),
      "tutor keeps input and heat",
    );
    check((await model(p)).Q === want, `normal generate and fourth step ${want}J`);
    check(
      (await p.locator("[data-joule-explanation]").textContent()).includes(String(want)),
      `visible fourth answer ${want}`,
    );
  }
  check(
    await p.evaluate((q) => state.generatedQuestion === q, stove),
    "bank question exact original preserved",
  );
  await seek(p, 1);
  check(
    (await p.locator("[data-joule-explanation]").textContent()).includes("600s"),
    "minutes explicitly convert to600s",
  );
  await apply(p, { time: 20 });
  check((await model(p)).Q === 1320000, "time comparison applies independently");
  const link = await copy(p);
  await p.locator("#favoriteButton").click();
  check(
    await p.evaluate((q) => {
      // 1.4 收藏主键由当前参数生成，附加字段保留可重置的原题。
      const r = JSON.parse(localStorage.getItem("master-lab-favorites-v1")).find(
        (r) => r.jouleComparison?.originalQuestion === q,
      );
      const parsed = window.MasterLabJouleQuestions.parse(r.question);
      return (
        parsed.ok &&
        parsed.fixed.time === 20 &&
        parsed.fixed.unit === "min" &&
        r.jouleComparison.mode.time === 20 &&
        r.jouleComparison.mode.unit === "min" &&
        r.jouleComparison.mode.constraint === "U" &&
        r.jouleComparison.params.join(",") === "220,44"
      );
    }, stove),
    "favorite stores original and current time",
  );
  const ic = await context(),
    ip = await ic.newPage();
  await ip.goto(link);
  await ip.waitForFunction(() => state.hasGenerated);
  check(
    (await model(ip)).Q === 1320000 && (await ip.evaluate((q) => state.generatedQuestion === q, stove)),
    "independent share restores original and time comparison",
  );
  await ip.reload();
  await ip.waitForFunction(() => state.hasGenerated);
  check((await model(ip)).Q === 1320000, "refresh retains encoded comparison");
  await ip.locator("[data-experiment-reset]").click();
  check((await model(ip)).Q === 660000, "share reset returns original10minutes");
  await apply(p, { constraint: "I", drive: 2, R: 5, time: 10, unit: "s" });
  check((await model(p)).Q === 200, "fixed I 5ohm200");
  await apply(p, { R: 10 });
  check((await model(p)).Q === 400, "fixed I10ohm400");
  await apply(p, { constraint: "U", drive: 10 });
  check((await model(p)).Q === 100, "explicit fixedU10V same10ohm100");
  await apply(p, { R: 5 });
  check((await model(p)).Q === 200, "fixedU5ohm200");
  const linkB = await copy(p);
  await ip.goto(linkB);
  await ip.waitForFunction(
    () => state.hasGenerated && state.p2 === 5 && state.extraFixed.jouleHeating.constraint === "U",
  );
  check((await model(ip)).Q === 200, "share restores changed I/U constraint");
  await ip.goto(link);
  await ip.waitForFunction(() => state.hasGenerated && state.extraFixed.jouleHeating.time === 20);
  check((await model(ip)).Q === 1320000, "A B A imports active share correctly");
  const before = report.api.length;
  for (const bad of [
    "恒定2A通过5Ω电阻，求热量。",
    "电动机端电压10V，电流2A，通电60s，求绕组产生的热量。",
    "恒定2A通过5Ω电阻，通电60s，求热量。求温度。",
    "恒定2A通过5Ω电阻，通电60s，求热量。<b>标记</b>",
  ]) {
    const saved = await p.evaluate(() => ({ a: state.p1, r: state.p2, t: state.time }));
    await p.locator("#questionInput").fill(bad);
    await p.locator("#generateButton").click();
    await p.waitForFunction(() => document.querySelector("#parseFeedback.error.show"));
    check(
      await p.evaluate((s) => state.p1 === s.a && state.p2 === s.r && state.time === s.t, saved),
      "refusal preserves graph parameters and step",
    );
    const ai = await p.evaluate(() => buildMasterLabAIContext());
    check(
      ai.originalQuestion === bad && !ai.formula && !ai.deterministicResult.resultText,
      "invalid question tutor has only new question and gap",
    );
    check((await p.locator("#parseFeedback b").count()) === 0, "refusal treats user markup as text");
  }
  check(report.api.length === before, "all local refusals zeroAI");
  await generate(p, "一个电阻两端电压为6V，电阻为3Ω，求电流。");
  check(await p.evaluate(() => state.physicsTemplate === "circuit"), "old Ohm normal entry retained");
  await generate(p, "小灯泡两端电压为2.5V，通过的电流为0.3A，求电功率。");
  check(await p.evaluate(() => activeGenericId() === "lampPower"), "old lamp normal entry retained");
  for (const view of ["resistance", "current"]) {
    await generate(
      p,
      await p.evaluate(
        (v) =>
          MasterLabJouleQuestions.question(2, 5, {
            ...MasterLabJouleQuestions.defaults(),
            time: 10,
            view: v,
          }),
        view,
      ),
    );
    await p
      .locator(".jl-prediction input")
      .nth(view === "current" ? 0 : 1)
      .check();
    await p.locator("[data-joule-observe]").click();
    await p.locator("[data-joule-check]").click();
    check(
      (await p.locator("[data-joule-feedback]").textContent()).includes("一致"),
      view + " prediction observation explanation",
    );
    await p.locator(".jl-prediction input").last().check();
    check((await p.locator("[data-joule-feedback]").textContent()) === "", view + " editing clears verdict");
    await seek(p, 3);
    const m = await model(p);
    check(
      m.pair.Q1 === 200 && m.pair.Q2 === (view === "current" ? 50 : 400),
      view + " inside container heat",
    );
    await p.locator("[data-experiment-reset]").click();
    check((await p.locator(".jl-prediction input:checked").count()) === 0, view + " reset clears prediction");
  }
  for (const [w, h] of [
    [1366, 1000],
    [820, 1180],
    [390, 844],
    [360, 844],
    [844, 390],
  ]) {
    const lc = await context(w, h),
      lp = await lc.newPage();
    await lp.goto(base);
    await lp.waitForFunction(() => !!window.MasterLabJouleHost);
    await generate(lp, "恒定2A通过5Ω电阻，通电60s，求热量。");
    await seek(lp, 3);
    await apply(lp, { drive: 1 });
    check((await model(lp)).Q === 300, `${w} focused numeric direct apply300J`);
    check(
      await lp.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      `${w} no page overflow`,
    );
    await lp.locator("[data-experiment-reset]").click();
    check((await model(lp)).Q === 1200, `${w} reset1200J`);
    if ([1366, 390].includes(w)) {
      const name = `calculation-${w}.png`;
      await lp.locator(".experiment-card").screenshot({ path: resolve(out, name) });
      report.screenshots.push(name);
    }
    await lp.locator("[data-joule-case=current]").click();
    await lp.waitForFunction(
      () =>
        state.extraFixed.jouleHeating.view === "current" &&
        !document.querySelector("#generationOverlay").classList.contains("show"),
    );
    await lp.locator("[data-joule-observe]").click();
    await seek(lp, 3);
    check(
      await lp.locator("[data-joule-diagram] svg").evaluate((svg) => {
        const r = svg.getBoundingClientRect(),
          v = svg.closest(".generic-physics-visual").getBoundingClientRect();
        return (
          r.top >= v.top - 1 && r.bottom <= v.bottom + 1 && r.left >= v.left - 1 && r.right <= v.right + 1
        );
      }),
      w + " entire apparatus within scene bounds",
    );
    check((await lp.locator("[data-joule-external]").count()) === 1, `${w} external shunt exists`);
    if ([1366, 390].includes(w)) {
      const name = `apparatus-${w}.png`;
      await lp.locator(".experiment-card").screenshot({ path: resolve(out, name) });
      report.screenshots.push(name);
    }
  }
  for (const q of [
    "平面镜成像，物体距镜面20cm，物高5cm，求像距和物像距离及像高。背景介绍电炉的热量。",
    "电炉的热量关系在展板上。平面镜成像，物体距镜面20cm，物高5cm，求像距和物像距离及像高。",
  ]) {
    await generate(p, q);
    check(
      await p.evaluate(() => activeGenericId() === "planeMirror"),
      "ordinary mirror ask not hijacked by heat background",
    );
  }
  await p.locator(".favorite-item").filter({ hasText: "焦耳定律" }).first().click();
  await generate(p, "一个电阻两端电压为6V，电阻为3Ω，求电流。");
  await generate(p, stove);
  check(
    (await model(p)).Q === 660000,
    "discarded favorite selection cannot reapply comparison after another generated problem",
  );
  await p.locator(".favorite-item").filter({ hasText: "焦耳定律" }).first().click();
  await p.locator("#generateButton").click();
  await p.waitForFunction(
    () =>
      state.hasGenerated &&
      activeGenericId() === "jouleHeating" &&
      !document.querySelector("#generationOverlay").classList.contains("show"),
  );
  check(
    (await model(p)).Q === 1320000 && (await p.evaluate((q) => state.generatedQuestion === q, stove)),
    "favorite actual load+generate restores original and comparison",
  );
  await p.reload();
  await p.waitForFunction(() => !!window.MasterLabJouleHost);
  await p.locator(".favorite-item").filter({ hasText: "焦耳定律" }).first().click();
  check((await p.locator("#questionInput").inputValue()) === stove, "favorite reload keeps original wording");
  await p.locator("#generateButton").click();
  await p.waitForFunction(() => state.hasGenerated && !document.querySelector("#generationOverlay.show"));
  check((await model(p)).Q === 1320000, "favorite reload restores compared time");
  await p.locator("[data-experiment-reset]").click();
  check((await model(p)).Q === 660000, "favorite reload reset uses original conditions");
  await apply(p, { time: 20 });
  await seek(p, 2);
  const retained = await p.evaluate(() => ({
    time: state.time,
    p1: state.p1,
    p2: state.p2,
    f: JSON.stringify(state.extraFixed.jouleHeating),
  }));
  await p.locator("#aiTutorEntryButton").click();
  await p.locator("#aiTutorBackButton").click();
  check(
    await p.evaluate(
      (s) =>
        state.time === s.time &&
        state.p1 === s.p1 &&
        state.p2 === s.p2 &&
        JSON.stringify(state.extraFixed.jouleHeating) === s.f,
      retained,
    ),
    "tutor roundtrip keeps current time constraint parameters and step",
  );
  const aiContext = await p.evaluate(() => buildMasterLabAIContext());
  check(
    aiContext.deterministicResult.metrics.includes("1200s") &&
      aiContext.deterministicResult.resultText.includes("1320000"),
    "tutor context names current holds and deterministic result",
  );
  await p.locator('.subject-tab[data-subject="化学"]').click();
  await p.locator('.subject-tab[data-subject="物理"]').click();
  check((await model(p)).Q === 1320000, "subject roundtrip keeps comparison");
  await p.locator("#fullscreenButton").click();
  await p.locator(".jl-compare summary").scrollIntoViewIfNeeded();
  check(await p.locator(".jl-compare summary").isVisible(), "fullscreen comparison controls reachable");
  await p.locator("#fullscreenButton").click();
  await p.locator('[data-experiment-step="3"]').focus();
  await p.keyboard.press("Enter");
  check(
    (await p.locator("[data-joule-step]").textContent()).includes("第4步"),
    "keyboard Enter selects step",
  );
  await generate(p, "一个电阻两端电压为6V，电阻为3Ω，求电流。");
  await p.locator('[data-grade="junior"]').first().click();
  await p.locator("#physicsPresetToggle").click();
  await p.locator('[data-preset="jouleHeating"]').click();
  check(
    (await p.locator("#questionInput").inputValue()).includes("电阻"),
    "junior physics menu provides checked question",
  );
  await p.locator("#generateButton").click();
  await p.waitForFunction(
    () =>
      state.hasGenerated &&
      activeGenericId() === "jouleHeating" &&
      !document.querySelector("#generationOverlay").classList.contains("show"),
  );
  check((await model(p)).Q === 1200, "junior menu normal generate1200J");
  const mc = await context(),
    mp = await mc.newPage();
  await mc.route("**/ai-tutor.js*", (r) =>
    r.fulfill({ status: 200, contentType: "text/javascript", body: "// deliberately missing tutor" }),
  );
  await mp.goto(base);
  await mp.waitForFunction(() => !!window.MasterLabJouleHost);
  await generate(mp, stove);
  const calls = report.api.length;
  await mp.locator("#questionInput").fill("电流2A通过5Ω电阻，求热量。");
  await mp.locator("#generateButton").click();
  await mp.waitForFunction(() => document.querySelector("#parseFeedback.error.show"));
  check(
    (await mp.locator("#parseFeedback").textContent()).includes("通电时间") && (await model(mp)).Q === 660000,
    "missing tutor local refusal retains exact gap and old model",
  );
  check(report.api.length === calls, "missing tutor zero AI");
  for (const [input, template, answer] of [
    ["课堂展板介绍了电热现象。一个纯电阻两端电压为7.2 V，电阻为9 Ω，求通过该电阻的电流。", "circuit", 0.8],
    [
      "课堂展板介绍了电热现象。小灯泡工作时两端电压为2.4 V，通过的电流为0.35 A，求小灯泡的实际功率。",
      "lampPower",
      0.84,
    ],
  ]) {
    const control = input.slice(input.indexOf("。") + 1);
    const isolated = await context();
    const testPage = await isolated.newPage();
    await testPage.goto(base);
    await testPage.locator('[data-grade="junior"]').first().click();
    const initialCount = report.api.length;
    const request = testPage.waitForRequest(
      (r) => new URL(r.url()).pathname === "/api/v1/experiment/generate",
    );
    await testPage.locator("#questionInput").fill(input);
    await testPage.locator("#generateButton").click();
    await request;
    await testPage.waitForFunction(() => !document.querySelector("#generateButton.loading"));
    check(
      report.api.length === initialCount + 1 && (await testPage.evaluate(() => !state.hasGenerated)),
      "existing background route uses a single mocked fallback",
    );
    await generate(testPage, control);
    const actual = await testPage.evaluate(() => ({
      id: activeGenericId() || state.physicsTemplate,
      value:
        activeGenericId() === "lampPower" ? buildGenericContent().model.metrics[2] : circuitModel().current,
    }));
    check(
      actual.id === template &&
        Math.abs(actual.value - answer) < 1e-10 &&
        report.api.length === initialCount + 1,
      "without background: " + template + " " + answer,
    );
    await isolated.close();
  }
  const oc = await context(),
    op = await oc.newPage();
  await op.goto(base);
  await op.waitForFunction(() => !!window.MasterLabAITutor);
  const previous = report.api.length;
  const mock = op.waitForRequest((r) => new URL(r.url()).pathname === "/api/v1/experiment/generate");
  await op.locator("#questionInput").fill("焦耳定律是什么？");
  await op.locator("#generateButton").click();
  await mock;
  await op.waitForFunction(() => !document.querySelector("#generateButton").classList.contains("loading"));
  check(report.api.length > previous, "ordinary concept retains mocked fallback");
  report.concept = { requests: report.api.length - previous, responseStatus: 503 };
  // B4 的两道反求题应进入普通回退，不显示正向计算或沿用旧实验的答案。
  const bank = JSON.parse(await readFile(resolve(root, "server/eval/local-template-bank.json"), "utf8"));
  const boundaries = bank.filter((item) => item.target === "jouleHeating");
  assert.ok(boundaries.length >= 2);
  for (const { q } of boundaries) {
    const isolated = await context();
    const boundary = await isolated.newPage();
    await boundary.goto(base);
    await boundary.locator('[data-grade="junior"]:visible').first().click();
    const count = report.api.length;
    const response = boundary.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/v1/experiment/generate",
    );
    await boundary.locator("#questionInput").fill(q);
    await boundary.locator("#generateButton").click();
    assert.equal((await response).status(), 503);
    await boundary.waitForFunction(() => !document.querySelector("#generateButton.loading"));
    check(
      report.api.length === count + 1 && (await boundary.evaluate(() => !state.hasGenerated)),
      "inverse question uses only mocked fallback: " + q,
    );
    await isolated.close();
  }
  const bc = await context(1366, 1000, { routing: false }),
    bp = await bc.newPage();
  await bp.goto(link);
  await bp.waitForFunction(() => state.hasGenerated && activeGenericId() === "jouleHeating");
  await apply(bp, { time: 30 });
  await bp.goto(base + "/away");
  await bp.goBack({ waitUntil: "commit" });
  await bp.waitForFunction(() => !!window.MasterLabJouleHost);
  report.bfcache = {
    persisted: await bp.evaluate(() => window.__persisted),
    result: await bp.evaluate(() =>
      state.hasGenerated && activeGenericId() === "jouleHeating" ? buildGenericContent().model.Q : null,
    ),
  };
  if (report.bfcache.persisted)
    check(report.bfcache.result === 1980000, "actual BFCache return retains comparison");
  else report.bfcache.status = "not-hit in this environment; not counted as verified";
  check(!report.uncaught?.length, "no uncaught page errors");
  report.complete = true;
} catch (error) {
  report.failure = error.stack;
  throw error;
} finally {
  await writeFile(resolve(out, "report.json"), JSON.stringify(report, null, 2));
  for (const c of contexts) await c.close().catch(() => {});
  await browser.close();
  server.close();
  console.log(
    JSON.stringify({
      checks: report.checks.length,
      complete: !!report.complete,
      api: report.api.length,
      out,
    }),
  );
}
