import { randomUUID } from 'node:crypto';
import { isIP } from 'node:net';
import { createServer as createHttpServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { config, DEEPSEEK_OFFICIAL_MODEL, GROK_PUBLIC_MODEL, KIMI_PUBLIC_MODEL, MINIMAX_PUBLIC_MODEL } from './config.js';
import { DeepSeekClient, GrokClient, KimiClient, MiniMaxClient } from './deepseek-client.js';
import { InstantSceneService } from './instant-scene-service.js';
import { MAX_IMAGE_BYTES, MAX_RECOGNIZE_BODY_BYTES, QuestionRecognizer, sanitizeRecognizeRequest } from './question-recognizer.js';
import { localGenerateFallback, localTutorChatFallback, localTutorFallback } from './local-fallback.js';
import {
  sanitizeTutorChatRequest,
  sanitizeQuestionRequest,
  validateExperimentPlan,
  validateModelResponse,
  validateTutorChatResponse,
  validateTutorResponse
} from './protocol.js';

const MAX_BODY_BYTES = 16 * 1024;
const MAX_RATE_LIMIT_KEYS = 10_000;

export class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.entries = new Map();
  }

  allow(key, now = Date.now()) {
    if (this.limit === 0) return true;
    const current = this.entries.get(key);
    if (!current) {
      if (this.entries.size >= MAX_RATE_LIMIT_KEYS) {
        this.cleanup(now);
      }
      if (this.entries.size >= MAX_RATE_LIMIT_KEYS) {
        const oldestKey = this.entries.keys().next().value;
        if (oldestKey !== undefined) {
          this.entries.delete(oldestKey);
        }
      }
      this.entries.set(key, { startedAt: now, count: 1 });
      return true;
    }
    if (now - current.startedAt >= this.windowMs) {
      this.entries.set(key, { startedAt: now, count: 1 });
      return true;
    }
    current.count += 1;
    return current.count <= this.limit;
  }

  cleanup(now = Date.now()) {
    for (const [key, value] of this.entries) {
      if (now - value.startedAt >= this.windowMs) {
        this.entries.delete(key);
      }
    }
  }
}

function clientAddress(request, trustedProxyHops = 0) {
  const peer = request.socket.remoteAddress || 'unknown';
  if (!Number.isInteger(trustedProxyHops) || trustedProxyHops < 1) return peer;
  const forwarded = request.headers['x-forwarded-for'];
  if (typeof forwarded !== 'string' || forwarded.length > 4096) return peer;
  const addresses = forwarded.split(',').map(value => value.trim());
  // Only the suffix appended by the configured proxy chain is trusted. A client
  // may prepend arbitrary addresses; none of them may create another rate bucket.
  if (addresses.length < trustedProxyHops || !addresses.slice(-trustedProxyHops).every(value => isIP(value) && !value.includes('%'))) return peer;
  const address = addresses[addresses.length - trustedProxyHops];
  if (address.startsWith('::ffff:') && isIP(address.slice(7)) === 4) return address.slice(7);
  return isIP(address) === 6 ? new URL(`http://[${address}]/`).hostname : address;
}

function applyCors(request, response, allowedOrigins) {
  const origin = request.headers.origin;
  if (!origin) {
    return true;
  }
  if (!allowedOrigins.includes(origin)) {
    return false;
  }
  response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Vary', 'Origin');
  return true;
}

function sendJson(response, status, payload, requestId) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Request-Id': requestId
  });
  response.end(body);
}

// Failure codes for logs and error bodies: no request, answer or provider text.
function aiFailureOf(error) {
  return {
    code: typeof error?.code === 'string' ? error.code : 'AI_ERROR',
    ...(typeof error?.reason === 'string' ? { reason: error.reason } : {}),
    ...(Number.isInteger(error?.attempts) ? { attempts: error.attempts } : {})
  };
}

function aiErrorStatus(error) {
  if (error?.code === 'AI_AUTH_FAILED') return { status: 503, error: 'AI_NOT_CONFIGURED' };
  // The model answered but the answer was unusable (empty, unparseable or cut
  // off): this is not an outage or an exhausted balance.
  // Provider overload is a temporary capacity limit, not a malformed answer.
  if (error?.reason === 'UPSTREAM_OVERLOADED') return { status: 429, error: 'AI_BUSY' };
  if (error?.code === 'INVALID_AI_RESPONSE') return { status: 502, error: 'INVALID_AI_RESPONSE' };
  if (error?.code === 'AI_RATE_LIMITED') return { status: 429, error: 'AI_RATE_LIMITED' };
  if (error?.code === 'AI_BUSY') return { status: 429, error: 'AI_BUSY' };
  if (error?.code === 'AI_TIMEOUT') return { status: 504, error: 'AI_TIMEOUT' };
  return { status: 503, error: 'AI_UNAVAILABLE' };
}

