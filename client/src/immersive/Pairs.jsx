import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { CALM } from '../animations/level';
import { useLevel } from '../hooks/useLevel';
import { useDuo } from '../hooks/useWide';
import Still from './Still';
import { KIND } from './engine/shaders';
import { useGlide, useScene } from './stageContext';
import Title from './Title';

const fit = (rect, view) => [
  rect.left + rect.width * 0.485,
  rect.top - view.top + rect.height * 0.52,
  Math.min(rect.width * 0.85, rect.height * 0.8),
  1,
];

// On a phone the network stands above, and a text steps aside before it gets there.
const Step = ({ children, tall = false }) => {
  const text = useRef(null);
  const [away, setAway] = useState(false);
  const wide = useDuo();
  const calm = useLevel() === CALM;
  useEffect(() => {
    if (wide || calm) return undefined;
    let watcher;
    // The line is as far from the top as the network ends, also when the bars of a phone come and go.
    const watch = () => {
      watcher?.disconnect();
      const line = parseFloat(getComputedStyle(text.current).top) - innerHeight * 0.04;
      // A window that just got wide has no line any more.
      if (!Number.isFinite(line)) return;
      watcher = new IntersectionObserver(
        ([entry]) => setAway(entry.isIntersecting),
        { rootMargin: `0px 0px ${Math.round(line - innerHeight)}px 0px` }
      );
      watcher.observe(text.current);
    };
    watch();
    addEventListener('resize', watch);
    return () => {
      removeEventListener('resize', watch);
      watcher.disconnect();
      setAway(false);
    };
  }, [wide, calm]);
  return (
    <div className={`story-step flex items-start pb-[10svh] duo:items-center duo:pb-0 ${tall ? 'min-h-[72svh] duo:min-h-[100svh]' : 'min-h-[64svh] duo:min-h-[78svh]'}`}>
      <div
        ref={text}
        className={`type-lead story-calm solo:sticky! solo:top-[calc(var(--top)+var(--net)+2svh)] max-w-[28rem] text-onPrimary-main transition-[opacity,translate] duration-500 focus-within:translate-none! focus-within:opacity-100! pointer-all ${
          away ? '-translate-y-4 opacity-0' : ''
        }`}
      >
        {children}
      </div>
    </div>
  );
};
Step.propTypes = { children: PropTypes.node, tall: PropTypes.bool };

const Big = ({ children }) => (
  <h3 className='type-part pb-4 text-white'>{children}</h3>
);
Big.propTypes = { children: PropTypes.node };

// The report counts in millions and its source in thousands, like real ones do.
const SOURCE = 8.24;
const WRONG = 8.42;
const FAR = 0.5;
const oddOf = (value) => ((value - SOURCE) / (WRONG - SOURCE)) * 0.16;
const readOdd = (world) => world.odd;
const writeOdd = (world, value) => {
  world.odd = value;
};

/** The wrong number. Pulled sideways, or set right with one tap. */
const Pull = ({ value, onChange }) => {
  const from = useRef(null);
  const put = (next) => onChange(Math.round(Math.min(SOURCE + FAR, Math.max(SOURCE - FAR, next)) * 100) / 100);

  return (
    <span
      role='slider'
      tabIndex={0}
      aria-label='The number in the report'
      aria-valuemin={SOURCE - FAR}
      aria-valuemax={SOURCE + FAR}
      aria-valuenow={value}
      aria-valuetext={`${value.toFixed(2)} million`}
      className={`relative inline-block cursor-ew-resize touch-pan-y -mx-1 rounded-xs px-1 after:absolute after:-inset-2 underline decoration-dotted decoration-1 underline-offset-[0.25em] tracking-normal select-none hover:bg-white/10 ${
        value === SOURCE ? 'text-white' : 'text-[#f5c542]'
      }`}
      onPointerDown={(event) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = { x: event.clientX, value, moved: false };
      }}
      onPointerMove={(event) => {
        if (!from.current) return;
        const way = event.clientX - from.current.x;
        if (Math.abs(way) > 3) from.current.moved = true;
        if (from.current.moved) put(from.current.value + Math.round(way / 5) / 100);
      }}
      onPointerUp={() => {
        if (from.current && !from.current.moved) put(value === SOURCE ? WRONG : SOURCE);
        from.current = null;
      }}
      onPointerCancel={() => {
        from.current = null;
      }}
      onKeyDown={(event) => {
        const way = { ArrowRight: 0.01, ArrowUp: 0.01, ArrowLeft: -0.01, ArrowDown: -0.01, Home: -2 * FAR, End: 2 * FAR }[event.key];
        if (!way) return;
        event.preventDefault();
        put(value + way);
      }}
    >
      {value.toFixed(2)}
    </span>
  );
};
Pull.propTypes = { value: PropTypes.number.isRequired, onChange: PropTypes.func.isRequired };

