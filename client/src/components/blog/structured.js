// What search engines read about the blog. The build writes it into the static
// pages, the app adds it for a post that is newer than the build.
// No aliases: the build loads this file in plain Node.
import { postPath } from '../../Constants/routes.js';
import { postDescription } from '../../utils/describe.js';

// The Upwork copy is not indexed and never names the main site, see useHeadTags.js.
const SITE = import.meta.env?.VITE_IS_UPWORK === 'true' ? '' : 'https://khalidahammed.com';
const NAME = 'Khalid Ahammed';
const BLOG = 'Blog';

export const FEED = '/api/posts/feed.xml';
export const FEED_TITLE = `${NAME}, ${BLOG}`;

const person = (site) => ({ '@type': 'Person', '@id': `${site}/#person`, name: NAME, url: `${site}/` });

const words = (body) => body.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;

/** `image` is the full address of the cover or of the picture every page shares. */
export const postingOf = (post, { site = SITE, image, changed = post.updatedAt || post.publishedAt } = {}) => {
  const url = site + postPath(post);
  const size = post.cover && post.coverSize;
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#post`,
    headline: post.title,
    description: postDescription(post),
    ...(image ? { image: size ? { '@type': 'ImageObject', url: image, ...size } : image } : {}),
    datePublished: post.publishedAt,
    dateModified: changed,
    author: person(site),
    publisher: person(site),
    mainEntityOfPage: url,
    url,
    inLanguage: 'en',
    isPartOf: { '@type': 'Blog', '@id': `${site}/blog#blog`, name: `${BLOG} of ${NAME}`, url: `${site}/blog` },
    ...(post.body ? { wordCount: words(post.body) } : {}),
    timeRequired: `PT${post.minutes}M`,
    ...(post.tags.length ? { keywords: post.tags.join(', ') } : {}),
  };
};

const LATEST = 20;

export const blogOf = (posts, { site = SITE, description } = {}) => ({
  '@type': 'Blog',
  '@id': `${site}/blog#blog`,
  name: `${BLOG} of ${NAME}`,
  description,
  url: `${site}/blog`,
  inLanguage: 'en',
  author: person(site),
  publisher: person(site),
  blogPost: posts.slice(0, LATEST).map((post) => ({
    '@type': 'BlogPosting',
    '@id': `${site}${postPath(post)}#post`,
    headline: post.title,
    url: site + postPath(post),
    datePublished: post.publishedAt,
    author: { '@id': `${site}/#person` },
  })),
});

/** `steps`: { name, path } after the home page. */
export const breadcrumbOf = (steps, site = SITE) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', path: '/' }, ...steps].map(({ name, path }, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: site + path,
  })),
});

export const BLOG_STEP = { name: BLOG, path: '/blog' };

/** The tags of a post that no other page has, as [attribute, name, content]. */
export const articleTags = (post) =>
  [
    ['property', 'article:published_time', post.publishedAt],
    ['property', 'article:modified_time', post.updatedAt],
    ['property', 'article:author', `${SITE}/`],
    ...post.tags.map((tag) => ['property', 'article:tag', tag]),
  ].filter(([, , content]) => content);

/** JSON inside a <script> must not be able to end it. */
export const scriptJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
export const graphJson = (graph) => scriptJson({ '@context': 'https://schema.org', '@graph': graph });
