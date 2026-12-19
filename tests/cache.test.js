import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cp, mkdtemp, readFile, readdir, rm, writeFile, appendFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { verifyDeployment } from '../scripts/verify-deployment.mjs';

const run = promisify(execFile);
const cacheForever = 'public, max-age=31536000, immutable';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'codeflow-release-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ['scripts/build.mjs', 'src', 'assets', 'index.html', 'web.config', '_headers', 'package.json']) {
    await cp(new URL('../' + name, import.meta.url), join(root, name), { recursive: true });
  }
  const dist = join(root, 'dist');
  async function build() {
    await run(process.execPath, ['scripts/build.mjs'], { cwd: root });
    const html = await readFile(join(dist, 'index.html'), 'utf8');
    const release = html.match(/src="\.\/(releases\/[a-f0-9]{24})\/src\/app\.js"/)?.[1];
    assert.ok(release, 'the entry module must have a release URL');
    assert.ok(html.includes(`href="./${release}/src/styles.css"`));
    assert.ok(html.includes(`href="./${release}/assets/favicon.svg"`));
    assert.ok(html.includes('href="./"'), 'the home link still opens the site root');
    assert.deepEqual(await readdir(join(dist, 'releases')), [release.split('/')[1]]);
    return { html, release };
  }
  return { root, dist, build };
}

test('the release is reproducible and all local dependencies share its URL prefix', async t => {
  const { root, dist, build } = await fixture(t);
  const first = await build();
  await writeFile(join(root, 'assets/.DS_Store'), 'local metadata');
  assert.deepEqual(await build(), first);
  const tree = join(dist, first.release);
  assert.ok(!(await readdir(join(tree, 'assets'))).includes('.DS_Store'));

  const app = await readFile(join(tree, 'src/app.js'), 'utf8');
  const css = await readFile(join(tree, 'src/styles.css'), 'utf8');
  const catalog = JSON.parse(await readFile(join(tree, 'assets/stations.json'), 'utf8'));
  const paths = [
    'src/app.js', 'src/styles.css', 'assets/stations.json',
    ...Array.from(app.matchAll(/from '(.+?)'/g), m => join('src', m[1])),
    ...Array.from(css.matchAll(/url\("(\.\..+?)"\)/g), m => join('src', m[1])),
    ...catalog.stations.flatMap(station => [station.playlist, station.artwork]),
  ];
  for (const name of paths) {
    const source = await readFile(join(root, name));
    assert.deepEqual(await readFile(join(tree, name)), source, name);
    assert.deepEqual(await readFile(join(dist, name)), source, 'compatibility URL for ' + name);
  }
  const headers = await readFile(join(dist, '_headers'), 'utf8');
  assert.ok(headers.includes('/\n  Cache-Control: no-cache'));
  assert.ok(headers.includes('/index.html\n  Cache-Control: no-cache'));
  assert.ok(headers.includes(`/${first.release}/*\n  Cache-Control: ${cacheForever}`));
  assert.ok(!headers.includes('/releases/*'), 'a retired URL must not cache a Pages fallback as immutable');
  assert.match(await readFile(join(dist, 'web.config'), 'utf8'), /cacheControlMode="DisableCache"/);
});

test('changing only an imported module, CSS, entry module or data invalidates the cached release', async t => {
  const { root, build } = await fixture(t);
  let previous = await build();
  for (const name of ['src/radio.js', 'src/styles.css', 'src/app.js', 'assets/stations.json', 'assets/favicon.svg']) {
    await appendFile(join(root, name), '\n');
    const current = await build();
    assert.notEqual(current.release, previous.release, name);
    assert.ok(!current.html.includes(previous.release), name);
    previous = current;
  }
  await appendFile(join(root, 'index.html'), '<!-- new HTML -->');
  const htmlOnly = await build();
  assert.notEqual(htmlOnly.html, previous.html);
  assert.equal(htmlOnly.release, previous.release, 'unchanged assets can be reused');
});

test('the deployment check detects stale HTML, stale nested modules and wrong caching policies', async t => {
  const { dist, build } = await fixture(t);
  const { release } = await build();
  const base = 'https://example.com/radio/';
  const overrides = new Map();
  const request = async url => {
    assert.ok(url.href.startsWith(base));
    const path = url.href.slice(base.length) || 'index.html';
    if (overrides.has(path)) return overrides.get(path);
    const bytes = await readFile(join(dist, path));
    return new Response(bytes, { headers: { 'Cache-Control': path === 'index.html' ? 'no-cache' : cacheForever } });
  };
  const check = () => verifyDeployment(base, dist, request);
  await check();
  for (const [file, body, policy, expected] of [
    ['index.html', 'previous page', 'no-cache', /differs/],
    [release + '/src/radio.js', 'previous module', cacheForever, /differs/],
    ['index.html', null, cacheForever, /Cache-Control/],
    ['index.html', null, 'no-cache, immutable', /Cache-Control/],
    [release + '/src/styles.css', null, 'no-cache', /Cache-Control/],
  ]) {
    overrides.clear();
    overrides.set(file, new Response(body ?? await readFile(join(dist, file)), { headers: { 'Cache-Control': policy } }));
    await assert.rejects(check, expected);
  }
});
