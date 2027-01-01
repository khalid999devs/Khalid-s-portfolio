import { useEffect, useEffectEvent, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { levelNow, LIGHT } from '../../animations/level';
import { createRetry } from '../../utils/again';
import { gather, inTurn, ROOM } from './dust';
import Forming from './Forming';

// Without a new picture for this long, the old one goes.
const PATIENCE_MS = 500;
const FADE_MS = 280;
// How far ahead a picture is loaded, and how far ahead it is made ready.
const LOADS = '300% 0px';
const PREPARES = '60% 0px';
// Looked at for this long without a picture, and the waiting squares are there.
const LATE_MS = 500;

const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Gathering costs a slow device its frames, so there the picture fades in.
const gathers = () => !isStill() && levelNow() > LIGHT;
const marked = (id, now) => (layers) => layers.map((layer) => (layer.id === id ? { ...layer, ...now } : layer));
const showing = (id) => marked(id, { came: true, there: true });

/** One image. It says when it can be painted, and stays unseen until it is `there`. */
const Layer = ({ picture, there, fades, onReady, onFailed, ...rest }) => {
  const { src, srcSet, sizes, wide } = picture;
  const image = useRef(null);
  const ready = useEffectEvent(onReady);
  const failed = useEffectEvent(onFailed);

  useEffect(() => {
    const element = image.current;
    let gone = false;
    const retry = createRetry(() => {
      element.src = element.getAttribute('src');
    }, () => failed());
    const tell = async () => {
      if (!element.naturalWidth) return;
      retry.stop();
      await element.decode().catch(() => {});
      if (!gone) ready(element);
    };
    element.addEventListener('load', tell);
    element.addEventListener('error', retry.failed);
    if (element.complete) tell();
    // It failed before the page was awake.
    if (element.complete && element.currentSrc && !element.naturalWidth) retry.failed();
    return () => {
      gone = true;
      retry.stop();
      element.removeEventListener('load', tell);
      element.removeEventListener('error', retry.failed);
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
      style={{ transition: fades ? `opacity ${FADE_MS}ms` : undefined }}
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
  onReady: PropTypes.func.isRequired,
  onFailed: PropTypes.func.isRequired,
};

/**
 * A picture that gathers out of small squares when it is first seen, and is a
 * plain image from then on. Further down the page it is almost whole when it
 * comes into view, and only the last squares are still on their way. When `src`
 * changes, the next one fades in over it. Until there is something to show, squares
 * drift in its shape. `onError` is called when it did not come after a few tries.
 * The frame's size comes from `className`.
 */
const Picture = ({ src, srcSet, sizes, wide, alt, eager = false, className = '', style, onError, ...rest }) => {
  const frame = useRef(null);
  const canvas = useRef(null);
  const first = useRef(null);
  const next = { src, srcSet, sizes, wide };
  const [layers, setLayers] = useState([{ id: 0, picture: next, there: false }]);
  const [soon, setSoon] = useState(eager);
  const isEager = useEffectEvent(() => eager);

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
    let seen = 0; // since when
    let leave = null;
    let cloud = null;
    const begin = () => {
      if (!image || !near) return;
      if (seen) cloud?.go();
      if (leave) return;
      const { clientWidth: width, clientHeight: height } = frame.current;
      // One that the page opens with is looked at already, so it gathers from nothing.
      const early = seen && isEager() ? 'nothing' : 'almost';
      const out = seen && performance.now() - seen > LATE_MS ? 'swarm' : early;
      const onDone = () => setLayers(showing(0));
      leave = inTurn(() => {
        try {
          cloud = gather(canvas.current, image, { width, height, out, onDone });
          if (seen) cloud.go();
        } catch {
          // A phone can run out of canvases. Then the picture is simply there.
          onDone();
        }
      });
    };
    const watch = (rootMargin, tell) => {
      const view = new IntersectionObserver((entries) => tell(entries[entries.length - 1].isIntersecting), { rootMargin });
      view.observe(frame.current);
      return view;
    };
    // The narrow one first: they answer in this order, and `begin` asks for `seen`.
    const views = [
      watch('0px', (is) => {
        seen = is && performance.now();
        begin();
      }),
      watch(PREPARES, (is) => {
        near = is;
        begin();
      }),
      watch(LOADS, (is) => is && setSoon(true)),
    ];
    const stop = () => {
      leave?.();
      cloud?.stop();
    };
    first.current = {
      offer(loaded) {
        image = loaded;
        begin();
      },
      stop,
    };
    return () => {
      views.forEach((view) => view.disconnect());
      stop();
    };
  }, []);

  const onReady = (id, image) => {
    if (id === 0 && gathers()) {
      setLayers(marked(0, { came: true }));
      first.current.offer(image);
      return;
    }
    first.current.stop();
    setLayers(showing(id));
  };

  const isThere = layers.some(({ there }) => there);

  return (
    <div ref={frame} className={`relative ${className}`} style={style}>
      <Forming on={Boolean(src) && soon && !layers.some(({ came }) => came)} />
      {layers.map(({ id, picture, there }) => (
        <Layer
          key={id}
          {...rest}
          picture={picture}
          there={there}
          fades={id > 0 || !gathers()}
          alt={id === top.id ? alt : ''}
          loading={soon ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          onReady={(image) => onReady(id, image)}
          onFailed={() => onError?.()}
        />
      ))}
      {/* A dark picture would run into the page without an edge. */}
      <span
        aria-hidden='true'
        className={`pointer-none absolute inset-0 ring-1 ring-white/20 transition-[opacity,box-shadow] duration-500 ring-inset group-hover:ring-3 group-hover:ring-white/60 group-hover:duration-200 ${isThere ? '' : 'opacity-0'}`}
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
  className: PropTypes.string,
  style: PropTypes.object,
  onError: PropTypes.func,
};

export default Picture;
