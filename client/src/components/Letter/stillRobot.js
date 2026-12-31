// The robot as a plain picture, for browsers without WebGL 2.

let file = null;

const load = async () => {
  const response = await fetch('/dots/robot-0.bin');
  if (!response.ok) throw new Error(`robot-0.bin answered ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
};

/** Draws it into the canvas, with a smile once the letter is there. */
export const drawRobot = async (canvas, glad) => {
  file ??= load().catch((error) => {
    file = null; // the next picture tries again
    throw error;
  });
  const bytes = await file;
  const { clientWidth, clientHeight } = canvas;
  const context = canvas.getContext('2d');
  if (!context || !clientWidth) return;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = clientWidth * ratio;
  canvas.height = clientHeight * ratio;
  context.scale(ratio, ratio);
  context.translate(clientWidth / 2, clientHeight / 2);
  const size = Math.min(clientWidth, clientHeight * 1.2);
  context.fillStyle = '#fff';
  for (let i = 0; i < bytes.length; i += 8) {
    const x = (bytes[i] | ((bytes[i + 1] & 15) << 8)) / 4095 - 0.5;
    const y = ((bytes[i + 1] >> 4) | (bytes[i + 2] << 4)) / 4095 - 0.5;
    const nx = bytes[i + 5] / 127.5 - 1;
    const ny = bytes[i + 6] / 127.5 - 1;
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lamp = Math.max(0, (nx * -0.55 + ny * 0.65 + nz * 0.55) / 1.015);
    const light = (bytes[i + 7] / 255) * (0.1 + 1.05 * lamp) + 0.16 * (1 - nz) ** 3;
    const e = light * size * 0.0032 * 2;
    const r = Math.max(0.6, e);
    context.globalAlpha = Math.min(1, e / r);
    context.fillRect(x * size - r, -y * size - r, 2 * r, 2 * r);
  }
  context.globalAlpha = 1;
  const bit = size * 0.013;
  [-1, 1].forEach((side) => {
    const x = (0.058 + side * 0.075) * size;
    const y = -0.09 * size;
    if (!glad) context.fillRect(x - 2 * bit, y - 3.8 * bit, 4 * bit, 7.6 * bit);
    else [-3, -2, -1, 0, 1, 2, 3].forEach((n) => context.fillRect(x + (n - 0.5) * bit, y + (Math.abs(n) - 1.5) * bit, bit, 1.6 * bit));
  });
};
