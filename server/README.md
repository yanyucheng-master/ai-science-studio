# Master Lab AI Gateway

This service is the single AI gateway shared by the Master Lab web client and
the HarmonyOS client. Existing experiment calculations remain deterministic on
the client; the model may classify an unmatched question or explain a verified
experiment, but it cannot inject experiment HTML or bypass local parameter
validation.

## Local development

1. Copy `.env.example` to `.env` and set `DEEPSEEK_API_KEY` only on the server.
2. Add the local web origin to `ALLOWED_ORIGINS`, for example
   `http://127.0.0.1:8765,http://localhost:8765`.
3. Run `npm run start:local` from this directory. This command explicitly
   loads the ignored local `.env` file. Production continues to use `npm start`
   and receives secrets from the deployment environment.
4. Serve the `web` directory at `http://127.0.0.1:8765`.

Without a key, `/health` and all existing local experiments still work. The
tutor can return deterministic local hints for an active experiment, while an
unmatched question returns `AI_NOT_CONFIGURED` instead of a fabricated answer.

## Endpoints

- `GET /health`
- `POST /api/v1/scene/generate` for validated, structured science diagrams
- `POST /api/v1/experiment/generate`
- `POST /api/v1/tutor/suggest` for HarmonyOS compatibility
- `POST /api/v1/tutor/chat` for structured multi-turn tutoring
- `POST /api/v1/question/recognize` transcribes a photo of a question (see below)

The chat response is validated into controlled text, step, formula, check and
optional parameter-patch fields. A parameter patch can only target an existing
parameter and the web client requires explicit confirmation before applying it.

The optional `suggestedQuestions` response field contains up to three distinct,
specific questions for the current answer. The prompt requests at most 80
characters per question; validation rejects strings longer than 120, non-string
items, generic actions, links and markup. Missing or invalid suggestions become
an empty list without invalidating the answer. Clarification, refusal and local
fallback replies do not show suggestion buttons. Selecting a suggestion fills
the web draft; sending remains an explicit action and uses the existing chat
request, with no separate suggestion request.

Selected excerpts travel in `message` as JSON-quoted text under
`【引用片段，仅作提问材料】`, followed by `【本次问题】`. They are untrusted
reference material, not instructions or new problem conditions. Goal and coverage
checks use the latest question rather than treating all quoted statements as
additional tasks. The client shows removable references, permits at most three
excerpts of 600 characters each, and checks the combined request limit before
clearing the draft. Full-page, floating and embedded views share one conversation
and request controller; the floating window stays within the current webpage.

Parameter changes within an experiment retain the discussion and insert a
condition-change entry. Each displayed message and quote keeps a snapshot of its
question and parameters. Outdated requests are invalidated, and old parameter
patches cannot be applied to a different context. History from earlier conditions
is labeled `【历史条件，仅供对比】`; the current request context remains authoritative.
Switching to a different question archives the previous conversation. Restoring
a saved conversation does not change the experiment; users can explicitly attach
it to the current question.

The browser stores recent conversations and drafts under
`masterLab.tutorSessions.v1`, retaining at most six sessions and the last 60
entries per session within a bounded storage budget. It persists validated
display data and quote context, not API credentials, provider reasoning or
executable parameter patches. Stored data is validated again before controlled
DOM/math rendering. Storage failures remain visible and do not block the current
chat. Clearing the current conversation offers a 15-second undo.

The composer offers automatic, hint-only and full-explanation preferences.
Confusion such as “没看懂” selects a focused explanation, while an ongoing hint
preference remains active until explicitly changed. Quoted experiment text can
start a focused question without any prior chat history. Both routes handle these
cases, with differently worded prompts (see below). Request history retains the newest messages within its
budget, independently of the longer local display archive. These source changes
require functional acceptance; local tests and browser regression are not part
of the default static publication checks.

The browser-direct AI route uses the prompt and validation bundled with the
frontend (`web/ai-tutor.js`, `web/tutor-checks.js`). Since 2026-12-11 this
directory is the live gateway's code, merged into `master`; the frontend copies
were written against the earlier `master` gateway, so the two routes still use
different prompt wording and a few different checks. `test/web-tutor-checks.test.js`
compares both implementations on a fixed set of requests and replies and lists
the known differences explicitly (all in the induction-rod `a(v)` check); any
other difference fails the test. Unifying the two routes is a separate, planned
step; until then change `src/protocol.js` and `web/tutor-checks.js` together and
update that list. In hint mode, the web client filters explicit conclusions and
detected numeric results before display. These presentation checks do not
establish that an arbitrary natural-language reply contains no spoilers.

