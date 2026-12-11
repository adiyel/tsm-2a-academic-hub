import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { SEED_QUESTIONS } from './seed';

const { Pool } = pg;

const DB_URL = process.env.POSTGRES_URL || process.env.DATABASE_URL;
const USE_DB = Boolean(DB_URL);
export const hasDatabase = USE_DB;

let pool = null;
if (USE_DB) {
  pool = new Pool({ connectionString: DB_URL });
}

export const sql = async (strings, ...values) => {
  if (!pool) throw new Error("Database not configured");
  let text = strings[0];
  for (let i = 1; i < strings.length; i++) {
    text += `$${i}` + strings[i];
  }
  const res = await pool.query(text, values);
  return { rows: res.rows, rowCount: res.rowCount };
};

// For the few queries whose text is built from a fixed whitelist (never from user input).
export const query = async (text, values = []) => {
  if (!pool) throw new Error("Database not configured");
  const res = await pool.query(text, values);
  return { rows: res.rows, rowCount: res.rowCount };
};

const mem = {
  questions: SEED_QUESTIONS.map((q, i) => ({ id: i + 1, ...q, active: true, createdAt: new Date().toISOString() })),
  scores: [],
  announcements: [{ id: 1, title: 'Welcome!', body: 'Practice the items and check the leaderboard.', pinned: true, createdAt: new Date().toISOString() }],
  subjects: [],
  materials: [],
  attempts: new Map(),
  seq: { question: SEED_QUESTIONS.length + 1, score: 1, announcement: 2 },
};

const mapQuestion = (r) => ({ 
  id: r.id, 
  topic: r.topic, 
  question: r.question, 
  options: r.options, 
  answerIndex: r.answer_index, 
  explanation: r.explanation, 
  active: r.active, 
  createdAt: r.created_at,
  quizTitle: r.quiz_title,
  examDate: r.exam_date,
  examType: r.exam_type,
  examId: r.exam_id
});

const mapScore = (r, { admin = false } = {}) => {
  const isAnonymous = r.is_anonymous === true;
  const hideName = isAnonymous && !admin;

  return {
    id: r.id,
    name: hideName ? 'Anonymous Student' : r.player_name,
    userId: hideName ? null : r.user_id,
    isAnonymous,
    score: r.score,
    total: r.total,
    percent: r.percent,
    durationSeconds: r.duration_seconds,
    createdAt: r.created_at,
  };
};

const mapAnnouncement = (r) => ({ id: r.id, title: r.title, body: r.body, pinned: r.pinned, createdAt: r.created_at });

const betterThan = (a, b) => {
  if (a.percent !== b.percent) return a.percent > b.percent;
  if (a.score !== b.score) return a.score > b.score;
  const da = a.durationSeconds ?? Number.MAX_SAFE_INTEGER;
  const db = b.durationSeconds ?? Number.MAX_SAFE_INTEGER;
  return da < db;
};

/* ------------------------------- questions ------------------------------- */

export async function listQuestions({ activeOnly = true } = {}) {
  if (!USE_DB) return mem.questions.filter((q) => (activeOnly ? q.active : true));
  const { rows } = activeOnly 
    ? await sql`SELECT * FROM questions WHERE active = TRUE ORDER BY id ASC`
    : await sql`SELECT * FROM questions ORDER BY id ASC`;
  return rows.map(mapQuestion);
}

export async function listQuizzes() {
  if (!USE_DB) {
    const groups = {};
    mem.questions.forEach(q => {
      const key = q.quizTitle || 'Unscheduled Practice';
      if (!groups[key]) {
        groups[key] = { 
          title: key, 
          topic: q.topic, 
          type: q.examType || 'Mock Quiz', 
          date: q.examDate || null, 
          count: 0,
          examId: q.examId
        };
      }
      groups[key].count++;
    });
    return Object.values(groups);
  }

  const { rows } = await sql`
    SELECT 
      COALESCE(quiz_title, 'Unscheduled Practice') as title,
      topic,
      COALESCE(exam_type, 'Mock Quiz') as type,
      exam_date,
      MIN(exam_id::text) as exam_id,
      COUNT(*)::int as count
    FROM questions 
    WHERE active = TRUE
    GROUP BY quiz_title, topic, exam_type, exam_date
  `;
  return rows.map(r => ({ 
    title: r.title, 
    topic: r.topic, 
    type: r.type, 
    date: r.exam_date, 
    count: r.count,
    examId: r.exam_id 
  }));
}
export async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function insertExamRows(client, examId, exam, createdAt = null) {
  for (const q of exam.questions) {
    await client.query(
      `INSERT INTO questions
         (topic, question, options, answer_index, explanation, active, quiz_title, exam_type, exam_date, exam_id, created_at)
       VALUES ($1, $2, $3::jsonb, $4, $5, $11, $6, $7, $8, $9, COALESCE($10, NOW()))`,
      [exam.subject, q.question, JSON.stringify(q.options), q.answerIndex, q.explanation,
       exam.title, exam.type, exam.date, examId, createdAt, exam.published !== false]
    );
  }
}

