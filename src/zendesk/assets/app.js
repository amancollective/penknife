// Starts Penknife inside the Zendesk ticket sidebar.
import { makeZendesk } from './lib/zendesk.js';
import { startSidebar } from './lib/sidebar.js';

const client = window.ZAFClient.init();
const zendesk = makeZendesk(client);
const sidebar = startSidebar({ zendesk, root: document.getElementById('app') });

// Look again when the ticket is saved or the requester changes.
client.on('ticket.saved', () => sidebar.reload());
client.on('ticket.requester.id.changed', () => sidebar.reload());
