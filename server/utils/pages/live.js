'use strict';

const { randomUUID } = require('crypto');
const { existsSync, statSync } = require('fs');
const { mkdir, readFile, readdir, rename, rm, stat, writeFile } = require('fs/promises');
const { dirname, extname, join, relative, resolve, sep } = require('path');
const { printOf, shareOf, shareName, coverOf } = require('./facts');
const { SITE, escapeHtml, labPath, postPath, projectPath } = require('./tags');
const { PAGES, wholePage, movedPage } = require('./render');
const { resolveStoredUploadPath } = require('../uploadPaths');
const { parseImageSize } = require('../imageSize');

/**
 * Keeps the website right between two builds, for chats and crawlers that run no
 * JavaScript. Writes what changed since the build into `live/` of the site:
 *
 *   live/pages/<address>.html   a post, project or thing of the lab that is new or not as built
 *   live/gone/<address>         one that was built and must answer 404 now
 *   live/share/<name>.jpg       share pictures, drawn by the admin's browser
 *   live/sitemap.xml            the sitemap of the build with all of that in it
 *   live/state.json             the sign for .htaccess that somebody looks after it
 *
 * scripts/htaccess/web.htaccess looks there first. Everything comes from the
 * database and pages/built.json each time, so the next run makes up for a missed
 * one. A new build empties the folder.
 */

const EVERY_MS = 2 * 60 * 1000;
const OLD_PICTURE_MS = 30 * 24 * 60 * 60 * 1000;
const UNFINISHED_MS = 60 * 1000;
const MOST_BYTES = 300 * 1024;
const PICTURE = { width: 1200, height: 630 };

// On the host the site lies beside the API. Anywhere else there is none, and
// then nothing of this happens.
const siteFolder = () => resolve(process.env.SITE_DIR || resolve(__dirname, '../../../khalidahammed.com'));

/** When the version of the site that is there arrived, in ms. 0 without one. This file names the code of the app. */
const releasedAt = (folder = siteFolder()) =>
  statSync(join(folder, 'index.html'), { throwIfNoEntry: false })?.ctimeMs ?? 0;

const readJson = async (file) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
};

// Never half a file, whoever reads it at that moment.
const put = async (file, content) => {
  const bytes = Buffer.from(content);
  const now = await readFile(file).catch(() => null);
  if (now?.equals(bytes)) return;
  await mkdir(dirname(file), { recursive: true });
  const part = `${file}.${randomUUID()}.part`;
  await writeFile(part, bytes);
  await rename(part, file);
};

const filesIn = async (folder) => {
  const entries = await readdir(folder, { withFileTypes: true, recursive: true }).catch(() => []);
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
};

