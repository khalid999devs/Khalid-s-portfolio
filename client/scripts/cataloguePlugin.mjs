// Puts what the API says into the bundle, so no page waits for it:
// `virtual:catalogue` for every page, `virtual:projects` for the project page,
// `virtual:pictures` for the small copies of the pictures, `virtual:lab` for the
// coding lab and `virtual:posts` for the blog, which the other pages never load.

import { asPost, asPostCard } from '../src/api/postShape.js';
import { asAbout, asCard, asProject, asSettings, asThings } from '../src/api/shape.js';
import { fetchCatalogue, NOTHING, saveCatalogue, warn } from './catalogue.mjs';
import { copyPictures, makePictures } from './pictures.mjs';

const exported = (values) =>
  Object.entries(values)
    // Inside JSON.parse: faster to read for the browser than a literal.
    .map(([name, value]) => `export const ${name} = JSON.parse(${JSON.stringify(JSON.stringify(value))});`)
    .join('\n');

/** Only what the pages show. The Upwork copy must not even hold the other pictures. */
const shown = ({ projects, details, posts, lab }, build) => ({
  projects: projects.map((row) => asCard(row, build)),
  details: Object.fromEntries(Object.entries(details).map(([id, row]) => [id, asProject(row, build)])),
  posts: posts.map((row) => asPost(row, build)),
  lab: lab && asThings(lab, build),
});

const modules = ({ projects, details, settings, about, posts, lab, copies = {}, postCopies = {} }, build) => ({
  'virtual:catalogue': exported({
    projects: projects.map((row) => asCard(row, build)),
    settings: asSettings(settings, build),
    about: asAbout(about, build),
  }),
  'virtual:projects': exported({
    details: Object.fromEntries(
      Object.entries(details).map(([id, row]) => [id, asProject(row, build)])
    ),
  }),
  'virtual:pictures': exported({ copies }),
  'virtual:lab': exported({ rows: lab && asThings(lab, build) }),
  'virtual:posts': exported({ posts: (posts || []).map((row) => asPostCard(row, build)), copies: postCopies }),
});
const NAMES = Object.keys(modules(NOTHING, {}));

/** `given` is a catalogue read before. Without it a build asks the API, and the dev server nobody. */
export const cataloguePlugin = ({ upwork = false, given } = {}) => {
  let catalogue = given || NOTHING;
  let building = false;

  return {
    name: 'catalogue',
    configResolved({ command }) {
      building = command === 'build';
    },
    async buildStart() {
      if (!building || given) return;
      catalogue = await fetchCatalogue({ upwork });
      if (catalogue.problems.length) {
        // A release without its project pages would take them out of search.
        if (process.env.REQUIRE_CATALOGUE) this.error(catalogue.problems.join('\n'));
        warn('The build knows only a part of the projects', ...catalogue.problems);
      }
      const { copies, postCopies, problems } = await makePictures(upwork ? shown(catalogue, { upwork }) : catalogue);
      Object.assign(catalogue, { copies, postCopies });
      if (problems.length) warn('Some pictures load in full size', ...problems);
    },
    resolveId: (id) => (NAMES.includes(id) ? `\0${id}` : undefined),
    load: (id) => (id.startsWith('\0virtual:') ? modules(catalogue, { upwork })[id.slice(1)] : undefined),
    writeBundle({ dir }) {
      saveCatalogue(dir, catalogue);
      if (building && !given) [catalogue.copies, catalogue.postCopies].forEach((copies) => copyPictures(copies || {}, dir));
    },
  };
};
