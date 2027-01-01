import { warmPassage } from '../animations/passage';
import { optionalImport } from '../utils/chunkRecovery';

// Every public page but the home page, which is in the first bundle.
const PAGES = {
  projects: () => import('./Projects.jsx'),
  about: () => import('./About.jsx'),
  singleProject: () => import('./SingleProject.jsx'),
  codingLab: () => import('./CodingLab.jsx'),
};

// Asked in this file: only then does the build leave the files below out of
// that copy, not just the way to them.
const isUpwork = import.meta.env.VITE_IS_UPWORK === 'true';

// Fetched when somebody goes there, so the home page never pays for it.
const LATER = isUpwork
  ? { labThing: () => import('./LabThing.jsx') }
  : {
      blog: () => import('./Blog.jsx'),
      post: () => import('./Post.jsx'),
      labThing: () => import('./LabPage.jsx'),
    };
const CONTACT = isUpwork ? {} : { contact: () => import('./Contact.jsx') };

/** Route options for a page. The router keeps the old page until it arrives. */
export const lazyPage = (id) => {
  const load = PAGES[id] || LATER[id] || CONTACT[id];
  return (
    load && {
      lazy: async () => {
        const page = await load();
        // Nothing came: chunkRecovery is already reloading the page.
        return page ? { Component: page.default } : new Promise(() => {});
      },
    }
  );
};

const MOVES = ['pointermove', 'touchstart', 'wheel', 'keydown'];

/** Fetches the pages and the way between them on the visitor's first move, so no click waits. */
export const warmPages = () => {
  const load = () => {
    MOVES.forEach((move) => window.removeEventListener(move, load));
    Object.values({ ...PAGES, ...CONTACT }).forEach((page) => optionalImport(page).catch(() => {}));
    warmPassage();
  };
  MOVES.forEach((move) => window.addEventListener(move, load, { passive: true }));
};
