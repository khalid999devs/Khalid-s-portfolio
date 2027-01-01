import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { above, rewriteRules } from '../scripts/addresses.mjs';
import { toStaticHtml } from '../scripts/staticHtml.mjs';
import { asCard, asProject, asSettings, newer } from '../src/api/shape.js';
import { DEFAULT_DESCRIPTION, projectAt, projectPath, publicRoutes, summarise, UPWORK_DESCRIPTION } from '../src/Constants/routes.js';
import { PROJECT_WORDS, wordsOf } from '../src/Constants/search.js';

const file = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('index.html repeats the description of the home page', () => {
  const index = file('index.html');
  assert.equal(index.split(DEFAULT_DESCRIPTION).length - 1, (index.match(/(?:name|property)="(?:og:|twitter:)?description"/g) || []).length);
});

test('every description fits a search result and says something of its own', () => {
  const all = [
    ...publicRoutes.map(({ description }) => description),
    ...Object.values(PROJECT_WORDS).map(({ description }) => description),
    UPWORK_DESCRIPTION,
  ].filter(Boolean);
  all.forEach((text) => assert.ok(text.length >= 60 && text.length <= 160, `${text.length}: ${text}`));
  assert.equal(new Set(all).size, all.length);
  publicRoutes.forEach(({ id, sitemap }) => assert.equal(typeof sitemap, 'boolean', id));
});

test('a project is found by its address, however it is written', () => {
  assert.equal(wordsOf('/singleProject/focusbond@21'), PROJECT_WORDS.focusbond);
  assert.equal(wordsOf('focusbond@21'), PROJECT_WORDS.focusbond);
  assert.deepEqual(wordsOf('unknown@99'), {});
});

test('the Upwork build loses the links to the main site and the resume', () => {
  const row = { id: 4, title: 'Site', siteLink: 'https://khalidahammed.com', codeLink: 'https://github.com/a/b', designLink: 'https://www.khalidahammed.com/x', secret: 1 };
  const hidden = asProject(row, { upwork: true });
  assert.equal(hidden.siteLink, undefined);
  assert.equal(hidden.designLink, undefined);
  assert.equal(hidden.codeLink, row.codeLink);
  assert.equal(asCard(row).siteLink, row.siteLink);
  assert.equal(asCard(row).secret, undefined);
  assert.equal(asCard({ siteLink: 'https://notkhalidahammed.com/' }, { upwork: true }).siteLink, 'https://notkhalidahammed.com/');
  assert.deepEqual(asSettings({ technologies: '[]', resume: 'cv.pdf' }, { upwork: true }), { technologies: '[]' });
});

test('the Upwork build loses contacts inside the texts and nothing else', () => {
  const overview = 'Write to a.b@site.com or see https://khalidahammed.com/x. Call +8801712345678 or 01712-345678.';
  const numbers = '100,100 people, 5,251 pairs, 2023-2027 and 42.195 km';
  const hidden = asProject({ id: 1, value: 'x', overview, subtitle: numbers, techStack: ['me@site.com', 'React'] }, { upwork: true });
  assert.doesNotMatch(JSON.stringify(hidden), /@|khalidahammed|017/);
  assert.equal(hidden.subtitle, numbers);
  assert.equal(asProject({ overview }).overview, overview);
});

test('an answer that says the same keeps the object in use', () => {
  const was = [{ id: 1 }];
  assert.equal(newer(was, [{ id: 1 }]), was);
  const now = [{ id: 2 }];
  assert.equal(newer(was, now), now);
});

test('above(n) matches the larger numbers and no other', () => {
  for (const n of [0, 8, 9, 10, 19, 21, 99, 109, 199]) {
    const pattern = new RegExp(`^${above(n)}$`);
    for (let i = 0; i < 1200; i += 1) assert.equal(pattern.test(String(i)), i > n, `${i} above ${n}`);
  }
});

