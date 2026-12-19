// The Zendesk searches that find candidate duplicates. No network here:
// these functions only build query strings, so they're easy to test.

import { STOP } from './similar.js';

/** The date `days` before `now`, as YYYY-MM-DD in UTC. */
export function since(days, now = new Date()) {
  const d = new Date(now.getTime() - Math.max(1, days) * 864e5);
  return d.toISOString().slice(0, 10);
}

/** The words most likely to find the same problem: the longest distinct ones. */
export function keyWords(text, max = 2) {
  const raw = new Set(String(text || '').toLowerCase().replace(/[’']/g, '').split(/[^\p{L}\p{N}]+/u));
  return [...raw]
    .filter(w => w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)
      && !['login', 'logon', 'logout', 'signin', 'signout'].includes(w))
    .sort((a, b) => b.length - a.length || a.localeCompare(b))
    .slice(0, max);
}

/**
 * Up to two searches: other unclosed tickets from the same requester, and
 * other unclosed tickets whose subject shares the key words. Both look back
 * `days` days.
 */
export function candidateQueries(ticket, { days = 14, now = new Date() } = {}) {
  const base = `type:ticket status<closed created>${since(days, now)}`;
  const out = [];
  if (ticket.requesterId != null && /^\d+$/.test(String(ticket.requesterId))) {
    out.push({ kind: 'requester', query: `${base} requester:${ticket.requesterId}` });
  }
  // Two key words, from the subject first, then the start of the first message.
  // Plain words match anywhere in a ticket. Words people write many ways
  // (log in, login, sign in) are left to the requester search and the scoring.
  const kw = keyWords(ticket.subject);
  for (const w of keyWords(String(ticket.description || '').slice(0, 400), 4)) {
    if (kw.length < 2 && !kw.includes(w)) kw.push(w);
  }
  if (kw.length) out.push({ kind: 'words', query: `${base} ${kw.join(' ')}` });
  return out;
}

/** Reads the number from a lookback setting, falling back to 14 days and keeping it between 1 and 90. */
export function lookbackDays(value) {
  const n = parseInt(String(value ?? '').trim(), 10);
  if (!Number.isFinite(n)) return 14;
  return Math.min(90, Math.max(1, n));
}
