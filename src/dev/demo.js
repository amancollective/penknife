// The live demo on the Penknife page: the real sidebar code, talking to a
// pretend Zendesk with made-up tickets. Nothing leaves your browser.
import { makeFakeClient, NOW, PEOPLE } from './fake-zendesk.js';
import { makeZendesk } from './lib/zendesk.js';
import { startSidebar } from './lib/sidebar.js';

const client = makeFakeClient();
const zendesk = makeZendesk(client, { sleep: () => new Promise(r => setTimeout(r, 350)) });
const say = document.getElementById('say');
zendesk.open = id => { say.textContent = `In Zendesk, this would open ticket #${id}.`; };
zendesk.resize = () => {};

const t = client.tickets.find(x => x.id === 4821);
document.getElementById('ticket-subject').textContent = t.subject;
document.getElementById('ticket-meta').textContent = `#${t.id} · ${PEOPLE[t.requester_id]} · Open`;
document.getElementById('ticket-body').textContent = t.description;

startSidebar({ zendesk, root: document.getElementById('app'), now: () => NOW });
document.getElementById('reset').addEventListener('click', () => location.reload());
