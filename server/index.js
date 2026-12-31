require('dotenv').config({ quiet: true });
// `express-async-errors` used to be required here. Express 5 forwards a
// rejected promise from a route handler to the error middleware itself, so the
// package is redundant -- and worse than redundant: it works by monkey-patching
// express/lib/router/layer, which Express 5 restructured, so requiring it now
// throws MODULE_NOT_FOUND at startup.
const express = require('express');
const app = express();
// Validates configuration before anything binds a port, so a missing or weak
// secret is a clear startup failure rather than a silent default. Reported as
// one readable line: an operator reading a deploy log should not have to parse
// a stack trace to learn that a variable is missing.
let env;
try {
  env = require('./config/env');
} catch (error) {
  console.error(`\nConfiguration error: ${error.message}\n`);
  process.exit(1);
}
const db = require('./models');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { UPLOADS_ROOT } = require('./utils/uploadPaths');
const { stayAwake } = require('./utils/stayAwake');
const {
  apiLimiter,
  adminLoginLimiter,
} = require('./middlewares/rateLimiters');

// Behind a reverse proxy the client address is the proxy's without this, so
// rate limits would bucket every visitor together. The hop count is explicit;
// trusting an unbounded chain lets a client forge X-Forwarded-For.
app.set('trust proxy', env.trustProxyHops);

// Express advertises itself in every response by default.
app.disable('x-powered-by');

// This is an API and a media host, not an HTML origin. The important header
// here is nosniff: /uploads serves user-supplied bytes, and without it a
// browser may sniff a stored file into something renderable. The CSP is the
// restrictive API default -- it does not apply to the separately hosted client.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        'default-src': ["'none'"],
        'img-src': ["'self'"],
        'media-src': ["'self'"],
        'frame-ancestors': ["'none'"],
        'base-uri': ["'none'"],
        'form-action': ["'none'"],
      },
    },
    // Media is fetched by a browser from a different origin than the page.
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'no-referrer' },
  })
);

app.use(compression());

//cors
const whitelist = env.allowedOrigins;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * The origin decision needs the request method, so options are resolved
 * per-request rather than once at startup.
 *
 * The previous rule was `whitelist.indexOf(origin) !== -1 || !origin`. That
 * second clause allowed *any* request that simply omitted an Origin header,
 * including state-changing ones. Reads still allow it -- curl, health checks
 * and server-to-server calls legitimately have no Origin -- but a write now
 * has to come from a known browser origin.
 */
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const allowed =
      whitelist.includes(origin) || (!origin && SAFE_METHODS.has(req.method));

    callback(null, {
      origin: allowed ? origin || true : false,
      optionsSuccessStatus: 200,
      credentials: true,
      // The resume download names its file from Content-Disposition. A browser
      // hides every response header from cross-origin JavaScript unless it is
      // listed here, and the client and API are on different origins in
      // production -- so without this the filename silently degrades to a
      // generic fallback there while working perfectly in local development.
      exposedHeaders: ['Content-Disposition'],
      // Lets a browser reuse a preflight rather than repeat it before each write.
      maxAge: 86400,
      // Cached responses must not be shared between origins.
      preflightContinue: false,
    });
  })
);

//middlewares
// Was unbounded on both. Express defaults to 100kb for json, but urlencoded
// with `extended: true` and no limit let a single request allocate freely.
// Ahead of the general limit: whichever parser runs first decides.
app.use('/api/posts', express.json({ limit: env.postBodyLimit }));
app.use('/api/messages', express.json({ limit: env.messageBodyLimit }));
app.use(express.json({ limit: env.jsonBodyLimit }));
app.use(
  express.urlencoded({ extended: true, limit: env.urlEncodedBodyLimit, parameterLimit: 200 })
);
// Was `cookieParser('secret')` -- the signing key for every session cookie was
// a literal committed to this file, so anyone reading the repository could
// forge a validly signed cookie.
app.use(cookieParser(env.cookieSecret));

/**
 * Filenames generated since the upload rewrite are `<field>_<32 hex>.<ext>`:
 * random, and never reused, because a replacement gets a fresh name. Those can
 * be cached indefinitely.
 *
 * Legacy filenames are `<field>_<title-slug>@<timestamp>.<ext>` and are not
 * safe to treat that way -- a re-upload under the same title could in principle
 * collide -- so they revalidate with an ETag instead.
 */
const IMMUTABLE_MEDIA_NAME = /^(bannerImg|videos|thumbnailContents|sliderContents|resume|postCover|postPicture)_[0-9a-f]{32}\.[a-z0-9]+$/;

app.use(
  '/uploads',
  express.static(UPLOADS_ROOT, {
    // A stored file must never be executed or listed, only served.
    dotfiles: 'deny',
    index: false,
    // Without this a request for a directory redirects, revealing which
    // directories exist.
    redirect: false,
    etag: true,
    lastModified: true,
    setHeaders: (res, filePath) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', 'inline');

      const name = filePath.split(/[\\/]/).pop();
      res.setHeader(
        'Cache-Control',
        IMMUTABLE_MEDIA_NAME.test(name)
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=0, must-revalidate'
      );
    },
  })
);

app.use('/api/', apiLimiter);

//routers
const adminRouter = require('./routers/admin');
const contactRouter = require('./routers/contact');
const projectRouter = require('./routers/projects');
const settingRouter = require('./routers/settings');
const aboutRouter = require('./routers/about');
const logsRouter = require('./routers/logs');
const statsRouter = require('./routers/stats');
const visitsRouter = require('./routers/visits');
const notificationsRouter = require('./routers/notifications');
const clientErrorsRouter = require('./routers/clientErrors');
const postsRouter = require('./routers/posts');
const messagesRouter = require('./routers/messages');

app.use('/api/admin/login', adminLoginLimiter);
app.use('/api/admin', adminRouter);
app.use('/api/contact', contactRouter);
app.use('/api/projects', projectRouter);
app.use('/api/settings', settingRouter);
app.use('/api/about', aboutRouter);
app.use('/api/logs', logsRouter);
app.use('/api/stats', statsRouter);
app.use('/api/visits', visitsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/client-errors', clientErrorsRouter);
app.use('/api/posts', postsRouter);
app.use('/api/messages', messagesRouter);

//notfound and errors
const errorHandlerMiddleWare = require('./middlewares/errorHandler');
const notFoundMiddleWare = require('./middlewares/notFound');

app.use(notFoundMiddleWare);
app.use(errorHandlerMiddleWare);

//ports and start
const PORT = process.env.PORT || 8000;

// `db.sequelize.sync()` used to run here on every boot, so the live schema was
// whatever the models happened to say, with no record of what had been applied.
// Schema changes are now explicit and versioned: `npm run migrate`.
db.sequelize
  .authenticate()
  .then(() => {
    console.log(`database connected`);
    // Starts the visit flush and the retention sweep. After the connection is
    // proven, so a database that is unreachable fails as a startup error rather
    // than as a stream of purge failures.
    require('./utils/visitTracker').start();
    // Background dependency audit, so a newly disclosed advisory shows up in
    // the panel without anybody remembering to check.
    require('./utils/scheduledAudit').start();
    // Messages the mail server did not take.
    require('./utils/messageMail').start();
    stayAwake();
    app.listen(PORT, () => {
      console.log(`server is running on port ${PORT}...`);
    });
  })
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });
