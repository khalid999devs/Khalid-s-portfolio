// What the home page says about the work. Every line has a public source.

// Decided on the build flag itself, so the address never enters the Upwork files.
const UPWORK = import.meta.env?.VITE_IS_UPWORK === 'true';

export const PRODUCTS = [
  {
    id: 19,
    name: 'TieProof',
    file: 'tieproof',
    line: 'It finds the number in your report that doesn’t match',
    detail: 'I wrote the engine that compares the numbers. We tested it on data we generated. It was sure about 5,251 pairs and all of them were right.',
    tools: 'Next.js, Python, PostgreSQL, Gemini',
    how: 'How we built',
    open: 'Open TieProof',
    href: 'https://www.tieproof.app',
    alt: 'TieProof on a laptop, the start page and a check with 18 conflicts',
  },
  {
    id: 21,
    name: 'FocusBond',
    file: 'focusbond',
    line: 'A virtual room where friends focus together',
    detail: 'My friends and I sat down to work and ended up scrolling, so I started a room for us. Leave to scroll and your lamp turns red. I worked on every part of it, from the 3D characters to the backend.',
    tools: 'React, Cloudflare Workers, WebSockets, Three.js',
    how: 'How I built',
    open: 'Open FocusBond',
    href: 'https://focusbond.online',
    alt: 'FocusBond, five 3D characters above a room seen from above, with the timer at 17:42',
  },
  {
    id: 17,
    name: 'Piccove',
    file: 'piccove',
    line: 'A camera app that never goes online',
    detail: 'I made this one alone. After a tap the camera took 335\u00a0ms to start on my test phone, so I kept digging until it took under 50.',
    tools: 'Flutter, Kotlin, Swift, SQLite',
    how: 'How I built',
    open: 'Get it on Google Play',
    // Where there is little room for two buttons.
    brief: 'Google Play',
    // The store page shows my address.
    href: UPWORK ? undefined : 'https://play.google.com/store/apps/details?id=app.piccove',
    alt: 'Piccove on a phone with photo folders for lectures, receipts and whiteboards',
  },
];

export const MORE = [
  { id: 14, name: 'Liftoff', line: 'Live Activities, widgets and Apple Health sync for a gym app rated 4.8 in the App Store', year: '2025 to 2026' },
  { id: 15, name: 'Jump AI', line: 'The core of the engine that sees you jump, in a Liftoff app rated 4.7', year: '2025 to 2026' },
  { id: 16, name: 'ScamOffer', line: 'A free check for fake job offers', year: '2026' },
  { id: 18, name: 'SourceRipple', line: 'It tells a team which of their services an API change will hit', year: '2026' },
  { id: 12, name: 'SnackRoute', line: 'A robot that brings you snacks, built with my team', year: '2026' },
  { id: 5, name: 'Golden Dot Properties', line: 'A real estate website the staff can run on their own', year: '2024' },
];

export const OPEN_SOURCE = [
  {
    name: 'react-native-pose-detection',
    href: 'https://github.com/khalid999devs/react-native-pose-detection',
    text: 'I wrote this one. It finds your body in the camera picture, live, on iOS and Android. More than 6,000 npm downloads since August 2026.',
  },
  {
    name: 'AI Connect',
    href: 'https://github.com/tensorpass/aiconnect/pull/1876',
    text: 'When you typed a slash in the chat, it opened the page search. I found out why and they merged my fix.',
  },
  {
    name: 'ReacherX',
    href: 'https://github.com/VecterAI/reacher-x/pull/292',
    text: 'They’ve merged 19 of my changes. For one of them I stopped an export of 100,100 test people halfway, just to see if it would lose anybody. Nobody was missing.',
  },
];

export const WORK = [
  { name: 'Liftoff', role: 'Full-stack software engineer on contract, React Native and Swift', time: 'July 2025 to June 2026' },
  { name: 'DevGenit', role: 'Full-stack engineer and COO, leading a team of five', time: 'October 2023 to January 2026' },
  { name: 'KUET', role: 'BSc in Computer Science and Engineering', time: 'Expected 2027' },
];