function insertExamRowsMem(examId, exam) {
  for (const q of exam.questions) {
    mem.questions.push({
      id: mem.seq.question++,
      topic: exam.subject,
      question: q.question,
      options: q.options,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
      active: exam.published !== false,
      createdAt: new Date().toISOString(),
      quizTitle: exam.title,
      examType: exam.type,
      examDate: exam.date,
      examId,
    });
  }
}

export async function createExam(exam) {
  const examId = randomUUID();
  if (!USE_DB) {
    insertExamRowsMem(examId, exam);
    return examId;
  }
  await withTransaction((client) => insertExamRows(client, examId, exam));
  return examId;
}

// Full exam (including answers) for the admin editor.
export async function getExam(examId) {
  let list;
  if (!USE_DB) {
    list = mem.questions.filter((q) => q.examId === examId);
  } else {
    const { rows } = await sql`SELECT * FROM questions WHERE exam_id = ${examId} ORDER BY id ASC`;
    list = rows.map(mapQuestion);
  }
  if (list.length === 0) return null;
  const first = list[0];
  return {
    examId,
    title: first.quizTitle || '',
    subject: first.topic,
    type: first.examType || 'Mock Quiz',
    date: first.examDate || null,
    published: list.every((q) => q.active !== false),
    questions: list.map((q) => ({
      id: q.id,
      question: q.question,
      options: q.options,
      answerIndex: q.answerIndex,
      explanation: q.explanation,
    })),
  };
}

// Replaces every question of an exam in one transaction. The exam id stays the
// same, so shared links keep working. Returns false if the exam doesn't exist.
export async function replaceExam(examId, exam) {
  if (!USE_DB) {
    if (!mem.questions.some((q) => q.examId === examId)) return false;
    mem.questions = mem.questions.filter((q) => q.examId !== examId);
    insertExamRowsMem(examId, exam);
    return true;
  }
  return withTransaction(async (client) => {
    const existing = await client.query(
      'SELECT MIN(created_at) AS created_at, COUNT(*)::int AS n FROM questions WHERE exam_id = $1',
      [examId]
    );
    if (existing.rows[0].n === 0) return false;
    await client.query('DELETE FROM questions WHERE exam_id = $1', [examId]);
    // Keep the original created_at so editing a quiz doesn't make it look brand new.
    await insertExamRows(client, examId, exam, existing.rows[0].created_at);
    return true;
  });
}

// Copies an exam under a new id. The copy is unscheduled so it can't clash with the original's date.
export async function duplicateExam(examId) {
  const original = await getExam(examId);
  if (!original) return null;
  const copyTitle = `${original.title || 'Untitled'} (Copy)`.slice(0, 120);
  return createExam({
    title: copyTitle,
    subject: original.subject,
    type: original.type,
    date: null,
    published: false, // copies start as drafts so they can be edited before students see them
    questions: original.questions,
  });
}

export async function deleteExam(examId) {
  if (!USE_DB) {
    mem.questions = mem.questions.filter((q) => q.examId !== examId);
    return;
  }
  await sql`DELETE FROM questions WHERE exam_id = ${examId}`;
}

// Publishes or hides a whole exam (drafts are hidden from students).
export async function setExamPublished(examId, published) {
  if (!USE_DB) {
    let n = 0;
    for (const q of mem.questions) if (q.examId === examId) { q.active = Boolean(published); n++; }
    return n;
  }
  const res = await pool.query('UPDATE questions SET active = $2 WHERE exam_id = $1', [examId, Boolean(published)]);
  return res.rowCount;
}

