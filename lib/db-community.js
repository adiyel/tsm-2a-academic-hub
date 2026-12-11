// Database functions for polls, class officers, elections and elections' notifications.
import { sql, query, withTransaction } from '@/lib/db';
import { pollPhase, canSeeResults, nextVoteState, undoVoteState } from '@/lib/polls';
import { electionStatus, tallyLeaders, percentOf } from '@/lib/elections';

/* ================================== POLLS ================================== */

const mapPoll = (r) => ({
  id: r.id,
  question: r.question,
  description: r.description || '',
  status: r.status,
  resultsMode: r.results_mode,
  maxChanges: r.max_changes,
  closesAt: r.closes_at || null,
  publishedAt: r.published_at || null,
  closedAt: r.closed_at || null,
  createdAt: r.created_at,
});

async function loadOptions(ids) {
  if (ids.length === 0) return [];
  const { rows } = await sql`
    SELECT o.id, o.poll_id, o.label, COUNT(v.user_id)::int AS votes
    FROM poll_options o
    LEFT JOIN poll_votes v ON v.option_id = o.id
    WHERE o.poll_id = ANY(${ids})
    GROUP BY o.id
    ORDER BY o.poll_id, o.position, o.id`;
  return rows;
}

// Everything a student sees on the Polls page. Vote counts only appear when the poll allows it.
export async function listPollsForStudent(userId) {
  const polls = (await sql`
    SELECT * FROM polls WHERE status IN ('open', 'closed')
    ORDER BY (status = 'open') DESC, COALESCE(published_at, created_at) DESC`).rows.map(mapPoll);
  if (polls.length === 0) return [];

  const ids = polls.map((p) => p.id);
  const options = await loadOptions(ids);
  const { rows: mine } = await sql`
    SELECT poll_id, option_id, changes_used FROM poll_votes WHERE user_id = ${Number(userId)} AND poll_id = ANY(${ids})`;
  const myByPoll = new Map(mine.map((m) => [m.poll_id, m]));

  return polls.map((poll) => {
    const phase = pollPhase(poll);
    const vote = myByPoll.get(poll.id);
    const myOptionId = vote?.option_id ?? null;
    const changesUsed = vote?.changes_used ?? 0;
    const opts = options.filter((o) => o.poll_id === poll.id);
    const total = opts.reduce((sum, o) => sum + o.votes, 0);
    const showResults = canSeeResults(poll, phase, myOptionId !== null);
    return {
      id: poll.id,
      question: poll.question,
      description: poll.description,
      phase,
      closesAt: poll.closesAt,
      resultsMode: poll.resultsMode,
      maxChanges: poll.maxChanges,
      myOptionId,
      changesLeft: Math.max(0, poll.maxChanges - changesUsed),
      hasVoted: vote !== undefined,
      showResults,
      totalVotes: showResults ? total : null,
      options: opts.map((o) => ({
        id: o.id,
        label: o.label,
        votes: showResults ? o.votes : null,
        percent: showResults && total > 0 ? Math.round((o.votes / total) * 100) : showResults ? 0 : null,
      })),
    };
  });
}

async function loadVoteState(client, pollId, userId) {
  const vr = await client.query('SELECT option_id, changes_used FROM poll_votes WHERE poll_id = $1 AND user_id = $2 FOR UPDATE', [pollId, userId]);
  return vr.rows[0]
    ? { exists: true, optionId: vr.rows[0].option_id, changesUsed: vr.rows[0].changes_used }
    : { exists: false, optionId: null, changesUsed: 0 };
}

async function lockOpenPoll(client, pollId) {
  const pr = await client.query('SELECT * FROM polls WHERE id = $1 FOR SHARE', [pollId]);
  const poll = pr.rows[0] ? mapPoll(pr.rows[0]) : null;
  const phase = poll ? pollPhase(poll) : 'draft';
  if (!poll || phase === 'draft') return { error: 'Poll not found.', status: 404 };
  if (phase === 'closed') return { error: 'This poll is closed. Votes are final.', status: 409 };
  return { poll };
}

