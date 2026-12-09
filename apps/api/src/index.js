// Entry point: wires config -> region data -> news engine -> HTTP server, with graceful shutdown.
import http from 'node:http';
import dns from 'node:dns';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { loadRegionFile } from './news/regions.js';
import { createFetcher } from './lib/http.js';
import { createEngine } from './news/engine.js';
import { createStore } from './store/index.js';
import { createNotifier } from './news/notifier.js';
import { createApp } from './app.js';

const here = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile?.(path.join(here, '../.env')); } catch { /* no .env file: fine */ }

const config = loadConfig();
// Safety net: a stray rejected promise must never take the news service down. A truly uncaught exception leaves the
// process in an unknown state, so we log it and exit; the host (Render/Docker) restarts us within seconds.
process.on('unhandledRejection', (reason) => console.error(JSON.stringify({ event: 'unhandled-rejection', message: String(reason?.message || reason) })));
process.on('uncaughtException', (err) => { console.error(JSON.stringify({ event: 'uncaught-exception', message: err.message, stack: err.stack })); setTimeout(() => process.exit(1), 100).unref(); });
const log = (event, data = {}) => console.log(JSON.stringify({ t: new Date().toISOString(), event, ...data }));

if (config.dnsServers.length) dns.setServers(config.dnsServers); // opt-in (e.g. DNS_SERVERS=8.8.8.8 for restrictive networks)

const candidates = [config.regionsPath, path.join(here, '../../../data/regions/karnataka.json'), path.join(here, '../data/regions/karnataka.json')].filter(Boolean);
const regionFile = candidates.find((p) => fs.existsSync(p));
if (!regionFile) throw new Error('Region data not found. Set REGIONS_PATH or run from the repository root.');

const region = loadRegionFile(regionFile);
const fetcher = createFetcher({ userAgent: config.userAgent, timeoutMs: config.fetchTimeoutMs });
const engine = createEngine({ region, fetcher, config, log });
const store = await createStore(config, { warn: (m) => log('warn', { message: m }) });
const notifier = config.pushEnabled ? createNotifier({ engine, region, store, log }) : null;
await notifier?.hydrate?.();
const { handler } = createApp({ config, engine, region, store, notifier, log });

const server = http.createServer(handler);
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 65_000;
server.listen(config.port, config.host, () => {
  log('listening', { port: config.port, accounts: store?.kind || 'disabled', districts: region.districts.length, version: config.version });
  setTimeout(() => {
    engine.query({ scope: 'state', lang: 'en', limit: 25 }).catch(() => {});
    engine.query({ scope: 'state', lang: 'kn', limit: 25 }).catch(() => {});
  }, 0).unref();
  setTimeout(() => {
    engine.query({ scope: 'india', lang: 'en', limit: 25 }).catch(() => {});
    engine.query({ scope: 'india', lang: 'kn', limit: 25 }).catch(() => {});
  }, 2000).unref();
});

const warmer = setInterval(() => engine.warm().catch(() => {}), config.warmIntervalMs);
warmer.unref();
const pusher = notifier ? setInterval(() => notifier.tick().then((r) => r.sent && log('push-sent', r)).catch(() => {}), config.pushIntervalMs) : null;
pusher?.unref();

for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    log('shutdown', { sig });
    clearInterval(warmer);
    if (pusher) clearInterval(pusher);
    server.close(async () => { await store?.close?.(); process.exit(0); });
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
