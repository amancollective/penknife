# Contributing to Penknife

Thanks for helping. Penknife runs inside a help desk and changes tickets, so it never merges anything without an agent pressing a button and seeing what will happen. Changes that keep it that way are the easiest to accept.

## Before you start

- **Bugs:** open an issue with the "Something's broken" form. Say what you did, what you expected and what you saw.
- **Ideas:** open an issue with the "Idea" form before writing code, so we can agree on the shape first.
- **Small fixes** (typos, docs, a clear bug) can go straight to a pull request.

## Working on the code

You need [Node.js](https://nodejs.org) 22 or newer. There's nothing to install. The build and the tests use only what comes with Node.

```bash
npm test           # run the tests
npm run build      # make dist/penknife-zendesk.zip
npm run dev        # build, then try the sidebar at http://localhost:4321/demo/ with pretend tickets
```

How it fits together:

| Path | What it does |
| --- | --- |
| `src/lib/similar.js` | Scores how alike two tickets are: same requester, shared words in the subject and first message, how close in time. No network. |
| `src/lib/search.js` | Builds the Zendesk searches that find candidate tickets. |
| `src/lib/zendesk.js` | Talks to Zendesk through the agent's own session: search, merge, and waiting for the merge to finish. |
| `src/lib/sidebar.js` | The sidebar itself: the list, the merge preview and the result. |
| `src/zendesk/` | The Zendesk app: manifest, translations and the page Zendesk loads. |
| `scripts/build.mjs` | Packs the app into `dist/penknife-zendesk.zip`, ready to upload, and builds the docs site. |
| `src/dev/` | A pretend Zendesk with made-up tickets, used by the tests and the demo. |
| `scripts/serve.mjs` | Serves the demo, for working on the look. |
| `test/` | Tests using Node's built-in test runner, with a pretend Zendesk. They never touch a real help desk. |

## Guidelines

- **Never merge without a person.** Merges only happen when an agent presses Merge on a preview that shows both tickets and the notes that will be added.
- **No servers, no keys.** The app talks only to the agent's own Zendesk, with their own permissions.
- **Logic lives in `src/lib/`** as plain functions that take a client, so tests can pass a pretend Zendesk.
- **Keep the zip under 2 MB**, Zendesk's limit for private apps.
- **Plain language.** Messages and docs are read by people who aren't developers. Say what to do, not what went wrong inside.
- Add or update tests with your change, and run `npm test` before opening a pull request.

## Pull requests

Keep each one to a single change, describe what someone would see before and after, and add a screenshot for anything visual.

By contributing, you agree that your contribution is licensed under the [MIT licence](LICENSE).

## Be kind

Assume good intent, keep feedback about the work, and help newcomers. Harassment of any kind isn't welcome here.
