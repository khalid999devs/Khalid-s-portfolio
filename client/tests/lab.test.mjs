import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import tags from '../../server/utils/pages/tags.js';
import { labParts, labPictured } from '../scripts/share.mjs';
import { asThings } from '../src/api/shape.js';
import { MOST, readyThing } from '../src/components/Admin/Lab/fields.js';
import * as lab from '../src/Constants/lab.js';
import { withSiteName } from '../src/Constants/routes.js';

const { LAB, LISTED } = lab;
const file = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const own = (changes) => ({ slug: 'ray', builtin: null, name: 'Ray marcher', line: 'Move the lamp.', description: '', body: '', picture: null, pictureSize: null, links: [], previousSlugs: [], ...changes });

test('every part of the site has its own address, words and place on the home page', () => {
  assert.equal(new Set(LAB.map(lab.labPath)).size, LAB.length);
  LAB.forEach((part) => assert.ok(part.description.length >= 60 && part.description.length <= 160, part.slug));
  const home = ['Jump', 'Agents', 'Computer', 'Memory'].map((name) => file(`src/immersive/${name}.jsx`)).join('\n');
  LISTED.forEach(({ builtin }) => assert.match(home, new RegExp(`id=['"]${builtin}['"]`), builtin));
});

test('the table starts with the words of the code, and the API keeps the addresses free', () => {
  const sql = file('../server/migrations/20270102000000-add-lab-things.js');
  LISTED.forEach(({ slug, name, line, description }) => [slug, name, line, description].forEach((text) => assert.ok(sql.includes(`'${text}'`), text)));
  const controller = file('../server/controllers/lab.js');
  LAB.forEach(({ slug }) => assert.match(controller, new RegExp(`RESERVED = \\[.*'${slug}'`)));
});

test('the API writes the same address, title and description as the app', () => {
  const things = [
    ...LAB, own(), own({ line: '' }), own({ line: 'No end' }), own({ name: 'x'.repeat(60) }), own({ name: 'A name that is rather long for a thing as small as this one' }),
    own({ body: `<p>It asks how far the wall is, and then it goes there &amp; asks again. ${'And again. '.repeat(30)}</p>` }), own({ description: 'Short' }),
    own({ description: 'A description for search that is long enough to stand for itself in a result.' }), own({ name: 'আলো' }),
  ];
  for (const thing of things) {
    for (const name of ['labPath', 'labTitle', 'labDescription']) assert.equal(lab[name](thing), tags[name](thing), `${name} of ${thing.name}`);
    const [title, description] = [withSiteName(lab.labTitle(thing)), lab.labDescription(thing)];
    assert.ok(title.length >= 15 && title.length <= 70, title);
    assert.ok(description.length >= 60 && description.length <= 160, description);
  }
});

test('the list is the one of the owner', () => {
  const rows = [own(), { ...own(), slug: 'memory', builtin: 'memory', name: 'My board', line: 'Draw.' }, { ...own(), slug: 'later', builtin: 'later' }];
  const things = lab.thingsOf(asThings(rows));
  assert.deepEqual(things.map(({ slug, name }) => [slug, name]), [['ray', 'Ray marcher'], ['memory', 'My board']], 'a part this version does not have is left out');
  assert.equal(things[1].engine, true, 'what only the code knows stays');
  assert.deepEqual(things.map(lab.labDoor), ['/coding-lab/ray', '/#memory']);
  assert.deepEqual(lab.thingsOf([]), []);
  assert.deepEqual(asThings([null, {}, { slug: 'x' }, 'no']), []);
});

test('the copy for Upwork has the parts of the site and no way around Upwork', () => {
  const rows = [own({ links: [{ url: 'https://khalidahammed.com' }] }), { ...own(), slug: 'jump', builtin: 'jump', name: 'Jump', line: 'Write to me@khalidahammed.com', links: [] }];
  const things = asThings(rows, { upwork: true });
  assert.deepEqual(things.map(({ slug }) => slug), ['jump']);
  assert.doesNotMatch(JSON.stringify(things), /khalidahammed|@/);
});

test('the share picture of the lab has the first four that have a picture', () => {
  assert.deepEqual(labPictured(null), LISTED);
  const rows = [own(), own({ slug: 'b', picture: 'uploads/lab/2/b.png' }), ...LISTED];
  assert.deepEqual(labPictured(rows).map(({ slug }) => slug), ['b', 'jump', 'agents', 'computer']);
  assert.deepEqual(labPictured([own()]), []);
  assert.deepEqual(labParts([{ ...own(), slug: 'jump', builtin: 'jump', name: 'Hop' }]).map(({ name }) => name), ['Hop', ...LAB.slice(1).map(({ name }) => name)]);
});

test('the panel takes as much as the API', () => {
  const { LENGTHS } = createRequire(import.meta.url)('../../server/utils/labFields.js');
  assert.deepEqual(MOST, { ...LENGTHS });
});

test('the form sends what changed, and says what is missing', () => {
  const saved = own({ id: 1, hidden: true, links: [{ url: 'https://a.b/' }] });
  assert.deepEqual(readyThing(saved, saved).fields, {});
  assert.deepEqual(readyThing({ ...saved, name: ' Lamp ', links: [{ url: 'github.com/a/b', label: '' }, { url: '', label: '' }] }, saved).fields, { name: 'Lamp', links: [{ url: 'https://github.com/a/b' }] });
  assert.match(readyThing({ ...saved, name: ' ' }, saved).wrong, /name/);
  assert.equal(readyThing({ ...saved, line: '' }, saved).wrong, '', 'a draft may be without it');
  assert.match(readyThing({ ...saved, line: '' }, { ...saved, hidden: false }).wrong, /one line/);
  assert.deepEqual(readyThing({ ...saved, links: [{ url: 'https://a.b/' }, { url: 'no link' }] }, saved).links, [1]);
  const part = { id: 2, slug: 'jump', builtin: 'jump', name: 'Jump', line: 'Jump.', description: '', body: '', links: [], hidden: false };
  assert.deepEqual(readyThing({ ...part, body: 'x', line: 'Hop.' }, part).fields, { line: 'Hop.' }, 'a part of the site has no text of its own');
});