// Casts the first vote or moves it to another option. Returns { ok } or { error, status }.
export async function votePoll(pollId, userId, optionId) {
  return withTransaction(async (client) => {
    const locked = await lockOpenPoll(client, pollId);
    if (locked.error) return locked;

    const opt = await client.query('SELECT 1 FROM poll_options WHERE id = $1 AND poll_id = $2', [optionId, pollId]);
    if (!opt.rows[0]) return { error: 'Choose one of the options.', status: 400 };

    const next = nextVoteState(await loadVoteState(client, pollId, userId), optionId, locked.poll.maxChanges);
    if (!next.ok) return { error: next.error, status: 409 };

    await client.query(
      `INSERT INTO poll_votes (poll_id, user_id, option_id, changes_used, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (poll_id, user_id)
       DO UPDATE SET option_id = EXCLUDED.option_id, changes_used = EXCLUDED.changes_used, updated_at = NOW()`,
      [pollId, userId, next.optionId, next.changesUsed]
    );
    return { ok: true };
  });
}

export async function undoPollVote(pollId, userId) {
  return withTransaction(async (client) => {
    const locked = await lockOpenPoll(client, pollId);
    if (locked.error) return locked;

    const next = undoVoteState(await loadVoteState(client, pollId, userId), locked.poll.maxChanges);
    if (!next.ok) return { error: next.error, status: 409 };

    await client.query(
      'UPDATE poll_votes SET option_id = NULL, changes_used = $3, updated_at = NOW() WHERE poll_id = $1 AND user_id = $2',
      [pollId, userId, next.changesUsed]
    );
    return { ok: true };
  });
}

// ----- admin -----

export async function listPollsAdmin() {
  const polls = (await sql`SELECT * FROM polls ORDER BY created_at DESC`).rows.map(mapPoll);
  if (polls.length === 0) return [];
  const ids = polls.map((p) => p.id);
  const options = await loadOptions(ids);
  return polls.map((poll) => {
    const opts = options.filter((o) => o.poll_id === poll.id);
    const total = opts.reduce((sum, o) => sum + o.votes, 0);
    return {
      ...poll,
      phase: pollPhase(poll),
      totalVotes: total,
      options: opts.map((o) => ({ id: o.id, label: o.label, votes: o.votes, percent: total ? Math.round((o.votes / total) * 100) : 0 })),
    };
  });
}

async function insertOptions(client, pollId, options) {
  for (const [i, label] of options.entries()) {
    await client.query('INSERT INTO poll_options (poll_id, label, position) VALUES ($1, $2, $3)', [pollId, label, i]);
  }
}

export async function createPoll(poll, publish) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO polls (question, description, results_mode, max_changes, closes_at, status, published_at)
       VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6 = 'open' THEN NOW() ELSE NULL END) RETURNING *`,
      [poll.question, poll.description, poll.resultsMode, poll.maxChanges, poll.closesAt, publish ? 'open' : 'draft']
    );
    await insertOptions(client, rows[0].id, poll.options);
    return mapPoll(rows[0]);
  });
}

// Only drafts can be edited, so nobody's vote changes meaning after the fact.
export async function updatePollDraft(id, poll) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE polls SET question = $2, description = $3, results_mode = $4, max_changes = $5, closes_at = $6
       WHERE id = $1 AND status = 'draft' RETURNING *`,
      [id, poll.question, poll.description, poll.resultsMode, poll.maxChanges, poll.closesAt]
    );
    if (!rows[0]) return null;
    await client.query('DELETE FROM poll_options WHERE poll_id = $1', [id]);
    await insertOptions(client, id, poll.options);
    return mapPoll(rows[0]);
  });
}

// 'publish' (draft -> open) or 'close' (open -> closed). Returns the poll, or null if it was not in the right state.
export async function changePollStatus(id, action) {
  const { rows } = action === 'publish'
    ? await sql`UPDATE polls SET status = 'open', published_at = NOW() WHERE id = ${Number(id)} AND status = 'draft' RETURNING *`
    : await sql`UPDATE polls SET status = 'closed', closed_at = NOW() WHERE id = ${Number(id)} AND status = 'open' RETURNING *`;
  return rows[0] ? mapPoll(rows[0]) : null;
}

export async function deletePoll(id) {
  const { rowCount } = await sql`DELETE FROM polls WHERE id = ${Number(id)}`;
  return rowCount > 0;
}

/* ================================= OFFICERS ================================= */

