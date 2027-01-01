import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { isUpwork } from '../config';
import { fromLink, LIMIT, numbersOf, piecesOf, toLink } from './engine/source';
import { KIND } from './engine/shaders';
import { useStage } from './stageContext';
import { codeBefore } from './spoken';

const number = new Intl.NumberFormat('en');
const show = (value, first, digits) => value.toFixed(value === first ? digits : Math.max(digits, 2));
const stepOf = (value, first) => Math.max(Math.abs(value), Math.abs(first) || 0.1) * 0.012;

/** One number of the running code. Dragged sideways it changes the picture, and a tap moves it one step up. */
const Live = ({ value, first, digits, name, onNear, onChange }) => {
  const box = useRef(null);
  const now = useRef(value);
  const from = useRef(null);

  const put = (next) => {
    now.current = next;
    box.current.textContent = show(next, first, digits);
    box.current.setAttribute('aria-valuenow', next.toFixed(3));
    box.current.classList.toggle('text-[#f5c542]', next !== first);
    box.current.classList.toggle('text-white', next === first);
    onChange(next);
  };
  const step = (way) => put(now.current + way * stepOf(now.current, first) * 4);

  return (
    <span
      ref={box}
      role='slider'
      tabIndex={0}
      aria-label={name}
      aria-valuemin={-LIMIT}
      aria-valuemax={LIMIT}
      aria-valuenow={value.toFixed(3)}
      className={`-mx-0.5 cursor-ew-resize touch-none select-none rounded-xs px-0.5 underline decoration-white/35 decoration-dotted underline-offset-4 hover:bg-white/15 ${value === first ? 'text-white' : 'text-[#f5c542]'}`}
      onPointerEnter={onNear}
      onFocus={onNear}
      onPointerDown={(event) => {
        if (event.button) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        from.current = { x: event.clientX, value: now.current, moved: false };
      }}
      onPointerMove={(event) => {
        if (!from.current) return;
        const { x, value: start } = from.current;
        if (Math.abs(event.clientX - x) > 3) from.current.moved = true;
        if (from.current.moved) put(start + (event.clientX - x) * stepOf(start, first));
      }}
      onPointerUp={() => {
        if (from.current && !from.current.moved) step(1);
        from.current = null;
      }}
      onPointerCancel={() => {
        from.current = null;
      }}
      onKeyDown={(event) => {
        const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
        if (!way) return;
        event.preventDefault();
        step(way);
      }}
    >
      {show(value, first, digits)}
    </span>
  );
};
Live.propTypes = {
  value: PropTypes.number.isRequired,
  first: PropTypes.number.isRequired,
  digits: PropTypes.number.isRequired,
  name: PropTypes.string.isRequired,
  onNear: PropTypes.func.isRequired,
  onChange: PropTypes.func.isRequired,
};

const Listing = ({ kind }) => {
  const stage = useStage();
  const [numbers] = useState(() => stage.code.read(kind));
  return (
    <code>
      {piecesOf(kind).map((piece, i, pieces) =>
        typeof piece === 'string' ? (
          piece
        ) : (
          <Live
            key={piece.at}
            value={numbers[piece.at]}
            first={piece.value}
            digits={piece.digits}
            name={codeBefore(pieces, i) || `Number ${piece.at + 1}`}
            onNear={() => stage.code.warm()}
            onChange={(value) => stage.code.set(piece.at, value)}
          />
        )
      )}
    </code>
  );
};
Listing.propTypes = { kind: PropTypes.number.isRequired };

/** The function that draws the scene on screen, as it runs right now. `leaves` while it moves out. */
const Panel = ({ kind, engine, leaves, onClose, onGone }) => {
  const stage = useStage();
  const box = useRef(null);
  // Counts the times the numbers changed from outside the text.
  const [turn, setTurn] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!leaves) stage.code.open(kind);
  }, [stage, kind, leaves]);
  useEffect(() => {
    if (!leaves) return () => stage.code.close();
    return undefined;
  }, [stage, leaves]);
  useEffect(() => box.current.focus({ preventScroll: true }), []);
  // On the window, since a click beside the code takes the focus away.
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // The first number to drag is in view.
  useEffect(() => {
    const text = box.current.querySelector('pre');
    const first = text.querySelector('[role=slider]');
    if (!first) return;
    const top = first.getBoundingClientRect().top - text.getBoundingClientRect().top + text.scrollTop;
    text.scrollTop = top > text.clientHeight * 0.6 ? top - 72 : 0;
  }, [kind]);

  const share = async () => {
    const url = `${window.location.origin}${isUpwork ? '/' : '/coding-lab/code'}${toLink(kind, stage.code.read(kind))}`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Closed without sharing, or the browser forbids it.
    }
  };
  const again = (change) => {
    change();
    setTurn(turn + 1);
  };
  // A face stands less than a galaxy before it falls apart.
  const wild = kind === KIND.cloud ? 0.12 : 0.35;
  const shuffle = () =>
    again(() => numbersOf(kind).forEach((value, i) => stage.code.set(i, value * (1 + (Math.random() * 2 - 1) * wild))));

  return (
    <div
      ref={box}
      tabIndex={-1}
      role='dialog'
      aria-label='The code of this scene'
      data-lenis-prevent
      data-leaves={leaves || undefined}
      inert={leaves}
      onAnimationEnd={(event) => leaves && event.target === event.currentTarget && onGone()}
      className='code-panel fixed inset-x-0 bottom-0 z-40 flex h-[46svh] flex-col border-t border-white/20 bg-[#0b0b0c]/95 pb-[env(safe-area-inset-bottom)] outline-none pointer-all landscape:inset-x-auto landscape:right-6 landscape:bottom-6 landscape:h-[min(60svh,38rem)] landscape:w-[min(44rem,48vw)] landscape:border side:right-2 side:bottom-2 side:h-[calc(100svh-5.25rem)]'
    >
      <div className='flex items-start justify-between gap-6 px-5 pt-4 pb-3'>
        <p className='type-note text-onPrimary-main'>
          This is the code drawing what you see. <span className='text-white'>Drag any number.</span>
        </p>
        <button type='button' onClick={onClose} className='story-link type-note shrink-0'>
          Close
        </button>
      </div>
      <pre className='min-h-0 flex-1 overflow-auto overscroll-contain px-5 pb-5 type-code text-secondary-light'>
        <Listing key={`${kind} ${turn}`} kind={kind} />
      </pre>
      <div className='flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/20 px-5 py-3 type-note'>
        <span className='flex gap-6'>
          <button type='button' className='story-link' onClick={shuffle}>
            Shuffle
          </button>
          <button type='button' className='story-link' onClick={() => again(() => stage.code.reset())}>
            Put it back
          </button>
          <button type='button' className='story-link' onClick={share} aria-live='polite'>
            {copied ? 'Copied' : 'Share yours'}
          </button>
        </span>
        <span className='type-code text-secondary-light'>
          {number.format(engine.dots)} dots
        </span>
      </div>
    </div>
  );
};
Panel.propTypes = {
  kind: PropTypes.number.isRequired,
  engine: PropTypes.object.isRequired,
  leaves: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onGone: PropTypes.func.isRequired,
};

