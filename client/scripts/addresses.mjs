// The rewrite rules only the build can write: one address per page, whichever
// way it is spelled, and a 404 for a project that does not exist.

const escaped = (char) => char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A server may compare the address as it came or decoded.
const spelled = (text) =>
  [...text]
    .map((char) =>
      /[\w~./-]/.test(char)
        ? escaped(char)
        : `(?:${escaped(char)}|(?i:${[...new TextEncoder().encode(char)]
            .map((byte) => `%${byte.toString(16).padStart(2, '0')}`)
            .join('')}))`
    )
    .join('');

/** Matches the whole numbers above `n`. */
export const above = (n) => {
  const digits = String(n);
  const longer = `[1-9]\\d{${digits.length},}`;
  const same = [...digits].flatMap((digit, i) => {
    if (digit === '9') return [];
    const rest = digits.length - i - 1;
    return `${digits.slice(0, i)}[${Number(digit) + 1}-9]${rest ? `\\d{${rest}}` : ''}`;
  });
  return `(?:${[longer, ...same].join('|')})`;
};

const redirect = (path, pattern, origin) =>
  [
    `  RewriteCond %{REQUEST_URI} !^${spelled(path)}$`,
    `  RewriteRule ^${pattern}/?$ ${origin}${path.replace(/[$%\\]/g, '\\$&')} [NC,R=301,L]`,
  ].join('\n');

/**
 * `projects`: `{ id, value }`. `routes`: the paths of the other pages, but not
 * '/'. `before`: the rules of the last release. A deleted project was once the
 * newest, and its address must not look like one that is still to come. `posts`:
 * whether the site has a blog.
 */
export const rewriteRules = ({ routes, projects, origin, posts = false, before = '' }) => {
  const known = Number(/# newest project (\d+)/.exec(before)?.[1]) || 0;
  const newest = Math.max(known, ...projects.map(({ id }) => id));
  return [
    ...routes.map((path) => redirect(path, spelled(path.slice(1)), origin)),
    // The number is what counts, so an old name in front of it still arrives.
    // The name on its own is enough too.
    ...projects.map(({ id, value }) =>
      redirect(
        `/singleProject/${value}@${id}`,
        `singleProject/(?:(?:.*(?:@|%40))?${id}|${spelled(value)}(?:@|%40)?)`,
        origin
      )
    ),
    '',
    `  # newest project ${newest}`,
    '  # Added in the admin panel after this build. The app shows it.',
    `  RewriteRule ^singleProject/[^/]+(?:@|%40)${above(newest)}$ /index.html [L]`,
    ...(posts
      ? [
          '',
          '  # A post has no number to tell a new one from a wrong address, so the app',
          '  # asks the API. It also leads from an old name to the new one.',
          '  RewriteRule ^blog/([^/]+)/$ ' + `${origin}/blog/$1 [NC,R=301,L]`,
          '  RewriteCond %{DOCUMENT_ROOT}/pages/blog/$1.html !-f',
          '  RewriteRule ^blog/([^/.]+)$ /index.html [L]',
        ]
      : []),
  ].join('\n');
};
