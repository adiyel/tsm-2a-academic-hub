// Ready-made class notices for Admin → Quick Alerts.
// Shared by the admin panel (live preview) and the server (validation), so both agree.

const t = (v) => String(v ?? '').trim();
const join = (parts) => parts.map(t).filter(Boolean).join(' · ');

export const ALERT_TYPES = [
  {
    key: 'no_class',
    icon: '🚫',
    label: 'No classes',
    description: 'A class is cancelled.',
    subject: 'required',
    important: true,
    fields: [
      { key: 'when', label: 'When', placeholder: 'Today, or Mon, Dec 21' },
      { key: 'note', label: 'Reason or note (optional)', placeholder: 'e.g. Instructor is away' },
    ],
    compose: (v, s) => ({
      title: `🚫 No class: ${s || 'your class'}`,
      body: join([v.when, v.note]) || 'Class is cancelled.',
    }),
  },
  {
    key: 'room_change',
    icon: '📍',
    label: 'Change of room',
    description: 'The class moved to another room.',
    subject: 'required',
    important: true,
    fields: [
      { key: 'room', label: 'New room', placeholder: 'e.g. Room 305', required: true },
      { key: 'from', label: 'Old room (optional)', placeholder: 'e.g. Room 201' },
      { key: 'when', label: 'When (optional)', placeholder: 'Today, or Thu, Dec 24' },
      { key: 'note', label: 'Note (optional)', placeholder: '' },
    ],
    compose: (v, s) => ({
      title: `📍 Room change: ${s || 'your class'}`,
      body: join([`Now in ${t(v.room) || 'a new room'}${t(v.from) ? ` (was ${t(v.from)})` : ''}`, v.when, v.note]),
    }),
  },
  {
    key: 'schedule_change',
    icon: '🕒',
    label: 'Change of schedule',
    description: 'A new day or time for a class.',
    subject: 'required',
    important: true,
    fields: [
      { key: 'newTime', label: 'New schedule', placeholder: 'e.g. Thursday, 1:00 to 4:00 PM', required: true },
      { key: 'oldTime', label: 'Old schedule (optional)', placeholder: 'e.g. Tuesday, 9:00 AM' },
      { key: 'note', label: 'Note (optional)', placeholder: '' },
    ],
    compose: (v, s) => ({
      title: `🕒 Schedule change: ${s || 'your class'}`,
      body: join([`New schedule: ${t(v.newTime) || 'to be announced'}${t(v.oldTime) ? ` (was ${t(v.oldTime)})` : ''}`, v.note]),
    }),
  },
  {
    key: 'makeup_class',
    icon: '🔁',
    label: 'Make-up class',
    description: 'A class to replace a cancelled one.',
    subject: 'required',
    important: true,
    fields: [
      { key: 'when', label: 'When', placeholder: 'e.g. Saturday, Dec 19, 9:00 AM', required: true },
      { key: 'room', label: 'Room (optional)', placeholder: 'e.g. Room 305 or online' },
      { key: 'note', label: 'Note (optional)', placeholder: '' },
    ],
    compose: (v, s) => ({
      title: `🔁 Make-up class: ${s || 'your class'}`,
      body: join([v.when, t(v.room) && `Room ${t(v.room)}`, v.note]),
    }),
  },
  {
    key: 'online_class',
    icon: '💻',
    label: 'Online class',
    description: 'A class moves online.',
    subject: 'required',
    important: true,
    fields: [
      { key: 'platform', label: 'Platform (optional)', placeholder: 'Google Meet, Zoom, Teams…' },
      { key: 'when', label: 'When (optional)', placeholder: 'Today, 1:00 PM' },
      { key: 'note', label: 'Note (optional)', placeholder: 'e.g. Link is in the group chat' },
    ],
    compose: (v, s) => ({
      title: `💻 Online class: ${s || 'your class'}`,
      body: join([v.when, t(v.platform) && `via ${t(v.platform)}`, v.note]) || 'This class will be held online.',
    }),
  },
  {
    key: 'deadline',
    icon: '⏰',
    label: 'Deadline',
    description: 'Something is due soon.',
    subject: 'optional',
    important: false,
    fields: [
      { key: 'what', label: 'What is due', placeholder: 'e.g. Group output', required: true },
      { key: 'due', label: 'Due', placeholder: 'e.g. Friday, 5:00 PM', required: true },
      { key: 'note', label: 'Note (optional)', placeholder: 'e.g. Submit through the class drive' },
    ],
    compose: (v, s) => ({
      title: `⏰ ${t(v.what) || 'Something'} is due ${t(v.due) || 'soon'}`,
      body: join([s, v.note]) || 'Open the hub to see the details.',
    }),
  },
  {
    key: 'bring',
    icon: '🎒',
    label: 'Bring / prepare',
    description: 'Tell the class what to bring.',
    subject: 'optional',
    important: false,
    fields: [
      { key: 'what', label: 'What to bring', placeholder: 'e.g. Laptop and charger', required: true },
      { key: 'when', label: 'For when (optional)', placeholder: 'e.g. Tomorrow' },
      { key: 'note', label: 'Note (optional)', placeholder: '' },
    ],
    compose: (v, s) => ({
      title: `🎒 Bring: ${t(v.what) || '…'}`,
      body: join([s, v.when, v.note]) || 'Reminder for class.',
    }),
  },
  {
    key: 'custom',
    icon: '📣',
    label: 'Custom message',
    description: 'Write your own notice.',
    subject: 'optional',
    important: false,
    fields: [],
    compose: () => ({ title: '', body: '' }),
  },
];

export const ALERT_TYPE_KEYS = ALERT_TYPES.map((a) => a.key);
export const getAlertType = (key) => ALERT_TYPES.find((a) => a.key === key) || null;

// Text for the notification. `subjectName` may be empty for types where the subject is optional.
export function composeAlert(typeKey, values, subjectName = '') {
  const type = getAlertType(typeKey);
  if (!type) return { title: '', body: '' };
  return type.compose(values || {}, t(subjectName));
}

// Names of required fields that are still empty (used to disable the Send button).
export function missingFields(typeKey, values, subjectId) {
  const type = getAlertType(typeKey);
  if (!type) return ['type'];
  const missing = type.fields.filter((f) => f.required && !t(values?.[f.key])).map((f) => f.label);
  if (type.subject === 'required' && !subjectId) missing.unshift('Subject');
  return missing;
}

// Server-side check of what the admin is about to send. Returns { value } or { error }.
export function validateAlertPayload(body) {
  if (!body || typeof body !== 'object') return { error: 'Invalid payload.' };
  const type = getAlertType(body.type);
  if (!type) return { error: 'Choose what kind of alert to send.' };

  const title = t(body.title);
  const text = t(body.body);
  if (title.length < 3) return { error: 'Add a title (at least 3 characters).' };
  if (title.length > 120) return { error: 'The title is too long (max 120 characters).' };
  if (text.length > 300) return { error: 'The message is too long (max 300 characters). Notifications should be short.' };

  let subjectId = null;
  if (body.subjectId !== null && body.subjectId !== undefined && body.subjectId !== '') {
    subjectId = Number(body.subjectId);
    if (!Number.isInteger(subjectId) || subjectId <= 0) return { error: 'That subject is not valid.' };
  }
  if (type.subject === 'required' && subjectId === null) return { error: 'Choose the subject this is about.' };

  return {
    value: {
      type: type.key,
      subjectId,
      title,
      body: text,
      important: Boolean(body.important),
      alsoAnnounce: Boolean(body.alsoAnnounce),
    },
  };
}
