#!/usr/bin/env node

// Writes the Content-Security-Policy of a built site into its .htaccess: the
// last step of `npm run build`, and of scripts/build-deploy.sh for the Upwork
// copy. Of the scripts inside a page only those of index.html may run, each by
// its hash. A browser refuses any other one without a word to the visitor, so a
// page that has one stops the build.
//
//   node scripts/csp.mjs [folder]     on a finished folder it only checks

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const PLACE = / *# policy-of-the-build\n/;

// Data blocks such as application/ld+json never run and need no permission.
const RUNS = /^(?:module|importmap|speculationrules|(?:text|application)\/(?:x-)?(?:java|ecma)script)?$/i;

const TAG = /<([a-z][^\s/>]*)((?:\s+|\/|[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)>/gi;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

const attributesOf = (text) =>
  Object.fromEntries([...text.matchAll(ATTRIBUTE)].map(([, name, ...values]) => [name.toLowerCase(), values.find((value) => value !== undefined) ?? '']));

/** The scripts of a page a browser would run, and the page without any script or style. */
const read = (html) => {
  const scripts = [];
  const rest = html.replace(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi, (whole, tag, attributes, code) => {
    if (tag.toLowerCase() === 'script') {
      const { type = '', src } = attributesOf(attributes);
      if (RUNS.test(type)) scripts.push({ src, code });
    }
    return '';
  });
  return { scripts, rest };
};

export const hashOf = (code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`;

export const hashesIn = (html) =>
  read(html).scripts.filter(({ src }) => src === undefined).map(({ code }) => hashOf(code));

/** What of a page the policy would refuse. `allowed` are the hashes of index.html. */
export const refusedIn = (html, allowed) => {
  const { scripts, rest } = read(html);
  const refused = [];
  for (const { src, code } of scripts) {
    if (src === undefined && !allowed.includes(hashOf(code))) refused.push(`a script that index.html does not have: ${code.trim().slice(0, 60)}`);
    if (src !== undefined && !/^\/(?!\/)/.test(src)) refused.push(`a script from elsewhere: ${src}`);
  }
  for (const [, tag, attributes] of rest.replace(/<!--[\s\S]*?-->/g, '').matchAll(TAG)) {
    for (const [name, value] of Object.entries(attributesOf(attributes))) {
      if (/^on[a-z]+$/.test(name)) refused.push(`a handler inside a tag: <${tag} ${name}>`);
      if (/^\s*javascript:/i.test(value)) refused.push(`a script as an address: <${tag} ${name}>`);
    }
  }
  return refused;
};

/** `api` is the origin the page is told to connect to early, see vite.config.js. */
const policyOf = ({ hashes, api, admin }) =>
  Object.entries({
    'default-src': ["'self'"],
    'script-src': ["'self'", ...hashes],
    // React writes style attributes, and the editor of the panel adds a sheet.
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', api],
    'media-src': ["'self'", 'blob:', api],
    // A picture inside a text the owner pastes is fetched from where it is.
    'connect-src': ["'self'", api, admin && 'https:'],
    // The galaxy is drawn by a script the page builds itself.
    'worker-src': ["'self'", 'blob:'],
    'frame-src': ['https://www.youtube-nocookie.com'],
    'object-src': ["'none'"],
    'base-uri': ["'none'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
  })
    .map(([name, sources]) => [name, ...sources.filter(Boolean)].join(' '))
    .join('; ');

/** The lines for .htaccess. Two patterns that never both fit, so no page gets two policies. */
export const policyRules = (html) => {
  const hashes = hashesIn(html);
  if (!hashes.length) throw new Error('index.html has no script of its own. Did vite.config.js change?');
  const api = /<link rel="preconnect" href="(https?:\/\/[^"/]+)"/.exec(html)?.[1];
  const set = (files, policy) => `  <FilesMatch "${files}">\n    Header set Content-Security-Policy "${policy}"\n  </FilesMatch>\n`;
  return (
    set('^(?!admin\\.html$).+\\.html$', policyOf({ hashes, api })) +
    set('^admin\\.html$', policyOf({ hashes, api, admin: true }))
  );
};

/** Checks every page of a built site and writes, or compares, its policy. */
export const secure = (folder) => {
  const html = readFileSync(join(folder, 'index.html'), 'utf8');
  const allowed = hashesIn(html);
  const pages = readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.html'));
  const refused = pages.flatMap((name) => refusedIn(readFileSync(join(folder, name), 'utf8'), allowed).map((what) => `${name} has ${what}`));
  if (refused.length) throw new Error(`The Content-Security-Policy would refuse a part of the site:\n  ${refused.join('\n  ')}`);

  const file = join(folder, '.htaccess');
  if (!existsSync(file)) return { pages: pages.length, state: 'no .htaccess here' };
  const rules = policyRules(html);
  const text = readFileSync(file, 'utf8');
  if (PLACE.test(text)) {
    writeFileSync(file, text.replace(PLACE, () => rules));
    return { pages: pages.length, state: 'written' };
  }
  if (!text.includes(rules)) throw new Error(`${file} has no policy, or one of another build. Build again.`);
  return { pages: pages.length, state: 'fits' };
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const client = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const folder = resolve(process.argv[2] || join(client, process.env.DIST_DIR || 'dist'));
  try {
    const { pages, state } = secure(folder);
    console.log(`Content-Security-Policy: ${pages} page(s) checked, ${state} (${relative(process.cwd(), folder) || '.'}).`);
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exit(1);
  }
}
