import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeZendesk, explain, defaultNotes, fromApi } from '../src/lib/zendesk.js';
import { makeFakeClient, NOW } from '../src/dev/fake-zendesk.js';

const quick = { sleep: async () => {} };

test('currentTicket reads the open ticket from the sidebar', async () => {
  const z = makeZendesk(makeFakeClient(), quick);
  const t = await z.currentTicket();
  assert.equal(t.id, 4821);
  assert.equal(t.requesterId, 101);
  assert.equal(t.requesterName, 'Dana Kim');
});

test('a new, unsaved ticket has no id', async () => {
  const z = makeZendesk(makeFakeClient({ current: null }), quick);
  assert.equal((await z.currentTicket()).id, null);
});

test('candidates runs the requester and subject searches through the agent session', async () => {
  const client = makeFakeClient();
  const z = makeZendesk(client, quick);
  const t = await z.currentTicket();
  const { tickets, requesterOpen } = await z.candidates(t, { days: 14, now: NOW });
  assert.equal(requesterOpen, 2);
  assert.ok(tickets.some(x => x.id === 4819));
  assert.ok(!tickets.some(x => x.id === 4790), 'closed tickets are not searched');
  assert.ok(client.calls.every(c => c.url.startsWith('/api/v2/search.json?')));
  assert.ok(client.calls.every(c => !/https?:/.test(c.url)), 'only relative URLs, so requests stay in the agent\'s own Zendesk');
});

test('merge posts one source into the target and waits for the job', async () => {
  const client = makeFakeClient({ jobSteps: 2 });
  const z = makeZendesk(client, quick);
  const notes = defaultNotes({ id: 4821, subject: 'Still' }, { id: 4819, subject: 'Can\'t' });
  const job = await z.merge({ targetId: 4821, sourceId: 4819, ...notes });
  assert.equal(job.status, 'completed');
  const post = client.calls.find(c => c.type === 'POST');
  assert.equal(post.url, '/api/v2/tickets/4821/merge');
  const body = JSON.parse(post.data);
  assert.deepEqual(body.ids, [4819]);
  assert.equal(body.target_comment_is_public, false);
  assert.equal(body.source_comment_is_public, false);
  assert.match(body.target_comment, /#4819/);
  assert.equal(client.tickets.find(t => t.id === 4819).status, 'closed');
});

test('a failed merge job becomes a readable error', async () => {
  const z = makeZendesk(makeFakeClient({ fail: { job: 'Ticket is shared' } }), quick);
  await assert.rejects(z.merge({ targetId: 4821, sourceId: 4819, targetComment: 'a', sourceComment: 'b' }), /Ticket is shared/);
});

test('explain turns HTTP errors into sentences', () => {
  assert.match(explain({ status: 403 }), /role/);
  assert.match(explain({ status: 422, responseText: '{"description":"Merge not allowed"}' }), /Merge not allowed/);
  assert.match(explain({ status: 429 }), /slow down/);
  assert.match(explain({}), /connection/);
});

test('fromApi keeps only what Penknife needs', () => {
  assert.deepEqual(fromApi({ id: 1, subject: 'S', description: 'D', requester_id: 9, created_at: 'x', status: 'open', via: {} }),
    { id: 1, subject: 'S', description: 'D', requesterId: 9, createdAt: 'x', status: 'open' });
});
