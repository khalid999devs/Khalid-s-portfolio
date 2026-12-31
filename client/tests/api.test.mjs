import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { afterEach, test } from 'node:test';

// The bundler finds files without their ending and knows the build flags.
const FLAGS = {
  '/axios/requests': 'export const serverOrigin = "https://api.test"; export const reqs = { GET_PROJECT: "/api/projects" }',
  '../config': 'export const isUpwork = false',
};
registerHooks({
  resolve(name, context, next) {
    const flag = Object.keys(FLAGS).find((end) => name.endsWith(end));
    if (flag) return { url: `data:text/javascript,${FLAGS[flag]}`, shortCircuit: true };
    return next(/^\.\.?\/[^.]+$/.test(name) ? `${name}.js` : name, context);
  },
});
const { HttpError, request } = await import('../src/api/http.js');
const { fetchProjects, prefetchProject, takeProject } = await import('../src/api/public.js');

const { fetch } = globalThis;
afterEach(() => {
  globalThis.fetch = fetch;
});
const answerWith = (make) => {
  globalThis.fetch = async (...asked) => make(...asked);
};
const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('a request that is never answered ends', async (t) => {
  t.mock.method(AbortSignal, 'timeout', () => AbortSignal.abort(new Error('too long')));
  answerWith((_, { signal }) => {
    if (signal?.aborted) throw signal.reason;
    return new Promise(() => {});
  });
  const soon = new Promise((done) => setTimeout(done, 200, 'still waiting'));
  assert.equal(await Promise.race([request('/api/x').catch((error) => error.message), soon]), 'too long');
});

test('an answer that was cut off is a failure, not a missing project', async () => {
  for (const body of ['{"succeed":true,"res', '<h1>One moment</h1>', '']) {
    answerWith(() => new Response(body));
    const error = await request('/api/x').then(() => null, (reason) => reason);
    assert.ok(error instanceof Error && !(error instanceof HttpError), `the body ${body}`);
  }
  answerWith(() => new Response('Not here', { status: 404 }));
  await assert.rejects(request('/api/x'), { name: 'HttpError', status: 404 });
});

test('an answer that says yes and brings nothing is a failure too', async () => {
  answerWith(() => json({ succeed: true }));
  await assert.rejects(fetchProjects());
});

test('a page asks again when the request made on hover failed', async () => {
  let asked = 0;
  answerWith(() => {
    asked += 1;
    return asked === 1 ? json({ msg: 'busy' }, 503) : json({ succeed: true, result: { id: 7 } });
  });
  await prefetchProject(7);
  assert.equal((await takeProject(7)).result.id, 7);
  assert.equal(asked, 2);
  await prefetchProject(7);
  await takeProject(7);
  assert.equal(asked, 3);
});
