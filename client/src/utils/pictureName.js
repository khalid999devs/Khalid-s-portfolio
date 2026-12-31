/**
 * The name of the small copies of an uploaded picture, made from its path. The
 * build names the files with it and the page finds them. 32 bits of FNV-1a.
 */
export const pictureName = (path) => {
  let hash = 0x811c9dc5;
  for (const letter of path) hash = Math.imul(hash ^ letter.codePointAt(0), 0x01000193);
  return (hash >>> 0).toString(36);
};
