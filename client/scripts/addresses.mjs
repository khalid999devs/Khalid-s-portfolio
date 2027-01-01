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
 * whether the site has a blog. `moved`: `{ from, to }`, the paths posts and things
 * of the lab had before.
 */
export const rewriteRules = ({ routes, projects, origin, posts = false, moved = [], before = '' }) => {
  const known = Number(/# newest project (\d+)/.exec(before)?.[1]) || 0;
  const newest = Math.max(known, ...projects.map(({ id }) => id));
  return [
    '  # What the API wrote since this build comes first, see server/utils/pages/live.js.',
    '  # Before the redirects: a post may have gone back to a name it had before.',
    '  RewriteCond %{DOCUMENT_ROOT}/live/gone/$1 -f',
    '  RewriteRule ^((?:singleProject|blog|coding-lab)/[^/]+)$ /pages/gone [L]',
    '  RewriteCond %{DOCUMENT_ROOT}/live/pages/$1.html -f',
    '  RewriteRule ^((?:singleProject|blog|coding-lab)/[^/]+)$ /live/pages/$1.html [L]',
    '',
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
    ...moved.map(({ from, to }) => redirect(to, spelled(from.slice(1)), origin)),
    `  RewriteRule ^(singleProject/[^/]+)/$ ${origin}/$1 [NC,R=301,L]`,
    ...[...(posts ? ['blog'] : []), 'coding-lab'].map((part) => `  RewriteRule ^${part}/([^/]+)/$ ${origin}/${part}/$1 [NC,R=301,L]`),
    '',
    `  # newest project ${newest}`,
    '  # Added in the admin panel after this build. Without the API to write its page, the app shows it.',
    '  RewriteCond %{DOCUMENT_ROOT}/live/state.json !-f',
    `  RewriteRule ^singleProject/[^/]+(?:@|%40)${above(newest)}$ /index.html [L]`,
    '',
    '  # A post and a thing of the lab have no number to tell a new one from a wrong',
    '  # address, so the app asks the API. Also for a name in capitals, which the app',
    '  # writes small.',
    ...[...(posts ? ['blog'] : []), 'coding-lab'].flatMap((part) => [
      '  RewriteCond $1 [A-Z] [OR]',
      '  RewriteCond %{DOCUMENT_ROOT}/live/state.json !-f',
      `  RewriteCond %{DOCUMENT_ROOT}/pages/${part}/$1.html !-f`,
      `  RewriteRule ^${part}/([^/.]+)$ /index.html [L]`,
    ]),
  ].join('\n');
};
