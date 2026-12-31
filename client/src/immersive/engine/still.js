const PARTS = [0, 1, 2];
const smooth = (from, to, value) => {
  const k = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** The light of cloud() in shaders.js, with the lamp where it rests. */
const shadeAt = (x, y) => {
  const head = smooth(0.88, 0.56, y);
  const across = ((x - 0.5) / 0.775) * (1 - head) + ((x - 0.485) / 0.27) * head;
  const down = ((y - 1.12) / 0.525) * (1 - head) + ((y - 0.4) / 0.38) * head;
  const lit = 0.26 + 0.62 * smooth(-0.8, 0.3, across * 0.62 - down * 0.4);
  const gone = smooth(0.6, 0.76, x) * smooth(0.56, 0.68, y);
  return lit * (1 - 0.88 * gone) * smooth(0.98, 0.78, y) * smooth(0, 0.16, x);
};

// The portrait as a plain picture, for browsers without WebGL 2.
export const drawStill = (canvas) => {
  let gone = false;
  let files = [];
  const draw = () => {
    const context = files.length ? canvas.getContext('2d') : null;
    if (!context) return;
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    context.scale(ratio, ratio);
    const size = Math.min(w, h * 0.74);
    context.fillStyle = '#ebebeb';
    files.forEach((b) => {
      for (let i = 0; i < b.length; i += 4) {
        const x = (b[i] | ((b[i + 1] & 15) << 8)) / 4095;
        const y = ((b[i + 1] >> 4) | (b[i + 2] << 4)) / 4095;
        const e = (b[i + 3] / 255) * shadeAt(x, y) * size * 0.0032;
        const r = Math.max(0.56, e);
        const side = 1.78 * r;
        context.globalAlpha = Math.min(1, e / r);
        context.fillRect(w / 2 + (x - 0.5) * size - side / 2, h * 0.07 + y * size - side / 2, side, side);
      }
    });
  };

  const load = async (part) => {
    const response = await fetch(`/dots/portrait-${part}.bin`);
    if (!response.ok) throw new Error(`The portrait did not arrive: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
  };
  // Each file is a whole picture and the next ones make it finer, so one is enough.
  Promise.allSettled(PARTS.map(load)).then((answers) => {
    if (gone) return;
    files = answers.filter(({ value }) => value).map(({ value }) => value);
    answers.forEach(({ reason }) => reason && console.error(reason));
    draw();
  });
  const watcher = new ResizeObserver(draw);
  watcher.observe(canvas);
  return () => {
    gone = true;
    watcher.disconnect();
  };
};
