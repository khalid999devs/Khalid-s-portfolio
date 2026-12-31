'use strict';

const feedBody = require('./feedBody');

const SITE = 'https://khalidahammed.com';
const FEED_TITLE = 'Khalid Ahammed, blog';
const FEED_WORDS = 'What I build, how it works and what I learned on the way.';

// Characters XML 1.0 cannot hold at all, not even escaped.
const FORBIDDEN = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

const escapeXml = (value) =>
  String(value ?? '')
    .replace(FORBIDDEN, '')
    .replace(/[&<>"']/g, (character) => ESCAPES[character]);

// The latest posts in full, until the file is this big. The others have their summary.
const MOST_CHARACTERS = 1_000_000;

const addressOf = (post) => `${SITE}/blog/${encodeURIComponent(post.slug)}`;

const DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>';

const postFeed = (posts) => {
  let room = MOST_CHARACTERS;
  const items = posts.map((post) => {
    const address = escapeXml(addressOf(post));
    const full = escapeXml(feedBody(post.body ?? ''));
    room -= full.length;
    return [
      '    <item>',
      `      <title>${escapeXml(post.title)}</title>`,
      `      <link>${address}</link>`,
      `      <guid isPermaLink="true">${address}</guid>`,
      `      <pubDate>${new Date(post.publishedAt).toUTCString()}</pubDate>`,
      `      <description>${escapeXml(post.summary)}</description>`,
      ...(full && room > 0 ? [`      <content:encoded>${full}</content:encoded>`] : []),
      ...post.tags.map((tag) => `      <category>${escapeXml(tag)}</category>`),
      '    </item>',
    ].join('\n');
  });
  const changed = Math.max(...posts.map((post) => new Date(post.updatedAt).getTime()));

  return [
    DECLARATION,
    '<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    '  <channel>',
    `    <title>${escapeXml(FEED_TITLE)}</title>`,
    `    <link>${SITE}/blog</link>`,
    `    <description>${escapeXml(FEED_WORDS)}</description>`,
    '    <language>en</language>',
    ...(posts.length ? [`    <lastBuildDate>${new Date(changed).toUTCString()}</lastBuildDate>`] : []),
    ...items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
};

const postSitemap = (posts) =>
  [
    DECLARATION,
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...posts.map((post) => {
      // A post planned ahead was last changed before anybody could read it.
      const changed = new Date(Math.max(new Date(post.updatedAt), new Date(post.publishedAt)));
      return `  <url><loc>${escapeXml(addressOf(post))}</loc><lastmod>${changed.toISOString()}</lastmod></url>`;
    }),
    '</urlset>',
    '',
  ].join('\n');

module.exports = { escapeXml, postFeed, postSitemap };
