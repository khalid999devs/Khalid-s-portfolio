// A session lasts an hour. A request that is refused because it ended waits for
// a new sign-in and is then sent again, so nothing typed is lost.
// No imports: the tests load this file in plain Node.

const DENIED = [401, 403];
const LATER = 'You are signed out. Sign in and try again.';

let ask = null;
let waiting = null;

/** `open` shows the sign-in and resolves to true once it worked. Returns the way to take it back. */
export const onSignedOut = (open) => {
  ask = open;
  return () => {
    ask = null;
  };
};

export const isDenied = (error) => DENIED.includes(error.response?.status);

// Several requests can be refused at once. They wait for the same sign-in.
const signIn = () => {
  waiting ??= (ask ? ask() : Promise.resolve(false)).finally(() => {
    waiting = null;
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
