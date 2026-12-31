// The part of a post the public pages use. The build embeds this and the app
// puts later answers in the same shape, so equal data compares as equal.
// No imports: the build and the tests load this file in plain Node.

const pick = (row, fields) =>
  Object.fromEntries(fields.filter((field) => row?.[field] != null).map((field) => [field, row[field]]));

const listOf = (value) => {
  if (Array.isArray(value)) return value;
  try {
    const list = JSON.parse(value);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

const CARD = ['id', 'slug', 'title', 'summary', 'cover', 'coverAlt', 'publishedAt', 'updatedAt'];

export const asPostCard = (row) => {
  const { width, height } = row?.coverSize || {};
  return {
    ...pick(row, CARD),
    ...(width > 0 && height > 0 ? { coverSize: { width, height } } : {}),
    tags: listOf(row?.tags).filter((tag) => typeof tag === 'string' && tag.trim()).map((tag) => tag.trim()),
    minutes: Math.max(1, Math.round(row?.readingMinutes) || 1),
  };
};

export const asPost = (row) => ({
  ...asPostCard(row),
  body: String(row?.body ?? ''),
  // Only when the owner wrote something else for search results.
  ...(row?.seoTitle ? { seoTitle: row.seoTitle } : {}),
  ...(row?.seoDescription ? { seoDescription: row.seoDescription } : {}),
});