export async function setQuestionActive(id, active) {
  if (!USE_DB) {
    const row = mem.questions.find((q) => q.id === Number(id));
    if (!row) return null;
    row.active = Boolean(active);
    return row;
  }
  const { rows } = await sql`UPDATE questions SET active = ${Boolean(active)} WHERE id = ${Number(id)} RETURNING *`;
  return rows[0] ? mapQuestion(rows[0]) : null;
}

export async function deleteQuestion(id) {
  if (!USE_DB) {
    const i = mem.questions.findIndex((q) => q.id === Number(id));
    if (i === -1) return false;
    mem.questions.splice(i, 1);
    return true;
  }
  await sql`DELETE FROM questions WHERE id = ${Number(id)}`;
  return true;
}

/* -------------------------------- scores --------------------------------- */

export async function addScore(s) {
  if (!USE_DB) {
    const row = { id: mem.seq.score++, ...s, createdAt: new Date().toISOString() };
    mem.scores.push(row);
    return row;
  }
  const { rows } = await sql`
    INSERT INTO scores (player_name, score, total, percent, duration_seconds, user_id, is_anonymous)
    VALUES (${s.name}, ${s.score}, ${s.total}, ${s.percent}, ${s.durationSeconds}, ${s.userId || null}, ${s.isAnonymous || false})
    RETURNING *`;
  return mapScore(rows[0]);
}

export async function listScores(limit = 100, opts = {}) {
  if (!USE_DB) return [...mem.scores].sort((a, b) => (betterThan(a, b) ? -1 : 1)).slice(0, limit);
  const { rows } = await sql`
    SELECT * FROM scores
    ORDER BY percent DESC, score DESC, COALESCE(duration_seconds, 999999) ASC, created_at ASC
    LIMIT ${limit}`;
  return rows.map(r => mapScore(r, opts));
}

export async function rankOfScore(s) {
  if (!USE_DB) return mem.scores.filter((x) => betterThan(x, s)).length + 1;
  const { rows } = await sql`
    SELECT COUNT(*)::int AS c FROM scores
    WHERE percent > ${s.percent}
       OR (percent = ${s.percent} AND score > ${s.score})
       OR (percent = ${s.percent} AND score = ${s.score} AND COALESCE(duration_seconds, 999999) < ${s.durationSeconds ?? 999999})`;
  return rows[0].c + 1;
}

export async function deleteScore(id) {
  if (!USE_DB) {
    const i = mem.scores.findIndex((s) => s.id === Number(id));
    if (i === -1) return false;
    mem.scores.splice(i, 1);
    return true;
  }
  await sql`DELETE FROM scores WHERE id = ${Number(id)}`;
  return true;
}

export async function clearScores() {
  if (!USE_DB) { mem.scores = []; return true; }
  await sql`DELETE FROM scores`;
  return true;
}

/* ----------------------------- announcements ----------------------------- */

export async function listAnnouncements() {
  if (!USE_DB) return [...mem.announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned) || (a.id < b.id ? 1 : -1));
  const { rows } = await sql`SELECT * FROM announcements ORDER BY pinned DESC, created_at DESC`;
  return rows.map(mapAnnouncement);
}

export async function createAnnouncement(a) {
  if (!USE_DB) {
    const row = { id: mem.seq.announcement++, ...a, createdAt: new Date().toISOString() };
    mem.announcements.push(row);
    return row;
  }
  const { rows } = await sql`
    INSERT INTO announcements (title, body, pinned)
    VALUES (${a.title}, ${a.body}, ${Boolean(a.pinned)})
    RETURNING *`;
  return mapAnnouncement(rows[0]);
}

export async function updateAnnouncement(id, { title, body, pinned }) {
  if (!USE_DB) {
    const row = mem.announcements.find((a) => a.id === Number(id));
    if (!row) return null;
    Object.assign(row, { title, body, pinned: Boolean(pinned) });
    return row;
  }
  const { rows } = await sql`
    UPDATE announcements
    SET title = ${title}, body = ${body}, pinned = ${Boolean(pinned)}
    WHERE id = ${Number(id)}
    RETURNING *`;
  return rows[0] ? mapAnnouncement(rows[0]) : null;
}