test('one address per page, and a number is enough to find a project', () => {
  const rules = rewriteRules({
    routes: ['/about-me'],
    projects: [{ id: 4, value: "khalid's-portfolio" }],
    origin: 'https://example.com',
  });
  const [spelling, moving] = rules.split('\n').filter((line) => line.includes('singleProject/'));
  const right = new RegExp(spelling.split(' !')[1].replace(/\(\?i:([^)]*)\)/g, '(?:$1)'));
  assert.ok(right.test(projectPath({ id: 4, value: "khalid's-portfolio" })));
  const source = new RegExp(moving.trim().split(' ')[1], 'i');
  ['singleProject/4', 'singleProject/4/', 'singleProject/old-name@4', 'singleproject/old-name%404', "singleProject/khalid's-portfolio", 'singleProject/Khalid%27s-portfolio@'].forEach((path) => assert.ok(source.test(path), path));
  ['singleProject/14', 'singleProject/x@14', 'singleProject/x4', "singleProject/khalid's-portfolio-2"].forEach((path) => assert.ok(!source.test(path), path));
});

test('a project address without its number still finds the project', () => {
  const list = [{ id: 21, value: 'focusbond' }, { id: 5, value: 'golden-dot-properties-ltd.' }];
  ['focusbond@21', 'old-name@21', '21'].forEach((address) => assert.deepEqual(projectAt(address, list), { id: '21' }, address));
  ['focusbond', 'FocusBond', 'focusbond@', 'focusbond@x'].forEach((address) => assert.equal(projectAt(address, list).moved, list[0], address));
  ['nothing', '@', ''].forEach((address) => assert.deepEqual(projectAt(address, list), { moved: undefined }, address));
});

test('a deleted project is not taken for one that is still to come', () => {
  const release = (projects, before) => rewriteRules({ routes: [], projects, origin: 'https://example.com', before });
  const first = release([{ id: 4, value: 'a' }, { id: 21, value: 'b' }]);
  const second = release([{ id: 4, value: 'a' }], first);
  assert.ok(second.includes(`(?:@|%40)${above(21)}$ /index.html [L]\n`));
  assert.ok(release([{ id: 4, value: 'a' }], second).includes(`(?:@|%40)${above(21)}$ /index.html [L]\n`));
});

test('the static page keeps the words and the links and drops the rest', () => {
  const html = toStaticHtml(
    '<main><div class="a"><h1><span>Hi</span><span>there</span></h1><p>One &amp; two</p><button>Play</button><canvas></canvas><a href="/projects" class="b">See</a></div></main>'
  );
  assert.match(html, /<h1>Hi there<\/h1>/);
  assert.match(html, /One &amp; two/);
  assert.match(html, /<a href="\/projects">See<\/a>/);
  assert.doesNotMatch(html, /class=|<canvas|<span/);
});

test('the IndexNow key file holds its own name', () => {
  const keys = readdirSync(new URL('../public', import.meta.url)).filter((name) => /^indexnow-/.test(name));
  assert.equal(keys.length, 1);
  assert.equal(`${file(`public/${keys[0]}`).trim()}.txt`, keys[0]);
});

test('the manifest and index.html name files that exist', () => {
  const { icons } = JSON.parse(file('public/site.webmanifest'));
  const linked = [...file('index.html').matchAll(/<link rel="(?:icon|apple-touch-icon|manifest)"[^>]*href="([^"]+)"/g)].map(([, href]) => href);
  [...icons.map(({ src }) => src), ...linked].forEach((path) =>
    assert.ok(existsSync(new URL(`../public${path}`, import.meta.url)), path)
  );
});

test('a short description ends with a whole word and a whole character', () => {
  assert.equal(summarise('One two, three', 12), 'One two…');
  assert.equal(summarise('a' + '😀'.repeat(9), 10), `a${'😀'.repeat(4)}…`);
  assert.equal(summarise('Short.'), 'Short.');
});
