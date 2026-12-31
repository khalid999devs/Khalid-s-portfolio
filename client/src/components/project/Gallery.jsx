import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { reqFileWrapper } from '../../axios/requests';
import { pictureProps } from '../../utils/pictures';
import Picture from '../Squares/Picture';
import Viewer from './Viewer';
import { FIRST, spansOf } from './mosaic';

/**
 * Every picture of a project, right after the introduction. One large and two
 * small ones fill a screen, and the next three stand the other way round. A
 * press opens a picture over the whole screen.
 */
const Gallery = ({ slides: listed, title }) => {
  // A picture whose file is missing leaves no hole.
  const [missing, setMissing] = useState([]);
  const slides = listed.filter(({ url }) => !missing.includes(url));
  const drop = (url) => setMissing((urls) => (urls.includes(url) ? urls : [...urls, url]));
  const list = useRef(null);
  // One that failed before the page was awake said so to nobody.
  useEffect(() => {
    const failed = [...(list.current?.querySelectorAll('img') || [])].filter((img) => img.complete && img.currentSrc && !img.naturalWidth);
    if (failed.length) setMissing(failed.map((img) => img.dataset.url));
  }, []);

  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  // The button is gone then, so the focus goes to the first picture it brought.
  useEffect(() => {
    if (!all) return;
    const first = matchMedia('(min-width: 768px)').matches ? FIRST.wide : FIRST.phone;
    list.current?.children[first]?.querySelector('a').focus({ preventScroll: true });
  }, [all]);
  const spans = spansOf(slides.length);
  const more = (first) => slides.length > first;

  if (!slides.length) return null;
  // The older projects have wider pictures, and all of one project are alike.
  const [{ width, height }] = slides;
  const shape = width && height ? Math.min(1.8, Math.max(1.2, width / height)) : undefined;
  return (
    <section aria-label={`Pictures of ${title}`} className='story-frame pointer-all'>
      <ul ref={list} className='gallery' style={{ '--shape': shape }}>
        {slides.map((slide, i) => (
          <li
            key={slide.id ?? i}
            data-span={spans[i]}
            className={all ? '' : `${i >= FIRST.phone ? 'max-md:hidden' : ''} ${i >= FIRST.wide ? 'md:hidden' : ''}`}
          >
            <a
              href={reqFileWrapper(slide.url)}
              aria-label={`Open picture ${i + 1} of ${slides.length}`}
              aria-haspopup='dialog'
              className='group block h-full w-full cursor-zoom-in overflow-clip'
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                // Its own list: one whose file fails later must not leave the open viewer.
                setOpen({ at: i, opener: event.currentTarget, slides });
              }}
            >
              <Picture
                {...pictureProps(slide.url, spans[i] === 'large' ? '(min-width: 768px) 60vw, 92vw' : '(min-width: 768px) 46vw, 92vw', slide.width)}
                alt={`${title}, picture ${i + 1}`}
                data-url={slide.url}
                onError={() => drop(slide.url)}
                className='h-full w-full'
              />
            </a>
          </li>
        ))}
      </ul>
      {!all && more(FIRST.phone) && (
        <button
          type='button'
          onClick={() => setAll(true)}
          className={`type-body mt-8 story-button ${more(FIRST.wide) ? '' : 'md:hidden'}`}
        >
          Show all {slides.length} pictures
        </button>
      )}
      {open && <Viewer title={title} {...open} onClosed={() => setOpen(null)} />}
    </section>
  );
};

Gallery.propTypes = {
  slides: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string,
      url: PropTypes.string,
      width: PropTypes.number,
      height: PropTypes.number,
    })
  ).isRequired,
  title: PropTypes.string,
};

export default Gallery;
