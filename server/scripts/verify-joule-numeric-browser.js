// 与 #21 同题面对照。每次先生成已知答案的旧题，再从正常入口提交新题并主动追问。
import { writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { openSite } from "./helpers/page-harness.js";
import { repoRoot } from "./helpers/template-registry.js";

const resistance = (value) => "电流2A，电阻" + value + "Ω，通电10s，求热量。";
const time = (value) => "电流2A，电阻1Ω，通电" + value + "s，求热量。";
const list = [
  ["JPR-01", resistance("10²"), "上标"],
  ["JPR-02", resistance("100"), 4000, 100, 10],
  ["JPT-01", time("10²"), "上标"],
  ["JPT-02", time("100"), 400, 1, 100],
  ["JSR-01", "恒定电流２A通过１０₂Ω纯电阻，通电１０s，求产生的热量。", "下标"],
  ["JSR-02", "恒定电流２A通过１０Ω纯电阻，通电１０s，求产生的热量。", 400, 10, 10],
  ["JST-01", "电阻为１Ω，电流恒为２A，通电１０₂s，求热量。", "下标"],
  ["JST-02", "电阻为１Ω，电流恒为２A，通电１０s，求热量。", 40, 1, 10],
  ["R-full", resistance("１００"), 4000, 100, 10],
  ["T-full", time("１００"), 400, 1, 100],
  ["R-102", resistance("102"), 4080, 102, 10],
  ["T-102", time("102"), 408, 1, 102],
  ["R-dot", resistance("10.5"), 420, 10.5, 10],
  ["R-full-dot", resistance("１０．５"), 420, 10.5, 10],
  ["T-dot", time("10.5"), 42, 1, 10.5],
  ["T-full-dot", time("１０．５"), 42, 1, 10.5],
  ["R-high", resistance("10⁴"), "上标"],
  ["T-high", time("10⁴"), "上标"],
  ["R-limit", resistance("10000"), "电阻须为"],
  ["T-limit", time("10000"), "通电时间须"],
  ["I-power", "电流1²A，电阻10Ω，通电10s，求热量。", "上标"],
  ["U-index", "电压10₂V加在5Ω纯电阻两端，通电10s，求热量。", "下标"],
  ["no-tutor", resistance("10²"), "上标"],
];
const out = process.env.JOULE_NUMERIC_OUTPUT || resolve(repoRoot, "artifacts/joule-numeric");
await mkdir(out, { recursive: true });
const site = await openSite(repoRoot);
const report = { sha: process.env.JOULE_SOURCE_SHA, browser: site.browser.version(), cases: [] };
const seed = "电流2A，电阻5Ω，通电60s，求热量。";
async function run([id, q, want, r, t], width) {
  const reject = typeof want === "string";
  const result = { id, q, width, requests: [], errors: [] };
  const c = await site.browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 910 },
    hasTouch: width === 390,
    isMobile: width === 390,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await c.addInitScript((base) => {
    window.MASTER_LAB_API_URL = base;
    window.MASTER_LAB_SHORT_SHARE_API = "";
  }, site.base);
  await c.route("**/*", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (id === "no-tutor" && u.pathname === "/ai-tutor.js") return route.fulfill({ status: 404, body: "" });
    if (u.pathname === "/health")
      return route.fulfill({ status: 200, json: { ok: true, aiConfigured: true } });
    if (u.pathname === "/api/v1/tutor/chat") {
      result.requests.push("chat");
      const x = req.postDataJSON().context;
      result.sent = {
        formula: x.formula,
        parameters: x.parameters,
        question: x.originalQuestion,
        step: x.currentStep,
        answer: x.deterministicResult?.resultText,
        metrics: x.deterministicResult?.metrics,
      };
      return route.fulfill({
        status: 200,
        json: {
          mode: "steps",
          summary: "本机模拟",
          steps: ["已记录当前题目。"],
          formulas: [],
          finalAnswer: "本机模拟答复",
          checks: [],
          warnings: [],
        },
      });
    }
    if (u.pathname.startsWith("/api/")) {
      result.requests.push(u.pathname);
      return route.fulfill({ status: 503, body: "" });
    }
    if (u.origin !== site.base) return route.fulfill({ status: 503, body: "" });
    return route.continue();
  });
  const p = await c.newPage();
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => result.errors.push(e.message));
  const click = async (selector) => {
    const l = p.locator(selector).first();
    if (width === 390) await l.tap();
    else await l.click();
  };
  async function generate(text) {
    if (!(await p.locator("#questionInput").isVisible())) await click(".phone-back");
    await p.locator("#questionInput").fill(text);
    await click("#generateButton");
    await p.waitForFunction(
      (q) =>
        !document.querySelector("#generationOverlay.show,#generateButton.loading") &&
        ((state.hasGenerated && state.generatedQuestion === q) ||
          !!document.querySelector("#parseFeedback.error.show")),
      text,
    );
    return p.evaluate(() => ({
      question: state.generatedQuestion,
      params: [state.p1, state.p2],
      time: state.extraFixed?.jouleHeating?.time,
      grade: state.gradeLevel,
      feedback: document.querySelector("#parseFeedback.error.show")?.innerText,
    }));
  }
  try {
    await p.goto(site.base);
    await p.waitForFunction(() => !!window.MasterLabJouleQuestions);
    await click('[data-grade="junior"]:visible');
    if (await p.locator('.subject-tab[data-subject="物理"]').isVisible())
      await click('.subject-tab[data-subject="物理"]');
    const before = await generate(seed);
    assert.equal(before.question, seed);
    assert.deepEqual(before.params, [2, 5]);
    await click('[data-experiment-step="2"]');
    const snapshot = () =>
      p.evaluate(() => ({
        question: state.generatedQuestion,
        template: activeGenericId(),
        params: [state.p1, state.p2],
        fixed: state.extraFixed.jouleHeating,
        progress: state.time,
        step: state.reasonStep,
      }));
    const previous = await snapshot();
    assert.equal(previous.template, "jouleHeating");
    assert.ok(previous.progress > 0);
    // 手机的“返回改题”会先保存活动实验，再进入独立的输入页。核对返回前的
    // 原实验与手机快照相等，并且新题被拒后，输入页和快照都没有被改写。
    const savedExperiment = () =>
      p.evaluate(() => {
        const item = state.subjectSnapshots["物理"];
        return {
          question: item.generatedQuestion,
          template: item.physicsTemplate,
          params: [item.p1, item.p2],
          fixed: item.extraFixed.jouleHeating,
          progress: item.time,
          baseline: item.genericQuestionBaseline,
        };
      });
    let beforeEdit = previous;
    let saved = null;
    if (width === 390) {
      await click(".phone-back");
      await p.locator("#questionInput").waitFor({ state: "visible" });
      beforeEdit = await snapshot();
      saved = await savedExperiment();
      assert.equal(saved.question, previous.question);
      assert.equal(saved.template, previous.template);
      assert.equal(saved.progress, previous.progress);
      assert.deepEqual(saved.params, previous.params);
      assert.deepEqual(saved.fixed, previous.fixed);
      assert.equal(saved.baseline.question, seed);
    }
    result.api = await p.evaluate((q) => {
      const parse = MasterLabJouleQuestions.parse(q),
        plan = MasterLabJouleQuestions.plan(q),
        route = planLocalExperiment(q);
      function fields(p) {
        return p?.ok ? [p.p1, p.p2, p.fixed?.time] : p?.message;
      }
      return { parse: fields(parse), plan: fields(plan.parse), route: fields(route.parse) };
    }, q);
    for (const fields of Object.values(result.api)) {
      if (reject) assert.ok(typeof fields === "string" && fields.includes(want), String(fields));
      else assert.deepEqual(fields, [2, r, t]);
    }
    result.view = await generate(q);
    assert.equal(result.view.grade, "junior");
    if (reject) {
      assert.equal(await p.locator("#questionInput").inputValue(), q);
      assert.ok(result.view.feedback.includes(want), result.view.feedback);
      if (want === "上标" || want === "下标") assert.match(result.view.feedback, /十进制/);
      assert.deepEqual(await snapshot(), beforeEdit);
      if (saved) assert.deepEqual(await savedExperiment(), saved);
      result.retained = saved || previous;
      if (id === "no-tutor") {
        assert.equal(await p.evaluate(() => typeof window.MasterLabAITutor), "undefined");
        assert.deepEqual(result.requests, []);
        return;
      }
    } else {
      assert.equal(result.view.question, q);
      assert.deepEqual(result.view.params, [2, r]);
      assert.equal(result.view.time, t);
      await click('[data-experiment-step="3"]');
      await p.waitForFunction(() =>
        document.querySelector("[data-joule-step]")?.textContent.includes("第4步"),
      );
      result.step4 = await p.locator('.reasoning-steps [data-step="4"]').first().innerText();
      result.heat = await p.evaluate(() => buildGenericContent().model.Q);
    }
    assert.deepEqual(result.requests, []);
    result.automatic = [...result.requests];
    if (!(await p.locator("#mentorExpandButton").isVisible())) {
      const d = '.phone-disclosure[aria-controls="mentor-card"][aria-expanded="false"]';
      if (await p.locator(d).isVisible()) await click(d);
      else {
        await click("#aiTutorEntryButton");
        if (await p.locator("#publicAiApply").isVisible()) await click("#publicAiApply");
      }
    }
    if (!(await p.locator("#aiTutorInput").isVisible())) await click("#mentorExpandButton");
    await p
      .locator("#aiTutorInput")
      .fill(reject ? "请解释这道待确认题，不能使用旧实验答案。" : "请解释当前图中的保持量和结果。");
    const sent = p.waitForResponse((r) => r.url().endsWith("/api/v1/tutor/chat")).catch(() => null);
    await click("#aiTutorSendButton");
    await sent;
    await p.waitForFunction(
      () => document.querySelector("#aiTutorWorkspace").getAttribute("aria-busy") !== "true",
    );
    assert.equal(result.sent.question, q);
    assert.deepEqual(result.requests, ["chat"]);
    if (reject) {
      const detail = await p.locator("#parseFeedback strong").textContent();
      assert.equal(result.sent.step, "本地核对未通过：" + detail);
      assert.ok(result.sent.step.includes(want));
      assert.ok(!result.sent.answer && !result.sent.metrics && !result.sent.formula);
      assert.deepEqual(result.sent.parameters, {});
    } else {
      assert.equal(result.heat, want);
      assert.ok(result.step4.includes("热量" + want + " J"));
      assert.ok(result.sent.answer.includes("热量" + want + " J"));
      assert.ok(result.sent.metrics.includes("R=" + r + "Ω") && result.sent.metrics.includes("t=" + t + "s"));
      assert.ok(result.sent.step.includes("第4步"));
    }
  } catch (e) {
    result.error = String(e).split("\n").slice(0, 9).join(" ");
  } finally {
    await c.close();
    report.cases.push(result);
    console.log(width, id, result.heat, result.error || result.sent?.answer || result.view?.feedback);
  }
}
try {
  for (const width of [1366, 390]) {
    const pending = [...list];
    await Promise.all(
      Array.from({ length: 2 }, async () => {
        while (pending.length) {
          await run(pending.shift(), width);
        }
      }),
    );
  }
} finally {
  await site.close();
  await writeFile(resolve(out, "report.json"), JSON.stringify(report, null, 2));
}
assert.equal(report.cases.length, list.length * 2);
assert.ok(report.cases.every((x) => !x.errors.length && !x.error));
console.log(report.cases.length, "个正常按钮与导师对照全部通过。");
