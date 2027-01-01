import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { FaAppStoreIos } from 'react-icons/fa6';
import Still from './Still';
import { KIND } from './engine/shaders';
import { useScene, useStage } from './stageContext';
import Title from './Title';
import useProjectLink from './useProjectLink';
import { createJumper, SLOW } from './jump/jumper';
import { drawChart } from './jump/chart';
import { byGravity, byPicture, film } from './jump/model';
import { usePhoneJump } from './jump/usePhoneJump';

const RATES = [30, 60, 120];
const NOISE = 0.02; // metres the pretend camera is off
const STORE = 'https://apps.apple.com/us/app/jump-ai-jump-higher-faster/id6748652914';
const TALL = 2.72; // metres the stage of the body shows
const SAYS = {
  armed: 'Hold it tight and jump',
  throw: 'That was a throw, not a jump',
  none: 'I didn’t feel a jump',
  refused: 'Your browser won’t let me use the motion sensor',
  silent: 'This phone doesn’t share its motion',
};

const fit = (rect, view) => [
  rect.left + rect.width / 2,
  rect.bottom - view.top - rect.height * 0.045,
  rect.height / TALL,
  1,
];

const tenth = (metres) => Math.round(metres * 1000) / 10;
const cm = (metres) => `${tenth(metres).toFixed(1)} cm`;

const Row = ({ label, value, warm = false }) => (
  <div className='flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/15 py-3'>
    <dt className='flex-[1_1_7rem] text-onPrimary-main'>{label}</dt>
    <dd className={`ml-auto text-right whitespace-nowrap ${warm ? 'text-[#f5c542]' : ''}`}>{value}</dd>
  </div>
);

Row.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  warm: PropTypes.bool,
};

/** A height, large, next to the figure. */
const Height = ({ metres, warm = false, children }) => (
  <>
    {children}
    <span
      className={`text-rox-italic mt-1 block text-[clamp(4.5rem,24vw,8rem)] leading-[0.85] side:text-[min(6rem,11vw)] tracking-[-0.04em] ${warm ? 'text-[#f5c542]' : ''}`}
    >
      {Math.round(metres * 100)}
    </span>
    cm
  </>
);

Height.propTypes = {
  metres: PropTypes.number.isRequired,
  warm: PropTypes.bool,
  children: PropTypes.node,
};

