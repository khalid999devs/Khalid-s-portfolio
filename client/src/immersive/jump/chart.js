import { G, heightOf } from './model';

const TOP = 0.66; // metres at the upper edge, more for a higher jump
const WARM = '#f5c542';

/** Draws what the camera saw up to `until` seconds, and the two readings once known. */
export const drawChart = (canvas, { samples, flight, until, picture, gravity }) => {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, width, height);

  const start = -0.35;
  const end = (flight || 0.57) + 0.45;
  const ground = height - 14;
  const x = (t) => ((t - start) / (end - start)) * width;
  const top = Math.max(TOP, heightOf(flight || 0) * 1.15);
  const y = (m) => ground - (m / top) * (ground - 8);

  c.lineWidth = 1;
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.beginPath();
  c.moveTo(0, ground + 0.5);
  c.lineTo(width, ground + 0.5);
  c.stroke();

  if (picture?.jumps) {
    c.fillStyle = 'rgba(255,255,255,0.09)';
    c.fillRect(x(picture.from), 8, x(picture.to) - x(picture.from), ground - 8);
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.setLineDash([3, 5]);
    for (const t of [picture.from, picture.to]) {
      c.beginPath();
      c.moveTo(x(t), 8);
      c.lineTo(x(t), ground);
      c.stroke();
    }
    c.setLineDash([]);
  }

  if (gravity?.jumps) {
    c.strokeStyle = WARM;
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 48; i += 1) {
      const t = gravity.from + ((gravity.to - gravity.from) * i) / 48;
      const m = gravity.c + gravity.v * t - (G * t * t) / 2;
      if (i) c.lineTo(x(t), y(m));
      else c.moveTo(x(t), y(m));
    }
    c.stroke();
  }

  c.fillStyle = '#fff';
  for (const s of samples) {
    if (s.t > until) break;
    c.beginPath();
    c.arc(x(s.t), y(s.y), 2.6, 0, 6.2832);
    c.fill();
  }
};
