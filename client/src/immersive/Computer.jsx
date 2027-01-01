import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { FaGithub } from 'react-icons/fa6';
import { add, bitAt, bitsOf, MOST, signed, WIDTH } from './bits/adder';
import { KIND } from './engine/shaders';
import { useScene, useStage } from './stageContext';
import { CALM } from '../animations/level';
import { useLevel } from '../hooks/useLevel';
import { useWide } from '../hooks/useWide';
import Title from './Title';

const number = new Intl.NumberFormat('en');
const TALL = 1.5; // a cell by its width
// Between two numbers, by the width of a cell. Without room at the side a name stands there.
const GAP = { side: 0.6, above: 1.7 };
const worth = (bit) => number.format(bit === WIDTH - 1 ? -(2 ** bit) : 2 ** bit);

const fit = (rect, view) => [
  rect.left + rect.width / 2,
  rect.top - view.top + rect.height / 2,
  rect.width,
  1,
];

const START = { a: 8, b: 2, minus: false };

const Lamp = ({ on, children }) => (
  <li className={`flex items-center gap-2 max-md:gap-1.5 transition-colors ${on ? 'text-[#f5c542]' : 'text-secondary-light'}`}>
    <span aria-hidden='true' className={`size-2.5 border border-current ${on ? 'bg-current' : ''}`} />
    {children}
    <span className='sr-only'>{on ? 'on' : 'off'}</span>
  </li>
);
Lamp.propTypes = { on: PropTypes.bool, children: PropTypes.node };

