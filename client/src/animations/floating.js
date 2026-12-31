const STIFF = 13;
const DAMP = 0.82;
const TILT = 4;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Lets `node` follow a point as if it hung on a string: a bit late, and it leans into the way. */
export const createFloating = (node) => {
  const axes = [0, 1].map(() => ({ at: 0, goal: 0, speed: 0 }));
  let request = 0;
  let last = 0;

  const draw = () => {
    const [x, y] = axes;
    node.style.transform = `translate3d(${x.at}px, ${y.at}px, 0) rotate(${clamp(x.speed / 160, -TILT, TILT)}deg)`;
  };
  const frame = (now) => {
    const step = Math.min(now - last, 32) / 1000;
    last = now;
    axes.forEach((axis) => {
      axis.speed += (STIFF * STIFF * (axis.goal - axis.at) - 2 * STIFF * DAMP * axis.speed) * step;
      axis.at += axis.speed * step;
    });
    const rests = axes.every(({ at, goal, speed }) => Math.abs(goal - at) < 0.2 && Math.abs(speed) < 2);
    if (rests) axes.forEach((axis) => Object.assign(axis, { at: axis.goal, speed: 0 }));
    draw();
    request = rests ? 0 : requestAnimationFrame(frame);
  };

  return {
    to(...point) {
      axes.forEach((axis, i) => {
        axis.goal = point[i];
      });
      if (request) return;
      last = performance.now();
      request = requestAnimationFrame(frame);
    },
    jump(...point) {
      axes.forEach((axis, i) => Object.assign(axis, { at: point[i], goal: point[i], speed: 0 }));
      draw();
    },
    stop() {
      cancelAnimationFrame(request);
      request = 0;
    },
  };
};
