import assert from 'node:assert/strict';
import { test } from 'node:test';
import { asAbout, asCard, asProject } from '../src/api/shape.js';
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

test('the Upwork build holds no way to reach me outside, however it is written', () => {
  const text = (words) => asProject({ overview: words }, { upwork: true }).overview;
  for (const words of [
    '+880 1712-345678', '+8801712345678', '01712 345 678', '+88 01712-345678', 'a.b@c.com', 'https://api.khalidahammed.com/cv.pdf',
    'khalidahammed.com', 'linkedin.com/in/me', 'https://in.linkedin.com/in/me', 't.me/me', 'wa.me/8801712345678', 'x.com/me', 'https://www.facebook.com/me?a=1',
  ]) {
    assert.equal(text(`Ask me at ${words} now`), 'Ask me at  now', words);
  }
  for (const words of ['1712345678000 ms', '2016-2017', 'It beat netflix.com/a', 'LinkedIn and x.com', 'https://github.com/a/b', 'v1.3.0 in 013 parts']) {
    assert.equal(text(words), words);
  }
  for (const host of ['api.whatsapp.com', 'telegram.me', 'm.me', 'discord.gg', 'calendly.com', 'www.threads.net', 'khalidahammed.com.', 'www.devgenit.com']) {
    assert.equal(webLink(`https://${host}/a`, REACHES_ME), null, host);
  }
  const row = { title: 'DevGenit', link: 'https://www.devgenit.com' };
  assert.deepEqual(asAbout({ experience: [row, { title: 'Club', link: 'https://nditc.net' }] }, { upwork: true }).experience, [{ title: 'DevGenit' }, { title: 'Club', link: 'https://nditc.net' }]);
  assert.deepEqual(asAbout({ experience: [row] }).experience, [row]);
  assert.equal(asCard({ siteLink: 'https://www.linkedin.com/in/me' }, { upwork: true }).siteLink, undefined);
});

test('Upwork gets no link to a page that shows my address, and keeps the others', () => {
  const allowed = (url) => Boolean(webLink(url, REACHES_ME));
  for (const url of [
    'https://github.com/khalid999devs', 'https://github.com/khalid999devs/', 'https://github.com/khalid999devs?tab=repositories',
    'https://github.com/khalid999devs/Khalid-s-portfolio', 'https://github.com/khalid999devs/golden-dot-property-LTD-real-estate/tree/main',
    'https://goldendotbd.com/', 'https://www.goldendotbd.com/about', 'https://play.google.com/store/apps/details?id=app.piccove',
    'https://play.google.com/store/apps/details?hl=en&id=app.piccove', 'https://www.figma.com/design/6vj7AuSx5mTlBdbnVBwX7V/Protfolio-website?node-id=0-1',
    'https://www.figma.com/design/hWLVs3KYPOENTLdj5OCYaP/Banglish-AI-writing-companion?node-id=0-1',
  ]) {
    assert.equal(allowed(url), false, url);
    assert.ok(webLink(url), url);
  }
  for (const url of [
    'https://github.com/khalid999devs/SourceRipple', 'https://github.com/khalid999devs/react-native-pose-detection', 'https://github.com/other',
    'https://khalid999devs.github.io/react-native-pose-detection/', 'https://play.google.com/store/apps/details?id=app.other',
    'https://www.figma.com/design/xcZXENOmKp2eYwr5nw2IX1/Golden', 'https://netflix.com/x.com/', 'https://focusbond.online',
  ]) {
    assert.equal(allowed(url), true, url);
  }
  const project = asProject({ siteLink: 'https://goldendotbd.com/', codeLink: 'https://github.com/khalid999devs/GiftPool' }, { upwork: true });
  assert.equal(project.siteLink, undefined);
  assert.equal(project.codeLink, 'https://github.com/khalid999devs/GiftPool');
});

test('one wrong field takes nothing else away', () => {
  for (const upwork of [false, true]) {
    const project = asProject({ id: 1, role: 'Engineer', techStack: [null, 'React'], links: [null, {}, { url: 'https://b.com' }], videos: [null, { url: 'a.mp4' }], sliderContents: {} }, { upwork });
    assert.deepEqual(project, { id: 1, role: ['Engineer'], techStack: ['React'], links: [{ url: 'https://b.com' }], thumbnailContents: [], sliderContents: [], videos: [{ url: 'a.mp4' }] });
    assert.deepEqual(asProject({ id: 1, links: 'text' }, { upwork }).links, []);
  }
});
