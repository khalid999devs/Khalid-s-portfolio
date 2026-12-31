import { useEffect, useRef, useState } from 'react';
import { KIND } from './engine/shaders';
import { useScene, useStage } from './stageContext';
import { arrive } from './agents/model';
import Title from './Title';

// Across on a wide screen, downwards on a phone.
const standing = (view) => (view.width < 768 ? 1 : 0);
const fit = (rect, view) => [
  rect.left + rect.width / 2,
  rect.top - view.top + (standing(view) ? rect.height / 2 : rect.width * 0.1),
  standing(view) ? rect.height : rect.width,
  1,
];

/** Counts to a new number instead of jumping there. */
const useCount = (goal) => {
  const [shown, setShown] = useState(goal);
  const from = useRef(goal);
  useEffect(() => {
    const start = performance.now();
    const first = from.current;
    let request;
    const step = (now) => {
      const k = Math.min(1, (now - start) / 900);
      const value = Math.round(first + (goal - first) * (1 - (1 - k) ** 3));
      from.current = value;
      setShown(value);
      if (k < 1) request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    return () => cancelAnimationFrame(request);
  }, [goal]);
  return shown;
};

const Agents = () => {
  const stage = useStage();
  const section = useRef(null);
  const anchor = useRef(null);
  const goal = useRef([0.1, 0]);
  const [right, setRight] = useState(90);
  const [check, setCheck] = useState(false);
  const share = Math.round(arrive(right / 100, check) * 100);
  const shown = useCount(share);

  useScene(section, anchor, { order: 7, kind: KIND.agents, fit, layer: standing });

  useEffect(() => {
    goal.current = [1 - right / 100, check ? 1 : 0];
    stage?.wake();
  }, [right, check, stage]);
  useEffect(() => {
    if (!stage) return undefined;
    return stage.animate((now, world) => {
      let moving = false;
      goal.current.forEach((value, i) => {
        const way = value - world.agents[i];
        if (Math.abs(way) < 0.0005) world.agents[i] = value;
        else {
          world.agents[i] += way * 0.07;
          moving = true;
        }
      });
      return moving;
    });
  }, [stage]);

  return (
    <section ref={section} id='agents' className='relative flex min-h-svh w-full flex-col justify-center story-frame py-24'>
      <div className='flex flex-wrap items-end justify-between gap-x-8 gap-y-6 pointer-all'>
        <Title loud='in a row'>Ten agents</Title>
        <p className='type-lead story-aside story-calm text-onPrimary-dark'>
          Say each one gets it right {right} times out of 100. One mistake ruins
          the whole run. That&apos;s why the AI in my products never gets the last
          word.
        </p>
      </div>

      <div
        ref={anchor}
        aria-hidden='true'
        className='needs-dots my-10 h-[58svh] w-full md:my-6 md:h-[clamp(15rem,36svh,24rem)] side:my-6 side:h-[52svh]'
      />

      <div className='flex flex-wrap items-end justify-between gap-x-16 gap-y-8 pointer-all'>
        <div>
          <p aria-hidden='true'>
            <span className='type-huge block tabular-nums max-md:text-[clamp(min(5.5rem,27vw),30vw,9rem)]'>{shown}%</span>
            <span className='type-lead mt-3 block text-onPrimary-dark'>of the runs come out right</span>
          </p>
          <p aria-live='polite' className='sr-only'>{share}% of the runs come out right</p>
        </div>
        <div className='story-calm flex min-w-0 flex-col items-start gap-6 md:items-end'>
          <button type='button' onClick={() => setCheck(!check)} className='story-button'>
            {check ? 'Take the check away' : 'Check every step'}
          </button>
          <label className='type-note flex max-w-full flex-wrap items-center gap-4 text-onPrimary-dark'>
            <span className='flex-[1_1_2.5rem]'>One agent</span>
            <input
              type='range'
              min='80'
              max='99'
              value={right}
              onChange={(event) => setRight(Number(event.target.value))}
              className='w-40 max-w-full accent-white'
            />
            <span className='w-10 text-white tabular-nums'>{right}%</span>
          </label>
          <p className='type-note max-w-xs text-secondary-light md:text-right'>
            Every dot is one run. The check catches each mistake and lets
            that agent try once more.
          </p>
        </div>
      </div>
    </section>
  );
};

export default Agents;
