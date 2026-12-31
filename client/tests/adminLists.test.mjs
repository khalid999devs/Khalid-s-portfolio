import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createOrders, inOrder, movedTo, uploadEach } from '../src/utils/lists.js';

const settle = () => new Promise((done) => setTimeout(done, 1));

test('orders of one list go out one by one, and only the newest that waits', async () => {
  const sent = [];
  const answers = [];
  const order = createOrders((list, ids) => {
    sent.push([list, ids.join('')]);
    return new Promise((done, refuse) => answers.push({ done, refuse }));
  });
  const all = [order('a', [2, 1, 3], [1, 2, 3]), order('a', [2, 3, 1], [2, 1, 3]), order('a', [3, 2, 1], [2, 3, 1]), order('b', [9], [9])];
  await settle();
  assert.deepEqual(sent, [['a', '213'], ['b', '9']]);
  answers[0].done();
  await settle();
  assert.deepEqual(sent.at(-1), ['a', '321']);
  answers[1].done();
  answers[2].done();
  await Promise.all(all);
  assert.equal(sent.length, 3);
});

test('a refused order goes back to the last one the server took', async () => {
  let count = 0;
  const order = createOrders(async () => {
    count += 1;
    if (count > 1) throw new Error('No');
  });
  const first = order('a', [2, 1], [1, 2]);
  order('a', [1, 2], [2, 1]);
  await assert.rejects(first, (error) => {
    assert.deepEqual(error.saved, [2, 1]);
    return error.message === 'No';
  });
  // The next one starts fresh.
  await assert.rejects(order('a', [2, 1], [1, 2]), ({ saved }) => saved.join() === '1,2');
});

test('an order keeps what was added and forgets what was removed', () => {
  const items = [{ id: 1 }, { id: 3 }, { id: 4 }];
  assert.deepEqual(inOrder(items, [3, 2, 1]).map(({ id }) => id), [3, 1, 4]);
  assert.deepEqual(movedTo(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(movedTo(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
});

test('one refused file does not stop the others, a lost connection does', async () => {
  const refuse = (response) => {
    throw new Error(response ? 'Too large' : 'No connection', { cause: { response } });
  };
  const seen = [];
  const refused = await uploadEach(['a', 'b', 'c'], async (file, at) => {
    seen.push(`${file}${at}`);
    if (file === 'b') refuse({ status: 400 });
  });
  assert.deepEqual(seen, ['a0', 'b1', 'c2']);
  assert.deepEqual([refused.left, refused.wrong.message], [['b'], 'Too large']);

  const lost = await uploadEach(['a', 'b', 'c'], async (file) => file === 'b' && refuse());
  assert.deepEqual([lost.left, lost.wrong.message], [['b', 'c'], 'No connection']);
  assert.deepEqual(await uploadEach(['a'], async () => {}), { left: [], wrong: null });
});
