// A session lasts an hour. A request that is refused because it ended waits for
// a new sign-in and is then sent again, so nothing typed is lost.
// No imports: the tests load this file in plain Node.

const DENIED = [401, 403];
const LATER = 'You are signed out. Sign in and try again.';

let ask = null;
let waiting = null;
let giveUp = null;
const listeners = new Set();

/** `open` shows the sign-in and resolves to true once it worked. Returns the way to take it back. */
export const onSignedOut = (open) => {
  ask = open;
  return () => {
    ask = null;
    // A question that is still open has nobody left to answer it.
    giveUp?.();
  };
};

/** For what waits without a request of its own. Returns the way to stop listening. */
export const onSignedIn = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const isDenied = (error) => DENIED.includes(error.response?.status);

// Several requests can be refused at once. They wait for the same sign-in.
const signIn = () => {
  waiting ??= new Promise((done) => {
    giveUp = () => done(false);
    if (ask) ask().then(done);
    else giveUp();
  }).then((worked) => {
    waiting = null;
    if (worked) listeners.forEach((listener) => listener());
    return worked;
  });
  return waiting;
};

/**
 * `auth` is the address that says who is signed in. A request with `quiet` is
 * never asked about: background checks, and pages with their own way to say it.
 */
export const repeatAfterSignIn = (http, auth) =>
  http.interceptors.response.use(undefined, async (error) => {
    const { config } = error;
    if (!isDenied(error) || !config || config.quiet || config.repeated) throw error;

    // 401 is also the answer to a wrong password inside the panel.
    const ended = await http.get(auth, { quiet: true }).then(() => false, isDenied);
    if (!ended) throw error;
    if (await signIn()) return http.request({ ...config, repeated: true });

    error.response.data = { ...error.response.data, msg: LATER };
    throw error;
  });