const mapOfficer = (r) => ({
  id: r.id,
  fullName: r.full_name,
  positionTitle: r.position_title,
  photoId: r.photo_id || null,
  sortOrder: r.sort_order,
  termLabel: r.term_label,
  isCurrent: r.is_current,
  electionId: r.election_id || null,
});

// Current officers, and earlier terms grouped by their label (newest first).
export async function listOfficers() {
  const { rows } = await sql`
    SELECT * FROM officers ORDER BY is_current DESC, sort_order ASC, id ASC`;
  const all = rows.map(mapOfficer);
  const current = all.filter((o) => o.isCurrent);
  const past = [];
  for (const o of all.filter((x) => !x.isCurrent)) {
    let group = past.find((g) => g.termLabel === o.termLabel);
    if (!group) { group = { termLabel: o.termLabel, officers: [] }; past.push(group); }
    group.officers.push(o);
  }
  return { current, past };
}

export async function createOfficer(o) {
  const { rows } = await sql`
    INSERT INTO officers (full_name, position_title, photo_id, sort_order, term_label, is_current)
    VALUES (${o.fullName}, ${o.positionTitle}, ${o.photoId}, ${o.sortOrder}, ${o.termLabel}, ${o.isCurrent})
    RETURNING *`;
  return mapOfficer(rows[0]);
}

export async function updateOfficer(id, o) {
  const { rows } = await sql`
    UPDATE officers
    SET full_name = ${o.fullName}, position_title = ${o.positionTitle}, photo_id = ${o.photoId},
        sort_order = ${o.sortOrder}, term_label = ${o.termLabel}, is_current = ${o.isCurrent}
    WHERE id = ${Number(id)} RETURNING *`;
  return rows[0] ? mapOfficer(rows[0]) : null;
}

export async function deleteOfficer(id) {
  const { rowCount } = await sql`DELETE FROM officers WHERE id = ${Number(id)}`;
  return rowCount > 0;
}

/* ================================= ELECTIONS ================================ */

const mapElection = (r) => ({
  id: r.id,
  title: r.title,
  termLabel: r.term_label,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  published: r.published,
  publishedAt: r.published_at || null,
  finalizedAt: r.finalized_at || null,
  createdAt: r.created_at,
});

async function insertElectionContent(client, electionId, positions) {
  for (const [i, p] of positions.entries()) {
    const pr = await client.query(
      'INSERT INTO election_positions (election_id, title, sort_order) VALUES ($1, $2, $3) RETURNING id',
      [electionId, p.title, i]
    );
    for (const [j, c] of p.candidates.entries()) {
      await client.query(
        'INSERT INTO election_candidates (position_id, full_name, photo_id, platform, sort_order) VALUES ($1, $2, $3, $4, $5)',
        [pr.rows[0].id, c.fullName, c.photoId, c.platform || null, j]
      );
    }
  }
}

export async function createElection(e) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'INSERT INTO elections (title, term_label, starts_at, ends_at) VALUES ($1, $2, $3, $4) RETURNING *',
      [e.title, e.termLabel, e.startsAt, e.endsAt]
    );
    await insertElectionContent(client, rows[0].id, e.positions);
    return mapElection(rows[0]);
  });
}

// Candidates and times can only change before voting starts and while nobody has voted.
export async function updateElection(id, e) {
  return withTransaction(async (client) => {
    const er = await client.query('SELECT *, (NOW() >= starts_at) AS started FROM elections WHERE id = $1 FOR UPDATE', [id]);
    const row = er.rows[0];
    if (!row) return { error: 'Election not found.', status: 404 };
    if (row.finalized_at) return { error: 'A finalized election can no longer be edited.', status: 409 };
    if (row.published && row.started) return { error: 'Voting has already started, so the election can no longer be edited.', status: 409 };
    const votes = await client.query(
      `SELECT 1 FROM election_votes v JOIN election_positions p ON p.id = v.position_id WHERE p.election_id = $1 LIMIT 1`, [id]);
    if (votes.rows[0]) return { error: 'Votes have already been cast, so the election can no longer be edited.', status: 409 };

    const { rows } = await client.query(
      'UPDATE elections SET title = $2, term_label = $3, starts_at = $4, ends_at = $5 WHERE id = $1 RETURNING *',
      [id, e.title, e.termLabel, e.startsAt, e.endsAt]
    );
    await client.query('DELETE FROM election_positions WHERE election_id = $1', [id]);
    await insertElectionContent(client, id, e.positions);
    return { election: mapElection(rows[0]) };
  });
}

