#!/usr/bin/env node
// Writes src/share/letters.json: the outlines of the two fonts of the share
// pictures. An SVG renderer without a browser only finds fonts installed on its
// machine, a path looks the same everywhere. Run by hand when a font changes:
//
//   node scripts/build-letters.mjs        needs hb-shape (HarfBuzz) for the kerning

import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const FONTS = { plain: 'PPNeueMontreal-Medium', loud: 'RoxboroughCF-RegularItalic' };

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const WANTED = [
  ...range(0x20, 0x7e), ...range(0xa1, 0xff), 0x131, 0x152, 0x153, 0x160, 0x161, 0x17d, 0x17e, 0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e,
  0x2022, 0x2026, 0x20ac, 0x2122, 0x2212,
];

// Tag numbers of the WOFF2 table directory.
const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB'];

const tablesOf = (woff) => {
  let at = 48;
  const number = () => {
    let value = 0;
    for (;;) {
      const byte = woff[at++];
      value = value * 128 + (byte & 127);
      if (byte < 128) return value;
    }
  };
  const list = range(1, woff.readUInt16BE(12)).map(() => {
    const flags = woff[at++];
    if ((flags & 63) === 63) throw new Error('a table with its own tag');
    const tag = TAGS[flags & 63];
    const size = number();
    const changed = tag === 'glyf' || tag === 'loca' ? flags >> 6 !== 3 : flags >> 6 !== 0;
    return { tag, size: changed ? number() : size };
  });
  const all = brotliDecompressSync(woff.subarray(at, at + woff.readUInt32BE(20)));
  let from = 0;
  return Object.fromEntries(list.map(({ tag, size }) => [tag, all.subarray(from, (from += size))]));
};

const glyphOfLetter = (cmap) => {
  const found = new Map();
  for (let i = 0; i < cmap.readUInt16BE(2); i += 1) {
    const at = cmap.readUInt32BE(8 + i * 8);
    if (cmap.readUInt16BE(at) !== 4) continue;
    const count = cmap.readUInt16BE(at + 6) / 2;
    for (let s = 0; s < count; s += 1) {
      const end = cmap.readUInt16BE(at + 14 + s * 2);
      const starts = at + 16 + count * 2 + s * 2;
      const start = cmap.readUInt16BE(starts);
      const delta = cmap.readUInt16BE(starts + count * 2);
      const offsets = starts + count * 4;
      const offset = cmap.readUInt16BE(offsets);
      for (let code = start; code <= end && code < 0xffff; code += 1) {
        const glyph = offset ? cmap.readUInt16BE(offsets + offset + (code - start) * 2) : code;
        if (glyph) found.set(code, (glyph + delta) & 0xffff);
      }
    }
  }
  return found;
};

/** The contours of every glyph, from the glyf table as WOFF2 packs it. */
const outlinesOf = (glyf) => {
  const total = glyf.readUInt16BE(4);
  const sizes = range(0, 6).map((i) => glyf.readUInt32BE(8 + i * 4));
  let from = 36;
  const [contours, points, flags, coordinates, composites] = sizes.map((size) => ({ data: glyf.subarray(from, (from += size)), at: 0 }));
  const byte = (stream) => stream.data[stream.at++];
  const short = (stream) => byte(stream) * 256 + byte(stream);
  const signed = (stream) => (short(stream) << 16) >> 16;
  const packed = (stream) => {
    const code = byte(stream);
    if (code === 253) return short(stream);
    if (code === 255) return 253 + byte(stream);
    if (code === 254) return 506 + byte(stream);
    return code;
  };
  const sign = (flag, value) => (flag & 1 ? value : -value);
  const step = (flag) => {
    const n = flag & 127;
    if (n < 10) return [0, sign(n, ((n & 14) << 7) + byte(coordinates))];
    if (n < 20) return [sign(n, (((n - 10) & 14) << 7) + byte(coordinates)), 0];
    if (n < 84) {
      const b = n - 20;
      const c = byte(coordinates);
      return [sign(n, 1 + (b & 0x30) + (c >> 4)), sign(n >> 1, 1 + ((b & 0x0c) << 2) + (c & 15))];
    }
    if (n < 120) {
      const b = n - 84;
      return [sign(n, 1 + (Math.floor(b / 12) << 8) + byte(coordinates)), sign(n >> 1, 1 + ((Math.floor((b % 12) / 4)) << 8) + byte(coordinates))];
    }
    const [a, b, c] = [byte(coordinates), byte(coordinates), byte(coordinates)];
    if (n < 124) return [sign(n, (a << 4) + (b >> 4)), sign(n >> 1, ((b & 15) << 8) + c)];
    return [sign(n, (a << 8) + b), sign(n >> 1, (c << 8) + byte(coordinates))];
  };

  const glyphs = [];
  for (let i = 0; i < total; i += 1) {
    const count = signed(contours);
    if (count === 0) glyphs.push([]);
    else if (count > 0) {
      const lengths = range(1, count).map(() => packed(points));
      let [x, y] = [0, 0];
      glyphs.push(
        lengths.map((length) =>
          range(1, length).map(() => {
            const flag = byte(flags);
            const [dx, dy] = step(flag);
            x += dx;
            y += dy;
            return { x, y, on: flag < 128 };
          })
        )
      );
      packed(coordinates); // the length of the hinting, which nothing here reads
    } else {
      const parts = [];
      let more = true;
      let hints = false;
      while (more) {
        const flag = short(composites);
        const glyph = short(composites);
        const [dx, dy] = flag & 1 ? [signed(composites), signed(composites)] : [(byte(composites) << 24) >> 24, (byte(composites) << 24) >> 24];
        if (flag & (8 | 64 | 128)) throw new Error('a scaled part in a glyph');
        parts.push({ glyph, dx, dy });
        hints ||= Boolean(flag & 256);
        more = Boolean(flag & 32);
      }
      if (hints) packed(coordinates);
      glyphs.push({ parts });
    }
  }
  const whole = (glyph) =>
    Array.isArray(glyph)
      ? glyph
      : glyph.parts.flatMap(({ glyph: at, dx, dy }) => whole(glyphs[at]).map((contour) => contour.map(({ x, y, on }) => ({ x: x + dx, y: y + dy, on }))));
  return glyphs.map(whole);
};