const ROOM = 6; // px around the button, as far as a finger reaches

/** Whether words or something to press lie below `button`. */
const covers = (button) => {
  const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = button;
  const box = { left: x - ROOM, top: y - ROOM, right: x + w + ROOM, bottom: y + h + ROOM };
  const range = document.createRange();
  const meets = (node) => {
    range.selectNodeContents(node);
    return [...range.getClientRects()].some((r) => r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top);
  };
  return [0, 0.5, 1].some((down) =>
    [0, 0.5, 1].some((across) => {
      const below = document
        .elementsFromPoint(box.left + across * (box.right - box.left), box.top + down * (box.bottom - box.top))
        .find((element) => !button.contains(element));
      if (!below) return false;
      return Boolean(below.closest('a, button, input, label, [role="slider"]')) || [...below.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && meets(node));
    })
  );
};

/** Whether `button` has to go, because the page moves down or something is below it, and whether the first screen is left. */
const useScrolling = (button) => {
  const [down, setDown] = useState(false);
  const [left, setLeft] = useState(false);
  useEffect(() => {
    let last = scrollY;
    let timer = 0;
    const onScroll = () => {
      if (Math.abs(scrollY - last) < 6) return;
      const before = last;
      setDown(scrollY > last);
      if (scrollY > innerHeight / 2) setLeft(true);
      last = scrollY;
      clearTimeout(timer);
      // On a phone it waits for a move up, like the bar.
      const waits = innerWidth < 768 && scrollY > before;
      timer = setTimeout(() => setDown(waits || Boolean(button.current && covers(button.current))), 450);
    };
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      removeEventListener('scroll', onScroll);
    };
  }, [button]);
  return [down, left];
};

// A sent link opens the code once, not again on the way back.
let used = false;

/** The button that opens the code of whatever scene the page is at. */
const Code = ({ engine, open, setOpen }) => {
  const stage = useStage();
  const button = useRef(null);
  const [down, left] = useScrolling(button);
  const [leaves, setLeaves] = useState(false);
  const gone = useCallback(() => setLeaves(false), []);
  const close = useCallback(() => {
    setOpen(false);
    setLeaves(true);
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }, [setOpen]);

  // A link somebody sent opens at that scene, with their numbers.
  const ready = Boolean(stage && engine?.dots);
  useEffect(() => {
    const sent = ready && fromLink(window.location.hash);
    if (!sent) return;
    stage.code.take(sent.kind, sent.numbers);
    if (used) return;
    used = true;
    const section = stage.sectionOf(sent.kind);
    if (section) scrollTo({ top: section.getBoundingClientRect().top + scrollY, behavior: 'instant' });
    setOpen(true);
  }, [ready, stage, setOpen]);

  if (!ready) return null;
  // The second scene introduces it. On a small screen the last one is full.
  const away = down || !left;
  const last = engine.kind === KIND.robot;
  return (
    <>
      {(open || leaves) && <Panel kind={engine.kind} engine={engine} leaves={!open} onClose={close} onGone={gone} />}
      {!open && (
        <button
          ref={button}
          type='button'
          onClick={() => setOpen(true)}
          aria-label='Show the code of this scene'
          className={`code-button fixed right-3 bottom-3 z-40 grid size-11 cursor-pointer max-md:right-1.5 max-md:bottom-1.5 max-md:size-9 max-md:after:absolute max-md:after:-inset-1.5 place-items-center rounded-full border border-white/25 bg-[#0b0b0c] type-code text-white transition-[opacity,scale,border-color] duration-300 pointer-all hover:border-white focus-visible:scale-100 focus-visible:opacity-100 lg:right-[calc((clamp(1.25rem,5vw,5rem)-2.75rem)/2)] lg:bottom-10 side:right-1 side:bottom-1 ${
            away ? 'pointer-events-none scale-75 opacity-0' : last ? 'max-lg:pointer-events-none max-lg:scale-75 max-lg:opacity-0' : ''
          }`}
        >
          {'{ }'}
        </button>
      )}
    </>
  );
};
Code.propTypes = { engine: PropTypes.object, open: PropTypes.bool, setOpen: PropTypes.func.isRequired };

export default Code;