// The same names client/scripts/catalogue.mjs accepts: one step of a path.
const SAFE_NAME = /^[\p{L}\p{N}][^\p{C}\p{Z}/\\?#%@<>"|*:;^`[\]{}]*$/u;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isSafe = ({ kind, row }) =>
  kind === 'project' ? SAFE_NAME.test(row.value) && row.value.length <= 200 : SLUG.test(row.slug);

// `cards` names the picture of the section, for one that has none of its own.
const KINDS = {
  post: { rows: 'posts', pathOf: postPath, card: 'blog', altOf: (row) => row.coverAlt || row.title, sizeOf: (row) => row.coverSize },
  project: {
    rows: 'projects',
    pathOf: projectPath,
    card: 'projects',
    altOf: (row) => [row.title, row.subtitle].filter(Boolean).join(', '),
    sizeOf: (row) => row.thumbnailContents?.[0] || row.bannerImgSize,
  },
  lab: { rows: 'things', pathOf: labPath, card: 'codingLab', altOf: (row) => row.name, sizeOf: (row) => row.pictureSize },
};

const inside = (folder, path) => {
  const file = resolve(folder, `.${decodeURI(path)}`);
  if (!file.startsWith(folder + sep)) throw new Error(`${path} leaves ${folder}`);
  return file;
};

/** The first of these pictures that is there: drawn at build, drawn since, the cover itself, the section's. */
const pictureOf = async ({ kind, row }, { built, folder }) => {
  const { card, altOf, sizeOf } = KINDS[kind];
  // A part of the site has a drawing of its own in the build.
  if (row.builtin) return { image: built.things?.[row.builtin] || built.cards[card] || built.cards.projects };
  const name = shareName(kind, row, built.look);
  const alt = altOf(row);
  if (existsSync(join(folder, 'share', name))) return { image: { url: `${SITE}/share/${name}`, ...PICTURE, alt } };
  if (existsSync(join(folder, 'live/share', name))) return { image: { url: `${SITE}/live/share/${name}`, ...PICTURE, alt }, name };

  const cover = coverOf(kind, row);
  const wanted = { name, id: row.id, kind, ...shareOf(kind, row) };
  if (/\.(?:png|jpe?g)$/i.test(cover ?? '')) {
    const size = await stat(resolveStoredUploadPath(cover) ?? '').catch(() => null);
    if (size && size.size <= MOST_BYTES) {
      const { width, height } = sizeOf(row) || {};
      return { image: { url: `${built.api}/${encodeURI(cover)}`, width, height, alt }, wanted };
    }
  }
  return { image: built.cards[card] || built.cards.projects, wanted };
};

const entryOf = (url, changed, images) =>
  [
    '  <url>',
    `    <loc>${escapeHtml(url)}</loc>`,
    `    <lastmod>${changed}</lastmod>`,
    ...images.map((image) => `    <image:image><image:loc>${escapeHtml(image)}</image:loc></image:image>`),
    '  </url>',
  ].join('\n');

/** The sitemap of the build without `without`, and with `added`. */
const sitemapWith = (xml, without, added) => {
  const kept = [...xml.matchAll(/ {2}<url>[\s\S]*?<\/url>/g)]
    .map(([entry]) => entry)
    .filter((entry) => !without.has(/<loc>([^<]*)<\/loc>/.exec(entry)[1]));
  const head = xml.slice(0, xml.indexOf('<urlset'));
  const [open] = /<urlset[^>]*>/.exec(xml);
  return `${head}${open}\n${[...kept, ...added].join('\n')}\n</urlset>\n`;
};

/** `load` answers { posts, projects, things }: what a visitor may see, as the public API sends it. Null: nobody knows. */
const makeLive = ({ folder = siteFolder(), load, log = console }) => {
  let wanted = [];

  const work = async () => {
    const built = await readJson(join(folder, 'pages/built.json'));
    if (!built) return null;
    const template = await readFile(join(folder, 'index.html'), 'utf8');
    const live = join(folder, 'live');
    const before = (await readJson(join(live, 'state.json')).catch(() => null)) ?? {};

    const loaded = JSON.parse(JSON.stringify(await load()));
    const all = Object.entries(KINDS)
      .flatMap(([kind, { rows, pathOf }]) => (loaded[rows] || []).map((row) => ({ kind, row, path: pathOf(row) })))
      .filter(isSafe);

    const files = new Map();
    const state = { pages: {}, gone: [], moved: [] };
    const names = new Set();
    const added = [];
    const missing = [];

    for (const { kind, row, path } of all) {
      const print = printOf(kind, row);
      const old = (row.previousSlugs || [])
        .filter((slug) => isSafe({ kind, row: { slug } }))
        .map((slug) => KINDS[kind].pathOf({ slug }))
        .filter((from) => from !== path);
      const same = built.pages[path]?.print === print && existsSync(inside(join(folder, 'pages'), `${path}.html`));
      if (same && !old.length) continue;

      const { image, name, wanted: draw } = await pictureOf({ kind, row }, { built, folder });
      if (name) names.add(name);
      const changed = before.pages?.[path]?.print === print ? before.pages[path].changed : new Date().toISOString();
      const own = PAGES[kind](row, { api: built.api, words: built.words, changed });
      // Search engines are told of the post alone, so the old address needs no file once .htaccess knows it.
      for (const from of old) {
        files.set(inside(join(live, 'pages'), `${from}.html`), movedPage(template, own, image, from));
        state.moved.push(from);
      }
      if (same) continue;
      if (draw) missing.push(draw);
      files.set(inside(join(live, 'pages'), `${path}.html`), wholePage(template, own, image));
      state.pages[path] = { print, changed };
      if (!own.noindex) added.push(entryOf(SITE + path, changed, own.images));
    }

    const here = new Set(all.map(({ path }) => path));
    const unknown = Object.values(KINDS).filter(({ rows }) => loaded[rows] === null).map(({ pathOf }) => pathOf({ slug: '' }));
    state.gone = Object.keys(built.pages)
      .filter((path) => !here.has(path) && !state.moved.includes(path) && !unknown.some((start) => path.startsWith(start)));
    state.gone.forEach((path) => files.set(inside(join(live, 'gone'), path), ''));

    const changes = [...Object.keys(state.pages), ...state.gone, ...state.moved].filter((path) => built.pages[path] || state.pages[path]);
    if (changes.length) {
      const xml = await readFile(join(folder, 'sitemap.xml'), 'utf8');
      files.set(join(live, 'sitemap.xml'), sitemapWith(xml, new Set(changes.map((path) => escapeHtml(SITE + path))), added));
    }

    for (const [file, content] of files) await put(file, content);
    // Last: from here on an unknown address is a wrong one.
    await put(join(live, 'state.json'), `${JSON.stringify(state)}\n`);

    for (const file of await filesIn(live)) {
      const [part] = relative(live, file).split(sep);
      if (files.has(file) || file === join(live, 'state.json')) continue;
      const age = Date.now() - ((await stat(file).catch(() => null))?.mtimeMs ?? 0);
      if (file.endsWith('.part')) {
        // The host may run a second process, and that one is writing it now.
        if (age < UNFINISHED_MS) continue;
      } else if (part === 'share') {
        // Chats keep the address for a while.
        if (names.has(relative(join(live, 'share'), file)) || age < OLD_PICTURE_MS) continue;
      }
      await rm(file, { force: true });
    }
    wanted = missing;
    return state;
  };

  let running = Promise.resolve();
  /** One after the other. Never throws: the site then stays as it is. */
  const refresh = () => {
    running = running.then(work).catch((error) => {
      log.error(`[${new Date().toISOString()}] pages of the site not renewed ->`, error.message);
      return null;
    });
    return running;
  };

  const isPicture = (bytes) => {
    if (!Buffer.isBuffer(bytes) || bytes.length < 4 || bytes.length > MOST_BYTES || bytes.readUInt16BE(0) !== 0xffd8) return false;
    const { width, height } = parseImageSize(bytes) ?? {};
    return width === PICTURE.width && height === PICTURE.height;
  };

  return {
    refresh,
    /** The share pictures nobody has drawn yet. */
    wanted: () => wanted,
    find: (name) => wanted.find((one) => one.name === name),
    /** Stores a picture that was asked for. False when it is none. */
    keep: async (name, bytes) => {
      if (!wanted.some((one) => one.name === name) || extname(name) !== '.jpg' || !isPicture(bytes)) return false;
      await put(join(folder, 'live/share', name), bytes);
      await refresh();
      return true;
    },
    isOn: () => existsSync(join(folder, 'pages/built.json')),
  };
};

// The one of this server

let own;
const live = () => {
  if (!own) {
    // Here, not above: the controllers load the database.
    const { publicPosts } = require('../../controllers/posts');
    const { publicProjects } = require('../../controllers/projects');
    const { publicThings } = require('../../controllers/lab');
    // New code may start before the migration that makes the table. Posts and projects go on meanwhile.
    const things = () =>
      publicThings().catch((error) => {
        if (error.original?.code === 'ER_NO_SUCH_TABLE') return null;
        throw error;
      });
    own = makeLive({
      load: async () => ({ posts: await publicPosts(), projects: await publicProjects(), things: await things() }),
    });
  }
  return own;
};

let timer;
const soon = () => {
  clearTimeout(timer);
  timer = setTimeout(() => live().refresh(), 300);
  timer.unref();
};

const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Renews the pages after every write of the admin that worked. Older apps read with POST. */
const watch = (req, res, next) => {
  if (WRITES.has(req.method)) res.on('finish', () => req.admin && res.statusCode < 400 && soon());
  next();
};

/** At the start, because a deploy restarts the server, and then again and again for posts with a date to come. */
const start = () => {
  soon();
  setInterval(() => live().refresh(), EVERY_MS).unref();
};

module.exports = { makeLive, live, releasedAt, watch, start };
