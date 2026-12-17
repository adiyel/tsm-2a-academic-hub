// What a student can switch on or off in Profile → Notifications.
// A category is on unless the student turned it off.
export const NOTIFICATION_CATEGORIES = [
  { key: 'announcements', label: 'Announcements', description: 'Messages from your class admins.' },
  { key: 'class_updates', label: 'Class updates', description: 'No classes, room changes, schedule changes and other urgent class notices.' },
  { key: 'quizzes', label: 'New quizzes and exams', description: 'When a quiz or exam is published.' },
  { key: 'reminders', label: 'Exam reminders', description: 'The evening before and the morning of an exam.' },
  { key: 'resources', label: 'New reviewers', description: 'When an official or verified reviewer is added.' },
  { key: 'todos', label: 'To-do list', description: 'When a new task is added to the class to-do list.' },
  { key: 'todo_reminders', label: 'To-do reminders', description: 'A morning reminder about tasks due today or tomorrow that you have not ticked off yet.' },
  { key: 'polls', label: 'Class polls', description: 'When a new poll needs your vote.' },
  { key: 'elections', label: 'Class elections', description: 'New elections, voting about to start, and voting open.' },
];

const KEYS = new Set(NOTIFICATION_CATEGORIES.map((c) => c.key));

export const isCategory = (key) => KEYS.has(key);

// Full list with an "enabled" flag for each category.
export function withDefaults(prefs) {
  const saved = prefs && typeof prefs === 'object' ? prefs : {};
  return NOTIFICATION_CATEGORIES.map((c) => ({ ...c, enabled: saved[c.key] !== false }));
}

// Keeps only known categories with true/false values.
export function cleanPrefs(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const [key, value] of Object.entries(input)) {
    if (KEYS.has(key) && typeof value === 'boolean') out[key] = value;
  }
  return out;
}
