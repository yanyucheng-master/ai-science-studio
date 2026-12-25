function integerFromEnv(name, fallback, minimum, maximum) {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(maximum, Math.max(minimum, parsed));
}

function listFromEnv(name) {
  return (process.env[name] || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export const DEEPSEEK_OFFICIAL_MODEL = Object.freeze({
  id: 'deepseek-flash',
  version: 'DeepSeek-V4.1-Flash',
  label: 'DeepSeek V4.1 Flash',
  reasoningEffort: 'max'
});

// Kimi K3.1 accepts low / high / max only; high is its middle level (2026-12-18).
export const KIMI_PUBLIC_MODEL = Object.freeze({
  id: 'kimi-k3.1-pro-highspeed',
  reasoningEffort: 'high'
});

// MiniMax M4 accepts low / medium / high / xhigh / max (checked against the API on 2026-12-18).
export const MINIMAX_PUBLIC_MODEL = Object.freeze({
  id: 'MiniMax-M4',
  reasoningEffort: 'medium'
});

// Grok 4.7 accepts low / medium / high / xhigh; thinking cannot be turned off (xAI docs, 2026-12-25).
export const GROK_PUBLIC_MODEL = Object.freeze({
  id: 'grok-4.7',
  reasoningEffort: 'medium'
});

const kimiEndsAt = (process.env.PUBLIC_KIMI_END_AT || '').trim();
const minimaxEndsAt = (process.env.PUBLIC_MINIMAX_END_AT || '').trim();
const grokEndsAt = (process.env.PUBLIC_GROK_END_AT || '').trim();

export const config = Object.freeze({
  port: integerFromEnv('PORT', 10000, 1, 65535),
  deepSeekApiKey: process.env.DEEPSEEK_API_KEY || '',
  deepSeekModel: DEEPSEEK_OFFICIAL_MODEL.id,
  deepSeekBaseUrl: (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com').replace(/\/$/, ''),
  requestTimeoutMs: integerFromEnv('REQUEST_TIMEOUT_MS', 240000, 2000, 240000),
  thinkingTimeoutMs: integerFromEnv('THINKING_TIMEOUT_MS', 240000, 10000, 240000),
  deepSeekMaxTokens: integerFromEnv('DEEPSEEK_MAX_TOKENS', 32768, 4096, 131072),
  maxConcurrentAiRequests: integerFromEnv('MAX_CONCURRENT_AI_REQUESTS', 2, 1, 4),
  publicKimiApiKey: (process.env.PUBLIC_KIMI_API_KEY || '').trim(),
  publicKimiEndsAt: kimiEndsAt ? Date.parse(kimiEndsAt) : Infinity,
  publicKimiHourlyLimit: integerFromEnv('PUBLIC_KIMI_HOURLY_LIMIT', 60, 1, 500),
  // MiniMax has no hourly cap; its own concurrency limit still applies.
  publicMinimaxApiKey: (process.env.PUBLIC_MINIMAX_API_KEY || '').trim(),
  publicMinimaxEndsAt: minimaxEndsAt ? Date.parse(minimaxEndsAt) : Infinity,
  // Keys from the mainland platform (platform.minimaxi.com) only work on this host.
  publicMinimaxBaseUrl: (process.env.PUBLIC_MINIMAX_BASE_URL || 'https://api.minimaxi.com/v1').replace(/\/$/, ''),
  // Grok is a limited-time offer paid from a small prepaid balance, so it has a site-wide daily limit.
  publicGrokApiKey: (process.env.PUBLIC_GROK_API_KEY || '').trim(),
  // An invalid end time gives NaN, which keeps Grok closed.
  publicGrokEndsAt: grokEndsAt ? Date.parse(grokEndsAt) : Infinity,
  publicGrokDailyLimit: integerFromEnv('PUBLIC_GROK_DAILY_LIMIT', 35, 1, 1000),
  // 0 disables address-based quotas; upstream concurrency remains bounded.
  rateLimitMax: integerFromEnv('RATE_LIMIT_MAX', 0, 0, 500),
  rateLimitWindowMs: integerFromEnv('RATE_LIMIT_WINDOW_MS', 600000, 60000, 3600000),
  recognizeTimeoutMs: integerFromEnv('RECOGNIZE_TIMEOUT_MS', 45000, 5000, 90000),
  recognizeRateLimitMax: integerFromEnv('RECOGNIZE_RATE_LIMIT_MAX', 12, 1, 200),
  recognizeMaxConcurrentRequests: integerFromEnv('RECOGNIZE_MAX_CONCURRENT_REQUESTS', 2, 1, 4),
  // Trust no forwarding headers until the deployment's proxy chain is verified.
  trustedProxyHops: /^[0-8]$/.test(process.env.TRUST_PROXY_HOPS || '') ? Number(process.env.TRUST_PROXY_HOPS) : 0,
  allowedOrigins: listFromEnv('ALLOWED_ORIGINS')
});
