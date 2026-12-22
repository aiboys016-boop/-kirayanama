import Notification from '../models/Notification.js';

/** Create an in-app notification (fire-and-forget safe). */
export async function notify(userId, { title, message, type = 'general', link = '' }) {
  try {
    return await Notification.create({ userId, title, message, type, link });
  } catch (err) {
    console.error('notify() failed:', err.message);
    return null;
  }
}

/** One bulk insert instead of one write per person — a notice to 100 students was
 *  100 DB writes (a full second of Atlas Free's 100 ops/s budget); now it is 1. */
export async function notifyMany(userIds, { title, message, type = 'general', link = '' }) {
  if (!userIds?.length) return [];
  try {
    return await Notification.insertMany(
      userIds.map((userId) => ({ userId, title, message, type, link })),
      { ordered: false },
    );
  } catch (err) {
    console.error('notifyMany() failed:', err.message);
    return [];
  }
}
