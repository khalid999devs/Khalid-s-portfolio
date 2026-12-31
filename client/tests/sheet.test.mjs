import assert from 'node:assert/strict';
import { test } from 'node:test';
import { goals, sheetOf } from '../src/immersive/engine/sheet.js';

// Numbers drawn and dots along one side, for every kind of device.
const DEVICES = [[64, 200], [48, 200], [48, 141], [32, 100]];

test('every dot of the network has its own square of the sheet', () => {
  DEVICES.forEach(([n, side]) => {
    const sheet = sheetOf(n, side);
    const taken = new Set();
    for (let id = 0; id < side * side; id += 1) taken.add(sheet[id * 4] * 256 + sheet[id * 4 + 1]);
    assert.equal(taken.size, side * side);
  });
});

test('no dot has a long way from the sheet to the network', () => {
  DEVICES.forEach(([n, side]) => {
    const sheet = sheetOf(n, side);
    const to = goals(n, side);
    let sum = 0;
    for (let id = 0; id < side * side; id += 1) {
      const way = Math.hypot(sheet[id * 4] / (side - 1) - 0.5 - to[id * 2], sheet[id * 4 + 1] / (side - 1) - 0.5 - to[id * 2 + 1]);
      assert.ok(way < 0.4, `dot ${id} of ${side} goes ${way.toFixed(2)}`);
      sum += way;
    }
    assert.ok(sum / (side * side) < 0.11, `${side}: ${(sum / (side * side)).toFixed(3)} on average`);
  });
});
