import { listDueElections, claimElectionNotice } from '@/lib/db-community';
import { notifyElectionUpcoming, notifyVotingOpen } from '@/lib/push';
import { UPCOMING_LEAD_MS } from '@/lib/elections';

// Sends any election notice that is due and has not been sent yet:
//   "Voting opens soon" within 24 hours of the start, and "Voting is open" once it starts.
// Each notice is claimed in the database first, so it is never sent twice even if several
// requests or jobs call this at the same moment.
export async function dispatchDueElectionNotifications(now = new Date()) {
  let due;
  try {
    due = await listDueElections(now, UPCOMING_LEAD_MS);
  } catch (err) {
    if (err?.code === '42P01' || err?.code === '42703') return { sent: 0, notices: [] }; // migration not run yet
    throw err;
  }

  const notices = [];
  for (const election of due) {
    const started = new Date(election.startsAt) <= now;
    if (started) {
      if (await claimElectionNotice(election.id, 'started')) {
        notices.push({ id: election.id, kind: 'started', push: await notifyVotingOpen(election) });
      }
    } else if (await claimElectionNotice(election.id, 'upcoming')) {
      notices.push({ id: election.id, kind: 'upcoming', push: await notifyElectionUpcoming(election) });
    }
  }
  return { sent: notices.length, notices };
}

// A light check that is safe to call often (for example from the "last active" ping):
// at most one database check per minute per server.
let lastRun = 0;
export async function maybeDispatchDueElectionNotifications() {
  if (Date.now() - lastRun < 60 * 1000) return;
  lastRun = Date.now();
  try {
    await dispatchDueElectionNotifications();
  } catch (err) {
    console.error('Election notices failed:', err.message);
  }
}
