import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asCard, asProject } from '../src/api/shape.js';
import { REACHES_ME, webLink } from '../src/utils/present.js';
import { placeOf, projectLinks } from '../src/utils/projectLinks.js';

const kinds = (project, allow) => projectLinks(project, allow).map(({ kind }) => kind);

test('an address is known by its host, and by nothing that only looks like it', () => {
  for (const [url, kind] of [
    ['https://www.youtube.com/watch?v=1', 'youtube'],
    ['https://youtu.be/1', 'youtube'],
    ['https://m.facebook.com/page', 'facebook'],
    ['https://apps.apple.com/us/app/a/id1', 'appstore'],
    ['https://play.google.com/store/apps/details?id=a', 'play'],
    ['https://chromewebstore.google.com/detail/a', 'chrome'],
    ['https://chrome.google.com/webstore/detail/a', 'chrome'],
    ['https://chrome.google.com/other', 'web'],
    ['https://www.npmjs.com/package/a', 'npm'],
    ['https://www.linkedin.com/posts/a', 'linkedin'],
    ['https://www.figma.com/file/a', 'figma'],
    ['https://x.com/a', 'x'],
    ['https://twitter.com/a', 'x'],
    ['https://www.instagram.com/a', 'instagram'],
    ['https://github.com/a/b', 'github'],
    ['https://netflix.com/a', 'web'],
    ['https://youtube.com.evil.com/a', 'web'],
    ['https://notgithub.com', 'web'],
  ]) {
    assert.equal(placeOf(url).kind, kind, url);
  }
  assert.equal(placeOf('https://www.example.co.uk/a').name, 'example.co.uk');
});

test('the site or store comes first, then the code, then videos, then the rest', () => {
  const project = {
    siteLink: 'https://a.com',
    codeLink: 'https://github.com/a/b',
    designLink: 'https://www.figma.com/file/a',
    links: [
      { url: 'https://www.facebook.com/a' },
      { url: 'https://youtu.be/1', label: 'The demo' },
      { url: 'https://apps.apple.com/app/id1' },
    ],
  };
  assert.deepEqual(kinds(project), ['site', 'appstore', 'github', 'youtube', 'figma', 'facebook']);
  const links = projectLinks(project);
  assert.deepEqual([links[0].name, links[2].name, links[3].name, links[3].short], ['Open it live', 'See the code', 'The demo', 'The demo']);
  assert.deepEqual(Object.keys(links[0]), ['url', 'kind', 'name', 'short']);
});

test('the fixed fields keep their meaning on hosts nobody knows', () => {
  assert.deepEqual(kinds({ codeLink: 'https://gitlab.com/a', designLink: 'https://a.framer.site', siteLink: 'https://play.google.com/a' }), ['play', 'code', 'design']);
});

test('one address and one name are shown once, and what is no link never', () => {
  const links = projectLinks({
    codeLink: 'https://github.com/a',
    siteLink: 'javascript:alert(1)',
    links: [{ url: 'https://github.com/a' }, { url: 'https://github.com/b' }, { url: 'https://b.com/1' }, { url: 'https://b.com/2' }, null, {}],
  });
  assert.deepEqual(links.map(({ name }) => name), ['See the code', 'See the code 2', 'b.com', 'b.com 2']);
  assert.deepEqual(links.map(({ short }) => short), ['GitHub', 'GitHub 2', 'b.com', 'b.com 2']);
  for (const project of [undefined, null, {}, { links: null }, { links: 'text' }]) assert.deepEqual(projectLinks(project), []);
});

const ROW = {
  id: 1,
  links: [
    { url: 'https://youtu.be/1' },
    { url: 'https://www.facebook.com/a' },
    { url: 'https://khalidahammed.com/a' },
    { url: 'https://b.com', label: 'Mail me: a@b.com' },
  ],
};

test('the build keeps the links, and the Upwork build only those that stay on Upwork', () => {
  assert.deepEqual(asProject(ROW).links, ROW.links);
  assert.equal('links' in asProject({ id: 1, links: [] }) && asProject({ id: 1, links: [] }).links.length, 0);
  assert.equal('links' in asCard(ROW), false);
  assert.deepEqual(asProject(ROW, { upwork: true }).links, [{ url: 'https://b.com', label: 'Mail me:' }]);
  const refuse = (value) => webLink(value, REACHES_ME);
  assert.deepEqual(kinds(ROW, refuse), ['web']);
});
