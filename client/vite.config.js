import { readFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { DEFAULT_DESCRIPTION, publicRoutes, UPWORK_DESCRIPTION } from './src/Constants/routes.js';
import { firstLevel, guessLevel } from './src/animations/level.js';
import { CELLS, TONES } from './src/components/Logo/mark.js';
import { cataloguePlugin } from './scripts/cataloguePlugin.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));

const bootFile = (name) => readFileSync(`${HERE}boot/${name}`, 'utf8').trim();

// Comment lines and indentation are for the source file, not for every visitor.
const compact = (code) =>
  code
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('//') && !line.startsWith('/*'))
    .join('\n');

// Tailwind's own order, stated before any stylesheet. Whichever file loads first
// would set it otherwise, and base rules could end up over components.
const LAYERS = '@layer properties, theme, base, components, utilities;';

// The same squares as components/Logo/Logo.jsx, in the same place.
const mark = () =>
  CELLS.map(({ x, y, tone }) => `<rect x="${x * 3}" y="${y * 3}" width="2.5" height="2.5" fill="${TONES[tone]}"/>`).join('');

/**
 * The worker that draws the galaxy, as a script inside the page, so the stars
 * don't wait for a file. A development page takes it from its address.
 */
const WORKER = "'/src/immersive/passage/flight.worker.js?worker_file&type=module', { type: 'module' }";
const workerIn = (bundle) => {
  if (!bundle) return WORKER;
  const file = Object.values(bundle).find(({ fileName }) => /flight\.worker-[\w-]+\.js$/.test(fileName));
  if (!file) throw new Error('The bundle has no galaxy worker, see src/animations/passage.js');
  const code = String(file.source ?? file.code)
    .replace(/\/\/[^\n]*$/gm, '')
    .replace(/\n\s*/g, '\n')
    .trim();
  if (/<\/script|<!--/i.test(code)) throw new Error('The galaxy worker would end its script tag');
  return `URL.createObjectURL(new Blob([${JSON.stringify(code)}], { type: 'text/javascript' }))`;
};

// The script asks how much the device can do with the same two functions as the app.
const galaxy = (bundle) =>
  compact(bootFile('galaxy.js').replace('__LEVEL__', () => `${guessLevel}\n${firstLevel}`)).replace('__WORKER__', () => workerIn(bundle));

// Pages the Upwork copy does not have, see pages/lazy.js.
const MAIN_ONLY = ['contact'];

// '/singleProject/:value' becomes '/singleProject/[^/]+'; a trailing slash is allowed.
const publicPathPattern = (isUpwork) =>
  `^(?:${publicRoutes
    .filter(({ id }) => !(isUpwork && MAIN_ONLY.includes(id)))
    .map(({ path }) => (path === '/' ? '/' : `${path.replace(/:[^/]+/g, '[^/]+')}/?`))
    .join('|')})$`;

const pattern = (path) => `^${path.replace(/:[^/]+/g, '[^/]+')}/?$`;

/**
 * Asks for the code of the page that is opened at once. Otherwise a browser only
 * hears of it when the first bundle has arrived and run.
 */
const early = (bundle, isUpwork) => {
  const chunks = Object.values(bundle || {}).filter(({ type }) => type === 'chunk');
  const entry = chunks.find(({ isEntry }) => isEntry);
  const withImports = (name, found = new Set()) => {
    if (found.has(name)) return found;
    found.add(name);
    bundle[name]?.imports?.forEach((other) => withImports(other, found));
    return found;
  };
  const known = entry ? withImports(entry.fileName) : new Set();
  const fileOf = (id) => (id === 'labThing' ? (isUpwork ? 'LabThing' : 'LabPage') : id[0].toUpperCase() + id.slice(1));
  const pages = publicRoutes
    .filter(({ id }) => id !== 'home' && !(isUpwork && MAIN_ONLY.includes(id)))
    .map(({ id, path }) => [pattern(path), chunks.find(({ facadeModuleId }) => facadeModuleId?.endsWith(`/src/pages/${fileOf(id)}.jsx`))])
    .filter(([, chunk]) => chunk)
    .map(([path, { fileName }]) => [path, [...withImports(fileName)].filter((name) => !known.has(name)).map((name) => `/${name}`)]);
  return pages.length
    ? `<script>${JSON.stringify(pages)}.forEach(([at,files])=>new RegExp(at).test(location.pathname)&&files.forEach(href=>document.head.append(Object.assign(document.createElement('link'),{rel:'modulepreload',crossOrigin:'',href}))))</script>\n`
    : '';
};

