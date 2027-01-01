// What the build steps share: configuration, the public API and the checks a
// project must pass before its name goes into a URL or a file name.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectDirectory = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..'
);

// Vite only exposes VITE_-prefixed values, and only to browser code. Values
// already in the environment win over the file's.
const environmentFile = resolve(projectDirectory, '.env');
if (existsSync(environmentFile)) {
  process.loadEnvFile(environmentFile);
}

export const distDirectory = resolve(
  projectDirectory,
  process.env.DIST_DIR || 'dist'
);
export const SITE_ORIGIN = (
  process.env.SITE_ORIGIN || 'https://khalidahammed.com'
).replace(/\/+$/, '');
export const API_URL = (process.env.SITEMAP_API_URL || '').replace(/\/+$/, '');

const REQUEST_TIMEOUT_MS = 10_000;

const readOnce = async (path) => {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw Object.assign(new Error(`${path} answered ${response.status}`), { status: response.status });
  }

  const payload = await response.json();
  if (payload?.succeed !== true || !payload.result) {
    throw new Error(`${path} did not have the expected shape`);
  }
  return payload.result;
};

const readApi = (path) => readOnce(path).catch(() => readOnce(path));

// The server makes this from the title and keeps its punctuation. Refused:
// whatever ends or escapes a path segment, and characters nobody can see.
export const isSafeSlug = (value) =>
  typeof value === 'string' &&
  value.length <= 200 &&
  /^[\p{L}\p{N}][^\p{C}\p{Z}/\\?#%@<>"|*:;^`[\]{}]*$/u.test(value);

// Without a dot: '..' and an address that looks like a file are no names.
export const isSafePostSlug = (value) => isSafeSlug(value) && !value.includes('.');

const isSafeId = (value) =>
  Number.isSafeInteger(value) && value > 0 && value <= 2_147_483_647;

const REQUESTS_AT_ONCE = 4;

export const inBatches = async (items, work) => {
  const results = [];
  for (let start = 0; start < items.length; start += REQUESTS_AT_ONCE) {
    results.push(...(await Promise.all(items.slice(start, start + REQUESTS_AT_ONCE).map(work))));
  }
  return results;
};

export const NOTHING = { projects: [], details: {}, settings: {}, about: {}, posts: [], lab: null, problems: [] };

/**
 * The posts in full, newest first. A server that has no blog yet answers 404, and
 * then there are none. Anything else that goes wrong is a problem: the release
 * would take the posts out of search.
 */
const fetchPosts = async (problems) => {
  const none = (otherwise) => (error) => {
    if (error.status !== 404) problems.push(error.message);
    return otherwise;
  };
  const listed = await readApi('/api/posts').catch(none([]));
  const posts = (Array.isArray(listed) ? listed : []).filter((post) => {
    const safe = isSafePostSlug(post?.slug) && Boolean(post.title) && !Number.isNaN(Date.parse(post.publishedAt));
    if (!safe) problems.push(`post ${JSON.stringify(post?.id)} left out, its address or date is unusable: ${JSON.stringify(post?.slug)}`);
    return safe;
  });
  const full = await inBatches(posts, ({ slug }) => readApi(`/api/posts/${encodeURIComponent(slug)}`).catch(none(null)));
  return full.filter((post, i) => post?.slug === posts[i].slug);
};

/** The things in the coding lab, or null from a server that has none yet. Then the site shows its own parts. */
const fetchLab = async (problems, upwork) => {
  const listed = await readApi('/api/lab').catch((error) => {
    if (error.status !== 404) problems.push(error.message);
    return null;
  });
  if (!Array.isArray(listed)) return null;
  // The Upwork copy shows the parts of the site alone, so it gets no picture of anything else.
  return listed.filter((thing) => !upwork || thing?.builtin).filter((thing) => {
    const safe = isSafePostSlug(thing?.slug) && Boolean(thing.name);
    if (!safe) problems.push(`lab ${JSON.stringify(thing?.id)} left out, its address is unusable: ${JSON.stringify(thing?.slug)}`);
    return safe;
  });
};

/** Everything the public API says, asked once per build. Never throws. The Upwork copy has no blog. */
export const fetchCatalogue = async ({ upwork = false } = {}) => {
  if (!API_URL) {
    return { ...NOTHING, problems: ['SITEMAP_API_URL is not set, so there are no projects'] };
  }

  const problems = [];
  const optional = (path, otherwise) =>
    readApi(path).catch((error) => {
      problems.push(error.message);
      return otherwise;
    });

  const [listed, settings, about, posts, lab] = await Promise.all([
    optional('/api/projects', []),
    optional('/api/settings', {}),
    optional('/api/about', {}),
    upwork ? [] : fetchPosts(problems),
    fetchLab(problems, upwork),
  ]);
  const projects = (Array.isArray(listed) ? listed : []).filter((project) => {
    const safe = isSafeSlug(project?.value) && isSafeId(project?.id);
    if (!safe) {
      problems.push(
        `project ${JSON.stringify(project?.id)} left out, its URL name is unsafe: ` +
          JSON.stringify(project?.value)
      );
    }
    return safe;
  });
  if (!projects.length) problems.push('the API has no projects');

  const full = await inBatches(projects, ({ id }) => optional(`/api/projects/${id}`, null));
  const details = Object.fromEntries(full.filter(Boolean).map((project) => [project.id, project]));
  return { projects, details, settings, about, posts, lab, problems };
};

// Left in dist by the build for the steps after it, so all of them describe the
// same moment. scripts/build-deploy.sh does not ship it.
const SNAPSHOT = '.catalogue.json';

export const saveCatalogue = (directory, catalogue) =>
  writeFileSync(resolve(directory, SNAPSHOT), JSON.stringify(catalogue));

export const readCatalogue = () => {
  const file = resolve(distDirectory, SNAPSHOT);
  if (!existsSync(file)) throw new Error(`${file} is missing, run vite build first`);
  return JSON.parse(readFileSync(file, 'utf8'));
};

export const warn = (...lines) =>
  console.warn(
    ['', '!'.repeat(72), ...lines.map((line) => `!! ${line}`), '!'.repeat(72), '']
      .join('\n')
  );
