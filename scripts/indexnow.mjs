#!/usr/bin/env node
// Tells Bing and the other IndexNow search engines which pages changed. Google
// does not take part. Run by hand after a deploy, never from the deploy itself.
//
//   npm run indexnow            list what would be sent
//   npm run indexnow -- --send  check the live pages, then send
//
// What was sent is remembered in .indexnow-sent.json, on this machine only.

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://khalidahammed.com';

// The overrides are for a test against a local server.
const WEB = resolve(ROOT, process.env.INDEXNOW_WEB || 'deploy/web');
const SENT = resolve(ROOT, process.env.INDEXNOW_SENT || '.indexnow-sent.json');
const ORIGIN = process.env.INDEXNOW_ORIGIN || SITE;
const ENDPOINT = process.env.INDEXNOW_ENDPOINT || 'https://api.indexnow.org/indexnow';

const fail = (message) => {
  console.error(`FAIL: ${message}`);
  process.exit(1);
};

const json = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null);

const get = async (path) => {
  try {
    const response = await fetch(`${ORIGIN}${path}`, {
      redirect: 'manual',
      signal: AbortSignal.timeout(20_000),
    });
    return { status: response.status, body: await response.text() };
  } catch (error) {
    return { status: 0, body: '', error: error.message };
  }
};

const pages = json(resolve(WEB, 'pages/changes.json'));
if (!pages) fail(`${WEB} holds no pages/changes.json. Run npm run build first.`);

// What the API wrote since the build, see server/utils/pages/live.js.
const since = await get('/live/state.json').then(({ status, body }) => (status === 200 ? JSON.parse(body) : {}), () => ({}));
Object.entries(since.pages ?? {}).forEach(([path, { print }]) => (pages[path] = { hash: print, live: true }));
[...(since.gone ?? []), ...(since.moved ?? [])].forEach((path) => delete pages[path]);

const keyFile = readdirSync(WEB).find((name) => /^indexnow-[0-9a-f]{32}\.txt$/.test(name));
if (!keyFile) fail(`${WEB} holds no IndexNow key file.`);
const key = readFileSync(resolve(WEB, keyFile), 'utf8').trim();

const sent = json(SENT) ?? {};
const changed = Object.keys(pages).filter((path) => sent[path] !== pages[path].hash);
const removed = Object.keys(sent).filter((path) => !pages[path]);

if (!changed.length && !removed.length) {
  console.log('Nothing changed since the last time.');
  process.exit(0);
}
changed.forEach((path) => console.log(`changed  ${SITE}${path}`));
removed.forEach((path) => console.log(`removed  ${SITE}${path}`));

if (!process.argv.includes('--send')) {
  console.log('\nNothing was sent. Deploy first, then: npm run indexnow -- --send');
  process.exit(0);
}

// A search engine comes right away, so it must find the new pages.
const live = await get(`/${keyFile}`);
if (live.status !== 200 || live.body.trim() !== key) fail(`${ORIGIN}/${keyFile} is not live. Deploy first.`);

for (const path of changed) {
  const file = `pages/${path === '/' ? 'home' : decodeURI(path).slice(1)}.html`;
  const { status, body, error } = await get(path);
  if (status !== 200) fail(`${ORIGIN}${path} answered ${status || error}.`);
  if (pages[path].live) continue;
  if (body !== readFileSync(resolve(WEB, file), 'utf8')) fail(`${ORIGIN}${path} is not the page in ${file}. Deploy first.`);
}
for (const path of removed) {
  const { status, error } = await get(path);
  if (![301, 404, 410].includes(status) && !since.moved?.includes(path)) fail(`${ORIGIN}${path} should be gone, but answered ${status || error}.`);
}

const response = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({
    host: new URL(SITE).host,
    key,
    keyLocation: `${SITE}/${keyFile}`,
    urlList: [...changed, ...removed].map((path) => `${SITE}${path}`),
  }),
  signal: AbortSignal.timeout(20_000),
}).catch((error) => fail(`could not reach ${ENDPOINT}: ${error.message}`));

// 202: taken, the key is checked later.
if (![200, 202].includes(response.status)) fail(`${ENDPOINT} answered ${response.status} ${await response.text()}`);

writeFileSync(
  SENT,
  `${JSON.stringify(Object.fromEntries(Object.entries(pages).map(([path, { hash }]) => [path, hash])), null, 1)}\n`
);
console.log(`\nSent ${changed.length + removed.length} address(es), answer ${response.status}.`);
