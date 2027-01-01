import { useEffect, useEffectEvent, useImperativeHandle, useRef } from 'react';
import PropTypes from 'prop-types';
import { formed, holdUntil, isCovered, onCovered } from '../../animations/passage';
import { KIND } from '../../immersive/engine/shaders';
import { sorted } from '../../immersive/engine/sorting';
import { createStage } from '../../immersive/engine/stage';
import { caretOf } from './caret';
import { written } from './ink';
import { drawRobot } from './stillRobot';

const GATHER_MS = 2200;
const FLIGHT_MS = 2600;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (x) => x * x * (3 - 2 * x);
const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const standing = (size) => (rect, view) => [
  rect.left + rect.width / 2,
  rect.top - view.top + rect.height / 2,
  Math.min(rect.width, rect.height * 1.2) * size,
  1,
];

/**
 * The robot that reads along. It stands on `anchor`, and the page works the
 * same when it never arrives.
 */
const Reader = ({ ref, anchor, onAwake }) => {
  const canvas = useRef(null);
  const box = useRef(null);
  const robot = useRef(null);
  const awake = useEffectEvent(onAwake);

  useImperativeHandle(ref, () => ({
    lookAt: (field) => robot.current?.lookAt(field),
    nod: () => robot.current?.move('nod'),
    shake: () => robot.current?.move('shake'),
    /** Lets the words of `root` fly to the robot. False when they can't. */
    take: async (root) => robot.current?.take(root) ?? false,
    glad: (is) => robot.current?.glad(is),
    greet: () => robot.current?.greet(),
  }), []);

  useEffect(() => {
    const place = anchor.current;
    let stop = () => {};
    let gone = false;

    const flat = () => {
      const picture = document.createElement('canvas');
      picture.className = 'absolute inset-0 h-full w-full';
      place.append(picture);
      let smiles = false;
      const draw = () => drawRobot(picture, smiles).catch((error) => console.error(error));
      const watcher = new ResizeObserver(draw);
      watcher.observe(place);
      robot.current = {
        lookAt() {}, move() {}, greet() {}, take: () => false,
        glad(is) {
          smiles = is;
          draw();
        },
      };
      stop = () => {
        watcher.disconnect();
        picture.remove();
      };
    };

    const begin = () => {
      let stage = null;
      const drawn = new Promise((done) => {
        stage = createStage(canvas.current, {
          opens: false,
          kinds: [KIND.sky, KIND.robot, KIND.letter],
          after: formed,
          onFirst: done,
          onFail(error) {
            if (error) console.error(error);
            stop();
            flat();
            done();
          },
        });
      });
      if (!stage) {
        flat();
        return;
      }
      holdUntil(drawn);

      let way = 0;
      let flight = null;
      let field = null;
      let writes = false;
      let mouse = null;
      let gesture = null;
      let last = 0;
      let smiles = false;
      const first = { order: 0, kind: KIND.sky, fit: standing(0.5), layer: 0, section: box.current, anchor: place };
      stage.add(first);
      stage.add({ order: 1, kind: KIND.robot, fit: standing(1), section: box.current, anchor: place, mix: () => way });

      const fly = (duration, done) => {
        way = 0;
        flight = { start: 0, duration, done };
        stage.wake();
      };

      stage.animate((now, world) => {
        const step = Math.min(now - last, 50) / 1000;
        last = now;
        let moving = Boolean(flight);
        if (flight) {
          flight.start ||= now;
          const part = isStill() ? 1 : clamp((now - flight.start) / flight.duration, 0, 1);
          way = ease(part);
          if (part === 1) {
            const { done } = flight;
            flight = null;
            done?.();
          }
        }
        if (isStill()) {
          world.nod = [0, 0];
          return moving;
        }

        // It looks at what was used last: the words while typing, or else the mouse.
        const reads = writes && field?.isConnected;
        const goal = [0, 0];
        if (reads || mouse) {
          const { x, top: y } = reads ? caretOf(field) : mouse;
          const at = place.getBoundingClientRect();
          goal[0] = clamp(((x - at.left - at.width / 2) / innerWidth) * 0.7, -0.36, 0.36) - world.tilt[0];
          goal[1] = clamp(((at.top + at.height / 2 - y) / innerHeight) * 0.3, -0.12, 0.14) - world.tilt[1];
        }
        const follow = 1 - Math.exp(-step * 6);
        robot.current.turn = robot.current.turn.map((value, i) => value + (goal[i] - value) * follow);
        const { turn } = robot.current;
        moving ||= turn.some((value, i) => Math.abs(goal[i] - value) > 0.004);

        const more = [0, 0];
        if (gesture) {
          gesture.start ||= now;
          const t = (now - gesture.start) / 1000;
          if (gesture.name === 'shake') more[0] = 0.24 * Math.sin(t * 15) * Math.exp(-t * 3.4);
          else more[1] = -0.2 * Math.sin(t * 9) * Math.exp(-t * 3);
          if (t > 1.3) gesture = null;
          moving = true;
        }
        world.nod = [turn[0] + more[0], turn[1] + more[1]];
        return moving;
      });

      robot.current = {
        turn: [0, 0],
        lookAt(next) {
          field = next;
          writes = Boolean(next);
          stage.wake();
        },
        move(name) {
          gesture = { name, start: 0 };
          if (name === 'nod' && !smiles && !isStill()) stage.poke({ at: 1.5 });
          if (name === 'shake' && !smiles) stage.poke({ at: 3.3 }); // no smile left over
          stage.wake();
        },
        async take(root) {
          if (isStill()) return false;
          const view = canvas.current.getBoundingClientRect();
          const at = place.getBoundingClientRect();
          const here = at.top + at.height / 2 > view.top && at.bottom - at.height / 2 < innerHeight;
          const ink = await sorted('inkOf', written(root, view), !here);
          if (!ink || gone) return false;
          stage.letter(ink);
          first.kind = KIND.letter;
          first.layer = here ? 0 : 1;
          first.fit = standing(1);
          fly(FLIGHT_MS, () => {
            smiles = true;
            stage.poke({ stay: true });
          });
          return true;
        },
        glad(is) {
          smiles = is;
          stage.poke({ at: 3.3, stay: is });
        },
        greet: () => stage.poke({ stay: smiles }),
      };

      stage
        .robot()
        .then(() => {
          if (gone) return;
          awake();
          if (!flight && way < 1) fly(GATHER_MS);
        })
        .catch((error) => console.error(error));
      const forget = onCovered((covered) => stage.rest(covered));
      const onPointer = ({ pointerType, clientX: x, clientY: top }) => {
        if (pointerType === 'touch') return;
        mouse = { x, top };
        writes = false;
      };
      const onKey = () => {
        writes = Boolean(field);
      };
      addEventListener('pointermove', onPointer, { passive: true });
      addEventListener('keydown', onKey, { passive: true });
      stop = () => {
        removeEventListener('pointermove', onPointer);
        removeEventListener('keydown', onKey);
        forget();
        stage.destroy();
      };
    };

    // The letter comes first. The robot waits until the browser has nothing to do.
    // Coming from another page it starts at once, behind the galaxy.
    const wait = window.requestIdleCallback ?? ((run) => setTimeout(run, 200));
    const forgo = window.cancelIdleCallback ?? clearTimeout;
    const idle = isCovered() ? begin() : wait(begin, { timeout: 1200 });
    return () => {
      gone = true;
      if (idle) forgo(idle);
      robot.current = null;
      stop();
    };
  }, [anchor]);

  return (
    <div ref={box} aria-hidden='true' className='absolute inset-0 pointer-none'>
      <div className='sticky top-0 h-lvh w-full overflow-hidden'>
        <canvas ref={canvas} className='block h-full w-full' />
      </div>
    </div>
  );
};

Reader.propTypes = {
  ref: PropTypes.object,
  anchor: PropTypes.shape({ current: PropTypes.object }).isRequired,
  /** The robot is there and can be touched. */
  onAwake: PropTypes.func.isRequired,
};

export default Reader;