/** TieProof as a picture: numbers look for their source, and one doesn't fit. */
const Pairs = () => {
  const section = useRef(null);
  const anchor = useRef(null);
  const [value, setValue] = useState(WRONG);
  const fits = value === SOURCE;
  const network = useRef(null);
  const [there, setThere] = useState(false);
  const [woven, setWoven] = useState(false);
  const onThere = useCallback((share) => setThere(share > 0.95), []);
  useScene(section, anchor, { order: 3, kind: KIND.pairs, fit, onThere });
  useGlide(oddOf(value), readOdd, writeOdd);
  // The two sides get their names once there are two sides.
  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setWoven(entry.isIntersecting));
    watcher.observe(network.current);
    return () => watcher.disconnect();
  }, []);

  return (
    <section ref={section} className='relative w-full story-frame [--net:min(46svh,112vw)] [--top:max(8svh,(100svh-var(--net)-15rem)/2)] duo:[--net:84svh] duo:[--top:8svh]'>
      <div ref={network} className='absolute top-[162svh] bottom-0 w-px duo:top-[180svh] pointer-none' />
      <div className='duo:grid duo:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] duo:gap-10 side:grid-cols-2'>
        <Still name='pairs' className='duo:sticky duo:top-[12svh] duo:order-2 duo:h-[70svh]' />
        <div className='needs-dots sticky top-(--top) h-(--net) duo:order-2'>
          <div ref={anchor} aria-hidden='true' className='h-full w-full [container-type:size]'>
            <p
              className={`type-note text-[min(1rem,5.4cqw)] absolute top-[max(0cqh,52cqh-0.66*min(85cqw,80cqh))] left-[48.5%] flex w-[min(85cqw,80cqh)] -translate-x-1/2 justify-between text-onPrimary-main transition-opacity duration-500 ${
                there && woven ? '' : 'opacity-0'
              }`}
            >
              <span>In the report</span>
              <span>In the sources</span>
            </p>
          </div>
        </div>
        <div className='relative duo:order-1'>
          <Step>
            <Title loud='Code decides'>AI reads.</Title>
            <p className='mt-6'>
              That&rsquo;s the rule behind TieProof, which I <span className='whitespace-nowrap'>co-founded</span>. It
              checks the numbers in a report before the report goes out.
            </p>
          </Step>
          <Step tall>
            <Big>40,000 pairs</Big>
            <p>
              Take 200 numbers and 200 sources. Any number could belong to any source.
            </p>
          </Step>
          <Step tall>
            <Big>97.5% skipped</Big>
            <p>
              My code skips a pair when the two numbers aren&rsquo;t even the same kind. What&rsquo;s left gets
              matched one to one.
            </p>
          </Step>
          <Step tall>
            <Big>{fits ? 'Now they all fit' : 'One doesn’t fit'}</Big>
            <p className='type-item text-balance text-white'>
              The report says $<Pull value={value} onChange={setValue} /> million. The source says
              8,240{'\u00a0'}thousand.
            </p>
            <p className='needs-dots mt-5' aria-live='polite'>
              {fits
                ? 'People used to look for these by hand.'
                : 'Pull the yellow number until its thread meets the source.'}
            </p>
          </Step>
        </div>
      </div>
    </section>
  );
};
export default Pairs;
