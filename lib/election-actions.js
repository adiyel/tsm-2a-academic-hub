import { claimElectionNotice } from '@/lib/db-community';
import { notifyElectionCreated } from '@/lib/push';

// Sends the "new election" notification once, the first time an election is published.
export async function announceElectionCreated(election, { notify = true } = {}) {
  if (!notify) return null;
  const claimed = await claimElectionNotice(election.id, 'created');
  return claimed ? notifyElectionCreated(claimed) : null;
}
