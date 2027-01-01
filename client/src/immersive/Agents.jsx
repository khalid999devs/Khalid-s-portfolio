import { useEffect, useRef, useState } from 'react';
import Still from './Still';
import { KIND } from './engine/shaders';
import { useScene, useStage } from './stageContext';
import { arrive } from './agents/model';
import Title from './Title';

const SIDE = '(orientation: landscape) and (max-height: 520px) and (min-width: 521px)';
// Across on a wide screen and a phone on its side, downwards on a phone.
const standing = (view) => (view.width < 768 && !matchMedia(SIDE).matches ? 1 : 0);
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

// How often one agent is right, in percent.
const [LEAST, MOST] = [80, 99];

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
    return stage.animate((now, world, step) => {
      let moving = false;
      goal.current.forEach((value, i) => {
        const way = value - world.agents[i];
        if (Math.abs(way) < 0.0005) world.agents[i] = value;
        else {
          world.agents[i] += way * (1 - Math.exp(-step * 4.4));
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
        <p className='type-lead story-aside story-calm text-onPrimary-main'>
          Say each one gets it right {right} times out of 100. One mistake ruins
          the whole run. That&rsquo;s why the AI in my products never gets the last
          word.
        </p>
      </div>

      <Still name='agents' className='my-8' />
      <div
        ref={anchor}
        aria-hidden='true'
        className='needs-dots my-10 h-[58svh] w-full duo:my-6 duo:h-[clamp(13rem,min(36svh,28vw),24rem)] side:my-6 side:h-[52svh]'
      />

      <div className='flex flex-wrap items-end justify-between gap-x-16 gap-y-10 pointer-all'>
        <div>
          <p aria-hidden='true'>
            <span className='type-huge block tabular-nums solo:text-[clamp(min(5.5rem,27vw),30vw,9rem)]'>{shown}%</span>
            <span className='type-lead mt-3 block text-onPrimary-main'>of the runs come out right</span>
          </p>
          <p aria-live='polite' className='sr-only'>{share}% of the runs come out right</p>
          <p className='type-note mt-1 text-secondary-light'>Every dot is one run.</p>
        </div>
        <div className='story-calm story-aside'>
          <label className='block'>
            <span className='flex items-baseline justify-between gap-4'>
              <span className='type-body text-onPrimary-main'>Each agent gets it right</span>
              <span className='type-lead text-white'>{right}%</span>
            </span>
            <input
              type='range'
              min={LEAST}
              max={MOST}
              value={right}
              onChange={(event) => setRight(Number(event.target.value))}
              style={{ '--at': (right - LEAST) / (MOST - LEAST) }}
              className='mt-2 w-full'
            />
          </label>
          <div className='mt-5 flex flex-wrap items-center gap-x-5 gap-y-4'>
            <button type='button' onClick={() => setCheck(!check)} className='story-button'>
              {check ? 'Take the check away' : 'Check every step'}
            </button>
            <p className='type-note flex-[1_1_10rem] text-secondary-light text-pretty'>
              It catches each mistake and lets that agent try once more.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Agents;
