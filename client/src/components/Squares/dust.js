import { clamp, dice } from '../../utils/numbers';

// Lets a picture gather out of the same small squares the rest of the site is
// made of. Nothing reads pixels, so pictures from another origin work.

export const ROOM = 72; // how far the squares come from outside the frame, css px
const FLIGHT = 0.34; // of the whole time, for one square on its way
// The first squares are on their way before the picture begins.
const WAYS = {
  nothing: { from: -FLIGHT, lasts: 1100 },
  // The frame is full of waiting squares already.
  swarm: { from: 0, lasts: 750 },
  // Nine tenths of it are there and wait below the screen for `go`, the rest is still on its way.
  almost: { from: 0.69, lasts: 420, waits: true },
};
const MOST_PIXELS = 3.6e6;
const MOST_FLYING = 900;

const cellOf = (width) => (width < 480 ? 2 : width < 900 ? 3 : 4);

/** When the picture is there at a place of the frame, 0 to 1. It runs through in one soft current. */
const arrival = (x, y, seed) =>
  clamp(0.36 + 0.3 * (x - y) + 0.09 * Math.sin(5 * x + 3 * y) + 0.07 * Math.cos(7 * y - 2 * x) + 0.36 * (seed - 0.5));

/** The picture as large as the frame, cut like object-fit: cover. */
const cut = (image, width, height) => {
  const sheet = Object.assign(document.createElement('canvas'), { width, height });
  const pen = sheet.getContext('2d');
  pen.imageSmoothingQuality = 'high';
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
  pen.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  return sheet;
};

const waiting = [];
const begin = () => {
  waiting.shift()?.();
  if (waiting.length) requestAnimationFrame(begin);
};

/** Runs `job` in a frame of its own: to prepare one picture takes a slow phone most of a frame. Gives back a way to stop it. */
export const inTurn = (job) => {
  if (waiting.push(job) === 1) requestAnimationFrame(begin);
  return () => {
    const at = waiting.indexOf(job);
    if (at >= 0) waiting[at] = undefined; // keeps its turn, or a second round would start
  };
};

/**
 * Draws `image` on `canvas` until it is whole, then calls `onDone`. `out` is
 * what it comes out of, one of `WAYS`.
 */
export const gather = (canvas, image, { width, height, out = 'nothing', onDone }) => {
  const pen = canvas.getContext('2d');
  const full = [width + 2 * ROOM, height + 2 * ROOM];
  const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MOST_PIXELS / (full[0] * full[1])));
  [canvas.width, canvas.height] = full.map((side) => Math.round(side * ratio));
  const sheet = cut(image, Math.round(width * ratio), Math.round(height * ratio));

  const cell = cellOf(width);
  const [cols, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const mask = Object.assign(document.createElement('canvas'), { width: cols, height: rows });
  const maskPen = mask.getContext('2d');
  const image8 = maskPen.createImageData(cols, rows);
  const cells = new Uint32Array(image8.data.buffer);
  const due = Float32Array.from(cells, (_, i) => arrival((i % cols) / cols, Math.floor(i / cols) / rows, dice(i)));

  const flying = Array.from({ length: Math.min(MOST_FLYING, Math.round((width * height) / 420)) }, (_, i) => {
    const [x, y] = [dice(i + 0.31), dice(i + 0.57)];
    const turn = 2.6 + 1.3 * dice(i + 0.73);
    const far = 40 + 150 * dice(i + 0.91);
    return { x: x * width, y: y * height, dx: Math.cos(turn) * far, dy: Math.sin(turn) * far, due: arrival(x, y, 0.5), size: 1 + 2 * dice(i + 0.17) ** 3 };
  });

  const { from, lasts } = WAYS[out];
  let { waits } = WAYS[out];
  let start = 0;
  let request = 0;
  const clear = () => {
    canvas.width = 0; // gives the memory back
    canvas.height = 0;
  };
  const draw = (now) => {
    start ||= now;
    const t = from + ((now - start) / lasts) * (1 - from);
    if (t >= 1) {
      onDone();
      requestAnimationFrame(clear);
      return;
    }
    for (let i = 0; i < cells.length; i += 1) cells[i] = due[i] < t ? 0xffffffff : 0;
    maskPen.putImageData(image8, 0, 0);

    pen.setTransform(ratio, 0, 0, ratio, ROOM * ratio, ROOM * ratio);
    pen.clearRect(-ROOM, -ROOM, ...full);
    pen.imageSmoothingEnabled = false;
    pen.drawImage(mask, 0, 0, cols * cell, rows * cell);
    pen.globalCompositeOperation = 'source-in';
    pen.drawImage(sheet, 0, 0, width, height);
    pen.globalCompositeOperation = 'source-over';
    pen.fillStyle = '#fff';
    flying.forEach(({ x, y, dx, dy, due: lands, size }) => {
      const k = (t - lands + FLIGHT) / FLIGHT;
      if (k <= 0 || k >= 1) return;
      const left = (1 - k) * (1 - k);
      pen.globalAlpha = 0.85 * Math.min(1, 4 * k, 5 * (1 - k));
      pen.fillRect(x + dx * left, y + dy * left, size, size);
    });
    pen.globalAlpha = 1;
    request = waits ? 0 : requestAnimationFrame(draw);
  };
  request = requestAnimationFrame(draw);
  return {
    go() {
      if (!waits) return;
      waits = false;
      start = 0; // however long it waited
      request ||= requestAnimationFrame(draw);
    },
    stop() {
      cancelAnimationFrame(request);
      clear();
    },
  };
};
