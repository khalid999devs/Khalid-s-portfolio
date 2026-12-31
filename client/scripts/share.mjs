// Draws the share pictures while the site is built. Nothing here fails the
// build: a picture that cannot be made is a problem in words and the page falls
// back to the one of its section.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import facts from '../../server/utils/pages/facts.js';
import { LAB } from '../src/Constants/lab.js';
import { canWrite, card, HEIGHT, MOST_BYTES, WIDTH } from '../src/share/card.js';
import { pictureName } from '../src/utils/pictureName.js';
import { API_URL, projectDirectory } from './catalogue.mjs';

const source = (path) => resolve(projectDirectory, path);
const read = (path) => readFileSync(source(path));

const { shareName, shareOf } = facts;
const LETTERS = JSON.parse(read('src/share/letters.json'));
// Changes with everything that shapes a picture, so its name does too.
export const LOOK = ['src/share/card.js', 'src/share/letters.json', 'src/components/Logo/mark.js']
  .reduce((hash, path) => hash.update(read(path)), createHash('sha256'))
  .digest('hex')
  .slice(0, 12);

const KEPT = source('.cache/share');

const sharp = async () => (await import('sharp')).default;

/** Smaller steps of quality until it fits in a chat. */
export const small = async (picture) => {
  for (const quality of [88, 82, 74, 64, 50]) {
    const file = await picture.clone().jpeg({ quality, mozjpeg: true, chromaSubsampling: quality > 80 ? '4:4:4' : '4:2:0' }).toBuffer();
    if (file.length <= MOST_BYTES) return file;
  }
  throw new Error('the picture stays too big');
};

/** `pictures` are files. `place` and the words as in src/share/card.js. */
export const draw = async ({ pictures = [], ...rest }) => {
  const image = await sharp();
  const open = await Promise.all(
    pictures.map(async (file) => {
      const { data, info } = await image(file).rotate().toBuffer({ resolveWithObject: true });
      return { data, width: info.width, height: info.height };
    })
  );
  const { svg, spots } = card(LETTERS, { ...rest, pictures: open });
  const layers = await Promise.all(
    spots.map(async ({ x, y, width, height, open: bare }, i) => {
      const picture = image(open[i].data).resize(width, height, { fit: 'cover' });
      if (bare) return { input: await picture.toBuffer(), left: x, top: y, blend: (await image(open[i].data).metadata()).hasAlpha ? 'over' : 'lighten' };
      const frame = `<svg width="${width}" height="${height}"><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" fill="none" stroke="#fff" stroke-opacity="0.28"/></svg>`;
      return { input: await picture.flatten({ background: '#0b0b0c' }).composite([{ input: Buffer.from(frame) }]).toBuffer(), left: x, top: y };
    })
  );
  return small(image(Buffer.from(svg)).resize(WIDTH, HEIGHT).composite(layers).flatten({ background: '#0b0b0c' }));
};

const hash = (...parts) => parts.reduce((sum, part) => sum.update(part), createHash('sha256')).digest('hex').slice(0, 12);

const keep = (name, bytes) => {
  mkdirSync(KEPT, { recursive: true });
  // Never half a file, even if the build is stopped here.
  writeFileSync(resolve(KEPT, `${name}.part`), bytes);
  renameSync(resolve(KEPT, `${name}.part`), resolve(KEPT, name));
};

