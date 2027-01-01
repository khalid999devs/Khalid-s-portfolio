import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { isUpwork } from '../config';
import { FACE, fromText, HIGH, lineOf, toText, WIDE } from './bits/memory';
import { KIND } from './engine/shaders';
import { useScene, useStage } from './stageContext';
import { CALM } from '../animations/level';
import { useLevel } from '../hooks/useLevel';
import Title from './Title';

const fit = (rect, view) => [
  rect.left + rect.width / 2,
  rect.top - view.top + rect.height / 2,
  rect.width,
  1,
];

const MARK = '#draw=';
// Its own address, so a chat shows a picture of the board and not of the home page.
const PAGE = isUpwork ? '/' : '/coding-lab/memory';
const fromLink = () => {
  const { hash } = window.location;
  return hash.startsWith(MARK) ? fromText(hash.slice(MARK.length)) : null;
};

/** The board where no engine draws it. */
const Cells = ({ bits }) => {
  const squares = (value, size) =>
    Array.from(bits, (bit, i) =>
      bit === value
        ? `M${(i % WIDE) + (1 - size) / 2} ${Math.floor(i / WIDE) + (1 - size) / 2}h${size}v${size}h-${size}z`
        : ''
    ).join('');
  return (
    <svg aria-hidden='true' viewBox={`0 0 ${WIDE} ${HIGH}`} className='absolute inset-0 h-full w-full'>
      <path d={squares(0, 0.16)} className='fill-white/35' />
      <path d={squares(1, 0.8)} className='fill-white' />
    </svg>
  );
};
Cells.propTypes = { bits: PropTypes.object.isRequired };

// A sent drawing leads to the board once, not again on the way back.
let led = false;

