import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { drawOn } from './sharePictures';

// Somebody is typing.
const PATIENCE_MS = 250;

const pictureAt = async (url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
};

/** The picture a chat shows for a page, drawn while the owner types. Nobody has to make or upload one. */
const ShareCard = ({ kind, title, line = '', cover = '' }) => {
  const box = useRef(null);

  useEffect(() => {
    let over = false;
    const timer = setTimeout(async () => {
      const picture = cover ? await pictureAt(cover).catch(() => null) : null;
      const drawn = document.createElement('canvas');
      await drawOn(drawn, { kind, title, line }, picture).catch(() => {});
      if (over) return;
      // As many dots as it has here: the browser makes small text rough when it shrinks a canvas itself.
      const width = Math.min(drawn.width, Math.round(box.current.clientWidth * window.devicePixelRatio)) || drawn.width;
      const height = Math.round((width * drawn.height) / drawn.width);
      const context = Object.assign(box.current, { width, height }).getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(drawn, 0, 0, width, height);
    }, PATIENCE_MS);
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [kind, title, line, cover]);

  return (
    <canvas ref={box} width={1200} height={630} role='img' aria-label={`The picture for ${title || 'this page'}`} className='block aspect-1200/630 w-full bg-[#0b0b0c]' />
  );
};

ShareCard.propTypes = {
  kind: PropTypes.oneOf(['post', 'project', 'lab']).isRequired,
  title: PropTypes.string.isRequired,
  line: PropTypes.string,
  cover: PropTypes.string,
};

export default ShareCard;
