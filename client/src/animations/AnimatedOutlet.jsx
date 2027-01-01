import { Fragment, useEffect, useEffectEvent, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import Footer from '../components/Footer/Footer';
import { arrive, leave } from './passage';

// Longer than leaving takes. A hidden tab plays no animation at all.
const LONGEST_MS = 1500;

/** Keeps the old page and its footer on screen until the galaxy stands before them. */
const AnimatedOutlet = () => {
  const { pathname } = useLocation();
  const outlet = useOutlet();
  const [shown, setShown] = useState({ pathname, outlet });
  const leaving = shown.pathname !== pathname;
  const swap = useEffectEvent(() => setShown({ pathname, outlet }));

  useEffect(() => {
    if (!leaving) return undefined;
    let here = true;
    const go = () => here && swap();
    const timer = setTimeout(go, LONGEST_MS);
    leave().then(go, () => {});
    return () => {
      here = false;
      clearTimeout(timer);
    };
  }, [leaving]);

  // Runs after the effects of the page itself, so it has started by then.
  useEffect(() => {
    if (!leaving) arrive(shown.pathname === '/');
  }, [leaving, shown.pathname]);

  return (
    <>
      <div className='w-full flex-none pointer-none'>
        <Fragment key={shown.pathname}>{leaving ? shown.outlet : outlet}</Fragment>
      </div>
      <Footer pathname={shown.pathname} />
    </>
  );
};

export default AnimatedOutlet;