async function readJsonBody(request, maxBytes = MAX_BODY_BYTES) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) {
      throw new Error('BODY_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  if (chunks.length === 0) {
    throw new Error('EMPTY_BODY');
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('INVALID_JSON');
  }
}

export function createMasterLabServer(options = {}) {
  const deepSeek = options.deepSeekClient || new DeepSeekClient();
  const kimi = options.kimiClient || new KimiClient();
  const kimiLimiter = new RateLimiter(config.publicKimiHourlyLimit, 60 * 60 * 1000);
  const minimax = options.minimaxClient || new MiniMaxClient();
  const grok = options.grokClient || new GrokClient();
  const grokLimiter = options.grokRateLimiter || new RateLimiter(config.publicGrokDailyLimit, 24 * 60 * 60 * 1000);
  const instantScenes = options.instantSceneService || new InstantSceneService();
  const allowedOrigins = options.allowedOrigins || config.allowedOrigins;
  const limiter = options.rateLimiter || new RateLimiter(config.rateLimitMax, config.rateLimitWindowMs);
  const recognizer = options.questionRecognizer || new QuestionRecognizer();
  const recognizeLimiter = options.recognizeRateLimiter || new RateLimiter(config.recognizeRateLimitMax, config.rateLimitWindowMs);
  const trustedProxyHops = options.trustedProxyHops ?? config.trustedProxyHops;

  return createHttpServer(async (request, response) => {
    const startedAt = Date.now();
    const requestId = randomUUID();
    const method = request.method || 'GET';
    const url = new URL(request.url || '/', 'http://localhost');
    let status = 500;
    let aiFailure = null;
    // Once the browser has gone away the upstream call is abandoned and no
    // retry starts: no answer nobody will read holds one of the two AI slots.
    const clientGone = new AbortController();
    response.on('close', () => {
      if (!response.writableEnded) clientGone.abort();
    });
    const aiOptions = { signal: clientGone.signal };

    try {
      if (!applyCors(request, response, allowedOrigins)) {
        status = 403;
        sendJson(response, status, { error: 'ORIGIN_NOT_ALLOWED' }, requestId);
        return;
      }
      if (method === 'OPTIONS') {
        response.writeHead(204, {
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600'
        });
        response.end();
        status = 204;
        return;
      }
      if (method === 'GET' && url.pathname === '/health') {
        status = 200;
        sendJson(response, status, {
          ok: true,
          service: 'master-lab-api',
          model: DEEPSEEK_OFFICIAL_MODEL.id,
          modelVersion: DEEPSEEK_OFFICIAL_MODEL.version,
          modelLabel: DEEPSEEK_OFFICIAL_MODEL.label,
          thinking: 'enabled',
          reasoningEffort: DEEPSEEK_OFFICIAL_MODEL.reasoningEffort,
          aiConfigured: deepSeek.configured,
          publicKimiModel: kimi.configured ? KIMI_PUBLIC_MODEL.id : null,
          publicMinimaxModel: minimax.configured ? MINIMAX_PUBLIC_MODEL.id : null,
          publicGrokModel: grok.configured ? GROK_PUBLIC_MODEL.id : null,
          perAddressRateLimitEnabled: limiter.limit > 0,
          maxConcurrentAiRequests: config.maxConcurrentAiRequests,
          photoRecognition: {
            configured: recognizer.configured,
            model: config.deepSeekModel,
            maxImageBytes: MAX_IMAGE_BYTES,
            maxBodyBytes: MAX_RECOGNIZE_BODY_BYTES,
            maxConcurrentRequests: config.recognizeMaxConcurrentRequests
          }
        }, requestId);
        return;
      }
      if (method !== 'POST') {
        status = 404;
        sendJson(response, status, { error: 'NOT_FOUND' }, requestId);
        return;
      }
      if (!limiter.allow(clientAddress(request, trustedProxyHops))) {
        status = 429;
        sendJson(response, status, { error: 'RATE_LIMITED' }, requestId);
        return;
      }

      if (url.pathname === '/api/v1/question/recognize') {
        // 照片识题：请求体上限单独放宽到约 3 MiB，并使用更严格的限流；照片和识别结果都不记录日志。
        if (!recognizeLimiter.allow(clientAddress(request, trustedProxyHops))) {
          status = 429;
          sendJson(response, status, { error: 'RATE_LIMITED' }, requestId);
          return;
        }
        const body = await readJsonBody(request, MAX_RECOGNIZE_BODY_BYTES);
        const image = sanitizeRecognizeRequest(body);
        if (!image) {
          status = 400;
          sendJson(response, status, { error: 'INVALID_IMAGE' }, requestId);
          return;
        }
        if (!recognizer.configured) {
          status = 503;
          sendJson(response, status, { error: 'AI_NOT_CONFIGURED' }, requestId);
          return;
        }
        const controller = new AbortController();
        const cancel = () => { if (!response.writableEnded) controller.abort(); };
        response.once('close', cancel);
        try {
          const result = await recognizer.recognize(image, { signal: controller.signal });
          if (!response.destroyed) { status = 200; sendJson(response, status, { ...result, source: 'deepseek', requestId }, requestId); }
          else status = 499;
        } catch (error) {
          if (response.destroyed) {
            status = 499;
          } else {
            aiFailure = aiFailureOf(error);
            const mapped = aiErrorStatus(error);
            status = mapped.status;
            sendJson(response, status, { error: mapped.error }, requestId);
          }
        } finally { response.off('close', cancel); }
        return;
      }

      if (url.pathname === '/api/v1/scene/generate') {
        const body = await readJsonBody(request);
        if (typeof body?.question !== 'string' || !body.question.trim() || body.question.length > 2000) {
          status = 400;
          sendJson(response, status, { error: 'INVALID_QUESTION' }, requestId);
          return;
        }
        const controller = new AbortController();
        const cancel = () => { if (!response.writableEnded) controller.abort(); };
        response.once('close', cancel);
        try {
          const result = await instantScenes.generate(body.question.trim(), { signal: controller.signal });
          if (!response.destroyed) { status = 200; sendJson(response, status, { ...result, requestId }, requestId); }
          else status = 499;
        } finally { response.off('close', cancel); }
        return;
      }

      if (url.pathname === '/api/v1/experiment/generate') {
        const body = await readJsonBody(request);
        const input = sanitizeQuestionRequest(body);
        if (!input) {
          status = 400;
          sendJson(response, status, { error: 'INVALID_QUESTION' }, requestId);
          return;
        }
        if (deepSeek.configured) {
          try {
            const raw = await deepSeek.generate(input.question, input.preferredSubject, aiOptions);
            const validated = validateModelResponse(raw);
            if (validated) {
              status = 200;
              sendJson(response, status, { ...validated, source: 'deepseek', requestId }, requestId);
              return;
            }
            aiFailure = { code: 'INVALID_AI_RESPONSE', reason: 'UNUSABLE_ANSWER' };
          } catch (error) {
            // Fall through to deterministic local matching. Only the failure code is logged, never request or answer text.
            aiFailure = aiFailureOf(error);
          }
        }
        const fallback = localGenerateFallback(input.question);
        status = 200;
        sendJson(response, status, { ...fallback, source: 'local_fallback', requestId }, requestId);
        return;
      }

      if (url.pathname === '/api/v1/tutor/suggest') {
        const body = await readJsonBody(request);
        const plan = validateExperimentPlan(body?.plan);
        const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1200) : '';
        if (!plan || message.length === 0) {
          status = 400;
          sendJson(response, status, { error: 'INVALID_TUTOR_REQUEST' }, requestId);
          return;
        }
        if (deepSeek.configured) {
          try {
            const raw = await deepSeek.tutor(plan, message, aiOptions);
            const validated = validateTutorResponse(raw, plan);
            if (validated) {
              status = 200;
              sendJson(response, status, { ...validated, source: 'deepseek', requestId }, requestId);
              return;
            }
            aiFailure = { code: 'INVALID_AI_RESPONSE', reason: 'UNUSABLE_ANSWER' };
          } catch (error) {
            // Use local teaching guidance after the automatic retries fail.
            aiFailure = aiFailureOf(error);
          }
        }
        const fallback = localTutorFallback(plan);
        status = 200;
        sendJson(response, status, { ...fallback, source: 'local_fallback', requestId }, requestId);
        return;
      }

      if (url.pathname === '/api/v1/tutor/chat') {
        const body = await readJsonBody(request);
        const input = sanitizeTutorChatRequest(body);
        if (!input) {
          status = 400;
          sendJson(response, status, { error: 'INVALID_TUTOR_CHAT_REQUEST' }, requestId);
          return;
        }
        const requestedModel = body.publicModel ?? DEEPSEEK_OFFICIAL_MODEL.id;
        if (![KIMI_PUBLIC_MODEL.id, MINIMAX_PUBLIC_MODEL.id, GROK_PUBLIC_MODEL.id, DEEPSEEK_OFFICIAL_MODEL.id].includes(requestedModel)) {
          status = 400;
          sendJson(response, status, { error: 'INVALID_PUBLIC_MODEL' }, requestId);
          return;
        }
        const useKimi = requestedModel === KIMI_PUBLIC_MODEL.id;
        if (useKimi && !kimi.configured) {
          status = 503;
          sendJson(response, status, { error: 'PUBLIC_KIMI_UNAVAILABLE' }, requestId);
          return;
        }
        if (useKimi && !kimiLimiter.allow('public-kimi')) {
          status = 429;
          sendJson(response, status, { error: 'PUBLIC_KIMI_LIMIT' }, requestId);
          return;
        }
        const useMinimax = requestedModel === MINIMAX_PUBLIC_MODEL.id;
        if (useMinimax && !minimax.configured) {
          status = 503;
          sendJson(response, status, { error: 'PUBLIC_MINIMAX_UNAVAILABLE' }, requestId);
          return;
        }
        const useGrok = requestedModel === GROK_PUBLIC_MODEL.id;
        if (useGrok && !grok.configured) {
          status = 503;
          sendJson(response, status, { error: 'PUBLIC_GROK_UNAVAILABLE' }, requestId);
          return;
        }
        if (useGrok && !grokLimiter.allow('public-grok')) {
          status = 429;
          sendJson(response, status, { error: 'PUBLIC_GROK_LIMIT' }, requestId);
          return;
        }
        const client = useKimi ? kimi : useMinimax ? minimax : useGrok ? grok : deepSeek;
        if (!client.configured) {
          const fallback = localTutorChatFallback(input);
          if (fallback) {
            status = 200;
            sendJson(response, status, { ...fallback, source: 'local_fallback', requestId }, requestId);
            return;
          }
          status = 503;
          sendJson(response, status, { error: 'AI_NOT_CONFIGURED' }, requestId);
          return;
        }
        try {
          const raw = await client.chat(input, aiOptions);
          const validated = validateTutorChatResponse(raw, input);
          if (!validated) {
            status = 502;
            aiFailure = { code: 'INVALID_AI_RESPONSE', reason: 'UNUSABLE_ANSWER' };
            sendJson(response, status, { error: 'INVALID_AI_RESPONSE', reason: aiFailure.reason }, requestId);
            return;
          }
          status = 200;
          sendJson(response, status, {
            ...validated,
            source: useKimi ? 'kimi' : useMinimax ? 'minimax' : useGrok ? 'grok' : 'deepseek',
            ...(useKimi ? { model: KIMI_PUBLIC_MODEL.id } : useMinimax ? { model: MINIMAX_PUBLIC_MODEL.id }
              : useGrok ? { model: GROK_PUBLIC_MODEL.id } : {}),
            requestId
          }, requestId);
          return;
        } catch (error) {
          aiFailure = aiFailureOf(error);
          // Kimi, MiniMax and Grok failures go back to the browser, which retries with DeepSeek.
          const fallback = useKimi || useMinimax || useGrok ? null : localTutorChatFallback(input);
          if (fallback) {
            status = 200;
            sendJson(response, status, { ...fallback, source: 'local_fallback', requestId }, requestId);
            return;
          }
          const mapped = aiErrorStatus(error);
          status = mapped.status;
          sendJson(response, status, { error: mapped.error, ...(aiFailure.reason ? { reason: aiFailure.reason } : {}) }, requestId);
          return;
        }
      }

      status = 404;
      sendJson(response, status, { error: 'NOT_FOUND' }, requestId);
    } catch (error) {
      const code = error instanceof Error ? error.message : 'INTERNAL_ERROR';
      status = code === 'BODY_TOO_LARGE' ? 413 : code === 'INVALID_JSON' || code === 'EMPTY_BODY' ? 400 : 500;
      sendJson(response, status, { error: status === 500 ? 'INTERNAL_ERROR' : code }, requestId);
    } finally {
      console.info(JSON.stringify({ requestId, method, path: url.pathname, status, durationMs: Date.now() - startedAt, ...(aiFailure ? { aiError: aiFailure } : {}) }));
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = createMasterLabServer();
  server.listen(config.port, '0.0.0.0', () => {
    console.info(JSON.stringify({
      event: 'server_started',
      port: config.port,
      model: DEEPSEEK_OFFICIAL_MODEL.id,
      modelVersion: DEEPSEEK_OFFICIAL_MODEL.version
    }));
  });
}
