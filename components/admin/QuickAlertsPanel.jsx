'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import PageLoading from '@/components/PageLoading';
import { timeAgo } from '@/lib/datetime';
import { ALERT_TYPES, getAlertType, composeAlert, missingFields } from '@/lib/class-alerts';

// Admin → Quick Alerts: pick a kind of notice, fill in the few blanks, edit the wording if you like, send.
export default function QuickAlertsPanel() {
  const [data, setData] = useState(null); // { subjects, history, devices, pushReady }
  const [loadError, setLoadError] = useState('');

  const [typeKey, setTypeKey] = useState(null);
  const [subjectId, setSubjectId] = useState('');
  const [values, setValues] = useState({});
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [edited, setEdited] = useState(false); // true once the admin changes the wording by hand
  const [important, setImportant] = useState(false);
  const [alsoAnnounce, setAlsoAnnounce] = useState(false);

  const [armed, setArmed] = useState(false); // second tap confirms the send
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const formRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/alerts', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setLoadError(json.error || 'Could not load Quick Alerts.');
      setData(json);
    } catch {
      setLoadError('Network error while loading Quick Alerts.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const type = getAlertType(typeKey);
  const subject = data?.subjects.find((s) => String(s.id) === String(subjectId)) || null;

  // The wording follows the blanks until the admin edits it by hand.
  useEffect(() => {
    if (!type || edited) return;
    const text = composeAlert(type.key, values, subject?.name || '');
    setTitle(text.title);
    setBody(text.body);
  }, [type, values, subject, edited]);

  function choose(key) {
    const next = getAlertType(key);
    setTypeKey(key);
    setValues({});
    setSubjectId('');
    setEdited(false);
    setImportant(Boolean(next.important));
    setAlsoAnnounce(false);
    setArmed(false);
    setMessage({ type: '', text: '' });
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }

  function close() {
    setTypeKey(null);
    setArmed(false);
  }

  // Put an earlier notice back into the form to send again (with the same wording).
  function reuse(h) {
    const next = getAlertType(h.type);
    if (!next) return;
    setTypeKey(h.type);
    setValues({});
    setSubjectId(h.subjectId ? String(h.subjectId) : '');
    setTitle(h.title);
    setBody(h.body);
    setEdited(true);
    setImportant(h.important);
    setAlsoAnnounce(false);
    setArmed(false);
    setMessage({ type: '', text: '' });
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
  }

  const missing = type ? missingFields(type.key, values, subjectId) : [];
  const titleOk = title.trim().length >= 3;
  const canSend = Boolean(type) && missing.length === 0 && titleOk && !sending;

  async function send() {
    if (!canSend) return;
    if (!armed) return setArmed(true);
    setSending(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: type.key,
          subjectId: subjectId || null,
          title,
          body,
          important,
          alsoAnnounce,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setArmed(false);
        return setMessage({ type: 'error', text: json.error || 'Could not send the alert.' });
      }
      let text = 'Alert sent.';
      if (json.push) {
        text += json.push.enabled
          ? ` It reached ${json.push.sent} device${json.push.sent === 1 ? '' : 's'}${json.push.failed ? `, ${json.push.failed} failed` : ''}.`
          : ' Push notifications are not set up yet, so nobody was notified.';
      }
      if (alsoAnnounce) text += json.announced ? ' It is also on the home page.' : ' It could not be added to the home page.';
      setMessage({ type: 'success', text });
      setTypeKey(null);
      setArmed(false);
      load();
    } catch {
      setArmed(false);
      setMessage({ type: 'error', text: 'Network error. The alert may not have been sent; check the list below before trying again.' });
    } finally {
      setSending(false);
    }
  }

  if (!data) {
    return loadError
      ? <section className="card"><div className="error" role="alert">{loadError}</div></section>
      : <PageLoading label="Loading Quick Alerts…" compact />;
  }

  return (
    <>
      <section className="card">
        <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Quick alerts</h2>
        <p className="note" style={{ marginBottom: 14 }}>
          Pick a notice, fill in the blanks, and send it to the class. Students who turned off “Class updates” will not receive it.
          {data.pushReady
            ? ` It would reach ${data.devices} device${data.devices === 1 ? '' : 's'} right now.`
            : ''}
        </p>

        {data.coverage && data.coverage.total > 0 && (
          <div className="note" style={{ marginBottom: 14 }}>
            🔔 <strong>{data.coverage.withNotifications} of {data.coverage.total}</strong> students have notifications on
            ({Math.round((data.coverage.withNotifications / data.coverage.total) * 100)}%).
            {data.coverage.withNotifications > 0 && <> {data.coverage.receivingClassUpdates} of them will receive class updates.</>}
            {' '}Students who have not turned them on see a gentle reminder on the home page.
            {data.coverage.missing.length > 0 && (
              <details style={{ marginTop: 6 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Who has not turned them on ({data.coverage.missing.length})</summary>
                <p style={{ margin: '6px 0 0' }}>{data.coverage.missing.map((m) => m.name).join(', ')}</p>
              </details>
            )}
          </div>
        )}

        {!data.pushReady && (
          <div className="error" role="alert">
            Push notifications are not set up yet (the VAPID keys are missing), so alerts cannot reach anyone.
            Tick “Also post on the home page” when you send one so students can still see it.
          </div>
        )}
        {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

        <div className="alert-types" role="group" aria-label="Kind of alert">
          {ALERT_TYPES.map((a) => (
            <button
              key={a.key}
              type="button"
              className={`alert-type${typeKey === a.key ? ' active' : ''}`}
              aria-pressed={typeKey === a.key}
              onClick={() => choose(a.key)}
            >
              <span className="alert-type-icon" aria-hidden="true">{a.icon}</span>
              <strong>{a.label}</strong>
              <small>{a.description}</small>
            </button>
          ))}
        </div>
      </section>

      {type && (
        <section className="card" ref={formRef} aria-labelledby="alert-form-title">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
            <h2 id="alert-form-title" style={{ margin: 0, fontSize: '1.05rem', color: 'var(--navy)' }}>
              {type.icon} {type.label}
            </h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={close}>Close</button>
          </div>

          <div className="field">
            <label htmlFor="qa-subject">Subject{type.subject === 'required' ? ' (required)' : ' (optional)'}</label>
            <select id="qa-subject" className="select" value={subjectId}
                    onChange={(e) => { setSubjectId(e.target.value); setArmed(false); }}>
              <option value="">{type.subject === 'required' ? 'Choose a subject…' : 'No subject'}</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.code ? `${s.code} · ${s.name}` : s.name}</option>
              ))}
            </select>
            <p className="note" style={{ margin: 0 }}>
              Tapping the notification opens that subject’s resources page{subjectId ? '' : '; with no subject it opens the home page'}.
            </p>
          </div>

          {type.fields.map((f) => (
            <div className="field" key={f.key}>
              <label htmlFor={`qa-${f.key}`}>{f.label}{f.required ? ' (required)' : ''}</label>
              <input id={`qa-${f.key}`} className="input" value={values[f.key] || ''} placeholder={f.placeholder} maxLength={120}
                     onChange={(e) => { setValues({ ...values, [f.key]: e.target.value }); setArmed(false); }} />
            </div>
          ))}

          <div className="field">
            <label htmlFor="qa-title">Notification title</label>
            <input id="qa-title" className="input" value={title} maxLength={120}
                   onChange={(e) => { setTitle(e.target.value); setEdited(true); setArmed(false); }} />
          </div>
          <div className="field">
            <label htmlFor="qa-body">Notification message</label>
            <textarea id="qa-body" className="textarea" style={{ minHeight: 84 }} value={body} maxLength={300}
                      onChange={(e) => { setBody(e.target.value); setEdited(true); setArmed(false); }} />
            <p className="note" style={{ margin: 0 }}>
              You can rewrite both lines.
              {edited && type.key !== 'custom' && (
                <> The wording no longer follows the blanks above.{' '}
                  <button type="button" className="link-btn" onClick={() => { setEdited(false); setArmed(false); }}>Reset to template</button>
                </>
              )}
            </p>
          </div>

          <div className="notif-preview" aria-label="Preview of the notification">
            <div className="notif-preview-app">TSM 2A Hub · now</div>
            <div className="notif-preview-title">{title.trim() || 'Notification title'}</div>
            {body.trim() && <div className="notif-preview-body">{body}</div>}
          </div>

          <label className="check-row">
            <input type="checkbox" checked={important} onChange={(e) => { setImportant(e.target.checked); setArmed(false); }} />
            <span>🚨 Mark as important: it stays on screen until students tap it</span>
          </label>
          <label className="check-row">
            <input type="checkbox" checked={alsoAnnounce} onChange={(e) => { setAlsoAnnounce(e.target.checked); setArmed(false); }} />
            <span>Also post on the home page as an announcement</span>
          </label>

          {missing.length > 0 && (
            <p className="note" style={{ margin: '8px 0 0' }}>Still needed: {missing.join(', ')}.</p>
          )}

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
            <button type="button" className="btn btn-primary" onClick={send} disabled={!canSend}>
              {sending
                ? 'Sending…'
                : armed
                  ? `Tap again to send${data.pushReady ? ` to ${data.devices} device${data.devices === 1 ? '' : 's'}` : ''}`
                  : 'Send to class'}
            </button>
            {armed && !sending && (
              <button type="button" className="btn btn-ghost" onClick={() => setArmed(false)}>Cancel</button>
            )}
          </div>
        </section>
      )}

      <section className="card">
        <h2 style={{ margin: '0 0 12px', fontSize: '1.05rem', color: 'var(--navy)' }}>Recently sent</h2>
        {data.history.length === 0 ? (
          <p className="note">Nothing sent yet. Alerts you send will be listed here.</p>
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {data.history.map((h) => (
              <div className="review-item" key={h.id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div className="rq" style={{ margin: 0 }}>{h.title}</div>
                  <span className="note">{timeAgo(h.createdAt)}</span>
                </div>
                {h.body && <div className="ra" style={{ marginTop: 4 }}>{h.body}</div>}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
                  <span className="note">
                    {h.sentCount} device{h.sentCount === 1 ? '' : 's'}{h.failedCount ? `, ${h.failedCount} failed` : ''}
                    {h.subjectName ? ` · ${h.subjectName}` : ''}
                  </span>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => reuse(h)}>Send again</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