/** One number as switches. On a phone it takes two rows of eleven. The Tab key stops once, the arrows go through them. */
const Switches = ({ name, bits, onFlip, rows }) => {
  const [at, setAt] = useState(0);
  const onKeyDown = (event) => {
    const next = { ArrowLeft: at + 1, ArrowRight: at - 1, Home: WIDTH - 1, End: 0 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.children[WIDTH - 1 - Math.min(WIDTH - 1, Math.max(0, next))].focus();
  };
  return (
    <div role='group' aria-label={name} onKeyDown={onKeyDown} className='absolute inset-0 grid' style={{ gridTemplateColumns: `repeat(${WIDTH / rows}, 1fr)` }}>
      {Array.from({ length: WIDTH }, (_, i) => {
        const bit = WIDTH - 1 - i;
        return (
          <button
            key={bit}
            type='button'
            role='switch'
            aria-checked={bitAt(bits, bit) === 1}
            aria-label={`${name}, bit ${bit}`}
            title={worth(bit)}
            tabIndex={bit === at ? 0 : -1}
            onFocus={() => setAt(bit)}
            onClick={() => onFlip(bit)}
            className='cursor-pointer rounded-sm bg-clip-content px-[14%] py-[15%] outline-offset-[-2px] transition-colors hover:bg-white/20'
          />
        );
      })}
    </div>
  );
};
Switches.propTypes = {
  name: PropTypes.string,
  bits: PropTypes.number,
  onFlip: PropTypes.func,
  rows: PropTypes.number,
};

/** The answer where no engine draws it. */
const Cells = ({ bits, rows }) => (
  <div aria-hidden='true' className='absolute inset-0 grid' style={{ gridTemplateColumns: `repeat(${WIDTH / rows}, 1fr)` }}>
    {Array.from({ length: WIDTH }, (_, i) => (
      <i
        key={i}
        className={`rounded-sm border border-white/25 bg-clip-content px-[14%] py-[15%] transition-colors duration-300 ${
          bitAt(bits, WIDTH - 1 - i) ? 'bg-white' : ''
        }`}
      />
    ))}
  </div>
);
Cells.propTypes = { bits: PropTypes.number, rows: PropTypes.number };

/** The name and the value of a row, left of it, or above it where there is less room. */
const Side = ({ name, children }) => (
  <div className='absolute text-[min(1rem,5.2vw)] flex items-baseline justify-between gap-x-4 max-md:inset-x-[1.2%] max-lg:bottom-full md:max-lg:inset-x-[0.6%] max-lg:pb-1 lg:top-1/2 lg:right-full lg:w-(--side) lg:-translate-y-1/2 lg:flex-col lg:justify-start'>
    <span className='type-note max-lg:text-[1em] text-secondary-light'>{name}</span>
    <span className='type-lead text-montreal-mono leading-tight whitespace-nowrap'>{children}</span>
  </div>
);
Side.propTypes = { name: PropTypes.string, children: PropTypes.node };

const Computer = () => {
  const stage = useStage();
  const wide = useWide(768);
  const aside = useWide(1024);
  const section = useRef(null);
  const anchor = useRef(null);
  const [{ a, b, minus }, setInput] = useState(START);
  const goal = useRef({ values: new Float32Array(66), wait: new Float32Array(66) });
  const rows = wide ? 1 : 2;
  const calm = useLevel() === CALM;
  const space = aside ? GAP.side : GAP.above;

  useScene(section, anchor, { order: 8, kind: KIND.bits, fit });
  const { sum, ...lamps } = add(a, b, minus);

  // What each cell has to show. The sum follows block by block, lowest first.
  useEffect(() => {
    const { values, wait } = goal.current;
    const now = performance.now();
    [a, b, sum].forEach((bits, line) => {
      for (let i = 0; i < WIDTH; i += 1) {
        const bit = WIDTH - 1 - i;
        const cell = line * WIDTH + i;
        const next = bitAt(bits, bit);
        if (values[cell] !== next) wait[cell] = now + (line === 2 ? 160 + 70 * Math.floor(bit / 4) : 0);
        values[cell] = next;
      }
    });
    stage?.wake();
  }, [a, b, sum, stage]);

  useEffect(() => {
    if (!stage) return undefined;
    let last = 0;
    return stage.animate((now, world) => {
      world.cells = [WIDTH / rows, 3 * rows, TALL, space];
      const step = Math.min(50, now - last) / 420;
      last = now;
      let moving = false;
      goal.current.values.forEach((value, i) => {
        const way = value - world.bits[i];
        if (!way || now < goal.current.wait[i]) {
          moving ||= way !== 0;
          return;
        }
        world.bits[i] += Math.sign(way) * Math.min(Math.abs(way), step);
        moving = true;
      });
      return moving;
    });
  }, [stage, rows, space]);

  const flip = (key) => (bit) => setInput((input) => ({ ...input, [key]: input[key] ^ (1 << bit) }));
  const line = { aspectRatio: `${WIDTH / rows} / ${TALL * rows}` };
  const gap = { aspectRatio: `${WIDTH / rows} / ${space}` };

  return (
    <section
      ref={section}
      id='computer'
      className='relative flex min-h-svh w-full flex-col justify-center story-frame py-24'
    >
      <div className='flex flex-wrap items-end justify-between gap-x-8 gap-y-6 pointer-all'>
        <Title loud='down to the gates'>22 bits,</Title>
        <p className='type-lead story-aside text-onPrimary-main'>
          I designed a whole computer out of logic gates in a simulator. This
          is the part that adds. Flip any box and watch the answer.
        </p>
      </div>

      <div className='mt-22 pointer-all [--side:11.5rem] lg:mt-16 lg:pl-(--side)'>
        <div ref={anchor} data-still className='max-md:mx-[-1.2%] md:mr-[-0.6%] md:max-lg:ml-[-0.6%]'>
          <div className='relative' style={line}>
            <Side name='First number'>{number.format(signed(a))}</Side>
            <Switches name='First number' bits={a} onFlip={flip('a')} rows={rows} />
          </div>
          <div style={gap} />
          <div className='relative' style={line}>
            <Side name='Second number'>
              <button
                type='button'
                aria-label={minus ? 'Switch to plus' : 'Switch to minus'}
                onClick={() => setInput((input) => ({ ...input, minus: !input.minus }))}
                className='relative mr-[0.35em] inline-grid size-[1.4em] cursor-pointer place-items-center after:absolute after:-inset-x-3 after:-top-5 after:-bottom-2 rounded-full border border-dashed border-white/50 leading-none hover:border-solid hover:border-white'
              >
                {minus ? '−' : '+'}
              </button>
              {number.format(signed(b))}
            </Side>
            <Switches name='Second number' bits={b} onFlip={flip('b')} rows={rows} />
          </div>
          <div className='relative' style={gap}>
            <span aria-hidden='true' className='absolute inset-x-[0.6%] top-[18%] h-px bg-white/45 lg:top-1/2 lg:left-[calc(-1*var(--side))]' />
          </div>
          <div className='relative' style={line}>
            {calm && <Cells bits={sum} rows={rows} />}
            <Side name='Answer'>
              <output className={lamps.overflow ? 'text-[#f5c542]' : ''}>{number.format(signed(sum))}</output>
            </Side>
          </div>
        </div>
      </div>

      <div className='mt-10 flex flex-wrap items-center justify-between gap-x-10 gap-y-6 pointer-all'>
        <div className='story-pair [--half:15rem]'>
          <button
            type='button'
            onClick={() => setInput(lamps.overflow ? START : { a: MOST, b: bitsOf(1), minus: false })}
            className='story-button'
          >
            {lamps.overflow ? 'Back to 8 + 2' : 'Make it overflow'}
          </button>
          <a
            className='story-button'
            data-line
            href='https://github.com/khalid999devs/simple_22-bit-computer'
            target='_blank'
            rel='noopener noreferrer'
          >
            <FaGithub aria-hidden='true' className='size-[1.25em]' />
            See the whole computer
          </a>
        </div>
        <ul className='flex flex-wrap gap-x-1 gap-y-2 max-[339px]:grid max-[339px]:grid-cols-2 type-code max-md:order-first max-md:w-full max-md:justify-between md:gap-x-6'>
          <Lamp on={lamps.negative}>negative</Lamp>
          <Lamp on={lamps.zero}>zero</Lamp>
          <Lamp on={lamps.carry}>carry</Lamp>
          <Lamp on={lamps.overflow}>overflow</Lamp>
        </ul>
      </div>
      <p className='type-body mt-5 min-h-[1.5em] text-onPrimary-main pointer-all' aria-live='polite'>
        {lamps.overflow ? 'Too big for 22 bits, so the sign flips.' : ''}
      </p>
    </section>
  );
};

export default Computer;
