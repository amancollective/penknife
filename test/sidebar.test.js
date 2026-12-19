import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startSidebar } from '../src/lib/sidebar.js';
import { makeZendesk } from '../src/lib/zendesk.js';
import { makeFakeClient, NOW } from '../src/dev/fake-zendesk.js';
import { makeDocument } from './mini-dom.js';

const settle = () => new Promise(r => setTimeout(r, 5));

async function open(options = {}) {
  const client = makeFakeClient(options);
  const doc = makeDocument();
  const root = doc.createElement('main');
  const sidebar = startSidebar({ zendesk: makeZendesk(client, { sleep: async () => {} }), root, doc, now: () => NOW });
  await settle();
  return { client, root, sidebar };
}

test('lists possible duplicates with the reasons, most likely first', async () => {
  const { root } = await open();
  assert.match(root.textContent, /Dana Kim has 2 other tickets not yet closed/);
  const items = root.byClass('match');
  assert.equal(items.length, 3);
  assert.match(items[0].textContent, /Likely#4819/);
  assert.match(items[0].textContent, /Same customer/);
  assert.match(items[2].textContent, /Possible#4818/);
});

test('nothing merges until the agent reviews and presses Merge', async () => {
  const { root, client } = await open();
  root.byText('button', 'Review merge').fire('click');
  assert.match(root.textContent, /Merge #4819 into #4821\?/);
  assert.match(root.textContent, /can't be undone/);
  assert.ok(!client.calls.some(c => c.type === 'POST'));
  root.byText('button', 'Merge #4819').fire('click');
  await settle();
  const post = client.calls.find(c => c.type === 'POST');
  assert.equal(post.url, '/api/v2/tickets/4821/merge');
  assert.match(root.textContent, /Merged\. #4819 is closed/);
});

test('the agent can keep the other ticket instead, then is offered to open it', async () => {
  const { root, client } = await open();
  root.byText('button', 'Review merge').fire('click');
  const other = root.find(e => e.tagName === 'INPUT' && e.getAttribute('value') === 'other');
  other.fire('change');
  assert.match(root.textContent, /Merge #4821 into #4819\?/);
  const textarea = root.find(e => e.tagName === 'TEXTAREA');
  assert.match(textarea.value, /#4821/);
  textarea.fire('input', { target: { value: 'Same sign-in problem.' } });
  root.byText('button', 'Merge #4821').fire('click');
  await settle();
  const body = JSON.parse(client.calls.find(c => c.type === 'POST').data);
  assert.deepEqual(body.ids, [4821]);
  assert.equal(body.target_comment, 'Same sign-in problem.');
  root.byText('button', 'Open #4819').fire('click');
  assert.deepEqual(client.invoked.find(a => a[0] === 'routeTo'), ['routeTo', 'ticket', '4819']);
});

test('the customer only sees the notes when the agent ticks the box', async () => {
  const { root, client } = await open();
  root.byText('button', 'Review merge').fire('click');
  const box = root.find(e => e.tagName === 'INPUT' && e.getAttribute('type') === 'checkbox');
  box.fire('change', { target: { checked: true } });
  root.byText('button', 'Merge #4819').fire('click');
  await settle();
  const body = JSON.parse(client.calls.find(c => c.type === 'POST').data);
  assert.equal(body.target_comment_is_public, true);
});

test('only likely duplicates when the setting says so', async () => {
  const { root } = await open({ settings: { only_likely: true } });
  assert.equal(root.byClass('match').length, 2);
});

test('a new ticket asks to be saved first', async () => {
  const { root, client } = await open({ current: null });
  assert.match(root.textContent, /Save this ticket first/);
  assert.equal(client.calls.length, 0);
});

test('errors are shown in words with a way to try again', async () => {
  const { root } = await open({ fail: { search: 403 } });
  assert.match(root.textContent, /role can't do this/);
  assert.ok(root.byText('button', 'Try again'));
});

test('a refused merge keeps the preview one step away', async () => {
  const { root } = await open({ fail: { merge: 422 } });
  root.byText('button', 'Review merge').fire('click');
  root.byText('button', 'Merge #4819').fire('click');
  await settle();
  assert.match(root.textContent, /Zendesk refused: Merge not allowed/);
  root.byText('button', 'Back').fire('click');
  assert.match(root.textContent, /Merge #4819 into #4821\?/);
});

test('ticket text is shown as text, never as HTML', async () => {
  const tickets = (await import('../src/dev/fake-zendesk.js')).exampleTickets();
  tickets.find(t => t.id === 4819).subject = '<img src=x onerror=alert(1)> sign in broken after update';
  const { root } = await open({ tickets });
  const link = root.byClass('subject')[0];
  assert.equal(link.children.length, 0);
  assert.match(link.textContent, /<img/);
});
