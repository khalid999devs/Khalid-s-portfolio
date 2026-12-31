// The sitemap, from the pages scripts/prerender.mjs has just written.

const escapeXml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** `pages`: `{ url, changed, images }`. No priority or frequency, search engines ignore both. */
export const sitemap = (pages) => {
  const entries = pages.map(({ url, changed, images }) =>
    [
      '  <url>',
      `    <loc>${escapeXml(url)}</loc>`,
      `    <lastmod>${changed}</lastmod>`,
      ...images.map((image) => `    <image:image><image:loc>${escapeXml(image)}</image:loc></image:image>`),
      '  </url>',
    ].join('\n')
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
};