export async function deleteAnnouncement(id) {
  if (!USE_DB) {
    const i = mem.announcements.findIndex((a) => a.id === Number(id));
    if (i === -1) return false;
    mem.announcements.splice(i, 1);
    return true;
  }
  await sql`DELETE FROM announcements WHERE id = ${Number(id)}`;
  return true;
}
/* ------------------------------- subjects ------------------------------- */

const mapSubject = (r) => ({
  id: r.id,
  name: r.name,
  code: r.code,
  color: r.color,
  materialCount: r.material_count ? Number(r.material_count) : 0,
  createdAt: r.created_at,
});

export async function listSubjects() {
  if (!USE_DB) {
    return mem.subjects?.map(s => ({
      ...s,
      materialCount: mem.materials.filter(m => m.subjectId === s.id).length,
    })) || [];
  }
  const { rows } = await sql`
    SELECT s.*, COUNT(m.id)::int as material_count
    FROM subjects s
    LEFT JOIN materials m ON m.subject_id = s.id
    GROUP BY s.id
    ORDER BY s.name ASC
  `;
  return rows.map(mapSubject);
}

export async function createSubject(s) {
  if (!USE_DB) {
    if (!mem.subjects) mem.subjects = [];
    const row = { id: mem.subjects.length + 1, ...s, createdAt: new Date().toISOString() };
    mem.subjects.push(row);
    return row;
  }
  const { rows } = await sql`
    INSERT INTO subjects (name, code, color)
    VALUES (${s.name}, ${s.code}, ${s.color})
    RETURNING *
  `;
  return mapSubject(rows[0]);
}

// Edits a subject. If the name changes, quizzes that use the old name are renamed too,
// because quizzes are matched to their subject (and its reviewers) by name.
export async function updateSubject(id, { name, code, color }) {
  if (!USE_DB) {
    const row = (mem.subjects || []).find((s) => s.id === Number(id));
    if (!row) return null;
    const oldName = row.name;
    Object.assign(row, { name, code, color });
    let renamed = 0;
    if (oldName !== name) {
      const exams = new Set();
      for (const q of mem.questions) {
        if (String(q.topic).toLowerCase() === oldName.toLowerCase()) { q.topic = name; exams.add(q.examId); }
      }
      renamed = exams.size;
    }
    return { subject: row, renamedQuizzes: renamed };
  }
  return withTransaction(async (client) => {
    const old = await client.query('SELECT name FROM subjects WHERE id = $1 FOR UPDATE', [Number(id)]);
    if (!old.rows[0]) return null;
    const updated = await client.query(
      'UPDATE subjects SET name = $2, code = $3, color = $4 WHERE id = $1 RETURNING *',
      [Number(id), name, code, color]
    );
    let renamedQuizzes = 0;
    if (old.rows[0].name !== name) {
      const moved = await client.query(
        'UPDATE questions SET topic = $2 WHERE lower(topic) = lower($1) RETURNING exam_id',
        [old.rows[0].name, name]
      );
      renamedQuizzes = new Set(moved.rows.map((r) => r.exam_id)).size;
    }
    return { subject: mapSubject(updated.rows[0]), renamedQuizzes };
  });
}

export async function deleteSubject(id) {
  if (!USE_DB) {
    if (!mem.subjects) return true;
    mem.subjects = mem.subjects.filter(s => s.id !== Number(id));
    return true;
  }
  await sql`DELETE FROM subjects WHERE id = ${Number(id)}`;
  return true;
}

/* ------------------------------ materials ------------------------------- */

const mapMaterial = (r) => ({
  id: r.id,
  subjectId: r.subject_id,
  term: r.term,
  type: r.type,
  title: r.title,
  description: r.description,
  url: r.url,
  uploadedBy: r.uploaded_by,
  uploadedByName: r.uploaded_by_name,
  verified: r.verified,
  createdAt: r.created_at,
  helpfulCount: Number(r.helpful_count || 0),
  votedByMe: Boolean(r.voted_by_me),
  reportCount: Number(r.report_count || 0),
  reportReasons: Array.isArray(r.report_reasons) ? r.report_reasons : [],
});

// userId: lets each student see which reviewers they already voted for.
// includeReports: only admins get report counts.
export async function listMaterials({ subjectId, term, type, userId = null, includeReports = false } = {}) {
  if (!USE_DB) {
    if (!mem.materials) mem.materials = [];
    let list = mem.materials;
    if (subjectId) list = list.filter(m => m.subjectId === Number(subjectId));
    if (term) list = list.filter(m => m.term === term);
    if (type) list = list.filter(m => m.type === type);
    return [...list]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(m => ({ helpfulCount: 0, votedByMe: false, reportCount: 0, reportReasons: [], ...m }));
  }

  // $n placeholders start at `offset` so the same filters work for both queries below.
  const buildFilters = (offset) => {
    const values = [];
    let where = 'WHERE 1=1';
    if (subjectId) { values.push(Number(subjectId)); where += ` AND m.subject_id = $${offset + values.length}`; }
    if (term) { values.push(term); where += ` AND m.term = $${offset + values.length}`; }
    if (type) { values.push(type); where += ` AND m.type = $${offset + values.length}`; }
    return { values, where };
  };

  let rows;
  try {
    const f = buildFilters(1);
    const res = await pool.query(
      `SELECT m.*,
              COALESCE(v.cnt, 0) AS helpful_count,
              (mv.user_id IS NOT NULL) AS voted_by_me,
              COALESCE(r.cnt, 0) AS report_count,
              COALESCE(r.reasons, ARRAY[]::text[]) AS report_reasons
       FROM materials m
       LEFT JOIN (SELECT material_id, COUNT(*)::int AS cnt FROM material_votes GROUP BY material_id) v
              ON v.material_id = m.id
       LEFT JOIN (SELECT material_id, COUNT(*)::int AS cnt, ARRAY_AGG(DISTINCT reason) AS reasons
                  FROM material_reports GROUP BY material_id) r
              ON r.material_id = m.id
       LEFT JOIN material_votes mv ON mv.material_id = m.id AND mv.user_id = $1::int
       ${f.where}
       ORDER BY helpful_count DESC, m.created_at DESC`,
      [userId ? Number(userId) : null, ...f.values]
    );
    rows = res.rows;
  } catch (err) {
    if (err?.code !== '42P01') throw err; // votes/reports tables missing: migration not run yet
    const f = buildFilters(0);
    const res = await pool.query(`SELECT m.* FROM materials m ${f.where} ORDER BY m.created_at DESC`, f.values);
    rows = res.rows;
  }

  const list = rows.map(mapMaterial);
  if (!includeReports) {
    for (const m of list) { m.reportCount = 0; m.reportReasons = []; }
  }
  return list;
}

// Adds a "helpful" vote, or removes it if the student already voted.
export async function toggleMaterialVote(materialId, userId) {
  const id = Number(materialId);
  const uid = Number(userId);
  const removed = await sql`DELETE FROM material_votes WHERE material_id = ${id} AND user_id = ${uid} RETURNING 1`;
  let voted = false;
  if (removed.rows.length === 0) {
    await sql`INSERT INTO material_votes (material_id, user_id) VALUES (${id}, ${uid}) ON CONFLICT DO NOTHING`;
    voted = true;
  }
  const { rows } = await sql`SELECT COUNT(*)::int AS n FROM material_votes WHERE material_id = ${id}`;
  return { voted, count: rows[0].n };
}

export async function addMaterialReport(materialId, userId, reason) {
  await sql`
    INSERT INTO material_reports (material_id, user_id, reason)
    VALUES (${Number(materialId)}, ${Number(userId)}, ${reason})
    ON CONFLICT (material_id, user_id) DO UPDATE SET reason = EXCLUDED.reason, created_at = NOW()
  `;
}

export async function clearMaterialReports(materialId) {
  await sql`DELETE FROM material_reports WHERE material_id = ${Number(materialId)}`;
}

export async function createMaterial(m) {
  if (!USE_DB) {
    if (!mem.materials) mem.materials = [];
    const row = { 
      id: mem.materials.length + 1, 
      ...m, 
      verified: m.type === 'official',
      createdAt: new Date().toISOString() 
    };
    mem.materials.push(row);
    return row;
  }

  const { rows } = await sql`
    INSERT INTO materials (subject_id, term, type, title, description, url, uploaded_by, uploaded_by_name, verified)
    VALUES (${m.subjectId}, ${m.term}, ${m.type}, ${m.title}, ${m.description}, ${m.url}, ${m.uploadedBy || null}, ${m.uploadedByName || null}, ${m.type === 'official'})
    RETURNING *
  `;
  return mapMaterial(rows[0]);
}

