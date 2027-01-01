import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createStage } from './engine/stage';
import { StageContext } from './stageContext';
import { drawStill } from './engine/still';
import { useLevel } from '../hooks/useLevel';
import { CALM } from '../animations/level';
import { formed, holdUntil, isCovered, onCovered } from '../animations/passage';
import Opening from './Opening';
import Unseen from './Unseen';
import Jump from './Jump';
import Pairs from './Pairs';
import Agents from './Agents';
import Computer from './Computer';
import Memory from './Memory';
import Products from './Products';
import OpenSource from './OpenSource';
import Worked from './Worked';
import Ending from './Ending';
import Code from './Code';

// Drawn once, whatever the engine tells and the code view does.
const Sections = memo(function Sections({ onCode }) {
  return (
    <>
      <Opening />
      <Unseen onCode={onCode} />
      <Jump />
      <Pairs />
      <Products />
      <Worked />
      <Agents />
      <Computer />
      <Memory />
      <OpenSource />
      <Ending />
    </>
  );
});
Sections.propTypes = { onCode: PropTypes.func.isRequired };

/** The part of the page that is being read, and where it stands on the screen. */
const partInView = (story) => {
  const parts = [...story.querySelectorAll('section, article, .story-step')];
  const middle = innerHeight / 2;
  const part = parts.findLast((one) => {
    const { top, bottom } = one.getBoundingClientRect();
    return top <= middle && bottom > middle;
  });
  return part && { part, top: part.getBoundingClientRect().top };
};

/**
 * The home page. One canvas stays on screen while ordinary sections scroll over
 * it; the dots follow the page and never steer it.
 */
const Story = () => {
  const canvasRef = useRef(null);
  const [stage, setStage] = useState(null);
  const [state, setState] = useState(null);
  const [code, setCode] = useState(false);
  const [failed, setFailed] = useState(false);
  const calm = useLevel() === CALM;
  const flat = failed || calm;
  const story = useRef(null);
  const reading = useRef(null);

  // Without the scenes the page is shorter. Who is in the middle of it stays there.
  useLayoutEffect(() => {
    if (!reading.current) return undefined;
    const { part, top } = reading.current;
    reading.current = null;
    scrollBy({ top: part.getBoundingClientRect().top - top, behavior: 'instant' });
    const request = requestAnimationFrame(() => {
      document.documentElement.style.overflowAnchor = '';
    });
    return () => {
      cancelAnimationFrame(request);
      document.documentElement.style.overflowAnchor = '';
    };
  }, [flat]);

  useEffect(() => {
    if (flat) return drawStill(canvasRef.current);
    let running = null;
    const fail = (error) => {
      if (error) console.error(error);
      reading.current = partInView(story.current);
      if (reading.current) document.documentElement.style.overflowAnchor = 'none';
      setFailed(true);
    };
    const drawn = new Promise((onFirst) => {
      running = createStage(canvasRef.current, {
        onState: setState,
        onFirst,
        onFail: fail,
        after: formed,
        since: isCovered() ? performance.now() / 1000 : 0,
      });
    });
    if (running) {
      setStage(running);
      holdUntil(drawn);
      running.load().catch((error) => console.error(error));
    } else fail();
    const forget = onCovered((covered) => running?.rest(covered));
    return () => {
      forget();
      setStage(null);
      running?.destroy();
    };
  }, [flat]);

  const ready = Boolean(stage && state?.dots);
  const showCode = useCallback(() => setCode(ready), [ready]);
  // An engine that was given up has no code to close, so nothing may wait for that.
  const reads = code && ready;

  return (
    <StageContext.Provider value={stage}>
      <div ref={story} className='story relative w-full overflow-x-clip' data-flat={flat || undefined}>
        <div className={`story-canvas sticky top-0 h-lvh w-full overflow-hidden pointer-none ${reads ? 'is-alone' : ''}`} aria-hidden='true'>
          {/* A canvas that was drawn on by the engine can't be used for anything else. */}
          <canvas key={flat} ref={canvasRef} className='block h-full w-full pointer-none' />
        </div>
        <div className='story-night' aria-hidden='true' />
        <div inert={reads} className='relative -mt-[100lvh] max-lg:isolate'>
          <Sections onCode={showCode} />
        </div>
        <Code engine={state} open={reads} setOpen={setCode} />
      </div>
    </StageContext.Provider>
  );
};

export default Story;