// TrueType leaves out a point that lies halfway between two others.
const pathOf = (contours) =>
  contours
    .filter((contour) => contour.length > 1)
    .map((contour) => {
      const half = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
      const full = contour.flatMap((point, i) => {
        const next = contour[(i + 1) % contour.length];
        return point.on || next.on ? [point] : [point, half(point, next)];
      });
      const first = full.findIndex(({ on }) => on);
      const ring = [...full.slice(first), ...full.slice(0, first), full[first]];
      const put = ({ x, y }) => `${x} ${-y}`;
      let path = `M${put(ring[0])}`;
      for (let i = 1; i < ring.length; i += 1) {
        if (ring[i].on) path += `L${put(ring[i])}`;
        else path += `Q${put(ring[i])} ${put(ring[(i += 1)])}`;
      }
      return `${path}Z`;
    })
    .join('');

// HarfBuzz reads no WOFF2. For distances it needs no outlines.
const asSfnt = (tables) => {
  const kept = Object.entries(tables).filter(([tag]) => !['glyf', 'loca', 'GSUB'].includes(tag)).sort(([a], [b]) => (a < b ? -1 : 1));
  const head = Buffer.alloc(12 + kept.length * 16);
  head.writeUInt32BE(0x00010000, 0);
  head.writeUInt16BE(kept.length, 4);
  let at = head.length;
  const bodies = kept.map(([tag, data], i) => {
    head.write(tag, 12 + i * 16, 'latin1');
    head.writeUInt32BE(at, 20 + i * 16);
    head.writeUInt32BE(data.length, 24 + i * 16);
    const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
    at += padded.length;
    return padded;
  });
  return Buffer.concat([head, ...bodies]);
};

const folder = mkdtempSync(join(tmpdir(), 'letters-'));
const letters = {};
for (const [name, font] of Object.entries(FONTS)) {
  const tables = tablesOf(readFileSync(file(`public/Fonts/${font}.woff2`)));
  const glyphs = glyphOfLetter(tables.cmap);
  const outlines = outlinesOf(tables.glyf);
  const measured = tables.hhea.readUInt16BE(34);
  const wide = (glyph) => tables.hmtx.readUInt16BE(Math.min(glyph, measured - 1) * 4);
  const codes = WANTED.filter((code) => glyphs.has(code));
  const shapes = {};
  codes.forEach((code) => {
    const glyph = glyphs.get(code);
    shapes[String.fromCodePoint(code)] = [wide(glyph), pathOf(outlines[glyph])];
  });

  const ttf = join(folder, `${name}.ttf`);
  writeFileSync(ttf, asSfnt(tables));
  // Pairs somebody writes. Accents would only make the file bigger.
  const paired = codes.filter((code) => code < 0x7f || code === 0x2019).map((code) => String.fromCodePoint(code));
  const pairs = paired.flatMap((a) => paired.map((b) => a + b));
  writeFileSync(join(folder, 'pairs.txt'), `${pairs.join('\n')}\n`);
  const lines = execFileSync('hb-shape', ['--text-file', join(folder, 'pairs.txt'), '--no-glyph-names', '--no-clusters', '--features=-liga,-calt', ttf], { encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n');
  if (lines.length !== pairs.length) throw new Error(`${lines.length} answers for ${pairs.length} pairs`);
  const kerning = {};
  lines.forEach((line, i) => {
    const [, first] = /^\[\d+(?:@[-\d,]+)?\+(-?\d+)/.exec(line);
    const by = Number(first) - shapes[pairs[i][0]][0];
    if (by) kerning[pairs[i]] = by;
  });

  letters[name] = { em: tables.head.readUInt16BE(18), shapes, kerning };
  console.log(`${name}: ${codes.length} letters, ${Object.keys(kerning).length} pairs`);
}
rmSync(folder, { recursive: true });
writeFileSync(file('src/share/letters.json'), `${JSON.stringify(letters)}\n`);