export async function getMaterial(id) {
  if (!USE_DB) {
    if (!mem.materials) return null;
    return mem.materials.find(m => m.id === Number(id)) || null;
  }
  const { rows } = await sql`SELECT * FROM materials WHERE id = ${Number(id)}`;
  return rows[0] ? mapMaterial(rows[0]) : null;
}

export async function deleteMaterial(id) {
  if (!USE_DB) {
    if (!mem.materials) return true;
    mem.materials = mem.materials.filter(m => m.id !== Number(id));
    return true;
  }
  await sql`DELETE FROM materials WHERE id = ${Number(id)}`;
  return true;
}

export async function verifyMaterial(id, verified) {
  if (!USE_DB) {
    if (!mem.materials) return null;
    const row = mem.materials.find(m => m.id === Number(id));
    if (row) row.verified = Boolean(verified);
    return row;
  }
  const { rows } = await sql`
    UPDATE materials 
    SET verified = ${Boolean(verified)} 
    WHERE id = ${Number(id)} 
    RETURNING *
  `;
  return rows[0] ? mapMaterial(rows[0]) : null;
}
/* -------------------------------- users ---------------------------------- */

export async function getUserById(id) {
  if (!USE_DB) return null;
  const { rows } = await sql`SELECT id, display_name AS name, email FROM users WHERE id = ${id}`;
  return rows[0] || null;
}

const mapStudent = (r) => ({
  id: r.id,
  email: r.email,
  displayName: r.display_name,
  createdAt: r.created_at,
  mustChangePassword: r.must_change_password === true,
  resetRequestedAt: r.reset_requested_at || null,
});

export async function listStudents() {
  if (!USE_DB) return [];
  const { rows } = await sql`
    SELECT id, email, display_name, created_at, must_change_password, reset_requested_at
    FROM users
    ORDER BY (reset_requested_at IS NOT NULL) DESC, reset_requested_at DESC NULLS LAST, email ASC
  `;
  return rows.map(mapStudent);
}

// Returns true if a new account was created, false if the email already existed.
export async function createStudent(email, passwordHash) {
  try {
    const { rows } = await sql`
      INSERT INTO users (email, password_hash, must_change_password)
      VALUES (${email}, ${passwordHash}, TRUE)
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;
    return rows.length > 0;
  } catch (err) {
    if (err?.code !== '42703') throw err; // column missing: migration not run yet
    const { rows } = await sql`
      INSERT INTO users (email, password_hash)
      VALUES (${email}, ${passwordHash})
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;
    return rows.length > 0;
  }
}

// Saves a new password hash. Returns true when the "must change" flags were saved too,
// false if the database is still missing the new columns (migration not run yet).
export async function setPassword(userId, passwordHash, { mustChange = false } = {}) {
  try {
    await sql`
      UPDATE users
      SET password_hash = ${passwordHash},
          must_change_password = ${mustChange},
          reset_requested_at = NULL
      WHERE id = ${Number(userId)}
    `;
    return true;
  } catch (err) {
    if (err?.code !== '42703') throw err;
    await sql`UPDATE users SET password_hash = ${passwordHash} WHERE id = ${Number(userId)}`;
    return false;
  }
}

// Student asked for a reset from the "Forgot password" page. Does nothing for unknown emails.
export async function requestPasswordReset(email) {
  await sql`UPDATE users SET reset_requested_at = NOW() WHERE lower(email) = ${email}`;
}

/* --------------------------- failed-attempt counters --------------------------- */

export async function getFailureInfo(key, windowSeconds) {
  if (!USE_DB) {
    const cutoff = Date.now() - windowSeconds * 1000;
    const hits = (mem.attempts.get(key) || []).filter((t) => t > cutoff);
    mem.attempts.set(key, hits);
    return { count: hits.length, oldest: hits.length ? new Date(hits[0]) : null };
  }
  const { rows } = await sql`
    SELECT COUNT(*)::int AS count, MIN(created_at) AS oldest
    FROM login_attempts
    WHERE key = ${key} AND created_at > NOW() - make_interval(secs => ${windowSeconds}::int)
  `;
  return { count: rows[0].count, oldest: rows[0].oldest ? new Date(rows[0].oldest) : null };
}

export async function recordFailure(key) {
  if (!USE_DB) {
    mem.attempts.set(key, [...(mem.attempts.get(key) || []), Date.now()]);
    return;
  }
  await sql`INSERT INTO login_attempts (key) VALUES (${key})`;
  // Housekeeping: nothing older than a day is ever needed.
  await sql`DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL '1 day'`;
}

