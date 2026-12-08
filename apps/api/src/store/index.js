import { createMemoryStore } from './memory.js';

/** Pick the user store. Returns null when accounts are disabled (production without MONGODB_URI). */
export async function createStore(config, log = console) {
  if (config.mongoUri) {
    const { createMongoStore } = await import('./mongo.js');
    return createMongoStore(config.mongoUri);
  }
  if (!config.production) {
    log.warn?.('[store] MONGODB_URI not set: using in-memory accounts (reset on restart).');
    return createMemoryStore();
  }
  return null;
}
