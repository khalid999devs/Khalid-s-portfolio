// The things in the coding lab. Each has an address of its own, because what
// stands after a # never reaches the host and a chat would show the home page.
// No imports, see routes.js. `engine` marks what can't be played with where
// there is none, `shown` what the page of the lab lists.
export const LAB = [
  {
    id: 'jump',
    engine: true,
    shown: true,
    name: 'Jump',
    line: 'Make the camera worse and see which way still gets the height right.',
    description: 'Jump with your phone or let the figure do it. Then make the camera worse and see which way still gets the height right.',
  },
  {
    id: 'agents',
    shown: true,
    name: 'Ten agents',
    line: 'Choose how often each one is right and see how many runs survive all ten.',
    description: 'Ten AI agents work one after the other. Choose how often each one is right and see how many runs survive all ten.',
  },
  {
    id: 'computer',
    shown: true,
    name: '22 bit adder',
    line: 'Flip the boxes and watch it add your two numbers, block by block.',
    description: 'The adder of the 22-bit computer I built from logic gates. Flip the boxes and watch it add your two numbers, block by block.',
  },
  {
    id: 'memory',
    engine: true,
    shown: true,
    name: 'Drawing board',
    line: 'My computer has 704 bits of memory and a face fits in there. Draw yours.',
    description: 'My 22-bit computer has 704 bits of memory and a face fits in there. Draw yours and send it to somebody as a link.',
  },
  {
    id: 'code',
    engine: true,
    name: 'The code of a scene',
    line: 'Drag a number and watch the dots move.',
    description: 'Every scene on my home page is one small function. Read it, drag its numbers and watch the dots move.',
  },
];

export const labPath = ({ id }) => `/coding-lab/${id}`;
export const labTitle = ({ name }) => `${name}, Coding Lab`;