// Publishing makes the election visible to students. Returns { election, firstTime } or { error, status }.
export async function setElectionPublished(id, published) {
  return withTransaction(async (client) => {
    const er = await client.query('SELECT *, (NOW() >= starts_at) AS started FROM elections WHERE id = $1 FOR UPDATE', [id]);
    const row = er.rows[0];
    if (!row) return { error: 'Election not found.', status: 404 };
    if (row.finalized_at) return { error: 'A finalized election cannot be changed.', status: 409 };
    if (!published) {
      const votes = await client.query(
        `SELECT 1 FROM election_votes v JOIN election_positions p ON p.id = v.position_id WHERE p.election_id = $1 LIMIT 1`, [id]);
      if (row.started || votes.rows[0]) return { error: 'Voting has started, so the election can no longer be hidden.', status: 409 };
    }
    const firstTime = published && !row.published_at;
    const { rows } = await client.query(
      'UPDATE elections SET published = $2, published_at = COALESCE(published_at, CASE WHEN $2 THEN NOW() END) WHERE id = $1 RETURNING *',
      [id, published]
    );
    return { election: mapElection(rows[0]), firstTime };
  });
}

export async function deleteElection(id) {
  const er = await sql`SELECT finalized_at FROM elections WHERE id = ${Number(id)}`;
  if (!er.rows[0]) return { error: 'Election not found.', status: 404 };
  if (er.rows[0].finalized_at) return { error: 'Finalized elections are kept as a record and cannot be deleted.', status: 409 };
  await sql`DELETE FROM elections WHERE id = ${Number(id)}`;
  return { ok: true };
}

async function loadStructure(electionId) {
  const positions = (await sql`SELECT * FROM election_positions WHERE election_id = ${Number(electionId)} ORDER BY sort_order, id`).rows;
  const ids = positions.map((p) => p.id);
  const candidates = ids.length
    ? (await sql`
        SELECT c.*, COUNT(v.user_id)::int AS votes
        FROM election_candidates c
        LEFT JOIN election_votes v ON v.candidate_id = c.id
        WHERE c.position_id = ANY(${ids})
        GROUP BY c.id
        ORDER BY c.sort_order, c.id`).rows
    : [];
  return { positions, candidates };
}

async function countVoters(electionId) {
  const { rows } = await sql`
    SELECT COUNT(DISTINCT v.user_id)::int AS n
    FROM election_votes v JOIN election_positions p ON p.id = v.position_id
    WHERE p.election_id = ${Number(electionId)}`;
  return rows[0].n;
}

// Shapes positions for display. Vote counts are only included when `withResults` is true.
function shapePositions({ positions, candidates }, { withResults, myVotes = new Map() }) {
  return positions.map((p) => {
    const cands = candidates.filter((c) => c.position_id === p.id);
    const total = cands.reduce((sum, c) => sum + c.votes, 0);
    const leaders = tallyLeaders(cands.map((c) => ({ id: c.id, votes: c.votes })));
    return {
      id: p.id,
      title: p.title,
      myVoteCandidateId: myVotes.get(p.id) ?? null,
      totalVotes: withResults ? total : null,
      leaderIds: withResults ? leaders.leaderIds : [],
      tie: withResults ? leaders.tie : false,
      winnerCandidateId: p.winner_candidate_id || null,
      candidates: cands.map((c) => ({
        id: c.id,
        fullName: c.full_name,
        photoId: c.photo_id || null,
        platform: c.platform || '',
        votes: withResults ? c.votes : null,
        percent: withResults ? percentOf(c.votes, total) : null,
      })),
    };
  });
}

export async function listElectionsPublic() {
  const { rows } = await sql`
    SELECT e.*, (SELECT COUNT(*)::int FROM election_positions p WHERE p.election_id = e.id) AS position_count
    FROM elections e WHERE e.published ORDER BY e.starts_at DESC`;
  return rows.map((r) => {
    const e = mapElection(r);
    return { ...e, positionCount: r.position_count, status: electionStatus(e) };
  });
}

