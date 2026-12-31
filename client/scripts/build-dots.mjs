#!/usr/bin/env node
// Packs point clouds for src/immersive. Four bytes a point: x and y in 12 bits
// each, brightness in 8, which the shader reads straight from the texture.
//
//   node scripts/build-dots.mjs <folder with portrait.bin> 
//
// The first quarter, the first half and all of the points are each an even
// picture (verification/portrait), so each file is simply the next part.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/dots');
const source = process.argv[2];
if (!source) {
  console.error('usage: build-dots.mjs <source folder>');
  process.exit(1);
}

const FRAME = 800;
const CLOUDS = [{ name: 'portrait', stride: 3, energy: 3.5 }];

mkdirSync(OUT, { recursive: true });

for (const { name, stride, energy } of CLOUDS) {
  const file = readFileSync(resolve(source, `${name}.bin`));
  const raw = new Float32Array(file.buffer, file.byteOffset, file.length / 4);
  const count = raw.length / stride;

  const pack = (keep) => {
    const bytes = [];
    for (let i = 0; i < count; i += 1) {
      if (!keep(i)) continue;
      const x = Math.min(4095, Math.max(0, Math.round((raw[i * stride] / FRAME) * 4095)));
      const y = Math.min(4095, Math.max(0, Math.round((raw[i * stride + 1] / FRAME) * 4095)));
      const e = Math.min(255, Math.round((raw[i * stride + 2] / energy) * 255));
      bytes.push(x & 255, (x >> 8) | ((y & 15) << 4), y >> 4, e);
    }
    return Uint8Array.from(bytes);
  };

  // Shuffled, so a file that arrives sharpens the whole face at once.
  let seed = 7;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const shuffled = (bytes) => {
    const dots = new Uint32Array(bytes.buffer);
    for (let i = dots.length - 1; i > 0; i -= 1) {
      const k = Math.floor(random() * (i + 1));
      [dots[i], dots[k]] = [dots[k], dots[i]];
    }
    return bytes;
  };

  const parts = [pack((i) => i < count / 4), pack((i) => i >= count / 4 && i < count / 2), pack((i) => i >= count / 2)].map(shuffled);
  parts.forEach((part, i) => writeFileSync(resolve(OUT, `${name}-${i}.bin`), part));
  console.log(`${name}: ${parts.map((part) => part.length / 4).join(' + ')} points`);
}
