'use strict';

const { Op, literal } = require('sequelize');
const { Message } = require('../models');
const { mailer } = require('./sendMail');
const { escapeHtml } = require('./emailTemplate');
const { cut } = require('./plainText');

const OWNER = 'khalidahammeduzzal@gmail.com';
const PANEL = 'https://khalidahammed.com/admin/messages';

const MINUTE = 60 * 1000;
// How long it waits after each try. After the last one the panel says so.
const WAITS = [2 * MINUTE, 10 * MINUTE, 60 * MINUTE, 6 * 60 * MINUTE, 24 * 60 * MINUTE];
const AT_ONCE = 10;

const PARTS = { app: 'a mobile app', web: 'a website or web app', ai: 'something with AI', unsure: 'not sure yet' };

const clip = (text, max) => (text.length > max ? `${cut(text, max - 1)}…` : text);

const subjectOf = ({ kind, name, company, role }) => {
  const who = company ? `${name} from ${company}` : name;
  if (kind === 'role') return clip(role ? `${who} wants to hire you, ${role}` : `${who} wants to hire you`, 150);
  return clip(kind === 'project' ? `${who} wants to start a project` : `${who} says hi`, 150);
};

const detailsOf = (row) =>
  [
    ['Name', row.name],
    ['Email', row.email],
    ['Company', row.company],
    ['Role', row.role],
    ['Terms', row.terms],
    ['Building', row.building?.split(',').map((part) => PARTS[part]).filter(Boolean).join(', ')],
  ].filter(([, value]) => value);

/** What utils/sendMail.js sends. All of it was typed by a stranger, so all of it is escaped. */
const mailOf = (row) => {
  const subject = subjectOf(row);
  const words = row.message
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br />')}</p>`)
    .join('');
  const details = detailsOf(row)
    .map(([label, value]) => `<strong>${label}</strong> ${escapeHtml(value)}`)
    .join('<br />');

  return {
    info: {
      subject,
      template: 'raw',
      html: `${words}<hr /><p>${details}</p><p>Reply to this mail and it goes to ${escapeHtml(row.name)}.</p>`,
      cta: { label: 'Open in the panel', url: PANEL },
    },
    client: { email: process.env.CONTACT_TO || OWNER },
    replyTo: { name: row.name, address: row.email },
  };
};

/**
 * Takes the row for one try. The date moves on before the mail goes out, so two
 * processes never send the same one and a process that dies in between leaves a
 * row that is tried again.
 */
const claim = async (row, now) => {
  const [taken] = await Message.update(
    {
      mailTries: literal('mailTries + 1'),
      nextMailAt: new Date(now.getTime() + WAITS[Math.min(row.mailTries, WAITS.length - 1)]),
    },
    { where: { id: row.id, mailState: 'waiting', mailTries: row.mailTries } }
  );
  return taken === 1;
};

const mailOnce = async (row, now) => {
  try {
    if (!(await claim(row, now))) return false;
    try {
      await mailer(mailOf(row), 'message');
    } catch (error) {
      const last = row.mailTries + 1 >= WAITS.length;
      await Message.update(
        {
          mailError: clip(String(error.detail || error.message), 255),
          ...(last ? { mailState: 'failed', nextMailAt: null } : {}),
        },
        { where: { id: row.id } }
      );
      return false;
    }
    await Message.update(
      { mailState: 'sent', mailedAt: new Date(), nextMailAt: null, mailError: null },
      { where: { id: row.id } }
    );
    return true;
  } catch (error) {
    console.error('Could not mail a message:', error.message);
    return false;
  }
};

// What this process is mailing right now, by the id of the row.
const underway = new Map();

const during = (id, mailing) => {
  if (underway.has(id)) return mailing;
  const known = mailing.finally(() => underway.delete(id));
  underway.set(id, known);
  return known;
};

/** Mails one row. Never throws. Returns whether it went out. */
const mailMessage = (row, now = new Date()) => during(row.id, mailOnce(row, now));

/**
 * Mails a row again, also one that had used up its tries or was held back. Who
 * asks twice gets the answer of the first time. Null when the row was changed
 * somewhere else since it was read.
 */
const mailNow = (row) => {
  if (underway.has(row.id)) return underway.get(row.id);
  const start = async () => {
    const again = { mailState: 'waiting', mailTries: 0, nextMailAt: new Date() };
    const [taken] = await Message.update(again, {
      where: { id: row.id, mailState: row.mailState, mailTries: row.mailTries },
    });
    return taken === 1 ? mailOnce(Object.assign(row, again), new Date()) : null;
  };
  return during(row.id, start());
};

/** For the end of the process: a mail that left but is not noted would leave again. */
const mailed = () => Promise.allSettled([...underway.values()]);

let running = false;

/** Mails what is due, one after the other. Also safe to call from a request. */
const mailWaiting = async (now = new Date()) => {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    const due = await Message.findAll({
      where: { mailState: 'waiting', nextMailAt: { [Op.lte]: now } },
      order: [['nextMailAt', 'ASC']],
      limit: AT_ONCE,
    });
    for (const row of due) if (!underway.has(row.id) && (await mailMessage(row, now))) sent += 1;
  } catch (error) {
    console.error('Could not look for waiting messages:', error.message);
  } finally {
    running = false;
  }
  return sent;
};

let timer = null;

/** At the start as well: the process may have slept while a mail was due. */
const start = () => {
  if (timer) return;
  timer = setInterval(() => mailWaiting(), MINUTE);
  timer.unref?.();
  mailWaiting();
};

module.exports = { mailOf, mailMessage, mailNow, mailWaiting, mailed, start, WAITS };
