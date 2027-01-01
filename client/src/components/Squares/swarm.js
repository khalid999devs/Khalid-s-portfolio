import { CALM, levelNow, LIGHT } from '../../animations/level';
import { clamp, dice } from '../../utils/numbers';

const COMES_S = 0.9; // until the squares have found their way
const CELL = 9; // where they line up for a moment, css px
const LOOSE = 13; // how far one drifts from its place, css px
const FEW = 0.3; // of the squares at the beginning
const THICKENS_S = 5; // after this two thirds of the rest have come

/** Spread over the whole frame, and every third one along its edges, so the shape of the picture is there already. */
const squaresOf = (width, height, most, seed) =>
  Array.from({ length: Math.min(most, Math.round((width * height) / 75)) }, (_, n) => {
    const i = n + seed;
    let [x, y] = [dice(i + 0.21), dice(i + 0.57)];
    const edge = n % 3 === 0;
    if (edge) {
      const along = dice(i + 0.33) * (width + height);
      const far = dice(i + 0.77) > 0.5 ? 1 : 0;
      [x, y] = along < width ? [along / width, far] : [far, (along - width) / height];
    }
    return {
      x: x * (width - 2),
      y: y * (height - 2),
      edge,
      phase: 6.283 * dice(i + 0.71),
      size: 1.1 + 1.5 * dice(i + 0.83) ** 3,
      light: (edge ? 0.45 : 0.3) + 0.45 * dice(i + 0.93),
    };
  });

const lined = (at) => Math.round(at / CELL) * CELL;

/**
 * Squares in the shape of a picture that is still on the way. They drift, get
 * denser the longer it takes, and again and again a wave lines some of them up
 * into the beginning of a picture, which then falls apart. It goes on like that
 * for as long as nothing comes. It draws only while it is on screen, and
 * `onSeen` hears about that. Gives back a way to stop.
 */
export const swarm = (canvas, onSeen) => {
  const pen = canvas.getContext('2d');
  const still = levelNow() === CALM || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [most, sharp] = levelNow() > LIGHT ? [3600, 2] : [900, 1];
  const ratio = Math.min(devicePixelRatio || 1, sharp);
  // Two frames beside each other don't move alike.
  const own = Math.floor(Math.random() * 9999);
  let squares = [];
  let [width, height] = [0, 0];
  let seen = false;
  let start = 0;
  let request = 0;

  const draw = (now) => {
    start ||= now;
    const t = still ? COMES_S : (now - start) / 1000;
    const here = clamp(t / COMES_S);
    const far = (1 - here) ** 3;
    const thick = 1 - Math.exp(-t / THICKENS_S);
    const count = squares.length * (FEW + (1 - FEW) * thick);
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#fff';
    for (let i = 0; i < count; i += 1) {
      const { x, y, edge, phase, size, light } = squares[i];
      const order = Math.max(0, Math.sin(2.1 * t - 5 * (x / width) - 2.4 * (y / height) + own + 0.5 * Math.sin(phase))) ** (3 - 1.5 * thick);
      const loose = (edge ? 0.16 : 1) * LOOSE * (1 - order);
      const left = x + Math.sin(0.9 * t + phase + y / 60) * loose - (width / 2 - x) * 0.5 * far;
      const top = y + Math.cos(0.7 * t + 1.7 * phase + x / 70) * loose - (height / 2 - y) * 0.5 * far;
      const k = edge ? 0 : 0.85 * order;
      const side = size + order * (1 + 2.5 * thick);
      // The last one is only just coming.
      pen.globalAlpha = here * Math.min(1, light + 0.5 * order) * Math.min(1, (count - i) / 40);
      pen.fillRect(left + (lined(x) - left) * k, top + (lined(y) - top) * k, side, side);
    }
    request = still || !seen ? 0 : requestAnimationFrame(draw);
  };
  const wake = () => {
    if (seen && width) request ||= requestAnimationFrame(draw);
  };

  const fits = new ResizeObserver(() => {
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    [canvas.width, canvas.height] = [width, height].map((side) => Math.round(side * ratio));
    squares = squaresOf(width, height, most, own);
    wake();
  });
  const view = new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    onSeen?.(seen);
    wake();
  });
  fits.observe(canvas);
  view.observe(canvas);
  return () => {
    cancelAnimationFrame(request);
    fits.disconnect();
    view.disconnect();
    onSeen?.(false);
    canvas.width = 0; // gives the memory back
  };
};
