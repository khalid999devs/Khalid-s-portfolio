import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import facts from '../../server/utils/pages/facts.js';
import tags from '../../server/utils/pages/tags.js';
import { above, rewriteRules } from '../scripts/addresses.mjs';
import { adviceOf, problemsAcross, problemsOf, problemsOfPicture, sizeOf } from '../scripts/checkPage.mjs';
import { draw } from '../scripts/share.mjs';
import { asPost } from '../src/api/postShape.js';
import * as blog from '../src/components/blog/structured.js';
import * as routes from '../src/Constants/routes.js';
import { PROJECT_WORDS } from '../src/Constants/search.js';
import { postDescription, projectDescription } from '../src/utils/describe.js';
import { withoutTags } from '../src/utils/present.js';
import { canWrite, card, drawingOf, HEIGHT, WIDTH } from '../src/share/card.js';

const file = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const letters = JSON.parse(file('src/share/letters.json'));
const { SITE } = tags;

const row = {
  id: 3, slug: 'a-post', title: 'It’s a “post” & more', summary: 'One sentence. Two sentences.', tags: ['AI', 'iOS'], body: '<p>Some <b>words</b> here</p>',
  cover: 'uploads/posts/a.png', coverAlt: 'A cover', coverSize: { width: 1600, height: 900 }, readingMinutes: 4,
  publishedAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-02T10:00:00.000Z',
};
const project = { id: 7, value: "khalid's-app", title: 'App', subtitle: 'An app for iOS', overview: 'It does something.', techStack: ['SWIFT'], codeLink: 'https://github.com/a/b', createdAt: '2026-01-01T00:00:00.000Z' };
const image = { url: `${SITE}/share/a-1.jpg`, width: 1200, height: 630, alt: 'What it shows' };
const plain = (value) => JSON.parse(JSON.stringify(value));

test('the API writes the same addresses, titles and data as the app', () => {
  const post = asPost(row);
  assert.equal(tags.postPath(row), routes.postPath(post));
  assert.equal(tags.projectPath(project), routes.projectPath(project));
  assert.equal(tags.projectTitle(project), routes.projectTitle(project));
  ['A title', ''].forEach((title) => assert.equal(tags.withSiteName(title), routes.withSiteName(title)));
  ['Short.', 'a word '.repeat(60), `${'a'.repeat(153)} 😀😀`, `${'a'.repeat(154)}😀`, null].forEach((text) => assert.equal(tags.summarise(text), routes.summarise(text)));
  ['<p>Salt &amp; light</p>', 'a < b and c > d', '&lt;b&gt; &#39;x&#x27; &rsquo;&constructor;', '<p>One</p><style>p{}</style><!-- c -->Two', null].forEach((text) => assert.equal(tags.withoutTags(text), withoutTags(text)));
  ['A title', '', 'x'.repeat(53), 'x'.repeat(54), 'Long words '.repeat(9)].forEach((title) => {
    assert.equal(tags.headTitle(title), routes.headTitle(title));
    assert.ok(tags.headTitle(title).length <= 70, title);
  });
  for (const changes of [{}, { summary: '' }, { summary: 'Short' }, { summary: '', body: '' }, { seoDescription: 'For search.' }, { summary: 'Many words. '.repeat(40) }]) {
    const said = tags.postDescription({ ...row, ...changes });
    assert.equal(said, postDescription({ ...row, ...changes }));
    assert.ok(said.length >= 60 && said.length <= 160, said);
  }
  for (const changes of [{}, { overview: '' }, { overview: '<p>x</p>', subtitle: '' }, { overview: 'Many words. '.repeat(40) }]) {
    const said = tags.projectDescription({ ...project, ...changes });
    assert.equal(said, projectDescription({ ...project, ...changes }));
    assert.ok(said.length >= 60 && said.length <= 160, said);
  }
  assert.deepEqual(tags.articleTags(row), blog.articleTags(post));
  assert.deepEqual(tags.breadcrumb(blog.BLOG_STEP), blog.breadcrumbOf([blog.BLOG_STEP]));
  const [posting] = tags.postGraph(row, { image });
  const { image: ours, ...rest } = posting;
  const { image: theirs, ...same } = blog.postingOf(post, { image: image.url });
  assert.deepEqual(plain(rest), plain(same));
  assert.equal(ours.url, theirs.url);
});

// Checking pages

const template = '<!doctype html><html lang="en"><head><meta name="theme-color" content="#0b0b0c" /><meta property="og:site_name" content="K" /><meta property="og:locale" content="en_US" /><!--page-meta--><!--/page-meta--></head><body><!--page-text--></body></html>';
const page = {
  path: '/about-me', title: 'About a person who makes apps', description: 'A sentence that is long enough to say what stands on this page.',
  image, graph: [tags.author, tags.website], html: '<h1>About</h1><h2>More</h2><a href="/">Home</a>',
};
const problemsWith = (changes, edit = (html) => html) => problemsOf({ url: SITE + page.path, html: edit(tags.written(template, { ...page, ...changes })) }).join('\n');