export async function clearFailureKey(key) {
  if (!USE_DB) {
    mem.attempts.delete(key);
    return;
  }
  await sql`DELETE FROM login_attempts WHERE key = ${key}`;
}

/* --------------------------- notifications ---------------------------- */

const SINCE_FALLBACK_MS = 1000 * 60 * 60 * 24 * 7;  // brand-new students see the last 7 days
const SINCE_MAX_MS = 1000 * 60 * 60 * 24 * 14;      // never look back further than 14 days

export async function getLastSeen(userId) {
  const fallback = new Date(Date.now() - SINCE_FALLBACK_MS);
  if (!USE_DB) return fallback;
  const { rows } = await sql`SELECT last_seen_at FROM users WHERE id = ${userId}`;
  const seen = rows[0]?.last_seen_at ? new Date(rows[0].last_seen_at) : fallback;
  const oldest = new Date(Date.now() - SINCE_MAX_MS);
  return seen < oldest ? oldest : seen;
}

export async function updateLastSeen(userId) {
  if (!USE_DB) return;
  await sql`UPDATE users SET last_seen_at = NOW() WHERE id = ${userId}`;
}

export async function getRecentActivity(since) {
  if (!USE_DB) return { announcements: [], exams: [], materials: [] };

  const sinceDate = since || new Date(Date.now() - SINCE_FALLBACK_MS);

  const { rows: announcements } = await sql`
    SELECT id, title, created_at
    FROM announcements
    WHERE created_at >= ${sinceDate}
    ORDER BY created_at DESC LIMIT 5
  `;

  // One row per exam, newest first.
  const { rows: exams } = await sql`
    SELECT exam_id::text AS exam_id, title, created_at
    FROM (
      SELECT exam_id,
             COALESCE(MAX(quiz_title), 'New practice set') AS title,
             MIN(created_at) AS created_at
      FROM questions
      WHERE exam_id IS NOT NULL AND active = TRUE
      GROUP BY exam_id
    ) e
    WHERE created_at >= ${sinceDate}
    ORDER BY created_at DESC LIMIT 5
  `;

  const { rows: materials } = await sql`
    SELECT id, title, term, created_at
    FROM materials
    WHERE created_at >= ${sinceDate} AND type = 'community'
    ORDER BY created_at DESC LIMIT 5
  `;

  return { announcements, exams, materials };
}

/* ------------------------------ display names ------------------------------ */

// Gives a student a neutral, unique name (used when an admin removes an inappropriate one).
export async function resetDisplayName(userId) {
  const id = Number(userId);
  for (let attempt = 0; attempt < 6; attempt++) {
    const name = attempt === 0 ? `Stu${id}` : `S${id}-${Math.floor(Math.random() * 90 + 10)}`;
    const taken = await sql`SELECT 1 FROM users WHERE lower(display_name) = lower(${name}) AND id <> ${id} LIMIT 1`;
    if (taken.rows.length === 0) {
      const { rows } = await sql`UPDATE users SET display_name = ${name} WHERE id = ${id} RETURNING display_name`;
      return rows[0]?.display_name ?? null;
    }
  }
  return null;
}

/* ---------------------------- push notifications ---------------------------- */

