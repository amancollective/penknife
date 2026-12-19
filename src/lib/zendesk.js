// Talks to Zendesk through the Apps framework client, so every call runs
// with the signed-in agent's own session and permissions. No keys, no server.
//
// `client` is the ZAF client (or a pretend one in tests). `sleep` is passed
// in so tests don't have to wait.

import { candidateQueries } from './search.js';

export class PenknifeError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

/** A ticket from Zendesk's API, in the shape the rest of Penknife uses. */
export function fromApi(t) {
  return {
    id: t.id,
    subject: t.subject || t.raw_subject || '',
    description: t.description || '',
    requesterId: t.requester_id ?? null,
    createdAt: t.created_at || null,
    status: t.status || '',
  };
}

export function makeZendesk(client, { sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  async function request(options) {
    try {
      return await client.request({ type: 'GET', dataType: 'json', ...options });
    } catch (e) {
      throw new PenknifeError(explain(e), e && e.status);
    }
  }

  return {
    /** The ticket open in this sidebar. `id` is missing on a new ticket that isn't saved yet. */
    async currentTicket() {
      const keys = ['ticket.id', 'ticket.subject', 'ticket.description', 'ticket.requester.id', 'ticket.createdAt', 'ticket.status', 'ticket.requester.name'];
      const d = await client.get(keys);
      return {
        id: d['ticket.id'] ?? null,
        subject: d['ticket.subject'] || '',
        description: d['ticket.description'] || '',
        requesterId: d['ticket.requester.id'] ?? null,
        requesterName: d['ticket.requester.name'] || '',
        createdAt: d['ticket.createdAt'] || null,
        status: d['ticket.status'] || '',
      };
    },

    async settings() {
      const meta = await client.metadata();
      return (meta && meta.settings) || {};
    },

    async search(query) {
      const q = new URLSearchParams({ query, sort_by: 'created_at', sort_order: 'desc', per_page: '25' });
      const r = await request({ url: `/api/v2/search.json?${q}` });
      return ((r && r.results) || []).filter(x => x.result_type === undefined || x.result_type === 'ticket').map(fromApi);
    },

    /** Runs both candidate searches and returns every ticket found, plus how many are the requester's. */
    async candidates(ticket, { days, now } = {}) {
      const found = [];
      let requesterOpen = null;
      for (const { kind, query } of candidateQueries(ticket, { days, now })) {
        const list = await this.search(query);
        if (kind === 'requester') requesterOpen = list.filter(t => String(t.id) !== String(ticket.id)).length;
        found.push(...list);
      }
      return { tickets: found, requesterOpen };
    },

    /**
     * Merges `sourceId` into `targetId` and waits for Zendesk to finish.
     * Zendesk closes the source ticket and adds the two notes.
     */
    async merge({ targetId, sourceId, targetComment, sourceComment, isPublic = false }) {
      const body = {
        ids: [Number(sourceId)],
        target_comment: targetComment,
        source_comment: sourceComment,
        target_comment_is_public: !!isPublic,
        source_comment_is_public: !!isPublic,
      };
      const r = await request({
        url: `/api/v2/tickets/${Number(targetId)}/merge`, type: 'POST',
        contentType: 'application/json', data: JSON.stringify(body),
      });
      const job = r && r.job_status;
      if (!job) throw new PenknifeError('Zendesk didn\'t say whether the merge started. Check both tickets before trying again.');
      return this.waitForJob(job);
    },

    async waitForJob(job, { tries = 40, every = 1000 } = {}) {
      let j = job;
      for (let i = 0; i < tries; i++) {
        if (j.status === 'completed') return j;
        if (j.status === 'failed' || j.status === 'killed') {
          throw new PenknifeError(jobMessage(j) || 'Zendesk couldn\'t merge these tickets.');
        }
        await sleep(every);
        const r = await request({ url: `/api/v2/job_statuses/${encodeURIComponent(j.id)}.json` });
        j = (r && r.job_status) || j;
      }
      throw new PenknifeError('Zendesk is still working on the merge. Refresh the ticket in a minute to see it.');
    },

    open(ticketId) { return client.invoke('routeTo', 'ticket', String(ticketId)); },
    resize(height) { return client.invoke('resize', { width: '100%', height: `${Math.ceil(height)}px` }); },
  };
}

function jobMessage(j) {
  const r = Array.isArray(j.results) ? j.results.find(x => x && (x.error || x.details)) : null;
  return (r && (r.details || r.error)) || j.message || '';
}

/** Turns a failed request into a sentence an agent can act on. */
export function explain(e) {
  const status = e && e.status;
  let detail = '';
  try {
    const body = typeof e.responseText === 'string' ? JSON.parse(e.responseText) : e.responseJSON;
    detail = (body && (body.description || body.error && (body.error.message || body.error) || body.details && JSON.stringify(body.details))) || '';
    if (typeof detail !== 'string') detail = '';
  } catch { /* not JSON */ }
  if (status === 401) return 'Zendesk says you\'re signed out. Refresh the page and sign in again.';
  if (status === 403) return 'Your Zendesk role can\'t do this. An admin can give you permission to edit and merge these tickets.';
  if (status === 404) return 'One of these tickets no longer exists, or you can\'t see it.';
  if (status === 422) return detail ? `Zendesk refused: ${detail}` : 'Zendesk refused this merge. Closed tickets, and some shared or social tickets, can\'t be merged.';
  if (status === 429) return 'Zendesk asked us to slow down. Wait a minute and try again.';
  if (status >= 500) return 'Zendesk had a problem. Try again in a minute.';
  return detail || 'Couldn\'t reach Zendesk. Check your connection and try again.';
}

/** The notes added to each ticket by default. The agent can change them before merging. */
export function defaultNotes(target, source) {
  return {
    targetComment: `Request #${source.id} "${source.subject}" was closed and merged into this request.`,
    sourceComment: `This request was closed and merged into request #${target.id} "${target.subject}".`,
  };
}
