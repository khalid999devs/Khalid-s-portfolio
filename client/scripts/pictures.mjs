// Small WebP copies of the pictures of projects, posts and the coding lab. The
// admin panel takes them as large as they come and a phone would load megabytes.
// The copies lie beside the site, so they also need no second connection. What a
// build has made once it keeps.

import { existsSync, mkdirSync, copyFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pictureName } from '../src/utils/pictureName.js';
import { API_URL, inBatches, projectDirectory } from './catalogue.mjs';

const KEPT = resolve(projectDirectory, '.cache/pictures');
const QUALITY = 78;
const CARD = [640, 1280];
const BANNER = [1280, 2400];

const POST = [640, 1280];
const OF_POST = /\bsrc="\/?(uploads\/posts\/[^"?#]+)"/g;

const wanted = ({ details, projects, posts = [], lab }) => {
  const widths = new Map();
  const add = (path, list) => path && widths.set(path, [...new Set([...(widths.get(path) || []), ...list])]);
  [...projects, ...Object.values(details)].forEach((project) => {
    add(project.bannerImg, project.thumbnailContents?.length ? BANNER : [...CARD, ...BANNER]);
    project.thumbnailContents?.forEach(({ url }) => add(url, CARD));
    project.sliderContents?.forEach(({ url }) => add(url, CARD));
  });
  lab?.forEach(({ picture }) => add(picture, CARD));
  posts.forEach(({ cover, body }) => {
    add(cover, POST);
    [...String(body ?? '').matchAll(OF_POST)].forEach(([, path]) => add(path, POST));
  });
  return [...widths].map(([path, list]) => ({ path, name: pictureName(path), widths: list.sort((a, b) => a - b) }));
};

const fileOf = (name, width) => `${name}.${width}.webp`;

/** Makes what is missing and says which picture has which widths. Never throws. */
export const makePictures = async (catalogue) => {
  const problems = [];
  const copies = {};
  // Apart, so the pages without the blog do not carry its names.
  const postCopies = {};
  const pictures = wanted(catalogue);
  if (!pictures.length) return { copies, postCopies, problems };
  if (new Set(pictures.map(({ name }) => name)).size < pictures.length) {
    return { copies, postCopies, problems: ['two pictures share a name, see src/utils/pictureName.js'] };
  }

  mkdirSync(KEPT, { recursive: true });
  const { default: sharp } = await import('sharp');

  await inBatches(pictures, async ({ path, name, widths }) => {
    try {
      const missing = widths.filter((width) => !existsSync(resolve(KEPT, fileOf(name, width))));
      if (missing.length) {
        const response = await fetch(`${API_URL}/${encodeURI(path)}`, { signal: AbortSignal.timeout(60_000) });
        if (!response.ok) throw new Error(`answered ${response.status}`);
        const original = Buffer.from(await response.arrayBuffer());
        for (const width of missing) {
          const copy = await sharp(original)
            .rotate()
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: QUALITY, effort: 6, smartSubsample: true })
            .toBuffer();
          // Never half a file, even if the build is stopped here or another one runs.
          const file = resolve(KEPT, fileOf(name, width));
          const part = `${file}.${process.pid}.part`;
          writeFileSync(part, copy);
          renameSync(part, file);
        }
      }
      const into = path.startsWith('uploads/posts/') ? postCopies : copies;
      widths.forEach((width) => (into[width] ||= []).push(name));
    } catch (error) {
      problems.push(`no small copies of ${path}: ${error.message}`);
    }
  });
  [copies, postCopies].forEach((all) => Object.values(all).forEach((names) => names.sort()));
  return { copies, postCopies, problems };
};

export const copyPictures = (copies, directory) => {
  const target = resolve(directory, 'media');
  mkdirSync(target, { recursive: true });
  Object.entries(copies).forEach(([width, names]) =>
    names.forEach((name) => copyFileSync(resolve(KEPT, fileOf(name, width)), resolve(target, fileOf(name, width))))
  );
};
