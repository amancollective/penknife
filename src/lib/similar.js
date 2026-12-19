// How alike are two tickets? Plain functions, no network, so they run the
// same in the Zendesk sidebar and in Node's tests.
//
// A ticket here is { id, subject, description, requesterId, createdAt, status }.

export const STOP = new Set(`a an and are as at be been but by can cant could did do does dont for from had has have
hello hey hi how i im is it its ive just me my no not of on or our please re fw fwd so still that the their them
then there this to too up us was we were what when where which who why will with would you your yours thanks
thank help issue problem question again`.split(/\s+/));

// Different ways people write the same thing, folded to one word.
const PHRASES = [
  [/\b(log|sign)[\s-]?(in|on)\b/g, ' signin '],
  [/\b(log|sign)[\s-]?(out|off)\b/g, ' signout '],
  [/\blogin\b|\blogon\b/g, ' signin '],
  [/\blogout\b/g, ' signout '],
  [/\bpass\s?word|\bpwd\b/g, ' password '],
  [/\brefunds?\b|\bmoney back\b/g, ' refund '],
  [/\bunsubscribe|cancel+(ing|ed|ation)?\b/g, ' cancel '],
  [/\binvoices?\b|\breceipts?\b|\bbill(ing|ed)?\b/g, ' invoice '],
  [/\be-?mails?\b/g, ' email '],
];

/** The words that carry meaning in a piece of text, as a Set. */
export function words(text) {
  let s = String(text || '').toLowerCase().replace(/[’']/g, '');
  for (const [re, to] of PHRASES) s = s.replace(re, to);
  const out = new Set();
  for (let w of s.split(/[^\p{L}\p{N}]+/u)) {
    if (w.length < 2 || STOP.has(w) || /^\d+$/.test(w) && w.length < 3) continue;
    if (w.length > 4 && w.endsWith('ing')) w = undouble(w.slice(0, -3));
    else if (w.length > 3 && w.endsWith('ed')) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
    out.add(w);
  }
  return out;
}

// "spinning" -> "spinn" -> "spin"
function undouble(w) {
  return /([b-df-hj-np-tv-z])\1$/.test(w) && !/(ll|ss|zz)$/.test(w) ? w.slice(0, -1) : w;
}

/** Share of words two sets have in common (0 to 1). Empty sets share nothing. */
export function overlap(a, b) {
  if (!a.size || !b.size) return 0;
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return both / (a.size + b.size - both);
}

/**
 * How alike two sets of words are, 0 to 1: half the plain overlap, half the
 * share of the shorter text that the other one covers. Very short texts count
 * as at least three words, so one shared word alone never looks like a match.
 */
export function likeness(a, b) {
  if (!a.size || !b.size) return 0;
  let both = 0;
  for (const w of a) if (b.has(w)) both++;
  return 0.5 * overlap(a, b) + 0.5 * both / Math.max(3, Math.min(a.size, b.size));
}

const BODY_CHARS = 400;
export const LIKELY = 0.6, POSSIBLE = 0.3;

/**
 * Scores how likely `other` is a duplicate of `ticket`.
 * Returns { score, level, reasons, shared } where level is 'likely', 'possible' or 'unlikely'.
 */
export function compare(ticket, other) {
  const subA = words(ticket.subject), subB = words(other.subject);
  const bodyA = words(String(ticket.description || '').slice(0, BODY_CHARS));
  const bodyB = words(String(other.description || '').slice(0, BODY_CHARS));
  const allA = new Set([...subA, ...bodyA]), allB = new Set([...subB, ...bodyB]);

  const subject = likeness(subA, subB);
  const body = likeness(allA, allB);
  let text = Math.max(subject, 0.5 * subject + 0.5 * body, body);

  const sameRequester = ticket.requesterId != null && ticket.requesterId === other.requesterId;
  const hours = hoursApart(ticket.createdAt, other.createdAt);

  const shared = [...subA].filter(w => subB.has(w));
  for (const w of allA) if (allB.has(w) && !shared.includes(w)) shared.push(w);
  // One word in common is weak evidence: "Invoice for November" isn't "November newsletter".
  if (shared.length < 2) text *= 0.6;

  let score = text;
  if (sameRequester) score += 0.25;
  if (sameRequester && hours != null && hours <= 48) score += 0.1;
  score = Math.min(1, Math.round(score * 100) / 100);


  const reasons = [];
  if (sameRequester) reasons.push('Same customer');
  if (shared.length) reasons.push('Both mention ' + listWords(shared.slice(0, 3).map(readable)));
  if (hours != null) reasons.push(spanText(hours) + ' apart');

  const level = score >= LIKELY ? 'likely' : score >= POSSIBLE ? 'possible' : 'unlikely';
  return { score, level, reasons, shared };
}

/**
 * Ranks candidate tickets against the open one. Drops the ticket itself,
 * closed tickets, repeats and anything below `minLevel` ('likely' or 'possible').
 */
export function rank(ticket, candidates, { minLevel = 'possible', limit = 8 } = {}) {
  const min = minLevel === 'likely' ? LIKELY : POSSIBLE;
  const seen = new Set([String(ticket.id)]);
  const out = [];
  for (const c of candidates) {
    if (!c || seen.has(String(c.id)) || c.status === 'closed') continue;
    seen.add(String(c.id));
    const r = compare(ticket, c);
    if (r.score >= min) out.push({ ticket: c, ...r });
  }
  out.sort((a, b) => b.score - a.score || Date.parse(b.ticket.createdAt) - Date.parse(a.ticket.createdAt));
  return out.slice(0, limit);
}

function hoursApart(a, b) {
  const x = Date.parse(a), y = Date.parse(b);
  if (Number.isNaN(x) || Number.isNaN(y)) return null;
  return Math.abs(x - y) / 3.6e6;
}

/** "12 minutes", "5 hours", "3 days" */
export function spanText(hours) {
  if (hours < 1) { const m = Math.max(1, Math.round(hours * 60)); return m + (m === 1 ? ' minute' : ' minutes'); }
  if (hours < 48) { const h = Math.round(hours); return h + (h === 1 ? ' hour' : ' hours'); }
  const d = Math.round(hours / 24); return d + ' days';
}

function readable(w) {
  return { signin: 'signing in', signout: 'signing out' }[w] || w;
}

function listWords(ws) {
  const q = ws.map(w => `“${w}”`);
  return q.length < 2 ? q.join('') : q.slice(0, -1).join(', ') + ' and ' + q[q.length - 1];
}
