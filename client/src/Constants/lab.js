import { withoutTags } from '../utils/present.js';
import { described, summarise } from './routes.js';

// The parts of the home page that can be played with. They stand in the coding
// lab beside what the owner adds in the admin panel, and these words are for a
// site whose API has no lab. Each has an address of its own, because what stands
// after a # never reaches the host and a chat would show the home page. `engine`
// marks what can't be played with where there is none, `unlisted` what the page
// of the lab leaves out. The build and the tests load this file in plain Node.
export const LAB = [
  {
    builtin: 'jump',
    engine: true,
    name: 'Jump',
    line: 'Change the camera and see which of two ways gets the height right.',
    description: 'Jump with your phone or let the figure do it. Then change the camera and see which of two ways gets the height right.',
  },
  {
    builtin: 'agents',
    name: 'Ten agents',
    line: 'Choose how often each one is right and see how many runs survive all ten.',
    description: 'Ten AI agents work one after the other. Choose how often each one is right and see how many runs survive all ten.',
  },
  {
    builtin: 'computer',
    name: '22 bit adder',
    line: 'Flip the boxes and watch it add your two numbers, block by block.',
    description: 'The adder of the 22-bit computer I built from logic gates. Flip the boxes and watch it add your two numbers, block by block.',
  },
  {
    builtin: 'memory',
    engine: true,
    name: 'Drawing board',
    line: 'My computer has 704 bits of memory and a face fits in there. Draw yours.',
    description: 'My 22-bit computer has 704 bits of memory and a face fits in there. Draw yours and send it to somebody as a link.',
  },
  {
    builtin: 'code',
    engine: true,
    unlisted: true,
    name: 'The code of a scene',
    line: 'Drag a number and watch the dots move.',
    description: 'Every scene on my home page is one small function. Read it, drag its numbers and watch the dots move.',
  },
].map((part) => ({ slug: part.builtin, ...part }));

export const LISTED = LAB.filter(({ unlisted }) => !unlisted);

/** What the API says of the lab. A part of the site keeps what only the code knows, and one this version does not have is left out. */
export const thingsOf = (rows) =>
  rows.flatMap((row) => {
    if (!row.builtin) return [row];
    const part = LAB.find(({ builtin }) => builtin === row.builtin);
    return part ? [{ ...part, ...row, slug: part.slug }] : [];
  });

export const labPath = ({ slug }) => `/coding-lab/${encodeURIComponent(slug)}`;
/** Where somebody gets to it: a part of the site stands on the home page. */
export const labDoor = (thing) => (thing.builtin ? `/#${thing.builtin}` : labPath(thing));

// The same as in server/utils/pages/tags.js, tests/lab.test.mjs compares them.
// A result cuts a title at 70 with the name of the site.
export const labTitle = ({ name }) => (name.length <= 41 ? `${name}, Coding Lab` : summarise(name, 52));
export const labDescription = ({ description, line, body }) =>
  described(description || [line, withoutTags(body)].filter(Boolean).join(' '), 'A small thing to play with from the Coding Lab of Khalid Ahammed.');
