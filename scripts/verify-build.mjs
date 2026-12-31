import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const { default: worker } = await import('../dist/server/index.js');
function requestApp(path) {
  return worker.fetch(
    new Request(new URL(path, 'http://localhost')),
    { ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } },
    { waitUntil() {} },
  );
}

const response = await requestApp('/');
assert.equal(response.status, 200, 'The production root route must render successfully.');
const html = await response.text();
const viewportTags = html.match(/<meta(?=[^>]*\bname="viewport")[^>]*>/gi) ?? [];
const themeColorTags = html.match(/<meta(?=[^>]*\bname="theme-color")[^>]*>/gi) ?? [];
const appleStatusBarTags = html.match(/<meta(?=[^>]*\bname="apple-mobile-web-app-status-bar-style")[^>]*>/gi) ?? [];

assert.equal(viewportTags.length, 1, 'Production HTML must contain exactly one viewport meta tag.');
assert.doesNotMatch(
  viewportTags[0],
  /maximum-scale|minimum-scale|user-scalable/i,
  'The server-rendered viewport must remain zoom-friendly for browser tabs.',
);

assert.equal(themeColorTags.length, 1, 'Production HTML must contain one unambiguous app chrome color.');
assert.match(
  themeColorTags[0],
  /content="#faf9f5"/i,
  'The initial app chrome must match Nook\'s light paper shell.',
);
assert.doesNotMatch(
  themeColorTags[0],
  /\bmedia=/i,
  'The app chrome must follow Nook\'s stored theme rather than the operating-system theme.',
);
assert.equal(appleStatusBarTags.length, 1, 'Production HTML must contain one Apple status bar tag.');
assert.match(
  appleStatusBarTags[0],
  /content="default"/i,
  'The iOS Home Screen status bar must use the normal light-background treatment.',
);

const viewportIndex = html.indexOf('name="viewport"');
const themeColorIndex = html.indexOf('name="theme-color"');
const bootstrapIndex = html.indexOf('nookDisplayMode');
const appearanceBootstrapIndex = html.indexOf('storedDark');
const bodyIndex = html.indexOf('<body');

assert.ok(viewportIndex >= 0, 'The viewport meta tag must be rendered.');
assert.ok(bootstrapIndex > viewportIndex, 'The standalone bootstrap must run after the viewport meta tag.');
assert.ok(
  appearanceBootstrapIndex > themeColorIndex,
  'The saved Nook appearance must update the app chrome after its meta tag exists.',
);
assert.ok(
  bodyIndex > appearanceBootstrapIndex,
  'The saved Nook appearance must update the app chrome before the first body paint.',
);
assert.ok(bodyIndex > bootstrapIndex, 'The standalone bootstrap must run before the document body.');

const manifest = JSON.parse(
  await readFile(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'),
);
assert.equal(manifest.theme_color, '#faf9f5', 'The install theme must match Nook\'s light paper shell.');
assert.equal(manifest.background_color, '#faf9f5', 'The launch surface must match Nook\'s light paper shell.');

const client = new URL('../dist/client/', import.meta.url);
const workerSource = await readFile(new URL('sw.js', client), 'utf8');
// The launch screen must use a bundled icon directly, including on a cold offline start.
const launchIcon = manifest.icons.find((icon) => icon.sizes === '192x192' && icon.purpose === 'any');
assert.ok(launchIcon && html.includes(`<img src="${launchIcon.src}"`), 'Launch mark must use the install icon.');
for (const { src, sizes } of manifest.icons) {
  const { pathname } = new URL(src, 'http://localhost');
  const png = await readFile(new URL(pathname.slice(1), client));
  assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, `Wrong dimensions for ${pathname}`);
  assert.ok(workerSource.includes(`'${pathname}'`), `Missing offline install icon ${pathname}`);
}
for (const path of ['/favicon.ico', '/icon.png', '/apple-icon.png']) {
  const icon = await requestApp(path);
  assert.equal(icon.status, 200, `Missing metadata route ${path}`);
  assert.match(icon.headers.get('content-type') ?? '', /^image\//);
  assert.ok(workerSource.includes(`'${path}'`), `Missing offline metadata icon ${path}`);
}
const buildConfig = workerSource.match(/^self\.nookBuild = (\{[^\n]+\});/);
assert.ok(buildConfig, 'The production service worker needs its build-specific precache list.');
const precached = new Set(JSON.parse(buildConfig[1]).assets);
for (const dir of ['chunks', 'css', 'media']) {
  const prefix = '_next/static/' + dir + '/';
  for (const file of await readdir(new URL(prefix, client))) {
    if (/\.(js|css|woff2?|ttf|otf)$/.test(file)) {
      assert.ok(precached.has('/' + prefix + file), `Offline shell is missing ${file}`);
    }
  }
}

console.log('Production viewport, app chrome and offline assets verified.');
