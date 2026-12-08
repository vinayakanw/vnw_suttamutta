// In-memory user store: used for tests and local development when MONGODB_URI is not set.
import crypto from 'node:crypto';

export function createMemoryStore() {
  const users = new Map();
  const byEmail = new Map();
  return {
    kind: 'memory',
    async findByEmail(email) { const id = byEmail.get(email); return id ? { ...users.get(id) } : null; },
    async findById(id) { const u = users.get(id); return u ? { ...u } : null; },
    async create(data) {
      if (byEmail.has(data.email)) return null;
      const user = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), districtId: null, language: 'en', ...data };
      users.set(user.id, user); byEmail.set(user.email, user.id);
      return { ...user };
    },
    async update(id, patch) {
      const u = users.get(id); if (!u) return null;
      Object.assign(u, patch); return { ...u };
    },
    async close() {},
  };
}
