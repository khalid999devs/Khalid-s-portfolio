import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';
import { EMPTY } from '../src/components/Letter/answers.js';

// The bundler finds files without their ending and knows the address of the server.
registerHooks({
  resolve(name, context, next) {
    if (name.endsWith('/axios/requests')) {
      return { url: 'data:text/javascript,export const serverOrigin = "https://api.test"', shortCircuit: true };
    }
    return next(/\/[a-z]+$/i.test(name) ? `${name}.js` : name, context);
  },
});
const { sendLetter } = await import('../src/components/Letter/send.js');

const DRAFT = { ...EMPTY, name: 'Ann', email: 'ann@example.com', message: 'Hello' };
const { fetch } = globalThis;
let bodies = [];
const answerWith = (make) => {
  bodies = [];
  globalThis.fetch = async (_, { body }) => {
    bodies.push(JSON.parse(body));
    return make();
  };
};
const json = (status, body) => () => new Response(JSON.stringify(body), { status });

afterEach(() => {
  globalThis.fetch = fetch;
});

test('a login page of a hotel network is not a sent message', async () => {
  answerWith(() => new Response('<h1>Welcome to our Wi-Fi</h1>', { status: 200 }));
  assert.deepEqual(await sendLetter('other', DRAFT, 0), { why: 'server' });
});

test('each trouble has its own reason', async () => {
  for (const [make, answer] of [
    [json(429, {}), { why: 'often' }],
    [json(500, {}), { why: 'server' }],
    [json(413, { msg: 'Too large' }), { why: 'server' }],
    [json(400, { field: 'email' }), { why: 'field', field: 'email' }],
  ]) {
    answerWith(make);
    assert.deepEqual(await sendLetter('other', DRAFT, 0), answer);
  }
});

test('a second try after a lost answer is the same message, a new one is not', async () => {
  answerWith(() => {
    throw new TypeError('Failed to fetch');
  });
  await sendLetter('other', DRAFT, 0);
  const [lost] = bodies;
  answerWith(json(201, { succeed: true }));
  assert.deepEqual(await sendLetter('other', DRAFT, 0), { sent: true });
  assert.equal(bodies[0].key, lost.key);
  await sendLetter('other', DRAFT, 0);
  assert.notEqual(bodies[1].key, lost.key);
});
