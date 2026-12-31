import { useEffect, useEffectEvent, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { levelNow, LIGHT } from '../../animations/level';
import { gather, ROOM } from './dust';

// Without a new picture for this long, the old one goes.
const PATIENCE_MS = 500;
const FADE_MS = 280;

const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Gathering costs a slow device its frames, so there the picture fades in.
const gathers = () => !isStill() && levelNow() > LIGHT;
const showing = (id) => (layers) => layers.map((layer) => (layer.id === id ? { ...layer, there: true } : layer));

/** One image. It says when it can be painted, and stays unseen until it is `there`. */
const Layer = ({ picture, there, fades, zoom, onReady, ...rest }) => {
  const { src, srcSet, sizes, wide } = picture;
  const image = useRef(null);
  const ready = useEffectEvent(onReady);

  useEffect(() => {
    const element = image.current;
    let gone = false;
    const tell = async () => {
      if (!element.naturalWidth) return;
      await element.decode().catch(() => {});
      if (!gone) ready(element);
    };
    element.addEventListener('load', tell);
    if (element.complete) tell();
    return () => {
      gone = true;
      element.removeEventListener('load', tell);
    };
  }, []);

  const img = (
    <img
      ref={image}
      // Before `src`, or a browser starts with the original.
      sizes={sizes}
      srcSet={srcSet}
      src={src || undefined}
      decoding='async'
      draggable={false}
      className={`absolute inset-0 h-full w-full object-cover ${there ? '' : 'opacity-0'}`}
      style={{
        transition: fades ? `opacity ${FADE_MS}ms` : undefined,
        ...(zoom > 1 && { clipPath: `inset(${50 - 50 / zoom}%)`, scale: String(zoom) }),
      }}
      {...rest}
    />
  );
  return wide?.src ? (
    <picture>
      <source media='(min-width: 768px)' srcSet={wide.srcSet || wide.src} sizes={wide.sizes} />
      {img}
    </picture>
  ) : (
    img
  );
};
Layer.propTypes = {
  picture: PropTypes.object.isRequired,
  there: PropTypes.bool.isRequired,
  fades: PropTypes.bool.isRequired,
  zoom: PropTypes.number.isRequired,
  onReady: PropTypes.func.isRequired,
};

/**
 * A picture that gathers out of small squares when it is first seen, and is a
 * plain image from then on. When `src` changes, the next one fades in over it.
 * The frame's size comes from `className`.
 */
const Picture = ({ src, srcSet, sizes, wide, alt, eager = false, zoom = 1, className = '', style, ...rest }) => {
  const frame = useRef(null);
  const canvas = useRef(null);
  const first = useRef(null);
  const next = { src, srcSet, sizes, wide };
  const [layers, setLayers] = useState([{ id: 0, picture: next, there: false }]);

  const top = layers[layers.length - 1];
  if (top.picture.src !== src) {
    // Some below may still be fading in, so together they cover the frame.
    setLayers([...layers.filter(({ there }) => there).slice(-3), { id: top.id + 1, picture: next, there: false }]);
  }

  // The one below leaves when it is covered, or when the next one takes too long.
  useEffect(() => {
    if (layers.length < 2) return undefined;
    const timer = setTimeout(() => setLayers((now) => now.slice(-1)), top.there ? FADE_MS : PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [layers.length, top.id, top.there]);

  useEffect(() => {
    let image = null;
    let near = false;
    let stop = null;
    const begin = () => {
      if (!image || !near || stop) return;
      const { clientWidth: width, clientHeight: height } = frame.current;
      stop = gather(canvas.current, image, { width, height, zoom, onDone: () => setLayers(showing(0)) });
    };
    const view = new IntersectionObserver((entries) => {
      near = entries[entries.length - 1].isIntersecting;
      begin();
    }, { threshold: 0.12 });
    view.observe(frame.current);
    first.current = {
      offer(loaded) {
        image = loaded;
        begin();
      },
      stop: () => stop?.(),
    };
    return () => {
      view.disconnect();
      stop?.();
    };
  }, [zoom]);

  const onReady = (id, image) => {
    if (id === 0 && gathers()) {
      first.current.offer(image);
      return;
    }
    first.current.stop();
    setLayers(showing(id));
  };

  return (
    <div ref={frame} className={`relative ${className}`} style={style}>
      {layers.map(({ id, picture, there }) => (
        <Layer
          key={id}
          {...rest}
          picture={picture}
          there={there}
          fades={id > 0 || !gathers()}
          zoom={zoom}
          alt={id === top.id ? alt : ''}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          onReady={(image) => onReady(id, image)}
        />
      ))}
      {/* A dark picture would run into the page without an edge. */}
      <span
        aria-hidden='true'
        className={`pointer-none absolute inset-0 ring-1 ring-white/20 transition-opacity duration-500 ring-inset ${layers.some(({ there }) => there) ? '' : 'opacity-0'}`}
      />
      <canvas
        ref={canvas}
        aria-hidden='true'
        width='0'
        height='0'
        className='pointer-none absolute'
        style={{ inset: -ROOM, width: `calc(100% + ${2 * ROOM}px)`, height: `calc(100% + ${2 * ROOM}px)` }}
      />
    </div>
  );
};

Picture.propTypes = {
  src: PropTypes.string,
  srcSet: PropTypes.string,
  sizes: PropTypes.string,
  /** Used from 768 px on, as `pictureProps` gives it. */
  wide: PropTypes.shape({ src: PropTypes.string, srcSet: PropTypes.string, sizes: PropTypes.string }),
  alt: PropTypes.string.isRequired,
  eager: PropTypes.bool,
  /** Cuts the edges of the image off. */
  zoom: PropTypes.number,
  className: PropTypes.string,
  style: PropTypes.object,
};

export default Picture;
