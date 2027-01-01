import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import { isUpwork } from '../config';
import { blinkText } from '../animations/blinkText';
import { KIND } from './engine/shaders';
import { useScene } from './stageContext';

const fit = (rect, view) => [
  rect.left + rect.width / 2,
  rect.top - view.top + rect.height / 2,
  rect.height,
  1,
];

// Broken by hand, so the words end before the portrait begins.
const LINES = [
  'I\u00a0build mobile apps, web products and the AI',
  'inside them. I\u00a0spent a year at Liftoff, an app',
  'with 4\u00a0million members. I\u00a0work remotely.',
];

const Opening = () => {
  const lenis = useLenis();
  const section = useRef(null);
  const anchor = useRef(null);
  const first = useRef(null);
  const last = useRef(null);
  const role = useRef(null);

  useScene(section, anchor, { order: 0, kind: KIND.cloud, fit });

  useEffect(() => {
    // The galaxy has the first moment for itself.
    const undo = [
      blinkText(first.current, { delay: 1300 }),
      blinkText(last.current, { delay: 1300 }),
      blinkText(role.current, { delay: 1300, step: 70 }),
    ];
    return () => undo.forEach((stop) => stop());
  }, []);

  const toWork = (event) => {
    const work = document.getElementById('work');
    if (!lenis || !work) return;
    event.preventDefault();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    lenis.scrollTo(work, calm ? { immediate: true } : { duration: 2.4 });
    work.focus({ preventScroll: true });
  };

  return (
    <section
      ref={section}
      className='relative flex min-h-svh w-full flex-col justify-end story-frame pt-24 pb-7 across:pb-10 side:pt-16 side:pb-5'
    >
      <div
        ref={anchor}
        aria-hidden='true'
        className='absolute left-1/2 top-[max(7svh,(93svh-26rem-var(--face))/2)] h-(--face) w-(--face) [--face:min(58svh,104vw,max(46svh,(93svh-26rem)*1.6))] -translate-x-1/2 sm:top-[max(7svh,(93svh-11rem-3*min(13vw,9svh)-var(--face))/2)] sm:[--face:min(62svh,92vw)] across:top-[6svh] across:[--face:86svh] side:left-[70%] side:top-[13svh] side:h-[92svh] side:w-[92svh]'
      />
      {/* AHAMMED is 5.84 of its own size wide, the role 11.87. Both fill the frame of a phone. */}
      <div className='@container relative not-across:z-1'>
        <h1
          aria-label='Khalid Ahammed'
          className='text-rox-italic uppercase leading-[1.02] text-[calc(100cqi/5.84)] sm:text-[min(13vw,9svh)] across:leading-[0.95] across:text-[min(6.3vw,6rem)] side:text-[min(6.3vw,13svh)]'
        >
          <span ref={first} aria-hidden='true' className='ml-[0.0825em] block whitespace-nowrap'>
            Khalid
          </span>
          <span ref={last} aria-hidden='true' className='ml-[0.073em] block whitespace-nowrap across:mt-[9svh] across:mr-[0.022em] across:ml-0 across:text-right'>
            Ahammed
          </span>
        </h1>
        <p className='mt-[0.36em] ml-[-0.045em] whitespace-nowrap text-montreal-medium uppercase leading-none text-[calc(100cqi/11.87)] sm:text-[min(6.4vw,4.43svh)] across:mt-5 across:mr-[-0.046em] across:ml-0 across:text-right across:text-[min(2.6vw,2.5rem)] side:text-[min(3.1vw,6.4svh)]'
>
          <span className='sr-only'>Software engineer</span>
          <span ref={role} aria-hidden='true'>{'<SOFTWARE ENGINEER/>'}</span>
        </p>
      </div>

      <div className='relative story-calm sm:before:hidden mt-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 across:mt-[5svh] side:mt-4 side:flex-col side:items-start side:gap-y-4'>
        {/* Safari would move a word down to balance the lines broken above. */}
        <p className='text-wrap type-lead text-onPrimary-main pointer-all side:max-w-[50vw] side:text-[1.0625rem]'>
          {LINES.map((line) => (
            <span key={line} className='sm:block side:inline'>
              {line}{' '}
            </span>
          ))}
        </p>
        <div className='story-pair pointer-all [--half:8rem] side:flex side:w-auto'>
          <a href='#work' className='story-button' onClick={toWork}>
            See my work
          </a>
          {!isUpwork && (
            <Link to='/contact?for=role' className='story-button' data-line>
              <i aria-hidden='true' className='size-[0.5em] bg-[#f5c542]' />
              Hire me
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};

export default Opening;
