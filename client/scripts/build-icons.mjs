#!/usr/bin/env node
// Draws the KA icons, every square on whole pixels.
//
//   node scripts/build-icons.mjs

import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { CELLS, HEIGHT, TONES, WIDTH } from '../src/components/Logo/mark.js';

const GROUND = '#0b0b0c';
const out = (name) => new URL(`../public/${name}`, import.meta.url);
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** `cell` px for a square of the grid, `gap` of them left free. */
const png = (size, cell, gap = 0) => {
  const row = size * 3 + 1;
  const bytes = Buffer.alloc(row * size);
  const fill = (left, top, width, colour) => {
    for (let y = top; y < top + width; y += 1)
      for (let x = left; x < left + width; x += 1) bytes.set(rgb(colour), y * row + 1 + x * 3);
  };
  fill(0, 0, size, GROUND);
  const left = Math.floor((size - WIDTH * cell + gap) / 2);
  const top = Math.floor((size - HEIGHT * cell + gap) / 2);
  CELLS.forEach(({ x, y, tone }) => fill(left + x * cell, top + y * cell, cell - gap, TONES[tone]));

  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const head = Buffer.alloc(4);
    const tail = Buffer.alloc(4);
    head.writeUInt32BE(data.length);
    tail.writeUInt32BE(crc32(body));
    return Buffer.concat([head, body, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(bytes, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

const ico = (images) => {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let at = head.length;
  images.forEach(({ size, data }, i) => {
    const o = 6 + i * 16;
    head.set([size, size, 0, 0, 1, 0, 24, 0], o);
    head.writeUInt32LE(data.length, o + 8);
    head.writeUInt32LE(at, o + 12);
    at += data.length;
  });
  return Buffer.concat([head, ...images.map(({ data }) => data)]);
};

const small = [
  { size: 16, data: png(16, 1) },
  { size: 32, data: png(32, 2) },
  { size: 48, data: png(48, 4, 1) },
];
writeFileSync(out('favicon.ico'), ico(small));
writeFileSync(out('favicon-16x16.png'), small[0].data);
writeFileSync(out('favicon-32x32.png'), small[1].data);
writeFileSync(out('favicon-96x96.png'), png(96, 7, 1));
writeFileSync(out('apple-touch-icon.png'), png(180, 13, 2));
writeFileSync(out('android-chrome-192x192.png'), png(192, 13, 2));
writeFileSync(out('android-chrome-512x512.png'), png(512, 34, 5));

// 16 units, so the squares stay sharp where a browser draws it at 16 or 32 px.
const squares = CELLS.map(({ x, y, tone }) => `<path fill="${TONES[tone]}" d="M${x + 2} ${y + 4}h1v1h-1z"/>`);
writeFileSync(
  out('favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="${GROUND}" d="M0 0h16v16H0z"/>${squares.join('')}</svg>\n`
);