test('a page with everything has no problems', () => {
  assert.equal(problemsWith({}), '');
  [tags.postGraph(row, { image }), tags.projectGraph(project, { path: '/x', description: 'x', image })].forEach((graph) => assert.equal(problemsWith({ graph }), ''));
});

test('a page without its own title, picture, address or valid data is found', () => {
  const cases = [
    [{ title: '' }, /title/],
    [{ title: 'x'.repeat(90) }, /title of 90/],
    [{ description: 'Short' }, /description of 5/],
    [{ path: '/other' }, /canonical/],
    [{ noindex: true }, /kept out of search/],
    [{ image: { ...image, url: '/share/a.jpg' } }, /whole https address/],
    [{ image: { ...image, url: `${SITE}/uploads/a.webp` } }, /several apps/],
    [{ image: { url: image.url, alt: 'x' } }, /og:image:width/],
    [{ graph: null }, /no structured data/],
    [{ graph: [{ '@type': 'BlogPosting', headline: 'x' }] }, /has no image/],
    [{ graph: [{ '@type': 'CreativeWork', name: 'x', aggregateRating: {} }] }, /claims aggregateRating/],
    [{ graph: [{ ...tags.postGraph({ ...row, publishedAt: 'soon' }, { image })[0] }] }, /no date/],
    [{ html: '<h1>a</h1><h1>b</h1>' }, /2 h1/],
    [{ html: '<h1>a</h1><img src="x">' }, /without alt/],
  ];
  cases.forEach(([changes, words]) => assert.match(problemsWith(changes), words, JSON.stringify(changes).slice(0, 80)));
  assert.match(problemsWith({}, (html) => html.replace('"@graph":', '"@graph"')), /no JSON/);
  const twice = tags.written(template, page);
  assert.deepEqual(problemsAcross([{ path: '/a', html: twice }, { path: '/b', html: twice }], ['picture']), ['/b has the same picture as /a']);
  assert.equal(problemsAcross([{ path: '/a', html: twice }, { path: '/b', html: twice }]).length, 3);
});

test('words that could be better are advice, so the text of the owner never holds back a release', () => {
  const advice = (html) => adviceOf(tags.written(template, { ...page, html })).join();
  assert.equal(advice(page.html), '');
  assert.match(advice('<h1>a</h1><h3>b</h3>'), /from h1 to h3/);
  assert.match(advice('<h1>a</h1><a href="/x">Read more</a>'), /does not say where/);
  assert.equal(problemsWith({ html: '<h1>a</h1><h3>b</h3><a href="/x">here</a>' }), '');
});

test('text of a post cannot leave its tag', () => {
  const bad = '"><script>alert(1)</script></title>';
  const html = tags.written(template, { ...page, title: bad, description: bad, image: { ...image, alt: bad }, graph: tags.postGraph({ ...row, title: '</script><script>alert(1)</script>' }, { image }) });
  assert.doesNotMatch(html, /<script>alert/);
});

// Pictures

