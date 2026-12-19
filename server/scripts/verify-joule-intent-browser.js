// 每例先生成旧实验，再点正常按钮。只用本机服务，断言实际发送给模拟导师的上下文。
import assert from "node:assert/strict";
import { openSite } from "./helpers/page-harness.js";
import { repoRoot } from "./helpers/template-registry.js";

const water = "将 0.2kg、75℃ 的热水与 0.3kg、25℃ 的冷水混合，不计热量损失，求冷水吸收的热量。";
const motor = "电动机两端电压12V，电流2A，通电10s，";
const seed = "电流2A，电阻5Ω，通电60s，求热量。";
const windingGap = /缺绕组电阻.*确认通过该绕组的电流/;
const cases = [
  [motor + "绕组产生多少热量？", "gap", windingGap, 2],
  [motor + "绕组产生了多少热量？", "gap", windingGap, 2],
  [motor + "问绕组产生多少热量？", "gap", windingGap, 2],
  [motor + "问电动机消耗了多少焦耳的电能？", "energy", undefined, 2],
  [water, "mix"],
  ["电炉已断电，" + water, "mix"],
  [water.replace("冷水吸收", "热水放出") + "旁边摆着一台电炉。", "mix"],
  [motor + "求消耗的电能是多少焦耳？", "energy"],
  [motor + "求消耗的电能。", "energy"],
  ["求输入电能（单位：焦耳）。" + motor, "energy"],
  [motor + "求绕组产生的热量。", "gap", /缺绕组电阻/],
  [motor + "求绕组产生的热量是多少焦耳？", "gap", /缺绕组电阻/],
  [motor + "已知绕组电阻为3Ω，求绕组产生的热量。", "gap", /暂不处理电动机绕组/],
  [motor + "求输入电能和绕组产生的热量。", "gap", /联合所问/],
  [seed.replace("求热量。", "求热量。电压=？"), "gap", /联合所问/],
  [seed.replace("5Ω", "10²Ω"), "gap", /上标/],
  [seed.replace("60s", "10₂s"), "gap", /下标/],
];

