import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createFlightFinder } from './flight';

const WAIT = 15000;

const never = () => () => {};
const canFeel = () =>
  typeof DeviceMotionEvent !== 'undefined' && window.isSecureContext && matchMedia('(pointer: coarse)').matches;

/**
 * Lets a visitor jump with the phone in the hand. `state` is one of
 * off, ready, armed, jumped, throw, none, refused and silent.
 */
export const usePhoneJump = (onJump) => {
  const able = useSyncExternalStore(never, canFeel, () => false);
  const [state, setState] = useState('ready');
  const stop = useRef(null);
  const asked = useRef(0);
  const latest = useRef(onJump);
  useEffect(() => {
    latest.current = onJump;
  }, [onJump]);
  useEffect(
    () => () => {
      asked.current += 1;
      stop.current?.();
    },
    []
  );

  const arm = useCallback(async () => {
    stop.current?.();
    asked.current += 1;
    const turn = asked.current;
    try {
      // Some browsers ask, and only inside a tap.
      const answer = await DeviceMotionEvent.requestPermission?.();
      // Tapped again, or left the page, while the question was open.
      if (turn !== asked.current) return undefined;
      if (answer && answer !== 'granted') return setState('refused');
    } catch {
      return turn === asked.current ? setState('refused') : undefined;
    }

    let felt = false;
    const end = (next) => {
      stop.current?.();
      setState(next);
    };
    const find = createFlightFinder((height) => {
      navigator.vibrate?.(40);
      end(height === null ? 'throw' : 'jumped');
      if (height !== null) latest.current(height);
    });
    const onMotion = (event) => {
      const { x, y, z } = event.accelerationIncludingGravity ?? {};
      if (typeof x !== 'number') return;
      felt = true;
      find(event.timeStamp / 1000, Math.hypot(x, y, z));
    };
    window.addEventListener('devicemotion', onMotion);
    const quiet = setTimeout(() => !felt && end('silent'), 1500);
    const late = setTimeout(() => end('none'), WAIT);
    stop.current = () => {
      window.removeEventListener('devicemotion', onMotion);
      clearTimeout(quiet);
      clearTimeout(late);
      stop.current = null;
    };
    return setState('armed');
  }, []);

  return [able ? state : 'off', arm];
};
