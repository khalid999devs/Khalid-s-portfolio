import { copies } from 'virtual:pictures';
import { reqFileWrapper } from '../axios/requests';
import { pictureName } from './pictureName';

// Width of the copies and the names of the pictures that have one that wide.
const known = Object.entries(copies).map(([width, names]) => [width, new Set(names)]);

/**
 * What an <img> needs to load an upload in the size it is shown. A picture the
 * build did not know has only its original. With `width` the original takes
 * part too, for screens that can show it.
 */
export const pictureProps = (path, sizes, width) => {
  if (!path) return { src: undefined };
  const src = reqFileWrapper(path);
  const name = pictureName(path);
  const set = known.filter(([, names]) => names.has(name)).map(([wide]) => `/media/${name}.${wide}.webp ${wide}w`);
  if (!set.length) return { src };
  if (width > parseInt(set[set.length - 1].split(' ')[1])) set.push(`${encodeURI(src)} ${width}w`);
  return { src, srcSet: set.join(', '), sizes };
};
