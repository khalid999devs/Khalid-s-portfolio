require('dotenv').config({ quiet: true });
const express = require('express');
const app = express();
// A missing or weak secret stops the start, in one readable line.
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
const { stopWith } = require('./utils/shutdown');
const {
  apiLimiter,
  adminLoginLimiter,
} = require('./middlewares/rateLimiters');
const ownOrigin = require('./middlewares/ownOrigin');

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

// Which origins may read an answer. It refuses nothing, see middlewares/ownOrigin.
app.use(
  cors({
    origin: env.allowedOrigins,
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
  })
);

// Ahead of the parsers: who is over the limit does not get a body read.
app.use('/api/', apiLimiter);
app.use(ownOrigin);

// Express defaults to 100kb for json. Forms are not parsed at all: the client
// sends none, and a form is the one write a foreign page needs no leave for.
// Ahead of the general limit: whichever parser runs first decides.
app.use('/api/posts', express.json({ limit: env.postBodyLimit }));
app.use('/api/messages', express.json({ limit: env.messageBodyLimit }));
app.use(express.json({ limit: env.jsonBodyLimit }));
app.use(cookieParser(env.cookieSecret));

/**
 * These names are random and never used twice, so a cache may keep them for good.
 * Older files have names made from a title, and those are asked for again.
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

const { watch: watchPages, start: startPages } = require('./utils/pages/live');

// A post or project that changed changes its page on the website as well.
app.use(['/api/posts', '/api/projects'], watchPages);
app.use('/api/share', require('./routers/share'));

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
    // The pages of the website that are newer than its last build.
    startPages();
    require('./utils/housekeeping').start();
    stayAwake();
    const server = app.listen(PORT, (error) => {
      // Express hands over a taken port here instead of throwing it.
      if (error instanceof Error) {
        console.error(`Port ${PORT} cannot be opened:`, error.message);
        process.exit(1);
      }
      console.log(`server is running on port ${PORT}...`);
    });
    stopWith(server);
  })
  .catch((err) => {
    console.error('Database connection failed:', err.message);
    process.exit(1);
  });

module.exports = app;
