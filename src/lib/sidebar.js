// The sidebar: finds possible duplicates of the open ticket, shows why each
// one matched, and merges one only after the agent has seen a preview and
// pressed Merge. Builds the DOM with createElement so ticket text is never
// treated as HTML.

import { rank } from './similar.js';
import { lookbackDays } from './search.js';
import { defaultNotes } from './zendesk.js';

export function startSidebar({ zendesk, root, doc = root.ownerDocument, now = () => new Date() }) {
  const state = { view: 'loading', ticket: null, matches: [], requesterOpen: null, error: '', pick: null, keep: 'this', notes: null, isPublic: false, done: null, days: 14, minLevel: 'possible' };

  const el = (tag, attrs = {}, ...kids) => {
    const n = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : doc.createTextNode(String(c)));
    return n;
  };
  const num = id => el('span', { class: 'num', text: `#${id}` });

  async function load() {
    state.view = 'loading'; draw();
    try {
      const [ticket, settings] = await Promise.all([zendesk.currentTicket(), zendesk.settings()]);
      state.ticket = ticket;
      state.days = lookbackDays(settings.lookback_days);
      state.minLevel = settings.only_likely === true || settings.only_likely === 'true' ? 'likely' : 'possible';
      if (ticket.id == null) { state.view = 'unsaved'; return draw(); }
      const { tickets, requesterOpen } = await zendesk.candidates(ticket, { days: state.days, now: now() });
      state.requesterOpen = requesterOpen;
      state.matches = rank(ticket, tickets, { minLevel: state.minLevel });
      state.view = 'list';
    } catch (e) {
      state.error = e.message || String(e); state.view = 'error';
    }
    draw();
  }

  function choose(match) {
    state.pick = match; state.keep = 'this'; state.isPublic = false;
    state.notes = notesFor(); state.view = 'preview'; draw();
  }

  function notesFor() {
    const { target, source } = sides();
    return defaultNotes(target, source);
  }

  function sides() {
    const other = state.pick.ticket;
    return state.keep === 'this' ? { target: state.ticket, source: other } : { target: other, source: state.ticket };
  }

  async function merge() {
    const { target, source } = sides();
    state.view = 'merging'; draw();
    try {
      await zendesk.merge({ targetId: target.id, sourceId: source.id, ...state.notes, isPublic: state.isPublic });
      state.done = { target, source }; state.view = 'done';
    } catch (e) {
      state.error = e.message || String(e); state.view = 'mergeError';
    }
    draw();
  }

  function draw() {
    root.replaceChildren(header(), ...body());
    const h = root.getBoundingClientRect ? root.getBoundingClientRect().height : 0;
    if (h) Promise.resolve(zendesk.resize(h + 8)).catch(() => {});
  }

  function header() {
    return el('header', { class: 'top' }, el('span', { class: 'brand', text: 'Penknife' }), el('span', { class: 'blade', text: 'Duplicates' }));
  }

  function body() {
    const v = state.view;
    if (v === 'loading') return [el('p', { class: 'quiet', role: 'status', text: 'Looking for duplicates…' })];
    if (v === 'unsaved') return [el('p', { class: 'quiet', text: 'Save this ticket first, then Penknife can look for duplicates.' })];
    if (v === 'error') return [el('p', { class: 'bad', role: 'alert', text: state.error }), el('button', { class: 'btn ghost', type: 'button', onclick: load, text: 'Try again' })];
    if (v === 'list') return list();
    if (v === 'preview') return preview();
    if (v === 'merging') return [el('p', { class: 'quiet', role: 'status', text: 'Merging… Zendesk can take a few seconds.' })];
    if (v === 'mergeError') return [
      el('p', { class: 'bad', role: 'alert', text: state.error }),
      el('div', { class: 'row' }, el('button', { class: 'btn ghost', type: 'button', onclick: () => { state.view = 'preview'; draw(); }, text: 'Back' }), el('button', { class: 'btn ghost', type: 'button', onclick: load, text: 'Start over' })),
    ];
    if (v === 'done') return done();
    return [];
  }

  function list() {
    const out = [];
    const who = state.ticket.requesterName || 'This customer';
    if (state.requesterOpen != null) {
      out.push(el('p', { class: 'glance' }, state.requesterOpen === 0
        ? `${who} has no other open tickets from the last ${state.days} days.`
        : `${who} has ${state.requesterOpen} other ${state.requesterOpen === 1 ? 'ticket' : 'tickets'} not yet closed from the last ${state.days} days.`));
    }
    if (!state.matches.length) {
      out.push(el('p', { class: 'quiet', text: state.minLevel === 'likely' ? `No likely duplicates from the last ${state.days} days.` : `No possible duplicates from the last ${state.days} days.` }));
      out.push(el('button', { class: 'btn ghost', type: 'button', onclick: load, text: 'Check again' }));
      return out;
    }
    const n = state.matches.length;
    out.push(el('h2', { text: `${n} possible ${n === 1 ? 'duplicate' : 'duplicates'}` }));
    out.push(el('ul', { class: 'matches' }, state.matches.map(m => el('li', { class: `match ${m.level}` },
      el('div', { class: 'line' }, el('span', { class: `tag ${m.level}`, text: m.level === 'likely' ? 'Likely' : 'Possible' }), num(m.ticket.id), el('span', { class: 'status', text: statusText(m.ticket.status) })),
      el('a', { class: 'subject', href: '#', onclick: e => { e.preventDefault(); zendesk.open(m.ticket.id); }, title: `Open ticket ${m.ticket.id}` }, m.ticket.subject || '(no subject)'),
      el('p', { class: 'why', text: m.reasons.join(' · ') }),
      el('button', { class: 'btn', type: 'button', onclick: () => choose(m), 'aria-label': `Review merging ticket ${m.ticket.id}`, text: 'Review merge' }),
    ))));
    return out;
  }

  function preview() {
    const { target, source } = sides();
    const other = state.pick.ticket;
    const radio = (value, label) => el('label', { class: 'choice' },
      el('input', { type: 'radio', name: 'keep', value, checked: state.keep === value, onchange: () => { state.keep = value; state.notes = notesFor(); draw(); } }),
      label);
    return [
      el('h2', {}, 'Merge ', num(source.id), ' into ', num(target.id), '?'),
      el('fieldset', { class: 'keep' }, el('legend', { text: 'Which ticket stays open?' }),
        radio('this', ['This ticket ', num(state.ticket.id)]),
        radio('other', ['The other one ', num(other.id)])),
      el('p', { class: 'explain' }, 'Zendesk will close ', num(source.id), ' and move its conversation into ', num(target.id), '. This can\'t be undone.'),
      note('Note added to ', target, 'targetComment'),
      note('Note added to ', source, 'sourceComment'),
      el('label', { class: 'check' },
        el('input', { type: 'checkbox', checked: state.isPublic, onchange: e => { state.isPublic = e.target.checked; } }),
        'Let the customer see these notes'),
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'button', onclick: merge, text: `Merge #${source.id}` }),
        el('button', { class: 'btn ghost', type: 'button', onclick: () => { state.view = 'list'; draw(); }, text: 'Cancel' })),
    ];
  }

  function note(lead, t, key) {
    const id = `note-${key}`;
    return el('div', { class: 'note' },
      el('label', { for: id }, lead, num(t.id)),
      el('textarea', { id, rows: '3', oninput: e => { state.notes[key] = e.target.value; } }, state.notes[key]));
  }

  function done() {
    const { target, source } = state.done;
    const kids = [el('p', { class: 'ok', role: 'status' }, 'Merged. ', num(source.id), ' is closed and its conversation is now in ', num(target.id), '.')];
    if (String(target.id) !== String(state.ticket.id)) {
      kids.push(el('button', { class: 'btn', type: 'button', onclick: () => zendesk.open(target.id), text: `Open #${target.id}` }));
    } else {
      kids.push(el('button', { class: 'btn ghost', type: 'button', onclick: load, text: 'Look for more' }));
    }
    return kids;
  }

  load();
  return { reload: load, state };
}

function statusText(s) {
  return { new: 'New', open: 'Open', pending: 'Pending', hold: 'On hold', solved: 'Solved' }[s] || s || '';
}

