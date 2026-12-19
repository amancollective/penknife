import { test } from 'node:test';
import assert from 'node:assert/strict';
import { since, keyWords, candidateQueries, lookbackDays } from '../src/lib/search.js';

const now = new Date('2026-12-18T15:00:00Z');

test('since counts back whole days in UTC', () => {
  assert.equal(since(14, now), '2026-12-04');
  assert.equal(since(0, now), '2026-12-17');
});

test('keyWords keeps the longest real words and skips filler and sign-in words', () => {
  assert.deepEqual(keyWords('Dashboard login spinning forever'), ['dashboard', 'spinning']);
  assert.deepEqual(keyWords('Hi, help please'), []);
  assert.deepEqual(keyWords("Can't log in"), []);
});

test('candidateQueries searches the requester and the key words, both unclosed and recent', () => {
  const q = candidateQueries({ id: 1, subject: 'Invoice for November', requesterId: 102 }, { days: 7, now });
  assert.deepEqual(q, [
    { kind: 'requester', query: 'type:ticket status<closed created>2026-12-11 requester:102' },
    { kind: 'words', query: 'type:ticket status<closed created>2026-12-11 november invoice' },
  ]);
});

test('a short subject borrows key words from the first message', () => {
  const q = candidateQueries({ id: 1, subject: "Still can't log in", description: 'I reset my password and the dashboard says no.', requesterId: null }, { now });
  assert.deepEqual(q, [{ kind: 'words', query: 'type:ticket status<closed created>2026-12-04 dashboard password' }]);
});

test('candidateQueries leaves out a requester that is not a plain number', () => {
  const q = candidateQueries({ id: 1, subject: 'Hi', requesterId: 'x OR y' }, { now });
  assert.equal(q.length, 0);
});

test('lookbackDays reads the setting safely', () => {
  assert.equal(lookbackDays(''), 14);
  assert.equal(lookbackDays(undefined), 14);
  assert.equal(lookbackDays('30'), 30);
  assert.equal(lookbackDays('500'), 90);
  assert.equal(lookbackDays('0'), 1);
  assert.equal(lookbackDays('ten'), 14);
});
