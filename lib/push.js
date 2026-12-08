import webpush from 'web-push';
import { listPushSubscriptions, deletePushSubscription } from '@/lib/db';

// Push notifications are optional: until the VAPID keys are set in the environment,
// everything here quietly does nothing and the site works as before.
let configured = null;

function configure() {
  if (configured !== null) return configured;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    configured = false;
    return false;
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.com', publicKey, privateKey);
  configured = true;
  return true;
}

export const pushEnabled = () => configure();
export const vapidPublicKey = () => (configure() ? process.env.VAPID_PUBLIC_KEY : null);

// payload: { title, body, url, tag }
export async function sendPush(subscriptions, payload) {
  if (!configure()) return { enabled: false, sent: 0, failed: 0, removed: 0 };

  const message = JSON.stringify(payload);
  const result = { enabled: true, sent: 0, failed: 0, removed: 0 };

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          message,
          { TTL: 60 * 60 * 12 }
        );
        result.sent++;
      } catch (err) {
        // 404/410 mean the phone uninstalled the app or turned notifications off.
        if (err.statusCode === 404 || err.statusCode === 410) {
          result.removed++;
          await deletePushSubscription(sub.endpoint).catch(() => {});
        } else {
          result.failed++;
          console.error('Push failed:', err.statusCode || '', err.message);
        }
      }
    })
  );
  return result;
}

export async function notifyAll(payload) {
  if (!configure()) return { enabled: false, sent: 0, failed: 0, removed: 0 };
  return sendPush(await listPushSubscriptions(), payload);
}

export async function notifyUser(userId, payload) {
  if (!configure()) return { enabled: false, sent: 0, failed: 0, removed: 0 };
  return sendPush(await listPushSubscriptions(userId), payload);
}
