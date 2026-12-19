// Builds everything Penknife ships:
//   dist/penknife-zendesk.zip   the app to upload in Zendesk Admin Center
//   dist/zendesk/               the same files, unpacked
//   dist/site/                  the docs page, a live demo with pretend tickets, and the zip
// Uses only what comes with Node.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeZip } from './zip.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const rel = p => path.join(root, p);

function files(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const full = path.join(dir, e.name);
    if (e.name.startsWith('.')) return [];
    return e.isDirectory() ? files(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  }).sort();
}

function copy(from, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

// ---- check the Zendesk app files before packing ----
const manifest = JSON.parse(fs.readFileSync(rel('src/zendesk/manifest.json'), 'utf8'));
const pkg = JSON.parse(fs.readFileSync(rel('package.json'), 'utf8'));
const en = JSON.parse(fs.readFileSync(rel('src/zendesk/translations/en.json'), 'utf8'));
const problems = [];
if (manifest.version !== pkg.version) problems.push(`manifest.json version ${manifest.version} doesn't match package.json ${pkg.version}`);
for (const k of ['name', 'short_description', 'long_description', 'installation_instructions']) if (!en.app?.[k]) problems.push(`translations/en.json is missing app.${k}`);
if ((en.app?.short_description || '').length > 80) problems.push('app.short_description is over 80 characters');
for (const p of manifest.parameters || []) if (!en.app?.parameters?.[p.name]?.label) problems.push(`no label in translations/en.json for setting ${p.name}`);
for (const f of ['logo.png', 'logo-small.png', 'iframe.html']) if (!fs.existsSync(rel('src/zendesk/assets/' + f))) problems.push(`assets/${f} is missing`);
if (problems.length) { console.error('Penknife build stopped:\n- ' + problems.join('\n- ')); process.exit(1); }

// ---- the app folder: manifest, translations, assets, plus the shared code in assets/lib ----
fs.rmSync(dist, { recursive: true, force: true });
const app = path.join(dist, 'zendesk');
copy(rel('src/zendesk/manifest.json'), path.join(app, 'manifest.json'));
for (const f of files(rel('src/zendesk/translations'))) copy(rel('src/zendesk/translations/' + f), path.join(app, 'translations', f));
for (const f of files(rel('src/zendesk/assets'))) copy(rel('src/zendesk/assets/' + f), path.join(app, 'assets', f));
for (const f of files(rel('src/lib'))) copy(rel('src/lib/' + f), path.join(app, 'assets/lib', f));

const zip = makeZip(files(app).map(name => ({ name, data: fs.readFileSync(path.join(app, name)) })));
if (zip.length > 2 * 1024 * 1024) { console.error(`The zip is ${zip.length} bytes, over Zendesk's 2 MB limit for private apps.`); process.exit(1); }
fs.writeFileSync(path.join(dist, 'penknife-zendesk.zip'), zip);

// ---- the site: docs page, demo sidebar with pretend tickets, and the zip ----
const site = path.join(dist, 'site');
for (const f of files(rel('site'))) copy(rel('site/' + f), path.join(site, f));
for (const f of files(path.join(app, 'assets'))) {
  if (f === 'iframe.html' || f === 'app.js') continue;
  copy(path.join(app, 'assets', f), path.join(site, 'demo', f));
}
copy(rel('src/dev/fake-zendesk.js'), path.join(site, 'demo/fake-zendesk.js'));
copy(rel('src/dev/demo.js'), path.join(site, 'demo/demo.js'));
copy(rel('src/dev/demo.html'), path.join(site, 'demo/index.html'));
fs.writeFileSync(path.join(site, 'penknife-zendesk.zip'), zip);

console.log(`Built dist/penknife-zendesk.zip (${(zip.length / 1024).toFixed(0)} KB, ${files(app).length} files) and dist/site/.`);
