import { copies } from 'virtual:posts';
import { reqFileWrapper } from '../../axios/requests';
import { pictureName } from '../../utils/pictureName';

const known = Object.entries(copies).map(([width, names]) => [Number(width), new Set(names)]);

/**
 * What an <img> needs to load a picture of a post in the size it is shown. The
 * names of the small copies are apart from utils/pictures.js, so the home page
 * does not carry them. A picture that is newer than the build has its original.
 */
export const postPicture = ({ url, width }, sizes) => {
  if (!url) return { src: undefined };
  const src = reqFileWrapper(url);
  const name = pictureName(url);
  const set = known.filter(([, names]) => names.has(name)).map(([wide]) => `/media/${name}.${wide}.webp ${wide}w`);
  return set.length ? { src, srcSet: set.join(', '), sizes } : { src, width };
};

export const coverOf = (post, sizes) => postPicture({ url: post.cover, ...post.coverSize }, sizes);

/** The frame a picture has before it arrives. */
export const frameOf = (size) => ({ aspectRatio: size?.width && size?.height ? `${size.width} / ${size.height}` : '4 / 3' });