/**
 * Puts the loader into index.html, so it paints as soon as the HTML
 * arrives. From client/boot/: its markup inside #root, its rules inline, and a
 * script that recovers when the bundles fail. The full stylesheet then loads
 * without blocking; src/main.jsx waits for it before mounting.
 *
 * The comments it leaves (`page-meta`, `page-text`) are where
 * scripts/prerender.mjs puts each page's own tags and text. `data-js` hides
 * that text wherever the app is going to replace it.
 */
const bootShell = (apiOrigin, isUpwork) => ({
  name: 'boot-shell',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const entry = Object.values(bundle || {}).find(
        (file) => file.type === 'chunk' && file.isEntry
      );

      // Function replacers throughout: a `$` in a replacement string is a
      // substitution pattern, and the route pattern ends in one.
      const script = compact(bootFile('boot.js'))
        .replace('__API_ORIGIN__', () => apiOrigin)
        .replace('__PUBLIC_PATHS__', () => publicPathPattern(isUpwork))
        .replace(
          '__BUILD__',
          () => /index-([\w-]+)\.js$/.exec(entry?.fileName || '')?.[1] || 'dev'
        );

      // Credentialed, to match the requests src/api/http.js makes.
      const preconnect = apiOrigin
        ? `<link rel="preconnect" href="${apiOrigin}" crossorigin="use-credentials" />\n    `
        : '';

      // That copy stays out of search and never names the personal site.
      const page = isUpwork
        ? html
            // A chat reads the address of a picture only when it is whole.
            .replaceAll('https://khalidahammed.com/', `${(process.env.SITE_ORIGIN || '').replace(/\/+$/, '')}/`)
            .replaceAll(DEFAULT_DESCRIPTION, UPWORK_DESCRIPTION)
            .replace('<!--page-meta-->', '<meta name="robots" content="noindex, nofollow" />\n    $&')
        : html;

      return page
        .replace(
          /<link rel="stylesheet"([^>]*)>/,
          (tag, attributes) =>
            // Still fetched first: the app cannot mount without it. boot.js switches it on.
            `<link rel="stylesheet"${attributes} media="print" fetchpriority="high" data-app-css>` +
            `<noscript>${tag}</noscript>`
        )
        .replace(
          '<!--page-meta-->',
          () =>
            `${preconnect}<style>${LAYERS}${bootFile('shell.css')}</style>\n` +
            `    <script>document.documentElement.setAttribute('data-js','');\n${script}</script>\n    ${early(bundle, isUpwork)}` +
            '    <!--page-meta-->'
        )
        .replace(
          '<div id="root"></div>',
          () =>
            `<div id="root">${bootFile('shell.html').replace('__MARK__', mark())}<!--page-text--></div>\n` +
            '    <div id="passage" aria-hidden="true"><i></i><canvas></canvas></div>\n' +
            `    <script>${galaxy(bundle)}</script>`
        );
    },
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, HERE, 'VITE_');
  // Empty while developing: the boot script then reports nothing and adds no preconnect.
  const apiOrigin = command === 'build' ? (env.VITE_API_URL || '').replace(/\/+$/, '') : '';

  return {
    plugins: [
      react(),
      cataloguePlugin({ upwork: env.VITE_IS_UPWORK === 'true' }),
      bootShell(apiOrigin, env.VITE_IS_UPWORK === 'true'),
    ],
    build: {
      // Named by scripts/catalogue.mjs too, for a build beside the usual one.
      outDir: process.env.DIST_DIR || 'dist',
      emptyOutDir: true,
      // One stylesheet: src/main.jsx waits for a single link before mounting.
      cssCodeSplit: false,
      rollupOptions: {
        output: {
          /**
           * Libraries apart from the app's own code, so a change of content
           * leaves them in the visitor's cache.
           *
           * A named chunk is a static dependency of all that uses any part of
           * it, and index.html preloads it. So only what every page needs is
           * named; the rest lands beside whatever imports it, the admin panel's
           * libraries in the admin panel's chunks. No catch-all, for the same
           * reason.
           */
          manualChunks: (id) => {
            if (!id.includes('node_modules')) return undefined;

            // With node_modules/, or `/react/` would match @tiptap/react and load the
            // editor of the admin panel for every visitor.
            if (
              id.includes('/node_modules/react/') ||
              id.includes('/node_modules/react-dom/') ||
              id.includes('/node_modules/react-router') ||
              id.includes('/node_modules/scheduler/') ||
              id.includes('/node_modules/lenis/')
            ) {
              return 'libraries';
            }

            return undefined;
          },
        },
      },
      chunkSizeWarningLimit: 700,
    },
  };
});
