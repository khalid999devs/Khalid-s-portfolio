// Public routes in one place: main.jsx renders them, MetaCard takes their titles
// from here and scripts/prerender.mjs writes their static pages and the sitemap.
//
// No imports on purpose -- those scripts are plain Node and load this file
// directly, so anything pulled in here would have to run there too.

const SITE_NAME = 'Khalid Ahammed';

// index.html repeats this one, tests/search.test.mjs compares the two.
export const DEFAULT_DESCRIPTION =
  'Khalid Ahammed is a full-stack engineer who builds iOS and Android apps, web products and the AI inside them. React Native and Swift. Open to remote work.';
export const UPWORK_DESCRIPTION =
  'Mobile apps, web products and the AI inside them. React Native, Swift and pose detection. Available for projects.';

export const withSiteName = (title) =>
  title ? `${title} | ${SITE_NAME}` : SITE_NAME;

// What the address bar shows for a project, so links, the canonical tag and
// the sitemap agree. The value keeps its title's dots and apostrophes.
export const projectPath = ({ value, id }) =>
  `/singleProject/${encodeURI(value)}@${id}`;

// Says which project an address means. One that lost its number, or that someone
// typed by hand, still finds the project by its name.
export const projectAt = (address, projects) => {
  const id = address.split('@').pop();
  if (/^\d+$/.test(id)) return { id };
  const name = address.split('@')[0].toLowerCase();
  return { moved: projects.find(({ value }) => value?.toLowerCase() === name) };
};

export const postPath = ({ slug }) => `/blog/${encodeURIComponent(slug)}`;

export const projectTitle = ({ title, subtitle }) =>
  [title, subtitle].filter(Boolean).join(', ');

// Search results cut a description at about this length.
export const summarise = (text, limit = 155) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= limit) return clean;
  return `${clean.slice(0, limit).replace(/[\s,.]+\S*$|[\uD800-\uDBFF]$/, '')}…`;
};

// The blog is not part of the Upwork copy: no route, no link, no file.
// Plain Node has no import.meta.env and always means the main site.
const blogRoutes =
  import.meta.env?.VITE_IS_UPWORK === 'true'
    ? []
    : [
        {
          id: 'blog',
          path: '/blog',
          title: 'Blog | Khalid Ahammed, Software Engineer',
          description:
            'Khalid Ahammed writes about what broke and what surprised him while building apps. Short posts on mobile, web, system design and AI.',
          sitemap: true,
        },
        {
          // Every post gets its own entry, like the projects.
          id: 'post',
          path: '/blog/:slug',
          sitemap: false,
        },
      ];

// The contact page has my address, so the Upwork copy has none of it either.
const contactRoutes =
  import.meta.env?.VITE_IS_UPWORK === 'true'
    ? []
    : [
        {
          id: 'contact',
          path: '/contact',
          title: 'Contact Khalid Ahammed | Hire me or start a project',
          description:
            'Write to Khalid Ahammed about a remote role or a project. He builds mobile apps, web products and the AI inside them. Or just say hi.',
          sitemap: true,
        },
      ];

// `sitemap: false` is a deliberate exclusion. Every route states its intent,
// so a page is never left out of search by forgetting a second file.
export const publicRoutes = [
  {
    id: 'home',
    path: '/',
    title: 'Khalid Ahammed | Software Engineer, React Native and Applied AI',
    description: DEFAULT_DESCRIPTION,
    upwork: {
      title: 'Khalid Ahammed, React Native and Applied AI',
      description: UPWORK_DESCRIPTION,
    },
    sitemap: true,
  },
  {
    id: 'projects',
    path: '/projects',
    title: 'Projects | Mobile Apps, Web and AI by Khalid Ahammed',
    description:
      'iOS and Android apps, web products and AI tools I built. A camera app, virtual focus rooms, a number checker for reports and jump detection on the phone.',
    sitemap: true,
  },
  {
    id: 'about',
    path: '/about-me',
    title: 'About Khalid Ahammed | Software Engineer in Bangladesh',
    description:
      'Khalid Ahammed is a software engineer in Bangladesh who works remotely. A year at Liftoff in React Native and Swift. Co-founder of TieProof.',
    sitemap: true,
  },
  {
    // Every project gets its own entry; the pattern itself is no address.
    id: 'singleProject',
    path: '/singleProject/:value',
    sitemap: false,
  },
  ...blogRoutes,
  ...contactRoutes,
  {
    // The way to the playable parts of the home page.
    id: 'codingLab',
    path: '/coding-lab',
    title: 'Coding Lab, things to play with | Khalid Ahammed',
    description:
      'Small things to play with by Khalid Ahammed. A jump, ten agents, a 22 bit adder and a drawing board.',
    sitemap: true,
  },
  {
    // The address to share one of them with. It leads on to the home page, see Constants/lab.js.
    id: 'labThing',
    path: '/coding-lab/:id',
    sitemap: false,
  },
];
