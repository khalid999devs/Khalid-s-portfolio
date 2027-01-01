import { pictureProps } from './pictures';

/** What an <img> needs for a thing in the coding lab: its own picture, the drawing of that part of the site, or the sky. */
export const labPicture = ({ builtin, picture, pictureSize }, sizes) => {
  if (picture) return pictureProps(picture, sizes, pictureSize?.width);
  return { src: builtin ? `/lab/${builtin}.webp` : '/stills/sky.webp' };
};
