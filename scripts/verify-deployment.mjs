import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

export async function verifyDeployment(baseUrl, directory = 'dist', request = fetch) {
  const base = new URL(baseUrl);
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  const html = await readFile(join(directory, 'index.html'), 'utf8');
  const release = html.match(/src="\.\/(releases\/[a-f0-9]{24})\/src\/app\.js"/)?.[1];
  if (!release || !html.includes(`href="./${release}/src/styles.css"`)) {
    throw new Error('The build does not reference a matching versioned script and stylesheet.');
  }

  async function check(path, expected, requiredDirectives) {
    const response = await request(new URL(path, base), { signal: AbortSignal.timeout(20000) });
    if (response.status !== 200) throw new Error(`${path || '/'} returned HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.equals(expected)) throw new Error(`Deployed ${path || '/'} differs from the build`);
    const cache = response.headers.get('cache-control') ?? '';
    const directives = cache.toLowerCase().split(',').map(item => item.trim());
    const conflicts = requiredDirectives.includes('immutable')
      ? directives.includes('no-cache') || directives.includes('no-store')
      : directives.includes('immutable');
    if (conflicts || !requiredDirectives.every(directive => directives.includes(directive))) {
      throw new Error(`Unexpected Cache-Control for ${path || '/'}: ${cache || '(missing)'}`);
    }
  }

  await check('', Buffer.from(html), ['no-cache']);
  const src = await readdir(join(directory, release, 'src'));
  const files = ['assets/stations.json', ...src.filter(file => /\.(js|css)$/.test(file)).map(file => 'src/' + file)];
  await Promise.all(files.map(async file => {
    const path = `${release}/${file}`;
    await check(path, await readFile(join(directory, path)), ['max-age=31536000', 'immutable']);
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Pass the deployment URL to verify.');
  for (let attempt = 1; attempt <= 12; attempt++) {
    try {
      await verifyDeployment(process.argv[2]);
      console.log('Verified the deployed HTML, versioned JavaScript, CSS, catalog and cache headers.');
      break;
    } catch (error) {
      if (attempt === 12) throw error;
      console.warn(`Deployment not ready (attempt ${attempt}/12): ${error.message}`);
      await delay(10000);
    }
  }
}
