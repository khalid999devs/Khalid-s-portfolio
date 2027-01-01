// A word made of fine dots, on a plain 2D canvas. It gathers out of a small
// galaxy, the mouse pushes it apart and it finds back.

const STIFF = 7;
const DAMP = 0.78;
const REACH = 90; // of the mouse, css px
const PUSH = 5200;
const LIGHTS = [0.45, 0.7, 0.9, 1];

const dice = (n) => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Where the letters are, as [x, y] of single pixels. */
const inkOf = (text, font, width, height) => {
  const sheet = Object.assign(document.createElement('canvas'), { width, height });
  const pen = sheet.getContext('2d', { willReadFrequently: true });
  pen.font = `${font.style} 100px ${font.family}`;
  const { actualBoundingBoxLeft: l, actualBoundingBoxRight: r, actualBoundingBoxAscent: a, actualBoundingBoxDescent: d } = pen.measureText(text);
  const size = Math.min((width * 0.98) / (l + r), (height * 0.9) / (a + d));
  pen.font = `${font.style} ${size * 100}px ${font.family}`;
  pen.fillText(text, l * size, (height + (a - d) * size) / 2);
  const { data } = pen.getImageData(0, 0, width, height);
  const ink = [];
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) ink.push((i - 3) / 4);
  return ink;
};

export const createLetters = (canvas, text, font, { still = false, most = 12000 } = {}) => {
  const pen = canvas.getContext('2d');
  const mouse = { x: 0, y: 0, power: 0, goal: 0 };
  let [width, height, ratio, count] = [0, 0, 1, 0];
  let [home, at, speed, wait, look] = [];
  let request = 0;
  let last = 0;
  let age = 0;
  let onScreen = true;

  const paint = () => {
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#fff';
    LIGHTS.forEach((light, l) => {
      pen.globalAlpha = light;
      for (let i = l; i < count; i += LIGHTS.length) {
        const s = look[i];
        pen.fillRect(at[2 * i] - s / 2, at[2 * i + 1] - s / 2, s, s);
      }
    });
  };

  const frame = (now) => {
    const step = last ? Math.min(now - last, 32) / 1000 : 1 / 60;
    last = now;
    age += step;
    mouse.power += (mouse.goal - mouse.power) * (1 - Math.exp(-step * (mouse.goal ? 8 : 3)));
    let moves = mouse.power > 0.01;
    for (let i = 0; i < count; i += 1) {
      const [x, y] = [2 * i, 2 * i + 1];
      // Until its turn comes a dot goes round with the galaxy.
      const pull = Math.min(1, Math.max(0, (age - wait[i]) * 1.6));
      const [dx, dy] = [home[x] - at[x], home[y] - at[y]];
      let [fx, fy] = [STIFF * STIFF * dx * pull, STIFF * STIFF * dy * pull];
      if (pull < 1) {
        const [cx, cy] = [at[x] - width / 2, (at[y] - height / 2) * 2.6];
        fx += -cy * 0.9 * (1 - pull);
        fy += (cx * 0.9 * (1 - pull)) / 2.6;
      }
      if (mouse.power > 0.01) {
        const [mx, my] = [at[x] - mouse.x, at[y] - mouse.y];
        const far = Math.hypot(mx, my);
        if (far < REACH && far > 0.01) {
          const f = (PUSH * mouse.power * (1 - far / REACH) ** 2) / far;
          fx += mx * f;
          fy += my * f;
        }
      }
      const drag = 2 * STIFF * DAMP * Math.max(0.12, pull);
      speed[x] += (fx - drag * speed[x]) * step;
      speed[y] += (fy - drag * speed[y]) * step;
      at[x] += speed[x] * step;
      at[y] += speed[y] * step;
      moves ||= pull < 1 || Math.abs(dx) + Math.abs(dy) > 0.15;
    }
    paint();
    request = moves && onScreen ? requestAnimationFrame(frame) : 0;
    if (!request) last = 0;
  };
  const wake = () => {
    if (!request && !still && onScreen && count) request = requestAnimationFrame(frame);
  };

  const resize = () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h || (w === width && h === height)) return;
    [width, height] = [w, h];
    ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ink = inkOf(text, font, w, h);
    const next = Math.min(most, Math.round(ink.length / 4));
    // Letters too large for the dots get bigger ones, or they would hardly show.
    const thin = Math.min(1.7, Math.sqrt(Math.max(1, ink.length / 4 / most)));
    const first = !home;
    const before = at;
    const had = count;
    count = next;
    [home, at, speed] = [0, 0, 0].map(() => new Float32Array(2 * count));
    [wait, look] = [0, 0].map(() => new Float32Array(count));
    for (let i = 0; i < count; i += 1) {
      const pixel = ink[Math.floor(dice(i) * ink.length)];
      home[2 * i] = (pixel % w) + dice(i + 0.3);
      home[2 * i + 1] = Math.floor(pixel / w) + dice(i + 0.6);
      look[i] = (1 + 1.4 * dice(i + 0.8) ** 3) * thin;
      if (first && !still) {
        // Two arms, seen from the side and never cut off.
        const r = 0.04 + 0.5 * dice(i + 0.4) ** 0.8;
        const turn = (i % 2) * Math.PI + 4 * Math.log(r + 0.1) + (dice(i + 0.5) - 0.5) * 0.9;
        at[2 * i] = w / 2 + Math.cos(turn) * r * w * 0.9;
        at[2 * i + 1] = h / 2 + Math.sin(turn) * r * Math.min(w * 0.34, h * 0.88);
        wait[i] = 0.25 + 0.9 * (home[2 * i] / w) * 0.6 + 0.45 * dice(i + 0.9);
      } else if (had && !still) {
        at[2 * i] = before[2 * (i % had)];
        at[2 * i + 1] = before[2 * (i % had) + 1];
      } else {
        at[2 * i] = home[2 * i];
        at[2 * i + 1] = home[2 * i + 1];
      }
    }
    if (still) paint();
    wake();
  };

  const onMove = (event) => {
    if (event.pointerType === 'touch' && !event.isPrimary) return;
    const box = canvas.getBoundingClientRect();
    mouse.x = event.clientX - box.left;
    mouse.y = event.clientY - box.top;
    mouse.goal = 1;
    wake();
  };
  const onLeave = () => {
    mouse.goal = 0;
  };

  const size = new ResizeObserver(resize);
  size.observe(canvas);
  const view = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    wake();
  });
  view.observe(canvas);
  canvas.addEventListener('pointermove', onMove);
  ['pointerleave', 'pointercancel'].forEach((type) => canvas.addEventListener(type, onLeave));

  return () => {
    cancelAnimationFrame(request);
    size.disconnect();
    view.disconnect();
    canvas.removeEventListener('pointermove', onMove);
    ['pointerleave', 'pointercancel'].forEach((type) => canvas.removeEventListener(type, onLeave));
  };
};
