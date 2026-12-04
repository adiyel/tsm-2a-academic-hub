'use client';

import { useState } from 'react';
import { toManilaInputValue } from '@/lib/datetime';

const LETTERS = ['A', 'B', 'C', 'D'];
const TYPES = ['Mock Quiz', 'Mock Examination'];

let keyCounter = 0;
const newKey = () => `item-${++keyCounter}`;

const blankItem = () => ({ key: newKey(), question: '', options: ['', '', '', ''], answerIndex: null, explanation: '' });

function fromExam(exam) {
  return (exam?.questions || []).map((q) => ({
    key: newKey(),
    question: q.question || '',
    options: Array.isArray(q.options) && q.options.length === 4 ? [...q.options] : ['', '', '', ''],
    answerIndex: Number.isInteger(q.answerIndex) ? q.answerIndex : null,
    explanation: q.explanation || '',
  }));
}

// Returns { index, message } for the first problem, or null when the quiz is ready to save.
function findProblem(title, subject, items) {
  if (title.trim().length < 3) return { index: -1, message: 'Add a title (at least 3 characters).' };
  if (subject.trim().length < 2) return { index: -1, message: 'Add a subject.' };
  if (items.length === 0) return { index: -1, message: 'Add at least one item.' };
  for (const [i, q] of items.entries()) {
    if (q.question.trim().length < 5) return { index: i, message: `Item ${i + 1}: write the question.` };
    if (q.options.some((o) => !o.trim())) return { index: i, message: `Item ${i + 1}: fill in all four options.` };
    if (q.answerIndex === null) return { index: i, message: `Item ${i + 1}: choose the correct option.` };
    if (q.explanation.trim().length < 5) return { index: i, message: `Item ${i + 1}: add a short explanation.` };
  }
  return null;
}

export default function QuizEditor({ examId, initial, subjects = [], onSaved, onCancel }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [subject, setSubject] = useState(initial?.subject || '');
  const [type, setType] = useState(initial?.type || 'Mock Quiz');
  const [date, setDate] = useState(toManilaInputValue(initial?.date));
  const [items, setItems] = useState(() => (initial?.questions?.length ? fromExam(initial) : [blankItem()]));
  const [error, setError] = useState('');
  const [badIndex, setBadIndex] = useState(-1);
  const [busy, setBusy] = useState(false);

  const isEditing = Boolean(examId);

  const updateItem = (index, patch) =>
    setItems((list) => list.map((q, i) => (i === index ? { ...q, ...patch } : q)));

  const updateOption = (index, optionIndex, value) =>
    setItems((list) =>
      list.map((q, i) => (i === index ? { ...q, options: q.options.map((o, j) => (j === optionIndex ? value : o)) } : q))
    );

  const move = (index, direction) =>
    setItems((list) => {
      const target = index + direction;
      if (target < 0 || target >= list.length) return list;
      const next = [...list];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const duplicateItem = (index) =>
    setItems((list) => {
      const copy = { ...list[index], key: newKey(), options: [...list[index].options] };
      return [...list.slice(0, index + 1), copy, ...list.slice(index + 1)];
    });

  const removeItem = (index) => setItems((list) => (list.length > 1 ? list.filter((_, i) => i !== index) : list));

  async function save(e) {
    e.preventDefault();
    setError('');
    setBadIndex(-1);

    const problem = findProblem(title, subject, items);
    if (problem) {
      setError(problem.message);
      setBadIndex(problem.index);
      if (problem.index >= 0) document.getElementById(items[problem.index].key)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        subject: subject.trim(),
        type,
        date: date || null, // typed in Philippine time; the server stores the exact moment
        questions: items.map((q) => ({
          question: q.question.trim(),
          options: q.options.map((o) => o.trim()),
          answerIndex: q.answerIndex,
          explanation: q.explanation.trim(),
        })),
      };
      const res = await fetch(isEditing ? `/api/exams/${examId}` : '/api/questions', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not save the quiz.');
        return;
      }
      onSaved(isEditing ? 'Quiz updated.' : 'Quiz created.');
    } catch {
      setError('Network error. Your changes are still here, so try saving again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save}>
      <section className="card">
        <h2 style={{ margin: '0 0 14px', fontSize: '1.05rem', color: 'var(--navy)' }}>
          {isEditing ? 'Edit quiz' : 'New quiz'}
        </h2>

        <div className="field">
          <label htmlFor="qz-title">Title</label>
          <input id="qz-title" className="input" value={title} maxLength={120}
                 onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Midterm Reviewer: Networking" />
        </div>

        <div className="row2">
          <div className="field">
            <label htmlFor="qz-subject">Subject</label>
            <input id="qz-subject" className="input" list="qz-subjects" value={subject} maxLength={80}
                   onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Networking" />
            <datalist id="qz-subjects">
              {subjects.map((s) => <option key={s} value={s} />)}
            </datalist>
          </div>
          <div className="field">
            <label htmlFor="qz-type">Type</label>
            <select id="qz-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
              {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>

        <div className="field" style={{ marginBottom: 0 }}>
          <label htmlFor="qz-date">Date and time (Philippine time, optional)</label>
          <input id="qz-date" type="datetime-local" className="input" value={date}
                 onChange={(e) => setDate(e.target.value)} />
          <p className="note" style={{ marginTop: 6 }}>
            Leave empty for practice sets. A date puts the quiz on the home page countdown.
          </p>
        </div>
      </section>

      {items.map((q, i) => (
        <section className="card" id={q.key} key={q.key}
                 style={badIndex === i ? { borderColor: 'var(--red)', boxShadow: '0 0 0 2px var(--redbg)' } : undefined}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <strong style={{ color: 'var(--navy)' }}>Item {i + 1}</strong>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move item ${i + 1} up`}>↑</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move item ${i + 1} down`}>↓</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => duplicateItem(i)}>Duplicate</button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => removeItem(i)} disabled={items.length === 1}>Remove</button>
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${q.key}-q`}>Question</label>
            <textarea id={`${q.key}-q`} className="textarea" style={{ minHeight: 70 }} value={q.question}
                      onChange={(e) => updateItem(i, { question: e.target.value })} />
          </div>

          <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
            <legend className="note" style={{ marginBottom: 6 }}>Options (select the correct one)</legend>
            <div style={{ display: 'grid', gap: 8 }}>
              {LETTERS.map((letter, j) => (
                <div key={letter} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input type="radio" name={`${q.key}-correct`} checked={q.answerIndex === j}
                         onChange={() => updateItem(i, { answerIndex: j })}
                         aria-label={`Mark option ${letter} as correct`} />
                  <span style={{ fontWeight: 700, width: 16 }}>{letter}</span>
                  <input className="input" value={q.options[j]} aria-label={`Option ${letter}`}
                         onChange={(e) => updateOption(i, j, e.target.value)} />
                </div>
              ))}
            </div>
          </fieldset>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={`${q.key}-e`}>Explanation (shown after answering)</label>
            <textarea id={`${q.key}-e`} className="textarea" style={{ minHeight: 70 }} value={q.explanation}
                      onChange={(e) => updateItem(i, { explanation: e.target.value })} />
          </div>
        </section>
      ))}

      <section className="card">
        {error && <div className="error" role="alert">{error}</div>}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="btn btn-ghost" onClick={() => setItems((l) => [...l, blankItem()])}>
            + Add item
          </button>
          <span className="note">{items.length} item{items.length === 1 ? '' : 's'}</span>
          <span style={{ flex: 1 }} />
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving…' : isEditing ? 'Save changes' : 'Create quiz'}
          </button>
        </div>
      </section>
    </form>
  );
}
