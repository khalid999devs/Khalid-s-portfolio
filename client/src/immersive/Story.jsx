import { memo, useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createStage } from './engine/stage';
import { StageContext } from './stageContext';
import { drawStill } from './engine/still';
import { holdUntil, isCovered, onCovered } from '../animations/passage';
import Opening from './Opening';
import Unseen from './Unseen';
import Jump from './Jump';
import Pairs from './Pairs';
import Agents from './Agents';
import Computer from './Computer';
import Memory from './Memory';
import Products from './Products';
import Others from './Others';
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
      <Agents />
      <Computer />
      <Memory />
      <Others />
      <Ending />
    </>
  );
});
Sections.propTypes = { onCode: PropTypes.func.isRequired };

/**
 * The home page. One canvas stays on screen while ordinary sections scroll over
 * it; the dots follow the page and never steer it.
 */
const Story = () => {
  const canvasRef = useRef(null);
  const [stage, setStage] = useState(null);
  const [state, setState] = useState(null);
  const [code, setCode] = useState(false);
  const [flat, setFlat] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    let running = null;
    let stop = null;
    const failed = (error) => {
      if (error) console.error(error);
      setFlat(true);
      stop = drawStill(canvas);
    };
    const drawn = new Promise((onFirst) => {
      running = createStage(canvas, {
        onState: setState,
        onFirst,
        onFail: failed,
        since: isCovered() ? performance.now() / 1000 : 0,
      });
    });
    if (running) {
      setStage(running);
      holdUntil(drawn);
      running.load().catch((error) => console.error(error));
    } else failed();
    const forget = onCovered((covered) => running?.rest(covered));
    return () => {
      forget();
      setStage(null);
      running?.destroy();
      stop?.();
    };
  }, []);

  const ready = Boolean(stage && state?.dots);
  const showCode = useCallback(() => setCode(ready), [ready]);

  return (
    <StageContext.Provider value={stage}>
      <div className='story relative w-full overflow-x-clip' data-flat={flat || undefined}>
        <div className={`story-canvas sticky top-0 h-lvh w-full overflow-hidden pointer-none ${code ? 'is-alone' : ''}`} aria-hidden='true'>
          <canvas ref={canvasRef} className='block h-full w-full pointer-none' />
        </div>
        <div className='story-night' aria-hidden='true' />
        <div inert={code} className='relative -mt-[100lvh]'>
          <Sections onCode={showCode} />
        </div>
        <Code engine={state} open={code} setOpen={setCode} />
      </div>
    </StageContext.Provider>
  );
};

export default Story;
