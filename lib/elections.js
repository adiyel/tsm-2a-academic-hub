// Election rules, kept apart from the database so they are easy to test.

// Voting opens this long before the start time to remind students (see the reminder job).
export const UPCOMING_LEAD_MS = 24 * 60 * 60 * 1000;

// Upcoming (before voting starts), Ongoing (voting open) or Completed (voting ended).
export function electionStatus(election, now = new Date()) {
  const t = now.getTime();
  if (t < new Date(election.startsAt).getTime()) return 'Upcoming';
  if (t < new Date(election.endsAt).getTime()) return 'Ongoing';
  return 'Completed';
}

// candidates: [{ id, votes }]. A tie means two or more candidates share the top spot (with at least one vote).
export function tallyLeaders(candidates) {
  const max = candidates.reduce((m, c) => Math.max(m, c.votes), 0);
  if (max === 0) return { max, leaderIds: [], tie: false };
  const leaderIds = candidates.filter((c) => c.votes === max).map((c) => c.id);
  return { max, leaderIds, tie: leaderIds.length > 1 };
}

export const percentOf = (part, total) => (total > 0 ? Math.round((part / total) * 100) : 0);