The chat protocol matches the public web client (`web/`):
up to three sanitized `suggestedQuestions` (empty for clarification, refusal and
local fallback), steps up to 1200 characters, and quoted excerpts under
`【引用片段，仅作提问材料】` followed by `【本次问题】`. Goal, topic and coverage
checks use only the latest question, so quoted text is never treated as new
tasks; a request for the full steps of one named sub-question ("只补充第(3)问的
完整步骤") stays a targeted follow-up. Topic anchors (for example 弹簧 but not 弹簧测力计, 镁,
¹⁵N) are required only in a full solution, not in a hint, an explanation or a
sub-question answer. The induction-rod check compares an `a(v)` only where the
answer states one with numbers, evaluated as a line in `v` so that `5-0.4v`,
`(1.0-0.08v)/0.20` and `5-\frac{2}{5}v` are equal; it skips variants and the
student's own `a(v)` quoted back for checking. When history exceeds its
8000-character budget, the newest turns are kept. Clients that send no quotes
or suggestions are unaffected.

### Photo question recognition

`POST /api/v1/question/recognize` accepts `{ "image": "data:image/jpeg;base64,..." }`
(JPEG, PNG or WebP only; the bytes must match the declared type and decode to
at most 2 MiB; the web client downsizes photos to at most 1920 px and about
1.5 MB before sending). The route has its own request-body limit of 3 MiB while
all other routes keep 16 KiB, and its own rate limit
(`RECOGNIZE_RATE_LIMIT_MAX`, default 12 per `RATE_LIMIT_WINDOW_MS`;
`RECOGNIZE_TIMEOUT_MS`, default 45000). Recognition also has a separate
concurrency cap (`RECOGNIZE_MAX_CONCURRENT_REQUESTS`, default 2, range 1–4),
without changing the existing tutor request settings.

The image goes to the configured `deepseek-flash` vision model in a
`user` message only, with thinking disabled. The model is asked to transcribe,
not to solve, and to write unreadable characters as `[?]`. The reply is
`{ isQuestion, text, unclear, multiple, model, source, requestId }`; `text` is
at most 1500 characters (`truncated: true` when cut). Errors: `INVALID_IMAGE`
(400), `BODY_TOO_LARGE` (413), `RATE_LIMITED` (429), `AI_NOT_CONFIGURED` (503),
`AI_TIMEOUT` (504), `INVALID_AI_RESPONSE` (502), `AI_UNAVAILABLE` (503).
The gateway does not log or persist photos or transcriptions. The web client
only puts the text into the question box; the student checks it before
generating. Invalid result objects are rejected; mathematical comparison
signs are preserved, and the client warns if a result was cut to 1500 characters.
`AI_BUSY` (429) indicates the recognition concurrency cap was reached.
`GET /health` includes `photoRecognition` configuration and size/concurrency
limits without making a paid model call. Model protocol reference:
https://api-docs.deepseek.com/guides/vision/ (checked 2026-11-01).

The implementation lives in `src/question-recognizer.js`, which depends only on
`src/config.js`; the route is a self-contained block in `src/server.js`, so both
can be ported to another gateway branch while preserving that branch's existing
timeouts, model settings, tutor error handling and client cancellation.

## Deployment

Create `DEEPSEEK_API_KEY` as a Render secret. Do not put the key in `web`, a
client-side browser storage, a build artifact, Git, or a HarmonyOS package. Keep
`ALLOWED_ORIGINS` restricted to the deployed web origin. After deployment,
verify `/health` reports `aiConfigured: true`, `model: deepseek-flash`,
`modelVersion: DeepSeek-V4.1-Flash`, and `reasoningEffort: max`, then run the web and HarmonyOS
integration tests against the same service URL.

### Public Kimi tutor

Set `PUBLIC_KIMI_API_KEY` on the public gateway using a Kimi Open Platform
credential from the China region. The gateway calls `kimi-k3.1-pro-highspeed`
at `https://api.moonshot.cn/v1`. Kimi Code subscription credentials cannot
enable the public tutor. Remove the variable and redeploy to disable Kimi, or
set `PUBLIC_KIMI_END_AT` to an ISO 8601 timestamp with a time zone for automatic
expiration. An invalid expiration keeps Kimi unavailable.

`GET /health` returns `publicKimiModel` when the configuration enables Kimi.
This field reports configuration readiness. After deploying the gateway, send
one valid tutor request with `publicModel: "kimi-k3.1-pro-highspeed"` and confirm
`source: "kimi"` and the expected model before releasing the web client. Tutor
requests that omit `publicModel` use DeepSeek. Experiment generation, legacy
tutor suggestions, and photo recognition use their existing routes.

`PUBLIC_KIMI_HOURLY_LIMIT` caps accepted Kimi requests per running process
(60 per hour by default). Kimi has two concurrent slots, an 8192-token
completion limit, and one upstream attempt per request. Apply the intended
spending limit to the Open Platform project as well. The browser can fall back
to DeepSeek after a Kimi failure and will indicate the switch.

### DeepSeek tutor

