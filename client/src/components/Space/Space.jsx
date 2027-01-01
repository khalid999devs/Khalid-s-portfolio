import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import { CALM } from '../../animations/level';
import { formed, isCovered, onCovered } from '../../animations/passage';
import { useLevel } from '../../hooks/useLevel';
import { brighter } from '../../immersive/bright';
import { StageContext } from '../../immersive/stageContext';

// These two bring their own.
const OWN = ['/', '/contact'];
const SKY = 0; // KIND.sky, without the shaders in the first file
const clamp = (x) => Math.min(1, Math.max(0, x));

// The galaxy stands behind the title and steps back while somebody reads.
const fit = (_, view) => {
  const gone = clamp(scrollY / (view.height * 0.9));
  const left = document.documentElement.scrollHeight - scrollY - view.height;
  const wide = view.width > 1100;
  return [
    view.width * (wide ? 0.78 + 0.06 * gone : 0.92),
    view.height * (wide ? 0.4 : 0.165) - view.height * 0.3 * gone,
    Math.max(view.width, view.height * 0.8) * (0.5 + 0.12 * gone),
    Math.max((1 - gone) ** 2 * (wide ? 0.55 : 0.4), 0.22 * clamp(1 - left / (view.height * 0.8))) * brighter(view),
  ];
};

/** The stars of the home page behind every other page. One canvas stays while the pages change. */
const Space = ({ children }) => {
  const next = OWN.includes(useLocation().pathname.replace(/(?<=.)\/+$/, ''));
  const [own, setOwn] = useState(next);
  // The stars stay with the old page until nothing of it can be seen.
  const covered = useSyncExternalStore(onCovered, isCovered, () => false);
  if (own !== next && (covered || matchMedia('(prefers-reduced-motion: reduce)').matches)) setOwn(next);
  const box = useRef(null);
  const canvas = useRef(null);
  const [stage, setStage] = useState(null);
  const calm = useLevel() === CALM;

  useEffect(() => {
    if (own || calm) return undefined;
    let running = null;
    let gone = false;
    let forget = () => {};
    const begin = async () => {
      const { createStage } = await import('../../immersive/engine/stage');
      if (gone) return;
      running = createStage(canvas.current, { opens: false, kinds: [SKY], after: formed, onFail: (error) => error && console.error(error) });
      if (!running) return;
      running.add({ order: 0, kind: SKY, fit, section: box.current, anchor: box.current });
      forget = onCovered((covered) => running.rest(covered));
      setStage(running);
    };
    // The page comes first, unless the galaxy hides it anyway.
    const wait = window.requestIdleCallback ?? ((run) => setTimeout(run, 200));
    const forgo = window.cancelIdleCallback ?? clearTimeout;
    const idle = isCovered() ? begin() && 0 : wait(begin, { timeout: 1500 });
    return () => {
      gone = true;
      if (idle) forgo(idle);
      forget();
      setStage(null);
      running?.destroy();
    };
  }, [own, calm]);

  return (
    <StageContext.Provider value={stage}>
      {!own && calm && (
        <img src='/stills/sky.webp' alt='' decoding='async' className='space absolute inset-x-0 top-0 -z-1 h-[40lvh] w-full object-cover object-[41%_0] pointer-none md:h-lvh md:object-right' />
      )}
      {!own && !calm && (
        <div ref={box} aria-hidden='true' className='space fixed inset-x-0 top-0 -z-1 h-lvh pointer-none'>
          <canvas ref={canvas} className={`block h-full w-full transition-opacity duration-1000 ${stage ? '' : 'opacity-0'}`} />
        </div>
      )}
      {children}
    </StageContext.Provider>
  );
};

Space.propTypes = { children: PropTypes.node };

export default Space;