/** An upload: the copy the build has made of it, or the original. */
const coverFile = async (path) => {
  const copy = source(`.cache/pictures/${pictureName(path)}.1280.webp`);
  if (existsSync(copy)) return readFileSync(copy);
  const response = await fetch(`${API_URL}/${encodeURI(path)}`, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${path} answered ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};

const still = (name) => read(`public/${name}.webp`);
const gray = async (file) => (await sharp())(file).grayscale().toBuffer();
/** The middle of a picture that is wider than high. */
const middle = async (file) => {
  const image = (await sharp())(file);
  const { width, height } = await image.metadata();
  return image.extract({ left: Math.round((width - height) / 2), top: 0, width: height, height }).toBuffer();
};
const covers = (rows, kind) =>
  Promise.all(rows.map((row) => shareOf(kind, row).cover).filter(Boolean).slice(0, 3).reverse().map(coverFile));

/** What the pages say that are no project and no post. The words are those of the page. */
const sections = ({ projects, posts }) => ({
  projects: async () => ({
    place: 'pile', words: [['plain', 'Here’s what'], ['loud', 'I’ve built']], line: 'Mobile apps, web products and the AI inside them',
    pictures: await covers(projects, 'project'),
  }),
  about: async () => ({
    place: 'open', words: [['plain', 'Hi, I’m'], ['loud', 'Khalid']], line: 'Software engineer in Bangladesh. I work remotely.',
    pictures: [await gray(still('Images/About/khalid'))],
  }),
  blog: async () => ({
    place: 'pile', words: [['plain', 'What I'], ['loud', 'found out']], line: 'Short posts about mobile, web, system design and AI',
    pictures: await covers(posts, 'post'),
  }),
  contact: async () => ({
    place: 'open', words: [['plain', 'How can I'], ['loud', 'help?']], line: 'Hire me, start a project or just say hi',
    pictures: [await middle(still('stills/robot'))],
  }),
  codingLab: async () => ({
    place: 'grid', words: [['loud', 'Coding Lab']], line: 'Small things I made for this site. Take one apart.',
    pictures: LAB.filter(({ shown }) => shown).map(({ id }) => still(`lab/${id}`)),
  }),
  ...Object.fromEntries(
    LAB.map(({ id, name, line, shown }) => [
      `lab-${id}`,
      async () => ({ place: 'open', words: [['loud', name]], line, pictures: [shown ? still(`lab/${id}`) : await middle(still('stills/sky'))] }),
    ])
  ),
});

/**
 * Draws what is missing and puts all of them into `directory`/share. Answers
 * `of(kind, row)` and `at(section)`: { name, alt }. Throws when a section has
 * none, because everything else falls back to them.
 */
export const makeShares = async ({ details, projects, posts }, directory) => {
  const problems = [];
  const names = new Map();
  const target = resolve(directory, 'share');
  mkdirSync(target, { recursive: true });
  const ship = (key, name) => {
    copyFileSync(resolve(KEPT, name), resolve(target, name));
    names.set(key, name);
  };

  // Taken from the page itself by verification/share-picture.mjs.
  const home = read('public/og-banner.jpg');
  const homeName = `home-${hash(home)}.jpg`;
  keep(homeName, home);
  ship('home', homeName);

  for (const [id, describe] of Object.entries(sections({ projects, posts }))) {
    const drawing = await describe();
    if (!drawing.pictures.length) drawing.place = 'none';
    const name = `${id.toLowerCase()}-${hash(LOOK, JSON.stringify([drawing.place, drawing.words, drawing.line]), ...drawing.pictures)}.jpg`;
    if (!existsSync(resolve(KEPT, name))) keep(name, await draw(drawing));
    ship(id, name);
  }

  const rows = [...Object.values(details).map((row) => ['project', row]), ...posts.map((row) => ['post', row])];
  for (const [kind, row] of rows) {
    const name = shareName(kind, row, LOOK);
    try {
      if (!existsSync(resolve(KEPT, name))) {
        const { title, line, cover } = shareOf(kind, row);
        const pictures = cover ? [await coverFile(cover)] : [];
        if (canWrite(LETTERS, title)) {
          keep(name, await draw({ words: [['loud', title]], line: canWrite(LETTERS, line) ? line : '', pictures }));
        } else if (cover) keep(name, await draw({ place: 'alone', words: [], pictures }));
        else throw new Error('its title has letters without an outline and there is no cover');
      }
      ship(`${kind} ${row.id}`, name);
    } catch (error) {
      problems.push(`no share picture for ${kind} ${row.id}: ${error.message}`);
    }
  }
  return {
    problems,
    at: (section) => names.get(section),
    of: (kind, row) => names.get(`${kind} ${row.id}`),
  };
};
