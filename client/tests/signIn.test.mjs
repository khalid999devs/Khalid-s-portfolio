import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { onSignedIn, onSignedOut, repeatAfterSignIn } from '../src/axios/signIn.js';

const AUTH = '/api/admin/auth';

/** A server with one session, spoken to through a real axios. */
const panel = () => {
  const server = { signedIn: false, seen: [] };
  const http = axios.create({
    adapter: async (config) => {
      server.seen.push([config.url, config.data]);
      const wrongPassword = config.url === '/password';
      const status = !server.signedIn ? 403 : wrongPassword ? 401 : 200;
      const response = { status, data: { msg: 'said by the server' }, config, headers: {} };
      if (status === 200) return response;
      throw new axios.AxiosError('refused', 'ERR', config, null, response);
    },
  });
  repeatAfterSignIn(http, AUTH);
  return { server, http };
};

test('a refused request is sent again, with its text, after one sign-in', async () => {
  const { server, http } = panel();
  let asked = 0;
  const stop = onSignedOut(async () => {
    asked += 1;
    server.signedIn = true;
    return true;
  });
  const answers = await Promise.all([http.patch('/a', { text: 'long' }), http.patch('/b', { text: 'more' })]);
  assert.deepEqual(answers.map(({ status }) => status), [200, 200]);
  assert.equal(asked, 1);
  assert.deepEqual(server.seen.filter(([url]) => url === '/a').map(([, data]) => data), ['{"text":"long"}', '{"text":"long"}']);
  stop();
});

test('closing the sign-in says that you are signed out', async () => {
  const { http } = panel();
  const stop = onSignedOut(async () => false);
  await assert.rejects(http.get('/a'), (error) => /signed out/.test(error.response.data.msg));
  stop();
});

test('a wrong password and a quiet request ask for nothing', async () => {
  const { server, http } = panel();
  const stop = onSignedOut(() => assert.fail('asked'));
  await assert.rejects(http.get('/a', { quiet: true }), (error) => error.response.data.msg === 'said by the server');
  server.signedIn = true;
  await assert.rejects(http.get('/password'), (error) => error.response.status === 401);
  stop();
});

test('leaving the panel while it asks ends the question, and the next page can ask again', async () => {
  const { server, http } = panel();
  const leave = onSignedOut(() => new Promise(() => {}));
  const refused = http.get('/a');
  await new Promise((done) => setTimeout(done, 5));
  leave();
  await assert.rejects(refused, (error) => /signed out/.test(error.response.data.msg));

  let told = 0;
  const forget = onSignedIn(() => {
    told += 1;
  });
  const stop = onSignedOut(async () => {
    server.signedIn = true;
    return true;
  });
  assert.equal((await http.get('/a')).status, 200);
  assert.equal(told, 1);
  forget();
  stop();
});
