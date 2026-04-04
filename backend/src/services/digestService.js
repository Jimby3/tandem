import { config } from '../config/env.js';
import pool from '../config/database.js';
import { getPendingScoringDigestItems } from './scoreService.js';
import { getNewIdeaDigestItems } from './activityService.js';
import { createNotification, sendImmediatePushToUser } from './notificationService.js';

const sentDigestWindows = new Set();

function getLocalParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    localDate: `${parts.year}-${parts.month}-${parts.day}`,
    hour: Number.parseInt(parts.hour, 10),
  };
}

/**
 * Run one digest tick and send user-local morning digests.
 * @param {Date} [now]
 * @returns {Promise<{count: number}>}
 */
export async function runDailyDigest(now = new Date()) {
  const users = await getDigestUsers();
  const digestHour = Number.isInteger(config.notifications?.digestHour)
    ? config.notifications.digestHour
    : 8;
  let sentCount = 0;

  for (const user of users) {
    const timezone = user.timezone || 'UTC';
    const { localDate, hour } = getLocalParts(now, timezone);
    if (hour !== digestHour) {
      continue;
    }

    const windowKey = `${user.id}:${localDate}`;
    if (sentDigestWindows.has(windowKey)) {
      continue;
    }

    const scoringItems = await getPendingScoringDigestItems(user.id);
    const newIdeaItems = await getNewIdeaDigestItems(user.id);

    if (scoringItems.length === 0 && newIdeaItems.length === 0) {
      continue;
    }

    const lines = [];
    if (scoringItems.length > 0) {
      lines.push(`Scoring requests: ${scoringItems.map((item) => item.title).join(', ')}`);
    }
    if (newIdeaItems.length > 0) {
      lines.push(`New ideas: ${newIdeaItems.map((item) => item.title).join(', ')}`);
    }
    const message = lines.join(' • ');

    const relatedActivityId = scoringItems[0]?.id ?? newIdeaItems[0]?.id ?? null;
    const notification = await createNotification(user.id, {
      type: 'daily_digest',
      message,
      relatedActivityId,
    });

    try {
      await sendImmediatePushToUser(user.id, {
        type: 'daily_digest',
        message,
        notificationId: notification?.id ?? null,
        relatedActivityId,
      });
    } catch (error) {
      console.error('[digestService] push send failed:', error.message);
    }

    sentDigestWindows.add(windowKey);
    sentCount += 1;
  }

  return { count: sentCount };
}

async function getDigestUsers() {
  const result = await pool.query(
    `SELECT id, COALESCE(timezone, 'UTC') AS timezone
     FROM users
     ORDER BY id ASC`
  );
  return result.rows;
}

export function __resetDigestStateForTests() {
  sentDigestWindows.clear();
}
