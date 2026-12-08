// Summaries that can never break.
//   1. If an AI service is configured, try it (timeout, one retry, circuit breaker).
//   2. If it is missing, slow, failing or returns junk, fall back to an EXTRACTIVE summary: the most informative
//      sentences of the article, verbatim. No model, no hallucination, no network: it always works.
// Every response says which method produced it, so the UI can label AI output honestly.
import { clip } from '../lib/text.js';

const STOP = new Set('the a an and or of to in on at for from by with as is are was were be been it its this that these those he she they we you i not but have has had will would can could should may might also than then there their about after before over into amid said says say'.split(' '));

const sentences = (text) => (text.replace(/\s+/g, ' ').match(/[^.!?।]+[.!?।]+(?:\s|$)|[^.!?।]+$/g) || []).map((s) => s.trim()).filter((s) => s.length >= 25);

/** Rank sentences by the frequency of their (non-stop) words, keep the top few in original order. */
export function extractiveSummary(text, maxSentences = 3, maxChars = 420) {
  const sents = sentences(text);
  if (!sents.length) return clip(text.replace(/\s+/g, ' ').trim(), maxChars);
  if (sents.length <= maxSentences) return clip(sents.join(' '), maxChars);
  const words = (s) => (s.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) || []).filter((w) => w.length > 2 && !STOP.has(w));
  const freq = new Map();
  for (const s of sents) for (const w of words(s)) freq.set(w, (freq.get(w) || 0) + 1);
  const scored = sents.map((s, i) => {
    const ws = words(s);
    const score = ws.length ? ws.reduce((a, w) => a + freq.get(w), 0) / Math.sqrt(ws.length) : 0;
    return { s, i, score: score * (i === 0 ? 1.25 : 1) }; // lead sentences carry the news
  });
  const top = scored.sort((a, b) => b.score - a.score).slice(0, maxSentences).sort((a, b) => a.i - b.i).map((x) => x.s);
  return clip(top.join(' '), maxChars);
}

export function createSummarizer({ url = '', fetchImpl = globalThis.fetch, now = () => Date.now(), timeoutMs = 12_000, retries = 1, breaker = { threshold: 3, openMs: 60_000 }, log = () => {} } = {}) {
  let failures = 0, openUntil = 0;
  const stats = { ai: 0, extractive: 0, aiFailures: 0 };

  async function callAi(text) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const r = await fetchImpl(`${url}/summarize`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }), signal: ctrl.signal });
        if (!r.ok) throw new Error(`summarizer ${r.status}`);
        const j = await r.json();
        const summary = typeof j?.summary === 'string' ? j.summary.trim() : '';
        // Junk guard: empty, absurdly long, or longer than the input is never a summary.
        if (summary.length < 20 || summary.length > 1500 || summary.length >= text.length) throw new Error('unusable summary');
        return { summary, model: j.model ?? null };
      } catch (e) {
        if (attempt === retries) throw e;
        await new Promise((r) => setTimeout(r, 250 * 2 ** attempt));
      } finally { clearTimeout(timer); }
    }
  }

  async function summarize(rawText) {
    const text = String(rawText ?? '').replace(/\s+/g, ' ').trim().slice(0, 8000);
    if (url && now() >= openUntil) {
      try {
        const r = await callAi(text);
        failures = 0; stats.ai++;
        return { summary: r.summary, method: 'ai', aiGenerated: true, model: r.model, notice: 'AI-generated summary. It can contain mistakes: check the original article.' };
      } catch (e) {
        stats.aiFailures++; failures++;
        if (failures >= breaker.threshold) openUntil = now() + breaker.openMs;
        log('summarizer-fallback', { error: String(e.message || e), failures });
      }
    }
    stats.extractive++;
    return { summary: extractiveSummary(text), method: 'extractive', aiGenerated: false, model: null, notice: 'Key sentences taken directly from the article text.' };
  }

  return { summarize, stats: () => ({ ...stats, breakerOpen: now() < openUntil }) };
}