/** The whole memory of the computer. It holds a face, and the visitor's drawing. */
const Memory = () => {
  const stage = useStage();
  const section = useRef(null);
  const anchor = useRef(null);
  const goal = useRef(null);
  const brush = useRef(null);
  const touched = useRef(false);
  const [sent] = useState(fromLink);
  const [bits, setBits] = useState(() => sent ?? FACE);
  const [at, setAt] = useState([10, 15]);
  const [focus, setFocus] = useState(false);
  // A finger scrolls the page until it taps the board. Then it draws.
  const [finger, setFinger] = useState(false);
  const calm = useLevel() === CALM;
  const own = bits !== FACE;
  const drawn = own && bits.includes(1);
  const [copied, setCopied] = useState(false);

  useScene(section, anchor, { order: 9, kind: KIND.memory, fit });

  // After the page has restored its own place, so a sent drawing wins.
  useEffect(() => {
    if (!sent || !stage || led) return undefined;
    const timer = setTimeout(() => {
      led = true;
      section.current.scrollIntoView({ behavior: 'instant' });
    }, 60);
    return () => clearTimeout(timer);
  }, [sent, stage]);

  useEffect(() => {
    goal.current = bits;
    stage?.wake();
  }, [bits, stage]);

  useEffect(() => {
    if (!stage) return undefined;
    let last = 0;
    return stage.animate((now, { memory }) => {
      const step = Math.min(50, now - last) * 0.72;
      last = now;
      let moving = false;
      goal.current.forEach((bit, i) => {
        const way = bit * 255 - memory.cells[i];
        if (!way) return;
        memory.cells[i] += Math.sign(way) * Math.min(Math.abs(way), Math.max(1, step));
        moving = true;
      });
      if (moving) memory.changed = true;
      return moving;
    });
  }, [stage]);

  const set = (cells, value) =>
    setBits((now) => {
      if (cells.every((cell) => now[cell] === value)) return now;
      const next = now.slice();
      cells.forEach((cell) => (next[cell] = value));
      return next;
    });

  /** Another picture. The button that did it may go, so the board takes the focus. */
  const show = (next) => {
    setBits(next);
    anchor.current.focus({ preventScroll: true });
  };

  const cellAt = (event) => {
    const rect = anchor.current.getBoundingClientRect();
    const x = Math.floor(((event.clientX - rect.left) / rect.width) * WIDE);
    const y = Math.floor(((event.clientY - rect.top) / rect.height) * HIGH);
    return x < 0 || y < 0 || x >= WIDE || y >= HIGH ? null : y * WIDE + x;
  };
  const onDown = (event) => {
    if (event.button) return;
    const cell = cellAt(event);
    touched.current = event.pointerType === 'touch';
    if (cell === null || (touched.current && !finger)) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    brush.current = { value: 1 - bits[cell], cell };
    set([cell], brush.current.value);
  };
  const onMove = (event) => {
    if (!brush.current) return;
    const cell = cellAt(event);
    if (cell === null || cell === brush.current.cell) return;
    set(lineOf(brush.current.cell, cell), brush.current.value);
    brush.current.cell = cell;
  };
  const onUp = () => {
    brush.current = null;
  };
  const onTap = (event) => {
    if (!touched.current || finger) return;
    const cell = cellAt(event);
    if (cell === null) return;
    setFinger(true);
    set([cell], 1 - bits[cell]);
  };
  useEffect(() => {
    if (!finger) return undefined;
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting || setFinger(false));
    watcher.observe(anchor.current);
    return () => watcher.disconnect();
  }, [finger]);
  const onKey = (event) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!step && event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (step) {
      setAt(([x, y]) => [(x + step[0] + WIDE) % WIDE, (y + step[1] + HIGH) % HIGH]);
    } else {
      const cell = at[1] * WIDE + at[0];
      set([cell], 1 - bits[cell]);
    }
  };

  const mail = useMemo(() => {
    if (isUpwork) return '';
    const url = `https://khalidahammed.com${PAGE}${MARK}${toText(bits)}`;
    const body = `Hi Khalid,\n\n\n\nI drew this in your memory.\n${url}`;
    return `mailto:khalidahammeduzzal@gmail.com?subject=${encodeURIComponent('A drawing for you')}&body=${encodeURIComponent(body)}`;
  }, [bits]);

  const send = async () => {
    const url = `${window.location.origin}${PAGE}${MARK}${toText(bits)}`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Closed without sending, or the browser forbids it.
    }
  };

  return (
    <section
      ref={section}
      id='memory'
      className='relative flex min-h-svh w-full items-center story-frame py-24 solo:pb-0 side:py-16'
    >
      <div className='grid w-full items-center gap-x-16 gap-y-8 side:gap-x-10 duo:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]'>
        <div className='pointer-all duo:self-end'>
          <Title loud='in 704 bits'>{sent && bits === sent ? 'You' : 'Me'}</Title>
          <p className='type-lead mt-7 max-w-sm text-onPrimary-main'>
            That computer has 704 bits of memory in total, and it&rsquo;s enough
            for my face. {isUpwork ? 'Draw yours.' : 'Draw yours and send it to me.'}
          </p>
        </div>
        {/* On a phone they stand below the board, so new ones do not push it away. */}
        <div className='pointer-all solo:order-1 solo:min-h-28 duo:self-start side:min-h-28'>
          {drawn && (
            <div className='mb-4 story-pair'>
              {!isUpwork && (
                <a href={mail} className='story-button'>
                  Email it to me
                </a>
              )}
              <button type='button' className='story-button' data-line onClick={send} aria-live='polite'>
                {copied ? 'Link copied' : 'Send it to a friend'}
              </button>
            </div>
          )}
          {own ? (
            <div className='flex flex-wrap items-center gap-x-8 gap-y-2'>
              {finger && <button type='button' className='story-link' onClick={() => setFinger(false)}>Done</button>}
              {drawn && <button type='button' className='story-link' onClick={() => show(new Uint8Array(WIDE * HIGH))}>Clear</button>}
              <button type='button' className='story-link' onClick={() => show(FACE)}>Bring me back</button>
            </div>
          ) : (
            <button
              type='button'
              className='story-button'
              data-line
              onClick={() => {
                show(new Uint8Array(WIDE * HIGH));
                setFinger(matchMedia('(pointer: coarse)').matches);
              }}
            >
              Draw your own
            </button>
          )}
        </div>
        <div className='flex justify-center duo:col-start-2 duo:row-span-2 duo:row-start-1'>
          <div
            ref={anchor}
            data-still
            tabIndex={0}
            role='application'
            aria-label='Drawing board, 22 by 32 squares. Arrow keys move, space draws.'
            onFocus={(event) => setFocus(event.currentTarget.matches(':focus-visible'))}
            onBlur={() => setFocus(false)}
            onKeyDown={onKey}
            onClick={onTap}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            className={`relative aspect-[22/32] w-full max-w-[min(81vw,53.6svh)] cursor-crosshair outline-1 outline-offset-8 focus-visible:outline-[#f5c542] pointer-all ${finger ? 'touch-none outline-white/40' : 'touch-pan-y outline-transparent'}`}
          >
            {calm && <Cells bits={bits} />}
            {focus && (
              <span
                aria-hidden='true'
                className='absolute shadow-[0_0_0_3px_#0b0b0c] outline-3 outline-offset-3 outline-[#f5c542]'
                style={{
                  width: `${100 / WIDE}%`,
                  height: `${100 / HIGH}%`,
                  left: `${(100 * at[0]) / WIDE}%`,
                  top: `${(100 * at[1]) / HIGH}%`,
                }}
              />
            )}
          </div>
          <span role='status' className='sr-only'>
            {focus && `Column ${at[0] + 1}, row ${at[1] + 1}, ${bits[at[1] * WIDE + at[0]] ? 'on' : 'off'}`}
          </span>
        </div>
      </div>
    </section>
  );
};

export default Memory;