const site = await openSite(repoRoot);
async function check([q, kind, reason, step = 3]) {
  const { context, page, errors } = await site.freshPage();
  const api = [];
  let sent;
  try {
    await context.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.pathname.startsWith("/api/")) {
        api.push(url.pathname);
        if (url.pathname === "/api/v1/tutor/chat") {
          sent = req.postDataJSON().context;
          return route.fulfill({
            status: 200,
            json: {
              mode: "steps",
              summary: "本机模拟",
              steps: ["已记录新题。"],
              formulas: [],
              finalAnswer: "已记录。",
              checks: [],
              warnings: [],
            },
          });
        }
        return route.fulfill({ status: 503, body: "" });
      }
      if (url.pathname === "/health")
        return route.fulfill({ status: 200, json: { ok: true, aiConfigured: true } });
      return route.fallback();
    });
    await context.addInitScript((base) => {
      window.MASTER_LAB_API_URL = base;
    }, site.base);
    await page.reload();
    page.setDefaultTimeout(12000);
    const click = (id) => page.locator(id).first().click();
    await click('[data-grade="junior"]:visible');
    await click('.subject-tab[data-subject="物理"]');
    const submit = async (text) => {
      await page.locator("#questionInput").fill(text);
      await click("#generateButton");
      await page.waitForFunction(
        () => !document.querySelector("#generateButton.loading,#generationOverlay.show"),
      );
    };
    await submit(seed);
    await page.waitForFunction(() => state.hasGenerated && activeGenericId() === "jouleHeating");
    await click(`[data-experiment-step="${step - 1}"]`);
    const stepLabel = page.locator("[data-joule-step]");
    const expectedStep = `第${step}步 / 共4步`;
    await page.waitForFunction(
      (label) => document.querySelector("[data-joule-step]")?.textContent === label,
      expectedStep,
    );
    const old = () =>
      page.evaluate(() => [state.generatedQuestion, state.p1, state.p2, state.time, activeGenericId()]);
    const before = await old();
    const plan = await page.evaluate((q) => {
      const p = planLocalExperiment(q);
      return {
        ok: p.ok,
        id: p.templateId,
        owned: MasterLabJouleQuestions.plan(q).owned,
        issue: MasterLabQuestionConditions.templateInputIssue(q)?.message,
      };
    }, q);
    assert.equal(plan.owned, kind === "gap");
    assert.equal(plan.ok, kind === "mix");
    if (reason) assert.match(plan.issue, reason);
    else assert.equal(plan.issue, undefined);
    await submit(q);
    if (kind === "mix") {
      assert.equal(plan.id, "heatBalance");
      await page.waitForFunction(() => activeGenericId() === "heatBalance" && state.hasGenerated);
      await click('.reasoning-steps [data-step="4"]');
      await page.waitForFunction(() => state.reasonStep === 4);
      const model = await page.evaluate(() => buildGenericContent().model);
      assert.equal(model.metrics[2], 45);
      assert.match(model.conclusion, /2\.52×10⁴ J/);
      assert.match(await page.locator(".reasoning-card").innerText(), /45/);
    } else {
      if (kind === "energy") {
        await page.waitForFunction(
          () =>
            document.querySelector("#parseFeedback.show")?.textContent.includes("AI") &&
            !document.querySelector("#generateButton.loading"),
        );
      } else {
        await page.locator("#parseFeedback.show.error").waitFor({ state: "visible" });
        assert.match(await page.locator("#parseFeedback").innerText(), reason);
      }
      assert.deepEqual(await old(), before);
      assert.equal(await stepLabel.innerText(), expectedStep);
    }
    const expected = kind === "energy" ? ["/api/v1/experiment/generate"] : [];
    assert.equal(await page.locator("#questionInput").inputValue(), q);
    assert.deepEqual(api, expected);
    if (kind !== "gap")
      assert.doesNotMatch(await page.locator("#parseFeedback").innerText(), /绕组|指定电阻/);
    await click("#mentorExpandButton");
    await page.locator("#aiTutorInput").fill(kind === "gap" ? "请解释这道待确认题。" : "请解释这道题。");
    await Promise.all([
      page.waitForResponse((r) => r.url().endsWith("/api/v1/tutor/chat")),
      click("#aiTutorSendButton"),
    ]);
    assert.deepEqual(api, [...expected, "/api/v1/tutor/chat"]);
    assert.equal(sent.originalQuestion, q);
    const result = sent.deterministicResult;
    if (kind === "mix") {
      assert.equal(sent.templateId, "heat_balance");
      assert.deepEqual(sent.parameters, { hotWaterMass: 200, hotTemperature: 75 });
      assert.match(result.metrics, /45℃/);
      // 热平衡是已有协议模板，结果在第 4 步，resultText 随步骤切换为操作提示。
      assert.match(sent.currentStep, /2\.52×10⁴ J/);
      assert.doesNotMatch(sent.currentStep + result.resultText, /绕组|1200 J/);
    } else {
      assert.ok(!result?.resultText && !result?.metrics && !sent.formula);
      if (reason) {
        assert.match(sent.currentStep, reason);
        assert.doesNotMatch(sent.currentStep, /1200|1\.2×10³/);
        assert.deepEqual(sent.parameters, {});
        assert.equal(sent.templateId, "");
      } else {
        assert.doesNotMatch(sent.currentStep || "", /绕组|指定电阻|本地核对未通过/);
        assert.equal(sent.templateId, "");
        assert.deepEqual(sent.parameters, {});
      }
    }
    assert.deepEqual(errors, []);
    console.log("PASS", kind, q, "旧题起始", expectedStep, api.join(","), sent.currentStep || "原题");
  } finally {
    await context.close();
  }
}
try {
  for (const item of cases) await check(item);
  console.log(cases.length, "项归属对照通过");
} finally {
  await site.close();
}
