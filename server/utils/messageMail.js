'use strict';

const { Op, literal } = require('sequelize');
const { Message } = require('../models');
const { mailer } = require('./sendMail');
const { escapeHtml } = require('./emailTemplate');

const OWNER = 'khalidahammeduzzal@gmail.com';
const PANEL = 'https://khalidahammed.com/admin/messages';

const MINUTE = 60 * 1000;
// How long it waits after each try. After the last one the panel says so.
const WAITS = [2 * MINUTE, 10 * MINUTE, 60 * MINUTE, 6 * 60 * MINUTE, 24 * 60 * MINUTE];
const AT_ONCE = 10;

const PARTS = { app: 'a mobile app', web: 'a website or web app', ai: 'something with AI', unsure: 'not sure yet' };

// Ends before half an emoji.
const clip = (text, max) =>
  text.length > max ? `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '')}…` : text;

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

/** Mails one row. Never throws. Returns whether it went out. */
const mailMessage = async (row, now = new Date()) => {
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
    for (const row of due) if (await mailMessage(row, now)) sent += 1;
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

module.exports = { mailOf, mailMessage, mailWaiting, start, WAITS };
