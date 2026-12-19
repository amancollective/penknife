// A pretend Zendesk Apps framework client with made-up tickets, used by the
// tests and by the preview (npm run dev). It never talks to a real help desk.

export const NOW = new Date('2026-12-18T15:00:00Z');

export const PEOPLE = { 101: 'Dana Kim', 102: 'Leo Park', 103: 'Mia Chen', 104: 'Sam Ortiz' };

export function exampleTickets() {
  return [
    { id: 4821, subject: 'Still can\'t log in', description: 'I reset my password twice and still can\'t log in to the dashboard since the update.', requester_id: 101, created_at: '2026-12-18T11:15:00Z', status: 'open' },
    { id: 4819, subject: 'Can\'t sign in after the update', description: 'Since this morning\'s update the dashboard says my password is wrong.', requester_id: 101, created_at: '2026-12-18T09:02:00Z', status: 'new' },
    { id: 4820, subject: 'Login broken??', description: 'Sign in page just spins.', requester_id: 101, created_at: '2026-12-18T09:40:00Z', status: 'new' },
    { id: 4818, subject: 'Dashboard login spinning forever', description: 'The sign in page keeps spinning after I enter my password.', requester_id: 104, created_at: '2026-12-18T08:30:00Z', status: 'open' },
    { id: 4822, subject: 'Invoice for November', description: 'Can you send me the November invoice as a PDF?', requester_id: 102, created_at: '2026-12-18T11:20:00Z', status: 'open' },
    { id: 4823, subject: 'Add a seat', description: 'We hired someone new, please add a seat to our plan.', requester_id: 103, created_at: '2026-12-18T11:31:00Z', status: 'pending' },
    { id: 4790, subject: 'Can\'t log in on my phone', description: 'The app logs me out.', requester_id: 101, created_at: '2026-11-20T10:00:00Z', status: 'closed' },
  ];
}

/**
 * Makes a pretend client. `current` is the id of the ticket open in the
 * sidebar (null for a new ticket). Records every request in `calls`.
 */
export function makeFakeClient({ current = 4821, tickets = exampleTickets(), settings = {}, fail = {}, jobSteps = 1 } = {}) {
  const calls = [];
  const invoked = [];
  const handlers = {};
  const jobs = {};
  let jobN = 0;

  const byId = id => tickets.find(t => String(t.id) === String(id));
  const error = (status, body) => Object.assign(new Error('HTTP ' + status), { status, responseText: JSON.stringify(body || {}) });

  function search(query) {
    const since = /created>(\d{4}-\d{2}-\d{2})/.exec(query)?.[1];
    const req = /requester:(\d+)/.exec(query)?.[1];
    const terms = query.split(/\s+/).filter(w => w && !w.includes(':') && !w.includes('<') && !w.includes('>'));
    return tickets.filter(t => {
      if (/status<closed/.test(query) && t.status === 'closed') return false;
      if (since && t.created_at.slice(0, 10) <= since) return false;
      if (req && String(t.requester_id) !== req) return false;
      if (terms.length && !terms.every(w => (t.subject + ' ' + t.description).toLowerCase().includes(w))) return false;
      return true;
    }).map(t => ({ ...t, result_type: 'ticket' }));
  }

  const client = {
    calls, invoked, tickets,
    async get(keys) {
      const t = current == null ? null : byId(current);
      const out = {};
      for (const k of keys) {
        out[k] = !t ? (k === 'ticket.subject' ? 'Draft' : undefined) : {
          'ticket.id': t.id, 'ticket.subject': t.subject, 'ticket.description': t.description,
          'ticket.requester.id': t.requester_id, 'ticket.requester.name': PEOPLE[t.requester_id],
          'ticket.createdAt': t.created_at, 'ticket.status': t.status,
        }[k];
      }
      return out;
    },
    async metadata() { return { settings }; },
    async request(opts) {
      calls.push(opts);
      const url = new URL(opts.url, 'https://example.zendesk.com');
      if (fail.search && url.pathname === '/api/v2/search.json') throw error(fail.search);
      if (url.pathname === '/api/v2/search.json' && opts.type === 'GET') {
        return { results: search(url.searchParams.get('query')), count: 0 };
      }
      const m = /^\/api\/v2\/tickets\/(\d+)\/merge$/.exec(url.pathname);
      if (m && opts.type === 'POST') {
        if (fail.merge) throw error(fail.merge, { description: 'Merge not allowed' });
        const body = JSON.parse(opts.data);
        const target = byId(m[1]);
        const id = 'job' + (++jobN);
        jobs[id] = { left: jobSteps, apply: () => {
          for (const s of body.ids) { const t = byId(s); if (t) t.status = 'closed'; }
          target.merged = (target.merged || []).concat(body.ids);
        }, fails: fail.job };
        return { job_status: { id, status: 'queued' } };
      }
      const j = /^\/api\/v2\/job_statuses\/(\w+)\.json$/.exec(url.pathname);
      if (j) {
        const job = jobs[j[1]];
        if (job.left-- > 0) return { job_status: { id: j[1], status: 'working' } };
        if (job.fails) return { job_status: { id: j[1], status: 'failed', message: job.fails } };
        if (!job.done) { job.apply(); job.done = true; }
        return { job_status: { id: j[1], status: 'completed', results: [] } };
      }
      throw error(404);
    },
    async invoke(...args) { invoked.push(args); return {}; },
    on(name, fn) { (handlers[name] ||= []).push(fn); },
    trigger(name) { for (const fn of handlers[name] || []) fn(); },
  };
  return client;
}
