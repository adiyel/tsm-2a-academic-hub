import webpush from 'web-push';
import { listPushSubscriptions, deletePushSubscription } from '@/lib/db';
import { formatDateTime } from '@/lib/datetime';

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

// payload: { title, body, url, tag, important }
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
          { TTL: 60 * 60 * 12, urgency: payload.important ? 'high' : 'normal' }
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

// payload.category (see lib/notif-categories.js) decides who receives it: students who turned
// that category off are skipped.
export async function notifyAll(payload) {
  if (!configure()) return { enabled: false, sent: 0, failed: 0, removed: 0 };
  return sendPush(await listPushSubscriptions(null, payload.category || null), payload);
}

export async function notifyUser(userId, payload) {
  if (!configure()) return { enabled: false, sent: 0, failed: 0, removed: 0 };
  return sendPush(await listPushSubscriptions(userId), payload);
}

// ---- Ready-made notifications ----
// These never throw: a push problem must not break publishing a quiz or adding a reviewer.
async function safeNotifyAll(payload) {
  try {
    return await notifyAll(payload);
  } catch (err) {
    console.error('Push failed:', err);
    return { enabled: true, sent: 0, failed: 1, removed: 0 };
  }
}

// The phone already shows the app's name and logo (and adds its own "from TSM 2A Hub" line),
// so the first line of every notification is the news itself and the body adds the details.

// A short, plain-text version of an announcement for the notification body.
export function announcementPreview(text, title = '', max = 140) {
  let t = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\*\*/g, '')
    .replace(/https?:\/\/\S+/g, '🔗')
    .replace(/^[ \t]*(?:[-•*]|\d+[.)])[ \t]+/gm, '• ')
    .replace(/\s+/g, ' ')
    .trim();

  // Don't repeat the title as the first words of the body.
  const lead = String(title).trim().toLowerCase();
  if (lead && t.toLowerCase().startsWith(lead)) {
    t = t.slice(lead.length).replace(/^[\s:–—,.!-]+/, '');
  }

  if (t.length > max) {
    const cut = t.slice(0, max);
    t = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), Math.floor(max / 2))).trimEnd()}…`;
  }
  return t;
}

// announcement: { id, title, body, important }
export function notifyAnnouncement({ id, title, body, important = false }) {
  return safeNotifyAll({
    title: important ? `🚨 ${title}` : title,
    body: announcementPreview(body, title) || 'Tap to read the full announcement.',
    url: '/',
    tag: `announcement-${id ?? 'new'}`,
    category: 'announcements',
    important: Boolean(important),
  });
}

// exam: { examId, title, subject, type, date, questionCount }
export function notifyNewExam(exam) {
  const isExam = exam.type === 'Mock Examination';
  const details = [exam.subject, `${exam.questionCount} item${exam.questionCount === 1 ? '' : 's'}`];
  if (exam.date) details.push(formatDateTime(exam.date));
  return safeNotifyAll({
    title: `📝 ${exam.title}`,
    body: `New ${isExam ? 'exam' : 'quiz'} · ${details.join(' · ')}`,
    url: `/quiz/${exam.examId}`,
    tag: `exam-new-${exam.examId}`, // posting the same quiz again replaces the old notification
    category: 'quizzes',
  });
}

// material: { id, title, term, subjectId }
export function notifyNewMaterial(material, subjectName, { verifiedCommunity = false } = {}) {
  const term = material.term ? material.term.charAt(0).toUpperCase() + material.term.slice(1) : '';
  return safeNotifyAll({
    title: `📚 ${material.title}`,
    body: [verifiedCommunity ? 'New verified reviewer' : 'New reviewer', subjectName, term].filter(Boolean).join(' · '),
    url: material.subjectId && material.term ? `/resources/${material.subjectId}/${material.term}` : '/resources',
    tag: `material-${material.id}`,
    category: 'resources',
  });
}

// poll: { id, question, closesAt }
export function notifyNewPoll(poll) {
  return safeNotifyAll({
    title: `📊 ${poll.question}`,
    body: poll.closesAt ? `New class poll · closes ${formatDateTime(poll.closesAt)}` : 'New class poll · vote now',
    url: '/polls',
    tag: `poll-${poll.id}`,
    category: 'polls',
  });
}

// election: { id, title, startsAt, endsAt }
export function notifyElectionCreated(election) {
  return safeNotifyAll({
    title: `🗳️ ${election.title}`,
    body: `New election · voting ${formatDateTime(election.startsAt)} to ${formatDateTime(election.endsAt)}`,
    url: `/elections/${election.id}`,
    tag: `election-new-${election.id}`,
    category: 'elections',
  });
}

export function notifyElectionUpcoming(election) {
  return safeNotifyAll({
    title: '🗳️ Voting opens soon',
    body: `${election.title} · starts ${formatDateTime(election.startsAt)}`,
    url: `/elections/${election.id}`,
    tag: `election-soon-${election.id}`,
    category: 'elections',
  });
}

export function notifyVotingOpen(election) {
  return safeNotifyAll({
    title: '🗳️ Voting is open',
    body: `${election.title} · closes ${formatDateTime(election.endsAt)}`,
    url: `/elections/${election.id}`,
    tag: `election-open-${election.id}`,
    category: 'elections',
    important: true,
  });
}

// alert: { id, title, body, url, important }  (sent from Admin → Quick Alerts)
export function notifyClassAlert({ id, title, body, url, important = false }) {
  return safeNotifyAll({
    title,
    body: body || '',
    url: url || '/',
    tag: `class-alert-${id ?? Date.now()}`, // every notice is its own notification
    category: 'class_updates',
    important: Boolean(important),
  });
}

// todo: { id, title, subjectName, dueAt }
export function notifyNewTodo({ id, title, subjectName, dueAt }) {
  return safeNotifyAll({
    title: `✅ New to-do: ${title}`,
    body: [subjectName, dueAt ? `Due ${formatDateTime(dueAt)}` : ''].filter(Boolean).join(' · ') || 'Added to the class to-do list.',
    url: '/',
    tag: `todo-${id}`,
    category: 'todos',
  });
}
