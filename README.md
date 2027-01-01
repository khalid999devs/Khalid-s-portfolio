# Khalid Ahammed, portfolio

My portfolio site: the public site, the API behind it, and the admin panel I use
to keep it up to date. Live at
**[khalidahammed.com](https://khalidahammed.com)**.

![A walk through the home page](demo.webp)

The first version was designed in Figma. The file is public, no account needed:
[Portfolio website](https://www.figma.com/design/6vj7AuSx5mTlBdbnVBwX7V/Protfolio-website?node-id=0-1).

---

## Contents

- [Overview](#overview)
- [Feature list](#feature-list)
- [Architecture](#architecture)
- [How a change reaches the site](#how-a-change-reaches-the-site)
- [What happens on an admin write](#what-happens-on-an-admin-write)
- [What happens on a visit](#what-happens-on-a-visit)
- [Delivery](#delivery)
- [Data model](#data-model)
- [The home page](#the-home-page)
- [The stack](#the-stack)
- [Security](#security)
- [Performance](#performance)
- [Testing and verification](#testing-and-verification)
- [Running it locally](#running-it-locally)
- [Deploying](#deploying)
- [Repository layout](#repository-layout)
- [Known gaps](#known-gaps)
- [License](#license)

---

## Overview

A React single page app, an Express API, and MySQL. Content is managed through
an admin panel rather than hardcoded, so updating a project or a job title does
not require a redeploy.

The parts that took the most thought:

- Schema changes go through versioned migrations, applied under a database lock.
- Uploads are typed by reading the file's leading bytes, so the extension comes
  from what the file actually is.
- Every stored path passes through one function that keeps it inside the uploads
  directory.
- Visit tracking runs off the request path entirely, so it cannot slow a page
  down.

---

## Feature list

### The public site

| Route | What it is |
| --- | --- |
| `/` | The story in one scroll. 40,000 squares become my face, a galaxy, a person jumping, a network of numbers, ten agents, a robot. Most scenes answer to you, and one button shows the code that draws them |
| `/projects` | Everything I built, filtered by kind. The filter is in the address, so it can be shared |
| `/singleProject/:value` | One project: facts, links, the story, video, pictures and tools. TieProof has a small working demo |
| `/about-me` | Who I am, what I can do for you, where I worked, what I studied and won |
| `/coding-lab` | Small things to take apart. The jump, the agents, the adder and the drawing board are on the home page, and everything added in the panel gets a page of its own at `/coding-lab/:slug` |
| Anything else | A 404 made of the same dots, the mouse pushes them apart |

Across all of them:

- Content comes from the database through the API. Projects, technologies, jobs
  and awards are all editable. The build keeps a copy of it, so a page opens
  complete and the API only corrects it.
- Every public page is also plain HTML, made at build time, with its own title,
  description, preview and structured data. A crawler without JavaScript reads
  the same text as a visitor.
- Nobody has to think about search or previews. A name, a few words and one
  picture are enough: the title, the description, the structured data, the
  sitemap and the picture a chat shows are made from them. The panel shows that
  picture while you type.
- The CV is a live file. Upload a PDF in the panel and the link serves it at
  once. If none is published, the link is not there.
- Everything works with a keyboard, with reduced motion and without WebGL2.

### The admin panel

Behind a login at `/admin-login`. Every route under `/admin` is gated.

| Section | What it does |
| --- | --- |
| **Dashboard** | Live counts, plus two charts: email and SMS delivery over 30 days, and visitor frequency over the same window |
| **Projects** | Create, edit, delete, reorder by dragging, and search. Banner images, thumbnails, slider images and video upload from here |
| **Coding Lab** | Add, edit, hide, reorder and delete what stands on `/coding-lab`: a name, one line, a text, a picture and links. The four parts of the home page keep their place and can get other words or be hidden |
| **Settings, Technologies** | The technology groups on the About page |
| **Settings, Personal info** | Employment, education and achievements. Collapsible rows, drag to reorder, new entries appear at the top |
| **Settings, Resume** | Upload a PDF to replace the published one. The old file is deleted only after the database row updates |
| **Settings, Accounts** | Change your own password, add an administrator, remove one |
| **Mail and SMS** | Send to one person or to a pasted list of addresses or numbers, separated however you like. Shows the SMS credit left, the character count and how many message parts it will cost. Delivery history below: search, filter by channel, status or single/bulk, select and delete, batch delete, pagination |
| **Notifications** | A bell reporting configuration and content problems |

### Behind the scenes

- **Visit tracking.** The browser sends a beacon, the server queues it in memory
  and flushes every five seconds. The queue has a fixed size, so a traffic spike
  drops samples instead of growing. Addresses are hashed with a salt that
  rotates daily and is never stored.
- **Retention.** Set a window in settings and older visit rows are removed
  automatically, hourly and at startup.
- **Delivery logging.** Email and SMS attempts are written to the database with
  their status and any provider error.
- **Notifications from live state.** Pending migrations, a resume row pointing at
  a missing file, uploads configured somewhere a deploy will erase, delivery
  failures in the last week, browser errors reported in the last week, a single
  administrator account, an SMS gateway on plain HTTP. Each is checked when the
  panel asks, so an empty list means there is nothing outstanding. Clicking an
  item clears it; if the cause returns, so does the item.
- **Browser error reports.** The public site reports uncaught errors and failed
  script loads to the API. A repeat is counted against the first report, at
  most 100 distinct errors are kept, and neither an address nor a cookie is
  recorded. They live in memory and one private file, not in the database.
- **Links that show the right preview.** Chats and most crawlers run no
  JavaScript, so every public address is a file with its own title, sentence,
  picture and structured data. The build writes them and draws a 1200 by 630
  picture for each. For what changes after the build, the API writes the page
  into the `live/` folder of the website, answers 404 for what is gone, and
  renews the sitemap. The panel draws the picture in the browser and sends it.
- **Scheduled dependency audit.** `npm audit` runs in the background every three
  days and the result is cached, so the panel reads a stored value.

---

## Architecture

Two deployables and one database. The client is a static bundle, the API is a
Node process, and media sits on a mounted volume so a deploy does not remove it.

```mermaid
flowchart LR
    subgraph Browser
        SPA["React SPA<br/>routing, animation, WebGL"]
        ADM["Admin panel<br/>lazy loaded"]
    end

    subgraph Edge
        CDN["Static hosting<br/>hashed assets, long cache"]
    end

    subgraph Server["Node and Express API"]
        MW["helmet, CORS allowlist<br/>rate limits, body caps"]
        AUTH["JWT in httpOnly cookie"]
        R["Routers<br/>projects, settings, about<br/>admin, logs, stats, visits"]
        C["Controllers"]
        UP["Upload pipeline<br/>signature check, path confinement"]
    end

    subgraph BG["Background workers"]
        VT["Visit queue<br/>flush 5s, hourly purge"]
        AUD["Dependency audit<br/>every 3 days"]
    end

    DB[("MySQL")]
    VOL[["Uploads volume<br/>images, video, resume"]]
    EXT["SMTP and SMS gateway"]

    SPA -->|"static assets"| CDN
    SPA -->|"JSON over HTTPS"| MW
    ADM -->|"httpOnly cookie"| MW
    MW --> AUTH --> R --> C
    C --> DB
    C --> UP --> VOL
    C -->|"send, then log"| EXT
    SPA -->|"media and resume"| VOL
    SPA -.->|"beacon"| VT
    VT --> DB
    AUD --> DB
```

---

## How a change reaches the site

Editing content never involves a terminal or a rebuild.

```mermaid
flowchart TD
    A["Open the admin panel"] --> B{"Logged in?"}
    B -->|"No"| C["Login, rate limited"]
    C --> B
    B -->|"Yes"| D["Edit a project, a section,<br/>the resume or an account"]

    D --> E{"Does it include a file?"}
    E -->|"No"| F["Field allowlist applied"]
    E -->|"Yes"| G["Upload typed by file signature"]
    G --> H{"Type allowed<br/>for this field?"}
    H -->|"No"| I["File deleted, 400 returned"]
    I --> D
    H -->|"Yes"| F

    F --> J["Write to MySQL"]
    J --> K["Public API serves the new value"]
    K --> L["Visible on next page load"]

    J -.->|"if it was a send"| M["Delivery log records the outcome"]
    J -.->|"if it broke something"| N["Notification bell reports it"]
```

### What happens on an admin write

Authentication happens before any upload bytes are accepted, and the file is
checked after it lands but before the database row is written.

```mermaid
sequenceDiagram
    participant A as Admin panel
    participant API as Express
    participant M as multer
    participant V as validateUploads
    participant DB as MySQL
    participant FS as Uploads volume

    A->>API: PATCH with cookie and multipart body
    API->>API: verify JWT, check origin, apply rate limit
    API->>M: accept stream
    M->>FS: write as random .upload name
    M->>V: hand over the file
    V->>FS: read the leading bytes
    alt type not allowed for this field
        V->>FS: delete the file
        V-->>A: 400, nothing stored
    else recognised
        V->>FS: rename to the detected extension
        V->>DB: controller stores the relative path
        DB-->>A: 200
    end
```

### What happens on a visit

The response never waits on the recording.

```mermaid
sequenceDiagram
    participant B as Browser
    participant API as Express
    participant Q as In memory queue
    participant DB as MySQL

    B->>API: GET page data
    API-->>B: 200

    B--)API: sendBeacon with the route
    API->>Q: enqueue, hash address with the daily salt
    API--)B: 204

    alt queue is full
        Q->>Q: drop the sample
    end

    loop every 5 seconds
        Q->>DB: bulk insert
    end

    loop hourly
        API->>DB: delete rows past the retention window
    end
```

### Delivery

Successes and failures are written to the same table, so the history in the
panel matches what actually happened.

```mermaid
stateDiagram-v2
    [*] --> Composed: admin writes the message
    Composed --> Validated: recipient and body checked
    Validated --> Sending: handed to SMTP or the SMS gateway

    Sending --> Sent: provider accepted
    Sending --> Failed: refused, timed out, or not configured

    Sent --> Logged: status sent
    Failed --> Logged: status failed, provider error kept

    Logged --> [*]

    note right of Failed
        Shown on the dashboard chart,
        and in the notification bell
        for 7 days
    end note
```

### Data model

| Table | Holds | Notes |
| --- | --- | --- |
| `projects` | title, slug, description, ordering, media JSON | `value` is the public slug and cannot be set through the API, so an edit cannot repoint a URL |
| `settings` | technology groups, resume path and original filename | One row |
| `Admin` | username, bcrypt hash | The list endpoint never selects the hash |
| `AboutEntry` | employment, education and achievements | One shape for all three, split by `section`, ordered by `displayOrder` |
| `DeliveryLog` | every email and SMS attempt | Channel, recipient, status, and the provider error if there was one. A bulk send writes one report row with the recipient counts instead of one row per person |
| `Visit` | page views | Route, timestamp, and a salted hash of the address. Removed on a retention window |
| `AppSetting` | small key and value pairs | Retention window, cached dependency audit |
| `schema_migrations` | which migrations have run | Written by the runner under a MySQL advisory lock |

---

## The home page

No 3D library. One vertex shader, one draw call, up to 45,900 dots.

- **One buffer of dots, many shapes.** A dot has no position of its own. The
  shader works it out from its number, so a shape is a function and the way from
  one shape to the next is a blend of two functions. Scrolling only moves one
  number.
- **The portrait and the robot are files.** 4 to 8 bytes a dot, cut into three
  files. The first one holds the whole picture and the next two make it finer,
  so nobody waits for the last one.
- **It fits the device.** The whole site has one level, from full to calm. It
  begins as a guess from the processor, memory, screen and graphics chip, and
  the engine corrects it in both directions by what its frames really cost. A
  lower level draws fewer pixels, gives the scrolling back to the browser and
  lets pictures fade in. A calm device gets no engine and no galaxy, only still
  pictures of the scenes, and everything that can be pressed still works. The
  next visit starts at the level the last one ended with. See
  `client/src/animations/level.js`.
- **Something is always there.** The galaxy is pure mathematics, so it can be
  drawn before any file has arrived. If a file never arrives the galaxy stays.
  Without WebGL2 there is a still picture and every word.
- **You can jump yourself.** On a phone the motion sensor feels the moment you
  weigh nothing. The time in the air gives the height, h = g t² / 8, the figure
  repeats your jump and a made up camera tries to measure it.
- **The code is part of the page.** Press `{ }` on any scene to read the function
  that draws it. Its numbers can be dragged while it runs, and the result can be
  shared as a link.

It lives in `client/src/immersive`, the shaders in `engine/shaders.js`.

---

## The stack

| Layer | Choice | Reason |
| --- | --- | --- |
| UI | React 19 | Native document metadata, which removed a dependency |
| Build | Vite 8 on Rolldown | Fast production builds and manual chunking |
| Styling | Tailwind 4 | Utility CSS with the theme pinned to explicit values |
| Motion | The browser's own animations, Lenis for scroll | Nothing here needed an animation library |
| 3D | WebGL2 | Written by hand, see above |
| Drag and drop | dnd-kit | Reordering projects and about entries, with keyboard support |
| Charts | Hand written SVG | Two shapes did not justify a charting library |
| API | Express 5 | Native async error forwarding |
| ORM | Sequelize 6 | Migrations stay explicit |
| Database | MySQL | What the host provides, and the data is relational |
| Auth | JWT in an httpOnly cookie, bcrypt | No token reachable from JavaScript |

---

## Security

Issues found and fixed while going through the codebase:

| Issue | What it allowed | Fix |
| --- | --- | --- |
| Open registration | Anyone could `POST /api/admin/reg` and get an admin session | Route removed. Accounts are created from a shell, or by an authenticated admin re-entering their own password |
| Hardcoded cookie secret | The signing key was the string `secret`, committed to the repository, so a session could be forged | Required from the environment, length checked, and must differ from the JWT secret |
| Uploads trusted the client | A file declaring `video/mp4` and named `payload.html` was written into a statically served directory | Type comes from the file signature, and the extension is assigned from that |
| Mass assignment | An edit could set any column, including media paths, which fed a delete | Explicit allowlists per route, and every stored path goes through one confinement helper |
| Path traversal | Stored paths were joined by hand and passed to `unlink` | One resolver rejecting absolute paths, backslashes, NUL bytes, and anything outside the uploads root |
| Username enumeration | An unknown username returned 404 naming it, a wrong password returned 401 | Both fail identically, and the hash comparison still runs when the account is absent so timing matches |
| Unauthenticated crash | A GET for a missing file threw inside an async callback and killed the process | Errors are passed to Express, and a failure mid stream aborts the socket |
| Path disclosure | Multer's absolute `destination` was stored and returned by the public API | Stripped before serialization |

Changing a password, adding an administrator or removing one each require the
actor's own password as well as a valid session.

A new password, or a removed account, ends every session opened before it. The
pages of the site have a Content-Security-Policy that allows only their own
scripts, by hash; `client/scripts/csp.mjs` writes it and stops a build it does not fit.

Also in place: `helmet` with a restrictive CSP on the API, an exact origin
allowlist for CORS, writes refused from anywhere else, body size caps, per route
rate limits on separate buckets, TLS to the database in production, and a config
module that refuses to start on a missing or weak secret.

Dependency advisories went from 29 on the server (4 critical, 17 high) to 2
moderate, and from 30 on the client to 2. The remaining four have no fix that
does not introduce a regression, and each is written up in my deployment
runbook.

---

## Performance

| | First version | Before the redesign | Now |
| --- | --- | --- | --- |
| JS before the page shows, gzip | 439 KiB | 211 KiB | 145 KiB |
| Everything the home page loads, phone | | 1,965 KiB | 317 KiB |
| Largest paint, slow phone on 4G | | | 1.3 s |

The last row is a phone screen at 1.6 Mbit/s with 150 ms of delay and a
processor slowed down four times.

The loader is HTML and CSS inside `index.html`, so it paints as soon as the page
arrives. It ends the moment the app is ready, and its squares fly into the logo.

Project responses carry the width and height of every image and video, read from
the file headers. The project page holds each one's space from those numbers, so
nothing moves when the media arrives.

Generated filenames carry 32 random hex characters and are never reused, so they
get a one year immutable cache. Older title based filenames revalidate with an
ETag.

---

## Testing and verification

**Server tests.** Around 300 tests on the Node test runner, covering upload type
detection, file names from upload to download, path confinement, field
allowlists, the admin's project writes (malformed ids, and the media an update
replaces), auth behaviour, image and video size parsing, project reads, browser
error reports, and that every model has a migration creating its table.

**Client tests.** What the build writes into the pages, the project data, the
logic behind the pages, and the code view: a changed number changes its own
scene and nothing else.

**In the browser.** A script uses the finished site the way visitors do, in
Chromium, WebKit and Firefox. It pulls numbers, draws, goes back and forward,
turns off the API, WebGL2 or JavaScript, and checks that the page still works.
Another one photographs every scene on ten screens, and a third one measures
what stands almost but not quite in line.

**CI.** Lint, both test suites and the build on every push, on Linux. This is worth
having on a codebase developed on macOS: a `./Project/projectVideos` import of a
file named `ProjectVideos.jsx` resolves fine on a case insensitive filesystem
and fails on the runner.

**Visual regression.** The site had to look identical while React, Vite,
Tailwind and Express all went through major versions. A local harness serves the
previous build and the new one against the same fixture data, drives both with
Playwright across 9 routes and 3 viewports, and compares screenshots plus
computed styles, bounding boxes, element counts and metadata.

The Tailwind 3 to 4 upgrade was the case that needed it. Six changes altered
rendering without producing an error: utilities moved into a cascade layer so an
unlayered reset started overriding them, custom px breakpoints sorted before the
framework's rem defaults, font size utilities switched from fixed line heights
to ratios, the default palette moved to OKLCH, the `*-opacity-*` utilities were
removed, and commas in arbitrary values stopped being rewritten as spaces.

**API contract.** 28 requests recorded as status, content type, security headers
and normalised body, so a change in response shape shows up as a diff.

These scripts are not in this repository. They carry a copy of production media
as fixtures.

**Backup and restore.** Rehearsed end to end. A dump of the live database was
restored into a scratch database on the host and into MySQL 8 on another
machine, and compared with live row for row. The API was then started on the
restored copy and answered the same as the live site on every public read and
every media file.

---

## Running it locally

Node 24 and a MySQL database.

```bash
# API
cd server
cp .env.example .env        # database, secrets, allowed origins
npm ci
npm run migrate             # schema is explicit, never synced at boot
npm run admin:bootstrap     # prompts for the first admin password
npm start

# Client
cd client
cp .env.example .env        # VITE_API_URL
npm ci
npm run dev
```

`npm run seed:local` loads a snapshot of content and media into the local
database. It backs up existing rows first and refuses to run when `NODE_ENV` is
production.

---

## Deploying

The full sequence is in a runbook kept outside this repository, since it
describes a specific host. The general points:

- The server will not start without `COOKIE_SECRET`, `REMOTE_CLIENT_APP` and a
  strong `ADMIN_SECRET`.
- `sequelize.sync()` does not run at boot. Run `npm run migrate`.
- Point `UPLOADS_DIR` at a mounted volume, or the next deploy removes every
  uploaded file.
- The API writes pages into the website's folder. `SITE_DIR` says where it is
  when it is not beside the API as `khalidahammed.com`.
- `TRUST_PROXY_HOPS` has to match the number of proxies in front of the app.
- Check where the host installs packages. cPanel runs npm in a folder of its
  own with its own lockfile, so its install button ignored the committed one.
  The deploy now copies the lockfile there, and the release script compares the
  two.

The environment file is short by design. It previously held 37 keys, 19 of which
no code read. Values that did not vary between machines are now constants in the
code, leaving secrets and the few things that genuinely differ.

---

## Repository layout

```
client/          React SPA
  boot/          What the browser shows before the app: loader and recovery
  scripts/       Static pages, sitemap, icons, the dots of portrait and robot
  src/
    immersive/   The home page: scenes, the WebGL2 engine, the code view
    animations/  Smooth scroll, page change, letters that type themselves
    components/  UI, split by public site and admin panel
      Admin/     Charts, delivery tables, settings subsections
    pages/       Routes, all but home loaded on demand
    api/         What the public pages read
    axios/       What the admin panel writes
  tests/         Node test runner
server/          Express API
  controllers/   Request handling
  middlewares/   Auth, uploads, validation, rate limits, errors
  models/        Sequelize models
  migrations/    Versioned schema, applied under an advisory lock
  scripts/       Admin bootstrap, migration runner, local seeding
  test/          Node test runner
  utils/         Path confinement, media signatures, delivery log,
                 visit queue, scheduled audit
```

---

## Known gaps

- No staging environment.
- Backups are taken before each deploy, not on a schedule.
- Email and SMS are logged, but not tested against provider sandboxes.
- Rate limits are in process, so they reset on restart and are not shared
  between instances. This belongs at the proxy.
- The robot is drawn from a model with a CC BY-NC license.

---

## License

**All rights reserved. View only.** See [LICENSE](LICENSE).

This repository is public so it can be read, not reused. You are welcome to read
the code and learn from it. You may not copy it, redistribute it, deploy it, or
present it as your own portfolio.

It is not open source. An earlier version of this file used CC BY-ND, which
permits verbatim redistribution as long as the author is credited. That allowed
the thing the license was meant to prevent.

For any other use, ask: khalidahammeduzzal@gmail.com