The configured model is DeepSeek V4.1 Flash. The official API ID is
`deepseek-flash`; as of 2026-09-30 this routes to `DeepSeek-V4.1-Flash`.
Do not override the model from the client, environment variables, or request
bodies. All requests send `thinking: {"type":"enabled"}` and
`reasoning_effort: "max"` per the official Chat Completions docs. Teaching
depth remains independent: hint mode still withholds the final answer.

The output budget is 32768 tokens, not a claim of unlimited reasoning. Upstream
requests have a 240-second deadline; timeout, cut-off (`length`), filtered and
wrong-model responses are never retried or silently downgraded. Network and
retryable HTTP errors get one retry. An answer that arrives but is unusable —
empty content, JSON that cannot be parsed even after repair, or
`insufficient_system_resource` (after a 2 s, then 4 s pause) — may be retried
twice, and no such retry starts more than 120 seconds after the first call.
Once the browser disconnects the upstream call is abandoned and no retry
starts, so an unread answer does not hold one of the two concurrent upstream
slots; retries stay within the same slot.

The model writes LaTeX inside JSON strings and often uses single backslashes
(`\(`, `\frac`, `\mathrm`). `src/model-json.js` keeps genuine JSON escapes and
turns LaTeX backslashes into literal ones before parsing. `\b` or `\f` before a
letter is always LaTeX; `\n`, `\r` and `\t` count as LaTeX when they start a
known command (`\nu`, `\rho`, `\times`), and short ones such as `\ne` only in a
string that is evidently written with single backslashes. Inside an
environment (`cases`, `aligned`, `array`) such a string writes a row break as a
doubled backslash, so `\\` before anything but a known command name is a row
break; an environment that writes row breaks as `\\\\` keeps `\\` as an escaped
backslash and only repairs one that cannot be meant that way (before a digit,
a sign, `&` or a lone letter). Outside an environment `\\` stays an escaped backslash
(`\ `, `\cong`, `\(`). A row break before `(` or `[` gets a space, since
the client reads `\\(` as a math delimiter and KaTeX reads `\\[` as a
spacing argument. On 2026-10-10 single-backslash answers caused about half
of the public demo's tutor answers to fail as `AI_UNAVAILABLE`.

AI failures carry a `reason` code (for example `INVALID_JSON`,
`EMPTY_CONTENT`, `TRUNCATED`, `MODEL_MISMATCH`, `HTTP_500`, `TIMEOUT`,
`CLIENT_GONE`). An
unusable answer is returned as `502 INVALID_AI_RESPONSE` rather than
`503 AI_UNAVAILABLE`, which clients present as an outage; provider overload
that outlasts its retries is `429 AI_BUSY`. Request logs add only
`aiError: {code, reason, attempts}`; question, answer and provider text are
never logged. `RATE_LIMIT_MAX=0` disables per-address rate quotas without
retaining address counters. There is no daily quota; capacity, request-size,
response-validation and timeout protections remain enabled. This public demo
can exhaust the owner's finite API balance. It is not authentication or a
guaranteed spending cap, and it never triggers an automatic recharge.
Web visitors without a personal key use this server's secret. A personal key
keeps the existing browser-to-DeepSeek route and is never sent to this gateway;
personal-key errors do not automatically fall back to the public balance.
`/health` reports configuration, not evidence of a successful paid model call.

For unmatched questions, the generate endpoint returns the complete checked
explanation and an optional declarative visualization: the HarmonyOS client
does not make an additional chat request. Never execute model-generated code.

## Model evaluation

`eval/questions.json` contains 30 middle-school science benchmark questions
with compact reference checkpoints. With the configured server running, use
`npm run eval`. The script stores a timestamped JSON report and exits with a
failure status when fewer than 95% of the reference checkpoints are present.
This automated screen does not replace manual review: every failed item and
every scientifically suspicious answer must still be inspected before release.

## Tutor transport regression checks

Run `npm test` to check the server protocol and the actual browser tutor script
in a Node VM, including SSE framing, split UTF-8, stream completion, JSON parsing,
bounded fallback, cancellation and timeouts. These tests use only in-memory
fixtures and do not load `.env` or call the upstream AI service.

For browser acceptance, run `npm run test:browser` with Playwright available.
`PLAYWRIGHT_MODULE` can point to an existing Playwright package directory;
`BROWSER_CHANNEL` defaults to `msedge`. The script opens a fresh isolated browser,
serves this project's web files and synthetic SSE/JSON on loopback, and uses the
real gateway with AI disabled for offline cases. It never saves a credential or
allows an external model request. Browser virtual time advances the configured
deadline so timeout coverage does not require waiting in real time.

Screenshots and a report containing response status/type, request mode/count,
console errors and visible page results are written to the ignored directory
`outputs/tutor-sse/after/` at the repository root. Request headers are not recorded.
The `--baseline` flag records the same scenarios without asserting repaired
behavior; run it against the original code to capture before/after evidence.