export async function savePushSubscription(userId, { endpoint, p256dh, auth }) {
  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
    VALUES (${Number(userId)}, ${endpoint}, ${p256dh}, ${auth})
    ON CONFLICT (endpoint) DO UPDATE
      SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth
  `;
}

export async function deletePushSubscription(endpoint, userId = null) {
  if (userId) {
    await sql`DELETE FROM push_subscriptions WHERE endpoint = ${endpoint} AND user_id = ${Number(userId)}`;
  } else {
    await sql`DELETE FROM push_subscriptions WHERE endpoint = ${endpoint}`;
  }
}

// Subscriptions of one student (used for test notifications), or everyone who has not
// switched off the given notification category.
export async function listPushSubscriptions(userId = null, category = null) {
  if (!USE_DB) return [];
  if (userId) {
    const { rows } = await sql`SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ${Number(userId)}`;
    return rows;
  }
  if (category) {
    try {
      const { rows } = await sql`
        SELECT ps.endpoint, ps.p256dh, ps.auth
        FROM push_subscriptions ps
        JOIN users u ON u.id = ps.user_id
        WHERE COALESCE((u.notification_prefs ->> ${category}::text)::boolean, TRUE)`;
      return rows;
    } catch (err) {
      if (err?.code !== '42703') throw err; // preferences column missing: migration not run yet
    }
  }
  const { rows } = await sql`SELECT endpoint, p256dh, auth FROM push_subscriptions`;
  return rows;
}

export async function getNotificationPrefs(userId) {
  if (!USE_DB) return {};
  try {
    const { rows } = await sql`SELECT notification_prefs FROM users WHERE id = ${Number(userId)}`;
    return rows[0]?.notification_prefs || {};
  } catch (err) {
    if (err?.code !== '42703') throw err;
    return {};
  }
}

export async function setNotificationPrefs(userId, prefs) {
  const merged = { ...(await getNotificationPrefs(userId)), ...prefs };
  await sql`UPDATE users SET notification_prefs = ${JSON.stringify(merged)}::jsonb WHERE id = ${Number(userId)}`;
  return merged;
}

// Published exams scheduled in [start, end), earliest first. Used by the reminder job.
export async function listExamsBetween(start, end) {
  if (!USE_DB) return [];
  const { rows } = await sql`
    SELECT exam_id::text AS exam_id, COALESCE(MAX(quiz_title), 'Exam') AS title, MIN(exam_date) AS exam_date
    FROM questions
    WHERE active = TRUE AND exam_id IS NOT NULL AND exam_date >= ${start} AND exam_date < ${end}
    GROUP BY exam_id
    ORDER BY MIN(exam_date) ASC
  `;
  return rows.map((r) => ({ examId: r.exam_id, title: r.title, date: r.exam_date }));
}

/* ------------------------- who is using the site ------------------------- */

// "Last active" heartbeat. At most one write every 90 seconds per student, however often the app pings.
export async function touchPresence(userId) {
  if (!USE_DB) return;
  try {
    await sql`
      UPDATE users SET last_active_at = NOW()
      WHERE id = ${Number(userId)}
        AND (last_active_at IS NULL OR last_active_at < NOW() - INTERVAL '90 seconds')`;
  } catch (err) {
    if (err?.code !== '42703') throw err; // column missing: migration not run yet
  }
}

export async function recordLogin(userId) {
  if (!USE_DB) return;
  try {
    await sql`UPDATE users SET last_login_at = NOW(), last_active_at = NOW() WHERE id = ${Number(userId)}`;
  } catch (err) {
    if (err?.code !== '42703') throw err;
  }
}

export async function markWelcomeDone(userId) {
  if (!USE_DB) return;
  try {
    await sql`UPDATE users SET welcome_done_at = NOW() WHERE id = ${Number(userId)}`;
  } catch (err) {
    if (err?.code !== '42703') throw err;
  }
}

export async function listActivity() {
  if (!USE_DB) return [];
  const { rows } = await sql`
    SELECT id, email, display_name, created_at, last_active_at, last_login_at
    FROM users
    ORDER BY last_active_at DESC NULLS LAST, email ASC
  `;
  return rows.map((r) => ({
    id: r.id,
    email: r.email,
    displayName: r.display_name,
    createdAt: r.created_at,
    lastActiveAt: r.last_active_at || null,
    lastLoginAt: r.last_login_at || null,
  }));
}

/* ------------------------------ site settings ------------------------------ */

export async function getSetting(key) {
  if (!USE_DB) return null;
  try {
    const { rows } = await sql`SELECT value FROM site_settings WHERE key = ${key}`;
    return rows[0]?.value ?? null;
  } catch (err) {
    if (err?.code === '42P01') return null; // table missing: migration not run yet
    throw err;
  }
}

export async function setSetting(key, value) {
  await sql`
    INSERT INTO site_settings (key, value, updated_at) VALUES (${key}, ${JSON.stringify(value)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
  `;
}

/* --------------------------------- pictures --------------------------------- */

export async function saveImage(buffer, contentType) {
  const { rows } = await sql`
    INSERT INTO images (content_type, data) VALUES (${contentType}, ${buffer}) RETURNING id
  `;
  return rows[0].id;
}

export async function getImage(id) {
  const { rows } = await sql`SELECT content_type, data FROM images WHERE id = ${id}`;
  return rows[0] || null;
}

