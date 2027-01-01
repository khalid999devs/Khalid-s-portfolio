'use strict';

const { fn, col, literal, Op } = require('sequelize');
const { projects, DeliveryLog, AboutEntry, Admin, Post, Message } = require('../models');
const { readList } = require('../utils/storedJson');

/**
 * Numbers for the admin dashboard.
 *
 * One endpoint rather than five, because the dashboard renders them together
 * and five round trips to count five tables is silly. Everything here is a
 * COUNT or a GROUP BY on an indexed column.
 */

const DAYS_OF_HISTORY = 30;

const startOfDayUTC = (offsetDays = 0) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - offsetDays);
  return date;
};

// A partly delivered batch counts as failed, as in controllers/logs.js.
const countOf = (rows, ...statuses) =>
  rows.filter(({ status }) => statuses.includes(status)).reduce((sum, { count }) => sum + Number(count), 0);

const getStats = async (req, res) => {
  const since = startOfDayUTC(DAYS_OF_HISTORY - 1);

  const [
    projectCount,
    adminCount,
    aboutBySection,
    deliveryByStatus,
    deliveryByDay,
    mediaTotals,
    hiddenProjects,
    shownPosts,
    waitingPosts,
    draftPosts,
    unreadMessages,
  ] = await Promise.all([
    projects.count(),
    Admin.count(),

    AboutEntry.findAll({
      attributes: ['section', [fn('COUNT', col('id')), 'count']],
      group: ['section'],
      raw: true,
    }),

    DeliveryLog.findAll({
      attributes: ['channel', 'status', [fn('COUNT', col('id')), 'count']],
      group: ['channel', 'status'],
      raw: true,
    }),

    // Grouped in SQL rather than pulled into memory: this table is the one that
    // grows without bound.
    DeliveryLog.findAll({
      attributes: [
        [fn('DATE', col('createdAt')), 'day'],
        'status',
        [fn('COUNT', col('id')), 'count'],
      ],
      where: { createdAt: { [Op.gte]: since } },
      group: [literal('DATE(createdAt)'), 'status'],
      order: [[literal('DATE(createdAt)'), 'ASC']],
      raw: true,
    }),

    // Media lives inside a JSON text column, so it is counted in JavaScript.
    // Three rows; a JSON_TABLE query would be harder to read for no gain.
    projects.findAll({
      attributes: ['thumbnailContents', 'sliderContents', 'videos'],
      raw: true,
    }),

    projects.count({ where: { hidden: true } }),
    Post.count({ where: { status: 'published', publishedAt: { [Op.lte]: new Date() } } }),
    Post.count({ where: { status: 'published', publishedAt: { [Op.gt]: new Date() } } }),
    Post.count({ where: { status: 'draft' } }),
    Message.count({ where: { box: 'inbox', readAt: null } }),
  ]);

  const media = mediaTotals.reduce(
    (acc, row) => ({
      thumbnails: acc.thumbnails + readList(row.thumbnailContents).length,
      slides: acc.slides + readList(row.sliderContents).length,
      videos: acc.videos + readList(row.videos).length,
    }),
    { thumbnails: 0, slides: 0, videos: 0 }
  );

  // A dense series: every day in the window appears, including the quiet ones,
  // so a chart does not silently compress gaps and imply activity that was not
  // there.
  const series = [];
  for (let offset = DAYS_OF_HISTORY - 1; offset >= 0; offset--) {
    const day = startOfDayUTC(offset).toISOString().slice(0, 10);
    const rows = deliveryByDay.filter((r) => String(r.day).slice(0, 10) === day);
    series.push({
      day,
      succeeded: countOf(rows, 'succeeded'),
      failed: countOf(rows, 'failed', 'partial'),
    });
  }

  const delivery = {};
  for (const channel of ['email', 'sms']) {
    const rows = deliveryByStatus.filter((row) => row.channel === channel);
    delivery[channel] = { succeeded: countOf(rows, 'succeeded'), failed: countOf(rows, 'failed', 'partial') };
  }

  res.json({
    succeed: true,
    result: {
      counts: {
        projects: projectCount,
        hiddenProjects,
        posts: { shown: shownPosts, waiting: waitingPosts, drafts: draftPosts },
        unreadMessages,
        admins: adminCount,
        about: aboutBySection.reduce(
          (acc, row) => ({ ...acc, [row.section]: Number(row.count) }),
          { experience: 0, education: 0, achievement: 0 }
        ),
        media,
      },
      delivery,
      series,
    },
    msg: 'Successfully fetched dashboard stats!',
  });
};

module.exports = { getStats };