// What a student (or visitor) sees. Results only appear after voting has ended.
export async function getElectionPublic(id, userId) {
  const { rows } = await sql`SELECT * FROM elections WHERE id = ${Number(id)} AND published`;
  if (!rows[0]) return null;
  const election = mapElection(rows[0]);
  const status = electionStatus(election);
  const structure = await loadStructure(id);

  let myVotes = new Map();
  if (userId) {
    const mine = await sql`
      SELECT v.position_id, v.candidate_id FROM election_votes v
      JOIN election_positions p ON p.id = v.position_id
      WHERE p.election_id = ${Number(id)} AND v.user_id = ${Number(userId)}`;
    myVotes = new Map(mine.rows.map((m) => [m.position_id, m.candidate_id]));
  }

  const completed = status === 'Completed';
  const out = { election, status, positions: shapePositions(structure, { withResults: completed, myVotes }) };
  if (completed) {
    out.turnout = await countVoters(id);
    out.studentCount = (await sql`SELECT COUNT(*)::int AS n FROM users`).rows[0].n;
  }
  return out;
}

// One vote per position per student, enforced by the database. Returns { ok } or { error, status }.
export async function castElectionVote(electionId, userId, positionId, candidateId) {
  const inserted = await sql`
    INSERT INTO election_votes (position_id, user_id, candidate_id)
    SELECT p.id, ${Number(userId)}::int, c.id
    FROM election_positions p
    JOIN election_candidates c ON c.position_id = p.id
    JOIN elections e ON e.id = p.election_id
    WHERE p.id = ${Number(positionId)} AND c.id = ${Number(candidateId)} AND e.id = ${Number(electionId)}
      AND e.published AND e.starts_at <= NOW() AND e.ends_at > NOW()
    ON CONFLICT (position_id, user_id) DO NOTHING
    RETURNING position_id`;
  if (inserted.rows[0]) return { ok: true };

  // Work out why, so the student gets a clear message.
  const info = await sql`
    SELECT e.published, (NOW() < e.starts_at) AS not_started, (NOW() >= e.ends_at) AS ended,
           (SELECT COUNT(*) FROM election_candidates c WHERE c.id = ${Number(candidateId)} AND c.position_id = p.id) AS valid_candidate,
           (SELECT COUNT(*) FROM election_votes v WHERE v.position_id = p.id AND v.user_id = ${Number(userId)}) AS already
    FROM election_positions p JOIN elections e ON e.id = p.election_id
    WHERE p.id = ${Number(positionId)} AND e.id = ${Number(electionId)}`;
  const r = info.rows[0];
  if (!r || !r.published) return { error: 'Election not found.', status: 404 };
  if (r.not_started) return { error: 'Voting has not started yet.', status: 409 };
  if (r.ended) return { error: 'Voting has ended.', status: 409 };
  if (Number(r.valid_candidate) === 0) return { error: 'Choose one of the candidates.', status: 400 };
  if (Number(r.already) > 0) return { error: 'You already voted for this position. Votes are final.', status: 409 };
  return { error: 'Could not record your vote.', status: 400 };
}

// ----- admin -----

export async function listElectionsAdmin() {
  const { rows } = await sql`
    SELECT e.*,
      (SELECT COUNT(*)::int FROM election_positions p WHERE p.election_id = e.id) AS position_count,
      (SELECT COUNT(DISTINCT v.user_id)::int FROM election_votes v
         JOIN election_positions p ON p.id = v.position_id WHERE p.election_id = e.id) AS voters
    FROM elections e ORDER BY e.starts_at DESC`;
  return rows.map((r) => {
    const e = mapElection(r);
    return {
      ...e,
      positionCount: r.position_count,
      voters: r.voters,
      status: electionStatus(e),
      notified: { created: Boolean(r.notified_created_at), upcoming: Boolean(r.notified_upcoming_at), started: Boolean(r.notified_started_at) },
    };
  });
}

// Full election for the editor and the finalize screen. Counts stay hidden until voting has ended.
export async function getElectionAdmin(id) {
  const { rows } = await sql`SELECT * FROM elections WHERE id = ${Number(id)}`;
  if (!rows[0]) return null;
  const election = mapElection(rows[0]);
  const status = electionStatus(election);
  const structure = await loadStructure(id);
  const completed = status === 'Completed';
  return {
    election,
    status,
    voters: await countVoters(id),
    positions: shapePositions(structure, { withResults: completed }),
  };
}

