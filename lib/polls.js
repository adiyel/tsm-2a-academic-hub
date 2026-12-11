// Poll rules, kept separate from the database so they are easy to test.

// 'draft' (admin only), 'open' (students can vote) or 'closed' (final).
// A poll with a closing time also counts as closed once that time has passed.
export function pollPhase(poll, now = new Date()) {
  if (poll.status === 'draft') return 'draft';
  if (poll.status === 'closed') return 'closed';
  if (poll.closesAt && new Date(poll.closesAt) <= now) return 'closed';
  return 'open';
}

// Students see results when the poll is closed, or right after they voted if the admin allows that.
export function canSeeResults(poll, phase, hasVoted) {
  if (phase === 'closed') return true;
  return poll.resultsMode === 'after_vote' && hasVoted;
}

// state: { exists, optionId (null after an undo), changesUsed }
// The first vote is free. Moving to a different option, or undoing, uses one change.
// Voting again after an undo is free, so nobody gets stuck with no vote.
export function nextVoteState(state, newOptionId, maxChanges) {
  if (!state.exists) return { ok: true, optionId: newOptionId, changesUsed: 0 };
  if (state.optionId === null) return { ok: true, optionId: newOptionId, changesUsed: state.changesUsed };
  if (state.optionId === newOptionId) return { ok: false, error: 'You already voted for that option.' };
  if (state.changesUsed >= maxChanges) {
    return { ok: false, error: 'You have used all your vote changes, so your vote is final.' };
  }
  return { ok: true, optionId: newOptionId, changesUsed: state.changesUsed + 1 };
}

export function undoVoteState(state, maxChanges) {
  if (!state.exists || state.optionId === null) return { ok: false, error: 'You have no vote to undo.' };
  if (state.changesUsed >= maxChanges) {
    return { ok: false, error: 'You have used all your vote changes, so your vote is final.' };
  }
  return { ok: true, optionId: null, changesUsed: state.changesUsed + 1 };
}
