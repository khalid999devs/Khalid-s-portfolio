'use strict';

const { join } = require('path');
const { AppSetting } = require('../models');

/**
 * Runs `npm audit` once in a while and keeps the result for the notification
 * panel, so that no request waits for it. One that fails keeps the last result
 * and is tried again a day later.
 */

const AUDIT_KEY = 'lastDependencyAudit';
const INTERVAL_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
// First run is delayed so boot, migrations and the first requests are not
// competing with a registry call.
const STARTUP_DELAY_MS = 60 * 1000;

let timer = null;

const readLast = async () => {
  try {
    const row = await AppSetting.findByPk(AUDIT_KEY);
    return row?.value ? JSON.parse(row.value) : null;
  } catch {
    return null;
  }
};

// `triedAt` is there only when the last try failed.
const isDue = (last, now = Date.now()) => {
  if (!last) return true;
  const [at, days] = last.triedAt ? [last.triedAt, 1] : [last.checkedAt, INTERVAL_DAYS];
  // Turned around, so that a date nobody can read counts as long ago.
  return !(now - Date.parse(at) < days * DAY_MS);
};

const runAudit = async () => {
  // Imported lazily: this is the only place in the server that spawns a child
  // process, and it should not be part of the module graph for a request.
  const { execFile } = require('child_process');
  const { promisify } = require('util');
  const run = promisify(execFile);

  const audit = async (cwd) => {
    try {
      // `npm audit` exits non-zero when it finds anything, so a rejection is
      // the normal case and the payload is on the error.
      const { stdout } = await run('npm', ['audit', '--omit=dev', '--json'], {
        cwd,
        timeout: 120000,
        maxBuffer: 20 * 1024 * 1024,
      });
      return JSON.parse(stdout);
    } catch (error) {
      if (error.stdout) {
        try {
          return JSON.parse(error.stdout);
        } catch {
          return null;
        }
      }
      return null;
    }
  };

  const report = await audit(join(__dirname, '..'));
  const vulnerabilities = report?.metadata?.vulnerabilities ?? null;

  const now = new Date().toISOString();
  const result = vulnerabilities
    ? { checkedAt: now, vulnerabilities }
    : { ...(await readLast()), triedAt: now };

  try {
    await AppSetting.upsert({ key: AUDIT_KEY, value: JSON.stringify(result) });
  } catch (error) {
    console.error('Could not store the audit result:', error.message);
  }

  return result;
};

const start = () => {
  if (timer) return;

  const tick = async () => {
    if (isDue(await readLast())) await runAudit();
  };

  setTimeout(tick, STARTUP_DELAY_MS).unref?.();
  timer = setInterval(tick, 6 * 60 * 60 * 1000);
  timer.unref?.();
};

module.exports = { start, runAudit, readLast, isDue, INTERVAL_DAYS };
