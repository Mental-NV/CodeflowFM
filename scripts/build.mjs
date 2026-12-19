import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, sep } from 'node:path';
import { prepareStation } from '../src/radio.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root, 'dist');
const catalog = JSON.parse(await readFile(join(root, 'assets/stations.json'), 'utf8'));
if (!Array.isArray(catalog.stations) || !catalog.stations.length) throw new Error('No stations configured');
const ids = new Set();
for (const entry of catalog.stations) {
  if (ids.has(entry.id)) throw new Error(`Duplicate station: ${entry.id}`);
  ids.add(entry.id);
  const playlist = JSON.parse(await readFile(join(root, entry.playlist), 'utf8'));
  prepareStation(entry, playlist);
}

// Version the complete tree together. Relative ESM imports and CSS URLs then
// follow the entry points into the same release without rewriting source files.
const files = [];
for (const folder of ['src', 'assets']) {
  for (const entry of await readdir(join(root, folder), { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const name = relative(root, join(entry.parentPath, entry.name)).split(sep).join('/');
    if (!name.split('/').some(part => part.startsWith('.'))) files.push(name);
  }
}
const html = await readFile(join(root, 'index.html'), 'utf8');
const hash = createHash('sha256');
const output = new Map();
for (const name of files.sort()) {
  const bytes = await readFile(join(root, name));
  hash.update(JSON.stringify([name, bytes.length])).update(bytes);
  output.set(name, bytes);
}
const release = 'releases/' + hash.digest('hex').slice(0, 24);
const page = html.replaceAll('./src/', `./${release}/src/`).replaceAll('./assets/', `./${release}/assets/`);
// Pages can return index.html for an unmatched URL. Never give that fallback
// a year-long lifetime when an old tab requests a retired release.
const headers = await readFile(join(root, '_headers'), 'utf8');

await rm(dist, { recursive: true, force: true });
for (const [name, bytes] of output) {
  const file = join(dist, release, name);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, bytes);
}
// Previously cached HTML still references /src and /assets during migration.
for (const folder of ['src', 'assets']) {
  await cp(join(dist, release, folder), join(dist, folder), { recursive: true });
}
await cp(join(root, 'web.config'), join(dist, 'web.config'));
await writeFile(join(dist, '_headers'), headers.replace('/releases/*', `/${release}/*`));
await writeFile(join(dist, '.nojekyll'), '');
await writeFile(join(dist, 'index.html'), page);
console.log(`Built dist/${release} with ${catalog.stations.length} station(s). Upload the contents of dist/.`);
