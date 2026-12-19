import { test } from 'node:test';
import assert from 'node:assert/strict';
import { words, overlap, compare, rank, spanText } from '../src/lib/similar.js';
import { exampleTickets } from '../src/dev/fake-zendesk.js';
import { fromApi } from '../src/lib/zendesk.js';

const T = Object.fromEntries(exampleTickets().map(t => [t.id, fromApi(t)]));

test('words drops filler, folds the many ways to say sign in, and trims endings', () => {
  assert.deepEqual([...words("Can't log in after the updates!")], ['signin', 'after', 'update']);
  assert.deepEqual([...words('Login broken??')], ['signin', 'broken']);
  assert.deepEqual([...words('Sign-in page')], ['signin', 'page']);
  assert.ok(words('Refunds please').has('refund'));
  assert.ok(words('Cancellation of my plan').has('cancel'));
  assert.ok(words('Your billing receipt').has('invoice'));
  assert.equal(words('').size, 0);
});

test('overlap is the share of words in common', () => {
  assert.equal(overlap(new Set(['a', 'b']), new Set(['b', 'c'])), 1 / 3);
  assert.equal(overlap(new Set(), new Set(['a'])), 0);
});

test('same customer, same problem, same morning: likely', () => {
  const r = compare(T[4821], T[4819]);
  assert.equal(r.level, 'likely');
  assert.ok(r.reasons.includes('Same customer'));
  assert.match(r.reasons.join(' | '), /Both mention .*signing in/);
  assert.match(r.reasons.join(' | '), /2 hours apart/);
});

test('another customer with the same problem is possible, not likely', () => {
  const r = compare(T[4821], T[4818]);
  assert.equal(r.level, 'possible');
  assert.ok(!r.reasons.includes('Same customer'));
});

test('unrelated tickets from other customers score low', () => {
  assert.equal(compare(T[4821], T[4822]).level, 'unlikely');
  assert.equal(compare(T[4821], T[4823]).level, 'unlikely');
});

test('one shared word between strangers is not enough', () => {
  const a = { id: 1, subject: 'Invoice for November', description: '', requesterId: 1, createdAt: '2026-12-01T00:00:00Z' };
  const b = { id: 2, subject: 'November newsletter', description: 'Loved the November issue', requesterId: 2, createdAt: '2026-12-02T00:00:00Z' };
  assert.equal(compare(a, b).level, 'unlikely');
});

test('rank drops the ticket itself, closed tickets, repeats and low scores', () => {
  const all = Object.values(T);
  const ranked = rank(T[4821], [...all, T[4819]]);
  const ids = ranked.map(r => r.ticket.id);
  assert.deepEqual(ids.slice(0, 2).sort(), [4819, 4820]);
  assert.ok(ids.includes(4818));
  assert.ok(!ids.includes(4821) && !ids.includes(4790) && !ids.includes(4822));
  assert.equal(new Set(ids).size, ids.length);
  const likelyOnly = rank(T[4821], all, { minLevel: 'likely' });
  assert.ok(likelyOnly.every(r => r.level === 'likely'));
  assert.ok(!likelyOnly.some(r => r.ticket.id === 4818));
});

test('spanText reads naturally', () => {
  assert.equal(spanText(0.2), '12 minutes');
  assert.equal(spanText(1), '1 hour');
  assert.equal(spanText(30), '30 hours');
  assert.equal(spanText(24 * 5), '5 days');
});