test('every title gives a picture of the right size that fits in a chat', async () => {
  const titles = ['X', 'It’s 5,251 pairs & a half?', 'A title that somebody wrote without thinking about where it ends '.repeat(3).trim(), 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen'];
  for (const title of titles) {
    const bytes = await draw({ words: [['loud', title]], line: 'One sentence about it.', pictures: ['public/og-banner.jpg'] });
    assert.deepEqual(problemsOfPicture(bytes), [], title);
  }
  const bare = await draw({ words: [['loud', 'No cover']] });
  assert.deepEqual(sizeOf(bare), { width: WIDTH, height: HEIGHT });
});

test('no word and no picture leaves the card, whatever its shape', () => {
  const shapes = [[1600, 900], [900, 1600], [1000, 1000], [3000, 700], [20, 20], [40, 4000]].map(([width, height]) => ({ width, height }));
  for (const shape of shapes) {
    const { spots } = card(letters, { words: [['loud', 'A title of some words']], pictures: [shape] });
    spots.forEach(({ x, y, width, height }) => {
      assert.ok(x >= 0 && y >= 0 && x + width <= WIDTH && y + height <= HEIGHT, JSON.stringify([shape, x, y, width, height]));
      assert.ok(Math.abs(width / height - shape.width / shape.height) / (shape.width / shape.height) < 0.05 || Math.min(width, height) < 12, 'uncut');
    });
  }
});

test('the pictures of a section stand on one grid: inside the card, apart from each other and beside the words', () => {
  const words = [['plain', 'Here’s what'], ['loud', 'I’ve built']];
  for (const [width, height] of [[800, 600], [1600, 900], [800, 1000], [1000, 1000], [3000, 700], [500, 2000]]) {
    for (let count = 0; count <= 4; count += 1) {
      const pictures = Array.from({ length: count }, () => ({ width, height }));
      const { spots } = card(letters, { place: 'tiles', words, line: 'A few words.', pictures });
      const name = `${count} of ${width} by ${height}`;
      assert.ok(count < 2 || spots.length >= Math.min(count, 3), name);
      spots.forEach((one, i) => {
        if (count > 1) assert.ok(one.x >= 540 && one.x + one.width <= WIDTH - 59 && one.y >= 60 && one.y + one.height <= HEIGHT - 60, name);
        spots.slice(i + 1).forEach((other) => {
          const apart = Math.max(other.x - one.x - one.width, one.x - other.x - other.width, other.y - one.y - one.height, one.y - other.y - other.height);
          assert.ok(apart >= 10, name);
        });
      });
    }
  }
});

test('one picture of another shape changes no grid and is shown whole', () => {
  const pictures = [{ width: 800, height: 900 }, ...Array.from({ length: 3 }, () => ({ width: 960, height: 720 }))];
  const { spots } = card(letters, { place: 'tiles', words: [['loud', 'Coding Lab']], pictures });
  assert.equal(new Set(spots.map(({ width, height }) => `${width} ${height}`)).size, 1);
  assert.deepEqual(spots.map(({ whole }) => whole), [true, false, false, false]);
});

test('a title without outlines here is left to the cover', () => {
  assert.ok(canWrite(letters, "It's fine, isn’t it? 100% – ok"));
  assert.ok(!canWrite(letters, 'বাংলা'));
  assert.ok(canWrite(letters, 'Six people 😀'), 'an emoji is left out');
  assert.ok(!canWrite(letters, '😀'));
  assert.ok(!canWrite(letters, 'constructor é Ж'));
  const size = { width: 800, height: 600 };
  const ofKind = (kind) => ({ kind, title: 'আলো', line: 'ok' });
  for (const kind of ['post', 'project', 'lab']) {
    const bare = drawingOf(letters, ofKind(kind));
    assert.ok(bare.words.length, `${kind}: the words of its section`);
    assert.equal(card(letters, bare).spots.length, 0);
    assert.equal(card(letters, { ...drawingOf(letters, { ...ofKind(kind), cover: size }), pictures: [size] }).spots.length, 1);
  }
});

test('a long name with hyphens goes on in the next line, and a long line loses its last sentences', () => {
  const size = [{ width: 800, height: 600 }];
  const letterCount = ({ svg }) => svg.match(/<path /g).length;
  const signed = letterCount(card(letters, { words: [['loud', '-']] })) - 1;
  const name = 'react-native-pose-detection';
  assert.equal(letterCount(card(letters, { words: [['loud', name]], pictures: size })) - signed, name.length, 'nothing is cut off');
  const title = [['loud', 'App']];
  const drawn = (line) => letterCount(card(letters, { words: title, line, pictures: size })) - signed - 3;
  assert.equal(drawn('One two.'), 7);
  assert.equal(drawn(`One two. ${'And many more words '.repeat(9)}.`), 7);
  assert.equal(drawn('And many more words '.repeat(9)), 0);
});

test('a share picture gets a new name when it would look different, and only then', () => {
  const name = (changes, look = 'a') => facts.shareName('post', { ...row, ...changes }, look);
  assert.match(name({}), /^post-3-[0-9a-f]{12}\.jpg$/);
  assert.equal(name({ body: 'Other words' }), name({}));
  assert.equal(name({ summary: 'Else.' }), name({}), 'the cover says enough');
  assert.notEqual(name({ cover: null, summary: 'Else.' }), name({ cover: null }));
  [name({ title: 'New' }), name({ cover: 'b.png' }), name({ cover: null }), name({}, 'b')].forEach((other) => assert.notEqual(other, name({})));
  assert.notEqual(facts.printOf('post', { ...row, body: 'Other words' }), facts.printOf('post', row));
  assert.equal(facts.printOf('post', { ...row, updatedAt: 'later' }), facts.printOf('post', row));
});

// Addresses

test('a title of a project in search fits', () => {
  Object.entries(PROJECT_WORDS).forEach(([name, { title }]) => title && assert.ok(routes.withSiteName(title).length <= 70, name));
});

test('an old name of a post leads to the new one, but what the API wrote comes first', () => {
  const lines = rewriteRules({ routes: [], projects: [], posts: true, moved: [{ from: '/blog/old', to: '/blog/new' }], origin: SITE }).split('\n').map((line) => line.trim());
  const at = (start) => lines.findIndex((line) => line.startsWith(start));
  const moved = at('RewriteRule ^blog/old/?$ https://khalidahammed.com/blog/new [NC,R=301,L]');
  assert.ok(moved > 0);
  assert.ok(at('RewriteRule ^((?:singleProject|blog|coding-lab)/[^/]+)$ /pages/gone') < moved);
  assert.ok(at('RewriteRule ^((?:singleProject|blog|coding-lab)/[^/]+)$ /live/pages/$1.html') < moved);
  // The app only answers for a wrong address while no API looks after the pages.
  for (const part of ['blog', 'coding-lab']) {
    const app = at(`RewriteRule ^${part}/([^/.]+)$ /index.html`);
    assert.equal(lines[app - 2], 'RewriteCond %{DOCUMENT_ROOT}/live/state.json !-f');
  }
  assert.equal(lines[at(`RewriteRule ^singleProject/[^/]+(?:@|%40)${above(0)}$`) - 1], 'RewriteCond %{DOCUMENT_ROOT}/live/state.json !-f');
});
