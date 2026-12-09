// Central, validated configuration. Every knob is an environment variable (see .env.example).
import crypto from 'node:crypto';

const bool = (v, d) => (v == null || v === '' ? d : /^(1|true|yes|on)$/i.test(v));
const int = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const production = nodeEnv === 'production';

  let authSecret = env.AUTH_SECRET;
  if (!authSecret) {
    if (production) throw new Error('AUTH_SECRET must be set in production (use: openssl rand -hex 32).');
    authSecret = crypto.randomBytes(32).toString('hex'); // dev only: tokens die on restart
  }
  if (authSecret.length < 32 && production) throw new Error('AUTH_SECRET must be at least 32 characters.');

  return {
    nodeEnv, production,
    port: int(env.PORT, 5000),
    host: env.HOST || '0.0.0.0',
    version: env.APP_VERSION || '1.0.0',
    authSecret,
    tokenTtlSec: int(env.TOKEN_TTL_DAYS, 30) * 86400,
    mongoUri: env.MONGODB_URI || '',
    corsOrigins: (env.CORS_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: bool(env.TRUST_PROXY, production), // behind Render/nginx: honour X-Forwarded-For
    googleNewsBase: (env.GOOGLE_NEWS_BASE || 'https://news.google.com').replace(/\/$/, ''),
    directFeeds: bool(env.DIRECT_FEEDS, true),
    userAgent: env.USER_AGENT || 'Suttamutta/1.0 (open-source news aggregator)',
    fetchTimeoutMs: int(env.FETCH_TIMEOUT_MS, 12000),
    summarizerUrl: (env.SUMMARIZER_URL || '').replace(/\/$/, ''),
    rateLimit: { windowMs: 60_000, max: int(env.RATE_LIMIT_PER_MIN, 120), authMax: int(env.AUTH_RATE_LIMIT_PER_MIN, 10) },
    poolTtlMs: env.FEED_TTL_SEC ? int(env.FEED_TTL_SEC, 90) * 1000 : null, // null = per-pool defaults (district 60 s, Karnataka 90 s, India 5 min)
    pushEnabled: bool(env.PUSH_ENABLED, true),
    pushIntervalMs: int(env.PUSH_INTERVAL_SEC, 60) * 1000,
    warmIntervalMs: int(env.WARM_INTERVAL_SEC, 90) * 1000,
    dnsServers: (env.DNS_SERVERS || '').split(',').map((s) => s.trim()).filter(Boolean),
    regionsPath: env.REGIONS_PATH || '',
  };
}
