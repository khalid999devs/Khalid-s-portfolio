// Draws the share pictures while the site is built. Nothing here fails the
// build: a picture that cannot be made is a problem in words and the page falls
// back to the one of its section.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import facts from '../../server/utils/pages/facts.js';
import { LAB, LISTED, thingsOf } from '../src/Constants/lab.js';
import { canWrite, card, drawingOf, HEIGHT, MOST_BYTES, WIDTH } from '../src/share/card.js';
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
    spots.map(async ({ x, y, width, height, open: bare, whole }, i) => {
      const picture = image(open[i].data).resize(width, height, { fit: whole ? 'contain' : 'cover', background: '#0c0c0c' });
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
  // Never half a file, even if the build is stopped here or another one runs.
  const part = resolve(KEPT, `${name}.${process.pid}.part`);
  writeFileSync(part, bytes);
  renameSync(part, resolve(KEPT, name));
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
/** A part of a picture: from left and top, width and height, all as shares of 1. */
const part = async (file, [left, top, width, height], light = 1) => {
  const image = (await sharp())(file);
  const size = await image.metadata();
  const at = { left: left * size.width, top: top * size.height, width: width * size.width, height: height * size.height };
  return image.extract(Object.fromEntries(Object.entries(at).map(([side, value]) => [side, Math.round(value)]))).linear(light, 12 - 12 * light).toBuffer();
};
/** Comes out of the dark at the left instead of starting there. */
const risen = async (file) => {
  const image = (await sharp())(file);
  const { width, height } = await image.metadata();
  const dark = `<svg width="${width}" height="${height}"><linearGradient id="a"><stop stop-color="#0c0c0c"/><stop offset="1" stop-color="#0c0c0c" stop-opacity="0"/></linearGradient><rect width="${Math.round(width * 0.2)}" height="${height}" fill="url(#a)"/></svg>`;
  return image.composite([{ input: Buffer.from(dark) }]).toBuffer();
};
const robot = () => part(still('stills/robot'), [0.2256, 0, 0.5488, 1]);
const galaxy = async () => risen(await part(still('stills/sky'), [0.43, 0.04, 0.57, 0.912], 1.7));
const jumper = () => part(still('stills/jump'), [0.14, 0.24, 0.74, 0.76]);

/** The covers of the first ones that have one, in the order of the page. */
const covers = (rows, kind, most) => Promise.all(rows.map((row) => shareOf(kind, row).cover).filter(Boolean).slice(0, most).map(coverFile));

const labListed = (lab) => (lab ? thingsOf(lab) : LISTED);
/** The parts of the site, with the words of the owner. */
export const labParts = (lab) => LAB.map((part) => labListed(lab).find(({ builtin }) => builtin === part.builtin) || part);
/** The things in the picture of the lab: the first four that have one. */
export const labPictured = (lab) => labListed(lab).filter(({ builtin, picture }) => builtin || picture).slice(0, 4);
/** An upload is framed like a cover, the rest is a part of the night. */
const labPlace = ({ builtin, picture, unlisted }) => {
  if (picture) return { place: 'one', file: () => coverFile(picture) };
  const drawn = { jump: jumper, agents: () => risen(still('lab/agents')) };
  return { place: 'open', file: unlisted ? galaxy : drawn[builtin] || (() => still(`lab/${builtin}`)) };
};

/** The one with the most to see comes first, because that place is the largest. */
const richestFirst = async (files) => {
  const image = await sharp();
  const seen = await Promise.all(files.map(async (file) => ({ file, entropy: (await image(file).stats()).entropy })));
  return seen.sort((a, b) => b.entropy - a.entropy).map(({ file }) => file);
};

/** What the pages say that are no project and no post. The words are those of the page. */
const sections = ({ projects, posts, lab }) => ({
  projects: async () => ({
    place: 'tiles', words: [['plain', 'Here’s what'], ['loud', 'I’ve built']], line: 'Mobile apps, web products and the AI inside them',
    pictures: await covers(projects, 'project', 4),
  }),
  about: async () => ({
    place: 'open', words: [['plain', 'Hi, I’m'], ['loud', 'Khalid']], line: 'Software engineer and applied AI engineer. I work remotely.',
    pictures: [await gray(still('Images/About/khalid-ahammed'))],
  }),
  blog: async () => ({
    place: 'tiles', words: [['plain', 'What I'], ['loud', 'found out']], line: 'Short posts about mobile, web, system design and AI',
    pictures: await richestFirst(await covers(posts, 'post', 3)),
  }),
  contact: async () => ({
    place: 'open', words: [['plain', 'How can I'], ['loud', 'help?']], line: 'Hire me, start a project or just say hi',
    pictures: [await robot()],
  }),
  codingLab: async () => ({
    place: 'tiles', words: [['loud', 'Coding Lab']], line: 'Small things I made. Take one apart.',
    pictures: await Promise.all(labPictured(lab).map(({ builtin, picture }) => labPlace({ builtin, picture }).file())),
  }),
  ...Object.fromEntries(
    labParts(lab).map((part) => [
      `lab-${part.builtin}`,
      async () => {
        const { place, file } = labPlace(part);
        return {
          place, words: [['loud', canWrite(LETTERS, part.name) ? part.name : 'Coding Lab']], line: canWrite(LETTERS, part.line) ? part.line : '',
          pictures: [await file()],
        };
      },
    ])
  ),
});

/**
 * Draws what is missing and puts all of them into `directory`/share. Answers
 * `of(kind, row)` and `at(section)`: { name, alt }. Throws when a section has
 * none, because everything else falls back to them.
 */
export const makeShares = async ({ details, projects, posts, lab }, directory) => {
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

  for (const [id, describe] of Object.entries(sections({ projects, posts, lab }))) {
    const drawing = await describe();
    if (!drawing.pictures.length) drawing.place = 'none';
    const name = `${id.toLowerCase()}-${hash(LOOK, JSON.stringify([drawing.place, drawing.words, drawing.line]), ...drawing.pictures)}.jpg`;
    if (!existsSync(resolve(KEPT, name))) keep(name, await draw(drawing));
    ship(id, name);
  }

  const rows = [
    ...Object.values(details).map((row) => ['project', row]),
    ...posts.map((row) => ['post', row]),
    ...(lab || []).filter(({ builtin }) => !builtin).map((row) => ['lab', row]),
  ];
  for (const [kind, row] of rows) {
    const name = shareName(kind, row, LOOK);
    try {
      if (!existsSync(resolve(KEPT, name))) {
        const share = { kind, ...shareOf(kind, row) };
        keep(name, await draw({ ...drawingOf(LETTERS, share), pictures: share.cover ? [await coverFile(share.cover)] : [] }));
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
