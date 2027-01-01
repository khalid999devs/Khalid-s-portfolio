'use strict';

/**
 * Validates runtime configuration once, at startup, and fails closed.
 *
 * A problem is one clear message on boot, not a weak default that runs happily in
 * production. Only a secret, or what differs between a laptop and production,
 * belongs in the environment. Anything with one sensible value is a constant here.
 */

const isProduction = () => process.env.NODE_ENV === 'production';

const MINIMUM_SECRET_LENGTH = 32;

const missing = [];
const weak = [];

const requireSecret = (name) => {
  const value = process.env[name];
  if (!value) {
    missing.push(name);
    return '';
  }
  // Only enforced in production so local development is not blocked by a short
  // throwaway value, but the check is reported either way.
  if (value.length < MINIMUM_SECRET_LENGTH) weak.push(name);
  return value;
};

const requirePresent = (name) => {
  const value = process.env[name];
  if (!value) missing.push(name);
  return value || '';
};

const adminSecret = requireSecret('ADMIN_SECRET');
const cookieSecret = requireSecret('COOKIE_SECRET');
const allowedOriginsRaw = requirePresent('REMOTE_CLIENT_APP');

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missing.join(', ')}. ` +
      'See server/.env.example. The server will not start without them.'
  );
}

if (weak.length > 0) {
  const message =
    `Secret(s) shorter than ${MINIMUM_SECRET_LENGTH} characters: ${weak.join(', ')}. ` +
    'Generate with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'base64url\'))"';
  if (isProduction()) throw new Error(message);
  process.emitWarning(message);
}

if (cookieSecret === adminSecret) {
  const message =
    'COOKIE_SECRET and ADMIN_SECRET are identical. Use independent values so ' +
    'compromising one does not compromise the other.';
  if (isProduction()) throw new Error(message);
  process.emitWarning(message);
}

/**
 * Cross-subdomain requests (khalidahammed.com -> api.khalidahammed.com) are
 * same-site, because SameSite is evaluated on the registrable domain rather
 * than the host. 'lax' is therefore correct both for the real deployment and
 * for localhost, and it is the CSRF defence for every cookie-authenticated
 * write on this API.
 *
 * Hardcoded because there is one right answer for this deployment. Hosting the
 * client on an unrelated domain would make requests genuinely cross-site and
 * require 'none' plus secure cookies, which is a deliberate change to make
 * here, not a variable to get wrong in an environment file.
 */
const COOKIE_SAME_SITE = 'lax';

/** Of the token and of its cookie. */
const SESSION_SECONDS = 60 * 60;

/** Enough for a project description. Uploads come as multipart. */
const BODY_LIMIT = '256kb';

/** A long blog post, in any script. utils/postFields.js limits the text itself. */
const POST_BODY_LIMIT = '1mb';

/** One message from the contact form. utils/messageFields.js limits the text itself. */
const MESSAGE_BODY_LIMIT = '32kb';

/**
 * Number of reverse-proxy hops to trust for the client address.
 *
 * The one piece of infrastructure tuning that genuinely differs per deployment,
 * so it stays in the environment. Too low and every visitor shares the proxy's
 * address, so rate limits bucket them together; too high and a client can forge
 * X-Forwarded-For to appear as any address it likes.
 */
const trustProxyHops = (() => {
  const value = Number(process.env.TRUST_PROXY_HOPS ?? 0);
  if (!Number.isInteger(value) || value < 0 || value > 10) {
    throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 10.');
  }
  return value;
})();

module.exports = {
  isProduction,
  adminSecret,
  cookieSecret,
  cookieSameSite: COOKIE_SAME_SITE,
  cookieSecure: isProduction(),
  sessionSeconds: SESSION_SECONDS,
  trustProxyHops,
  jsonBodyLimit: BODY_LIMIT,
  postBodyLimit: POST_BODY_LIMIT,
  messageBodyLimit: MESSAGE_BODY_LIMIT,
  allowedOrigins: allowedOriginsRaw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
};
