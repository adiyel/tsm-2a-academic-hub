'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatDateTime } from '@/lib/datetime';
import QuizEditor from './QuizEditor';

import PageLoading from '@/components/PageLoading';
export default function QuizzesPanel() {
  const [exams, setExams] = useState(null);
  const [editor, setEditor] = useState(null); // { examId, initial } | { examId: null, initial: null }
  const [message, setMessage] = useState({ type: '', text: '' });
  const [workingId, setWorkingId] = useState(null);

  const [subjectNames, setSubjectNames] = useState([]);

  const [jsonInput, setJsonInput] = useState('');
  const [importBusy, setImportBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/questions?all=1', { cache: 'no-store' });
      const data = await res.json();

      const grouped = {};
      (data.questions || []).forEach((q) => {
        const id = q.examId || 'unscheduled';
        if (!grouped[id]) {
          grouped[id] = {
            id,
            title: q.quizTitle || 'Unscheduled Questions',
            subject: q.topic,
            type: q.examType || 'Mock Quiz',
            date: q.examDate,
            count: 0,
            published: true,
          };
        }
        grouped[id].count++;
        if (q.active === false) grouped[id].published = false;
      });

      setExams(
        Object.values(grouped).sort((a, b) => {
          if (!a.date) return 1;
          if (!b.date) return -1;
          return new Date(a.date) - new Date(b.date);
        })
      );
    } catch {
      setExams([]);
      setMessage({ type: 'error', text: 'Could not load quizzes. Please refresh.' });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Subjects from the Subjects tab come first, so quizzes can be matched to their reviewers.
  useEffect(() => {
    fetch('/api/subjects', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setSubjectNames((d.subjects || []).map((s) => s.name)))
      .catch(() => {});
  }, []);

  const subjects = useMemo(
    () => [...new Set([...subjectNames, ...(exams || []).map((e) => e.subject).filter(Boolean)])],
    [exams, subjectNames]
  );

  async function setPublished(examId, published) {
    setMessage({ type: '', text: '' });
    setWorkingId(examId);
    try {
      const res = await fetch(`/api/exams/${examId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not update that quiz.' });
        return;
      }
      const pushText = data.push
        ? (data.push.enabled
            ? ` Notified ${data.push.sent} device${data.push.sent === 1 ? '' : 's'}.`
            : ' Push notifications are not set up yet, so nobody was notified.')
        : '';
      setMessage({
        type: 'success',
        text: published ? `Quiz published. Students can see it now.${pushText}` : 'Quiz moved to drafts. Students can no longer see it.',
      });
      await load();
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setWorkingId(null);
    }
  }

  async function openEditor(examId) {
    setMessage({ type: '', text: '' });
    setWorkingId(examId);
    try {
      const res = await fetch(`/api/exams/${examId}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not open that quiz.' });
        return;
      }
      setEditor({ examId, initial: data.exam });
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setWorkingId(null);
    }
  }

  async function duplicate(examId) {
    setMessage({ type: '', text: '' });
    setWorkingId(examId);
    try {
      const res = await fetch(`/api/exams/${examId}/duplicate`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Could not duplicate that quiz.' });
        return;
      }
      await load();
      await openEditor(data.examId); // jump straight into the copy so it can be renamed
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setWorkingId(null);
    }
  }

  async function remove(examId) {
    if (!confirm('Delete this entire exam and all its questions?')) return;
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch(`/api/questions/${examId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('failed');
      setMessage({ type: 'success', text: 'Quiz deleted.' });
      load();
    } catch {
      setMessage({ type: 'error', text: 'Could not delete that quiz.' });
    }
  }

  async function handleImport(e) {
    e.preventDefault();
    setImportBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const parsed = JSON.parse(jsonInput);
      const res = await fetch('/api/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: 'error', text: data.error || 'Import failed.' });
      } else {
        setJsonInput('');
        const pushText = data.push?.enabled ? ` Notified ${data.push.sent} device${data.push.sent === 1 ? '' : 's'}.` : '';
        setMessage({ type: 'success', text: `Exam imported successfully!${pushText}` });
        load();
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof SyntaxError ? `That isn't valid JSON: ${err.message}` : 'Import failed. Please try again.',
      });
    } finally {
      setImportBusy(false);
    }
  }

  function finishEditing(text) {
    setEditor(null);
    setMessage({ type: 'success', text });
    load();
  }

  if (editor) {
    return (
      <QuizEditor
        key={editor.examId || 'new'}
        examId={editor.examId}
        initial={editor.initial}
        subjects={subjects}
        onSaved={finishEditing}
        onCancel={() => setEditor(null)}
      />
    );
  }

  return (
    <>
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>Quizzes & Exams</h2>
          <button className="btn btn-primary" onClick={() => setEditor({ examId: null, initial: null })}>+ New quiz</button>
        </div>

        {message.text && (
          <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>
        )}

        {exams === null ? (
          <PageLoading label="Loading assessments…" compact />
        ) : exams.length === 0 ? (
          <p className="note">No exams yet. Create one with “New quiz”.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {exams.map((ex) => {
              const legacy = ex.id === 'unscheduled';
              const working = workingId === ex.id;
              return (
                <div className="review-item" key={ex.id}
                     style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, flexWrap: 'wrap' }}>
                      <span className={`tag ${ex.type === 'Mock Examination' ? 'off' : 'on'}`}>{ex.type}</span>
                      <span className={`tag ${ex.published ? 'on' : 'off'}`}>{ex.published ? 'Published' : 'Draft'}</span>
                      <span className="note">{ex.subject}</span>
                    </div>
                    <div className="rq" style={{ marginBottom: 4 }}>{ex.title}</div>
                    <div className="note">
                      {ex.date ? formatDateTime(ex.date) : 'Unscheduled'} · {ex.count} item{ex.count === 1 ? '' : 's'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {!legacy && ex.published && (
                      <Link className="btn btn-ghost btn-sm" href={`/quiz/${ex.id}`} target="_blank">Open ↗</Link>
                    )}
                    {!legacy && (
                      <button className={`btn btn-sm ${ex.published ? 'btn-ghost' : 'btn-primary'}`}
                              onClick={() => setPublished(ex.id, !ex.published)} disabled={working}>
                        {ex.published ? 'Unpublish' : 'Publish'}
                      </button>
                    )}
                    <button className="btn btn-ghost btn-sm" onClick={() => openEditor(ex.id)} disabled={legacy || working}
                            title={legacy ? 'Re-import this group to make it editable' : undefined}>
                      {working ? 'Opening…' : 'Edit'}
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => duplicate(ex.id)} disabled={legacy || working}>
                      Duplicate
                    </button>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(ex.id)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card">
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 700, color: 'var(--navy)' }}>
            Advanced: import many questions from JSON
          </summary>
          <form onSubmit={handleImport} style={{ marginTop: 14 }}>
            <div className="field">
              <label htmlFor="json-import" className="note">Paste exam JSON</label>
              <textarea
                id="json-import"
                className="textarea"
                style={{ minHeight: 200, fontFamily: 'ui-monospace, monospace', fontSize: '.82rem' }}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder='{ "title": "CCNA Exam", "subject": "Networking", "type": "Mock Examination", "date": "2026-12-10T09:00+08:00", "published": false, "questions": [ ... ] }'
                required
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={importBusy || !jsonInput.trim()}>
              {importBusy ? 'Importing…' : 'Import Exam'}
            </button>
          </form>
        </details>
      </section>
    </>
  );
}