// Applies the admin's choices: records each winner and replaces the matching current officers.
// winners: { [positionId]: candidateId }. Only candidates who finished first can be chosen.
export async function finalizeElection(id, winners) {
  return withTransaction(async (client) => {
    const er = await client.query('SELECT *, (NOW() >= ends_at) AS ended FROM elections WHERE id = $1 FOR UPDATE', [id]);
    const e = er.rows[0];
    if (!e || !e.published) return { error: 'Election not found.', status: 404 };
    if (e.finalized_at) return { error: 'This election is already finalized.', status: 409 };
    if (!e.ended) return { error: 'Voting has not ended yet.', status: 409 };

    const positions = (await client.query('SELECT * FROM election_positions WHERE election_id = $1 ORDER BY sort_order, id', [id])).rows;
    const cands = (await client.query(
      `SELECT c.*, COUNT(v.user_id)::int AS votes FROM election_candidates c
       LEFT JOIN election_votes v ON v.candidate_id = c.id
       WHERE c.position_id = ANY($1) GROUP BY c.id`, [positions.map((p) => p.id)])).rows;

    const chosenWinners = [];
    for (const p of positions) {
      const mine = cands.filter((c) => c.position_id === p.id);
      const leaders = tallyLeaders(mine.map((c) => ({ id: c.id, votes: c.votes })));
      if (leaders.leaderIds.length === 0) continue; // nobody voted for this position
      const chosenId = Number(winners?.[p.id] ?? winners?.[String(p.id)]);
      if (!Number.isInteger(chosenId)) return { error: `Choose a winner for ${p.title}.`, status: 400 };
      if (!leaders.leaderIds.includes(chosenId)) {
        return { error: `${p.title}: only a candidate who finished first can be chosen.`, status: 400 };
      }
      chosenWinners.push({ position: p, candidate: mine.find((c) => c.id === chosenId) });
    }
    if (chosenWinners.length === 0) return { error: 'No votes were cast, so there is nobody to confirm.', status: 400 };

    for (const { position, candidate } of chosenWinners) {
      await client.query('UPDATE election_positions SET winner_candidate_id = $2 WHERE id = $1', [position.id, candidate.id]);
      await client.query('UPDATE officers SET is_current = FALSE WHERE is_current AND lower(position_title) = lower($1)', [position.title]);
      await client.query(
        `INSERT INTO officers (full_name, position_title, photo_id, sort_order, term_label, is_current, election_id)
         VALUES ($1, $2, $3, $4, $5, TRUE, $6)`,
        [candidate.full_name, position.title, candidate.photo_id, position.sort_order, e.term_label, id]
      );
    }
    await client.query('UPDATE elections SET finalized_at = NOW() WHERE id = $1', [id]);
    return { ok: true, applied: chosenWinners.length };
  });
}

/* ------------------------ election notifications ------------------------ */

const NOTICE_COLUMNS = { created: 'notified_created_at', upcoming: 'notified_upcoming_at', started: 'notified_started_at' };

// Marks a notification as sent. Returns the election only the first time, so it is never sent twice.
// force: set the mark even if it was already set (used by the admin's "send now" buttons).
export async function claimElectionNotice(id, kind, { force = false } = {}) {
  const column = NOTICE_COLUMNS[kind]; // whitelist: the column name never comes from user input
  if (!column) throw new Error('Unknown notice');
  const { rows } = await query(
    `UPDATE elections SET ${column} = NOW() WHERE id = $1 AND published${force ? '' : ` AND ${column} IS NULL`} RETURNING *`,
    [Number(id)]
  );
  return rows[0] ? mapElection(rows[0]) : null;
}

// Published elections whose "voting opens soon" or "voting is open" notice is due.
export async function listDueElections(now, leadMs) {
  const horizon = new Date(now.getTime() + leadMs);
  const { rows } = await sql`
    SELECT * FROM elections
    WHERE published AND finalized_at IS NULL AND (
      (notified_upcoming_at IS NULL AND starts_at > ${now} AND starts_at <= ${horizon})
      OR (notified_started_at IS NULL AND starts_at <= ${now} AND ends_at > ${now})
    )`;
  return rows.map(mapElection);
}

export async function getElectionBasic(id) {
  const { rows } = await sql`SELECT * FROM elections WHERE id = ${Number(id)}`;
  return rows[0] ? mapElection(rows[0]) : null;
}