const Jump = () => {
  const stage = useStage();
  const projectLink = useProjectLink();
  const section = useRef(null);
  const anchor = useRef(null);
  const chart = useRef(null);
  const jumper = useRef(null);
  const shot = useRef({ samples: [], flight: 0, until: -1 });
  const [fps, setFps] = useState(30);
  const [jump, setJump] = useState(null);
  const [done, setDone] = useState(false);
  const [mine, setMine] = useState(0);
  const own = useRef(false);
  const asked = useRef(false);
  // The figure repeats the visitor's jump, and the camera films that one.
  const [phone, arm] = usePhoneJump((height) => {
    setMine(height);
    setDone(false);
    own.current = true;
    jumper.current?.repeat(height, performance.now());
    stage?.wake();
  });

  useScene(section, anchor, { order: 2, kind: KIND.body, fit });

  // The same jump is read again whenever the camera changes.
  const reading = useMemo(() => {
    if (!jump) return null;
    const { samples, flight } = film({ ...jump, fps, noise: NOISE });
    return { samples, flight, picture: byPicture(samples), gravity: byGravity(samples) };
  }, [jump, fps]);

  useEffect(() => {
    shot.current = reading
      ? { ...reading, until: done ? Infinity : -1, picture: done ? reading.picture : null, gravity: done ? reading.gravity : null }
      : { samples: [], flight: 0, until: -1 };
    if (chart.current) drawChart(chart.current, shot.current);
  }, [reading, done]);

  useEffect(() => {
    const canvas = chart.current;
    const watcher = new ResizeObserver(() => drawChart(canvas, shot.current));
    watcher.observe(canvas);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    if (!stage) return undefined;
    let airAt = 0;
    const control = createJumper({
      onFlight: ({ height }) => {
        airAt = performance.now();
        setJump({ height, seed: Math.floor(Math.random() * 1e9), own: own.current, asked: own.current || asked.current });
        own.current = false;
        asked.current = false;
      },
      onDone: () => setDone(true),
    });
    jumper.current = control;
    const stop = stage.animate((now, world) => {
      const moving = control.step(now, world.joints);
      if (moving && (control.phase === 'air' || control.phase === 'land') && chart.current) {
        const t = (now - airAt) / 1000 / SLOW;
        drawChart(chart.current, { ...shot.current, until: t, picture: null, gravity: null });
      }
      return moving;
    });
    return () => {
      jumper.current = null;
      stop();
    };
  }, [stage]);

  const hold = useCallback(() => {
    if (jumper.current?.phase !== 'stand') return;
    setDone(false);
    setMine(0);
    jumper.current.hold(performance.now());
    stage?.wake();
  }, [stage]);
  const release = useCallback(() => {
    jumper.current?.release(performance.now());
    stage?.wake();
  }, [stage]);
  const press = () => {
    if (jumper.current?.phase === 'stand') asked.current = true;
    hold();
  };

  // One jump on its own the first time the body is in view.
  useEffect(() => {
    if (!stage || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let timer;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        timer = setTimeout(() => {
          hold();
          timer = setTimeout(release, 620);
        }, 900);
      },
      { threshold: 0.75 }
    );
    watcher.observe(anchor.current);
    return () => {
      watcher.disconnect();
      clearTimeout(timer);
    };
  }, [stage, hold, release]);

  const onKey = (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (event.type === 'keyup') release();
    else if (!event.repeat) press();
  };

  const shown = done && reading;
  const off = (r) => {
    if (!shown) return '…';
    if (r.jumps > 1) return `sees ${r.jumps} jumps`;
    return `${Math.abs(tenth(r.height) - tenth(jump.height)).toFixed(1)} cm off`;
  };

  return (
    <section
      ref={section}
      id='jump'
      className='relative w-full story-frame py-24 duo:min-h-svh'
    >
      <div className='grid w-full items-start gap-x-16 gap-y-9 side:gap-x-10 *:min-w-0 duo:grid-cols-2 duo:gap-y-8'>
        <div className='story-calm pointer-all duo:order-1'>
          <Title part loud='sees you jump'>I built the core of an engine that</Title>
          <p className='type-lead mt-5 max-w-lg text-onPrimary-main text-pretty'>
            It finds your body in the camera picture, live on the phone, and works
            out when you jump. I&nbsp;did this at Liftoff for their iOS app Jump&nbsp;AI,
            rated&nbsp;4.7.
          </p>
          <div className='mt-7 story-pair'>
            <a href={STORE} target='_blank' rel='noopener noreferrer' className='story-button' data-line>
              <FaAppStoreIos aria-hidden='true' className='size-[1.25em]' />
              See Jump AI
            </a>
            <Link className='story-button' data-line to={projectLink(15)}>What I built</Link>
          </div>
        </div>

        <Still name='jump' className='solo:h-[33svh] duo:order-2 duo:row-span-2 duo:h-[64svh]' />
        <div className='needs-dots w-full select-none duo:sticky duo:top-[9svh] duo:order-2 duo:row-span-2'>
          <div ref={anchor} className='relative h-[33svh] min-h-60 w-full duo:h-[74svh] side:min-h-0 side:h-[64svh]'>
            <div className='absolute inset-x-0 bottom-[4%] h-px bg-white/25' />
            <p role='status' className='absolute top-[12%] left-0 max-w-[9rem] type-lead'>
              {phone === 'jumped' && mine > 0 ? <Height metres={mine} warm>You jumped</Height> : SAYS[phone]}
            </p>
            {shown && !(phone in SAYS) && !(phone === 'jumped' && mine > 0) && (
              <p aria-hidden='true' className='absolute top-[12%] left-0 type-lead'>
                <Height metres={jump.height}>That was</Height>
              </p>
            )}
          </div>
          <div className='relative z-1 mt-3 story-pair justify-center'>
            <button
              type='button'
              aria-label='Hold, then let go to make the figure jump'
              className='story-button touch-pan-y select-none [-webkit-touch-callout:none] pointer-all'
              onPointerDown={(event) => {
                if (event.button) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                press();
              }}
              onPointerUp={release}
              onPointerCancel={release}
              onKeyDown={onKey}
              onKeyUp={onKey}
              onBlur={release}
              // A screen reader or a voice only clicks.
              onClick={(event) => {
                if (event.detail) return;
                press();
                setTimeout(release, 620);
              }}
              onContextMenu={(event) => event.preventDefault()}
            >
              Hold, then let go
            </button>
            {phone !== 'off' && (
              <button
                type='button'
                className='story-button pointer-all disabled:opacity-50'
                data-line
                aria-description='Jump with the phone in your hand'
                disabled={phone === 'armed'}
                onClick={arm}
              >
                {phone === 'ready' || phone === 'armed' ? 'Your turn' : phone === 'jumped' ? 'Jump again' : 'Try again'}
              </button>
            )}
          </div>
        </div>

        <div className='needs-dots story-calm max-w-[34rem] pointer-all duo:order-3'>
          <p role='status' className='sr-only'>
            {shown && jump.asked &&
              `${jump.own ? 'You' : 'The figure'} jumped ${cm(jump.height)}. The time in the air says ${
                reading.picture.jumps > 1 ? `${reading.picture.jumps} jumps` : cm(reading.picture.height)
              }, the shape of the jump says ${cm(reading.gravity.height)}.`}
          </p>
          <h3 className='type-lead pb-4'>Two ways to measure how high you jumped</h3>
          <dl>
            <Row label='From the time in the air' value={off(reading?.picture)} />
            <Row label='From the shape of the jump' value={off(reading?.gravity)} warm />
          </dl>
          <canvas
            ref={chart}
            className='mt-3 block h-32 w-full'
            role='img'
            aria-label='Chart of the height of the feet in each camera picture'
          />
          <fieldset className='mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3 type-note'>
            <legend className='sr-only'>Pictures a second</legend>
            <span aria-hidden='true' className='flex-[1_1_6rem] text-balance text-onPrimary-main'>Pictures a second from a pretend camera</span>
            <span className='flex shrink-0'>
              {RATES.map((rate) => (
                <label
                  key={rate}
                  className='cursor-pointer rounded-full border border-transparent px-3 py-2.5 text-secondary-light has-checked:border-white/60 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-white'
                >
                  <input
                    type='radio'
                    name='rate'
                    className='sr-only'
                    checked={fps === rate}
                    onChange={() => setFps(rate)}
                  />
                  {rate}
                </label>
              ))}
            </span>
          </fieldset>
        </div>
      </div>
    </section>
  );
};

export default Jump;
