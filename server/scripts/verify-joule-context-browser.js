import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const fs = require("node:fs/promises"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { createServer } = require("node:http");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const [rootArg, outArg, shaArg] = process.argv.slice(2),
  root = rootArg || fileURLToPath(new URL("../../", import.meta.url)),
  out = outArg || process.env.JOULE_CONTEXT_OUTPUT || path.join(root, "artifacts/joule-context"),
  sha = shaArg || process.env.JOULE_SOURCE_SHA || "working-tree",
  report = { sourceSHA: sha, cases: [], requests: [], errors: [], unexpectedApiRequests: [] };
(async () => {
  await fs.mkdir(out, { recursive: true });
  const web = path.resolve(root, "web"),
    server = createServer(async (req, res) => {
      const u = new URL(req.url, "http://local");
      if (u.pathname === "/health") {
        res.setHeader("Content-Type", "application/json");
        res.end('{"ok":true,"aiConfigured":true}');
        return;
      }
      const file = path.resolve(web, u.pathname.slice(1) || "index.html");
      if (!file.startsWith(web + path.sep)) {
        res.writeHead(400).end();
        return;
      }
      try {
        res.setHeader(
          "Content-Type",
          {
            ".html": "text/html",
            ".js": "text/javascript",
            ".css": "text/css",
            ".json": "application/json",
            ".svg": "image/svg+xml",
            ".woff2": "font/woff2",
          }[path.extname(file)] || "application/octet-stream",
        );
        res.end(await fs.readFile(file));
      } catch {
        res.writeHead(404).end();
      }
    });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port,
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge", headless: true });
  report.browser = browser.version();
  // Approved evaluation prompts (PR #20), plus punctuation and component-number controls.
  const rejected = {
    "rejected-question-keeps-gap": ["恒定2A通过5Ω电阻，求电阻产生的热量。", /通电时间/],
    "JH-04": [
      "把接在12 V恒压电源两端的8 Ω纯电阻换成16 Ω纯电阻。换好后才开始计时，通电20 s，求换入电阻产生的热量。",
      /换阻/,
      /其他子问|联合所问/,
    ],
    "JM-01": ["恒定电流2 A通过阻值不变的5 Ω纯电阻，通电60 s，求热量、电压？", /联合所问/],
    "JM-02": ["恒定电流2 A通过阻值不变的5 Ω纯电阻，通电60 s，求热量。电压=？", /联合所问/],
    "JM-comma": ["电流2A通过5Ω电阻，通电60s，求热量，电压？", /联合所问/],
    "JM-03": ["恒定电流1.5 A通过阻值不变的4 Ω纯电阻，求该电阻产生的热量。", /通电时间/],
    "JM-04": ["一个阻值不变的6 Ω纯电阻通电45 s，求该电阻产生的热量。", /电流或.*电压/],
    "JN-01": [
      "一台直流电动机稳定转动时端电压为18 V，电流恒为2.5 A，持续40 s。求绕组产生的热量。",
      /缺绕组电阻/,
    ],
    "JN-02": [
      "一台直流电动机稳定转动时端电压为18 V，电流恒为2.5 A，持续40 s。已知所问绕组的电阻恒为3.2 Ω，通过该绕组的电流也恒为2.5 A。求该绕组在这40 s内产生的热量。",
      /暂不处理电动机绕组/,
      /还缺|缺少/,
    ],
    "winding-given": [
      "电动机绕组电阻为5Ω，电流2A，通电60s，求绕组产生的热量。",
      /暂不处理电动机绕组/,
      /还缺|缺少/,
    ],
    "two-resistors": ["R₁=5Ω与R₂=10Ω串联，电流2A，通电10s，求R₂产生的热量。", /多个电阻/],
    "two-numbered": ["电阻1为5Ω，电阻2为10Ω，电流2A，通电10s，求热量。", /多个电阻/],
  };
  for (const width of [1366, 390])
    for (const name of [
      "current-graph-reference",
      "pending-parameter-change",
      "step-keeps-request",
      "independent-topic",
      "reference-language-variants",
      "numeric-new-topic",
      "detached-topic-stays-detached",
      ...Object.keys(rejected),
    ]) {
      const c = await browser.newContext({
          viewport: { width, height: 1000 },
          isMobile: width === 390,
          hasTouch: width === 390,
          reducedMotion: "reduce",
        }),
        calls = [],
        held = [];
      let hold = name === "pending-parameter-change" || name === "step-keeps-request";
      await c.addInitScript((base) => {
        window.MASTER_LAB_API_URL = base;
        window.MASTER_LAB_SHORT_SHARE_API = "";
      }, base);
      await c.route("**/*", async (r) => {
        const u = new URL(r.request().url());
        if (u.pathname === "/api/v1/tutor/chat") {
          const body = r.request().postDataJSON();
          calls.push(body);
          report.requests.push({ case: name, width, context: body.context, message: body.message });
          if (hold) await new Promise((resolve) => held.push(resolve));
          const result = body.context.deterministicResult?.resultText || "",
            reply = body.context.currentStep?.startsWith("本地核对未通过：")
              ? "本机模拟，已收到待确认题和核对原因。"
              : /300/.test(result)
                ? "当前比较回答300J。"
                : /1200/.test(result)
                  ? "旧比较回答1200J。"
                  : "本机模拟独立题讲解。";
          await r
            .fulfill({
              status: 200,
              contentType: "application/json",
              body: JSON.stringify({
                mode: "steps",
                summary: "本机模拟讲解",
                steps: ["核对发送时的电流、电阻和时间。", reply],
                formulas: [],
                finalAnswer: reply,
                checks: [],
                warnings: [],
              }),
            })
            .catch(() => {});
          return;
        }
        if (u.pathname.startsWith("/api/")) {
          report.unexpectedApiRequests.push(u.pathname);
          await r.fulfill({ status: 503, body: "" });
          return;
        }
        if (u.origin !== base) {
          await r.fulfill({ status: 503, body: "" });
          return;
        }
        await r.continue();
      });
      const p = await c.newPage();
      p.on("pageerror", (e) => report.errors.push(e.message));
      const row = { name, width, checks: [] },
        check = (v, s) => {
          assert.ok(v, s);
          row.checks.push(s);
        };
      try {
        await p.goto(base);
        await p.waitForFunction(() => !!window.MasterLabJouleHost);
        const q = await p.evaluate(() =>
          MasterLabJouleQuestions.question(2, 5, {
            ...MasterLabJouleQuestions.defaults(),
            view: "calculation",
            time: 60,
          }),
        );
        await p.locator("#questionInput").fill(q);
        await p.locator("#generateButton").click();
        await p.waitForFunction(
          () => state.hasGenerated && !document.querySelector("#generationOverlay.show"),
        );
        const [bad, reason, forbidden] = rejected[name] || [];
        if (bad) {
          if (!(await p.locator("#questionInput").isVisible())) {
            await p.locator(".phone-back").click();
            await p.locator("#questionInput").waitFor({ state: "visible" });
          }
          const snapshot = () =>
            p.evaluate(() => ({
              question: state.generatedQuestion,
              template: state.physicsTemplate,
              params: [state.p1, state.p2],
              fixed: state.extraFixed.jouleHeating,
              time: state.time,
            }));
          const previous = await snapshot();
          await p.locator("#questionInput").fill(bad);
          await p.locator("#generateButton").click();
          await p.locator("#parseFeedback.error.show").waitFor({ state: "visible" });
          const feedback = await p.locator("#parseFeedback").innerText();
          row.feedback = feedback;
          check(reason.test(feedback) && !forbidden?.test(feedback), "visible reason for " + name);
          assert.deepEqual(await snapshot(), previous, "local rejection preserves previous page state");
          check(calls.length === 0 && report.unexpectedApiRequests.length === 0, "no automatic AI request");
          const gap = await p.evaluate(() => buildMasterLabAIContext());
          check(
            gap.originalQuestion === bad &&
              !gap.formula &&
              !gap.deterministicResult?.resultText &&
              !gap.deterministicResult?.metrics &&
              !Object.keys(gap.parameters).length,
            "new question with local reason",
          );
          // 预检文案与后续实际 POST 的导师上下文独立取值，逐字比较。
          row.gap = "本地核对未通过：" + (await p.locator("#parseFeedback strong").textContent());
          check(reason.test(row.gap), "preflight reason for " + name);
        }
        const openTutor = async () => {
          if (!(await p.locator("#mentorExpandButton").isVisible())) {
            const d = p.locator('.phone-disclosure[aria-controls="mentor-card"][aria-expanded="false"]');
            if (await d.isVisible()) await d.click();
            else {
              await p.locator("#aiTutorEntryButton").click();
              const apply = p.locator("#publicAiApply");
              if (await apply.isVisible()) await apply.click();
              await p.locator("#aiTutorInput").waitFor({ state: "visible" });
              return;
            }
          }
          await p.locator("#mentorExpandButton").click();
          await p.locator("#aiTutorInput").waitFor({ state: "visible" });
        };
        await openTutor();
        const send = async (text) => {
          const old = calls.length;
          await p.locator("#aiTutorInput").fill(text);
          await p.locator("#aiTutorSendButton").click();
          const end = Date.now() + 7000;
          while (calls.length === old && Date.now() < end) await p.waitForTimeout(20);
          check(calls.length === old + 1, "one local mock chat request");
          return calls.at(-1);
        };
        const waitDone = () =>
          p.waitForFunction(
            () => document.querySelector("#aiTutorWorkspace").getAttribute("aria-busy") !== "true",
          );
        const independent = [
          "independent-topic",
          "numeric-new-topic",
          "detached-topic-stays-detached",
        ].includes(name);
        const question = bad
          ? "请解释这道待确认题，不能使用旧实验答案"
          : name === "pending-parameter-change" || name === "step-keeps-request"
            ? "请解释这道题当前的控制量和结果。"
            : name === "numeric-new-topic"
              ? "另一道题：恒定3A通过5Ω电阻20s，求电阻产生的热量。"
              : independent
                ? "另一道题：袋中3个红球2个蓝球，随机取一个，求取到红球的概率。"
                : name === "reference-language-variants"
                  ? "请说明现在实验的计算结果。"
                  : "请解释当前图中的保持量和结果。";
        const first = await send(question);
        row.firstContext = first.context;
        if (bad) {
          await waitDone();
          check(
            first.context.originalQuestion === bad,
            "clarification reference keeps rejected new question",
          );
          check(
            !first.context.deterministicResult?.resultText &&
              !first.context.deterministicResult?.metrics &&
              reason.test(first.context.currentStep) &&
              first.context.currentStep === row.gap &&
              !first.context.formula,
            "clarification carries local gap and no old result",
          );
          check(
            reason.test(await p.locator(".ai-message-context").last().textContent()),
            "answer snapshot shows actual missing condition",
          );
        } else if (independent) {
          check(
            first.context.originalQuestion !== q && !first.context.deterministicResult?.metrics,
            "independent question does not inherit Joule result",
          );
          await waitDone();
          if (name === "detached-topic-stays-detached") {
            const next = await send("请解释当前图中的保持量和结果。");
            await waitDone();
            check(
              next.context.originalQuestion !== q && !next.context.deterministicResult?.metrics,
              "detached conversation is not reclaimed by Joule host",
            );
          }
        } else {
          check(first.context.originalQuestion === q, "current reference keeps original Joule question");
          check(
            first.context.mode === "question" &&
              first.context.templateId === "" &&
              Object.keys(first.context.parameters).length === 0,
            "unchanged question protocol",
          );
          check(
            /1200/.test(
              first.context.deterministicResult.metrics + " " + first.context.deterministicResult.resultText,
            ),
            "request includes independent1200J result",
          );
          if (name === "pending-parameter-change") {
            if (width === 390) {
              const back = p.locator("#aiTutorBackButton");
              if (await back.isVisible()) await back.click();
              const more = p.locator('.phone-params[aria-expanded="false"]');
              if (await more.isVisible()) await more.click();
            }
            await p.locator("#speedRange").fill("1");
            await p.waitForFunction(() => state.p1 === 1);
            row.afterChangeBusy = await p.locator("#aiTutorWorkspace").getAttribute("aria-busy");
            if (width === 390 && !(await p.locator("#aiTutorInput").isVisible())) await openTutor();
            hold = false;
            held.splice(0).forEach((r) => r());
            await waitDone();
            await p.waitForTimeout(200);
            check(
              !(await p.locator(".ai-message.assistant").allTextContents()).some((x) =>
                x.includes("旧比较回答1200J"),
              ),
              "changed comparison does not insert stale pending answer",
            );
            const next = await send("请解释当前图中的保持量和结果。");
            row.nextContext = next.context;
            await waitDone();
            check(
              next.context.originalQuestion === q &&
                /300/.test(
                  next.context.deterministicResult.metrics +
                    " " +
                    next.context.deterministicResult.resultText,
                ),
              "next request retains original question and uses independent300J",
            );
          } else if (name === "step-keeps-request") {
            if (width === 390) {
              const back = p.locator("#aiTutorBackButton");
              if (await back.isVisible()) await back.click();
            }
            await p.locator('[data-experiment-step="1"]').click();
            if (width === 390 && !(await p.locator("#aiTutorInput").isVisible())) await openTutor();
            check(
              (await p.locator("#aiTutorWorkspace").getAttribute("aria-busy")) === "true",
              "step alone does not cancel request",
            );
            hold = false;
            held.splice(0).forEach((r) => r());
            await waitDone();
            check(
              (await p.locator(".ai-message.assistant").allTextContents()).some((x) =>
                x.includes("旧比较回答1200J"),
              ),
              "same comparison response remains valid",
            );
          } else {
            await waitDone();
            const detail = await p.locator(".ai-message-context").last().textContent();
            row.detail = detail;
            check(
              /当前比较/.test(detail) && /1200/.test(detail),
              "answer snapshot shows current comparison and result",
            );
            if (name === "reference-language-variants")
              for (const phrase of [
                "帮我分析当前图里的电流与电阻和时间。",
                "请 解释 当前图中的保持量及结果。",
              ]) {
                const next = await send(phrase);
                await waitDone();
                check(
                  next.context.originalQuestion === q &&
                    /1200/.test(next.context.deterministicResult.resultText),
                  "grammatical reference retains comparison: " + phrase,
                );
              }
          }
        }
        if (
          ["current-graph-reference", "pending-parameter-change", "rejected-question-keeps-gap"].includes(
            name,
          )
        ) {
          const summary = p.locator(".ai-message-context").last().locator("summary");
          if (await summary.count()) await summary.click();
          const file = path.join(out, name + "-" + width + ".png");
          await p.locator("#aiTutorWorkspace").screenshot({ path: file });
          row.screenshot = file;
        }
        row.passed = true;
      } catch (e) {
        row.passed = false;
        row.error = e.message;
        row.stack = e.stack;
        process.exitCode = 1;
        await p
          .locator("#aiTutorWorkspace")
          .screenshot({ path: path.join(out, name + "-" + width + ".png") })
          .catch(() => {});
      } finally {
        hold = false;
        held.splice(0).forEach((r) => r());
        await c.close();
        report.cases.push(row);
      }
    }
  report.complete = true;
  if (report.errors.length || report.unexpectedApiRequests.length) process.exitCode = 1;
  await fs.writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  console.log(
    JSON.stringify({
      sourceSHA: sha,
      passed: report.cases.filter((x) => x.passed).length,
      failed: report.cases.filter((x) => !x.passed).map((x) => ({ name: x.name, error: x.error })),
      errors: report.errors,
      unexpectedApiRequests: report.unexpectedApiRequests,
    }),
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
