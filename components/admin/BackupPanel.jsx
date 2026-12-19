'use client';

import { useEffect, useState } from 'react';

const KEY = 'admin-last-backup';

// Admin → Backup: one button that downloads a readable copy of the site's data.
export default function BackupPanel() {
  const [last, setLast] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  useEffect(() => {
    try { setLast(localStorage.getItem(KEY) || ''); } catch { /* storage blocked */ }
  }, []);

  async function download() {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const res = await fetch('/api/admin/backup', { cache: 'no-store' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        return setMessage({ type: 'error', text: json.error || 'Could not create the backup.' });
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')?.[1] || 'tsm2a-backup.json';
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      const stamp = new Date().toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' });
      try { localStorage.setItem(KEY, stamp); } catch { /* ignore */ }
      setLast(stamp);
      setMessage({ type: 'success', text: `Downloaded ${name}. Keep it somewhere safe, like your drive.` });
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: 'var(--navy)' }}>Backup</h2>
      <p className="note" style={{ marginBottom: 12 }}>
        Downloads one file with a readable copy of the site: students (names and emails), subjects, resources, quizzes and
        scores, announcements, polls, elections and officers, to-do items, alerts and suggestions. It is good to download one
        before big changes, like deleting a subject or clearing the leaderboard.
      </p>
      <p className="note" style={{ marginBottom: 14 }}>
        <strong>Not included:</strong> passwords, access tokens, phones’ notification addresses and uploaded photos
        (re-upload those if they are ever lost). The file lists student emails, so keep it private.
      </p>

      {message.text && <div className={message.type === 'error' ? 'error' : 'success'} role="status">{message.text}</div>}

      <button type="button" className="btn btn-primary" onClick={download} disabled={busy}>
        {busy ? 'Preparing…' : 'Download backup'}
      </button>
      {last && <p className="note" style={{ marginTop: 10 }}>Last downloaded on this device: {last}</p>}

      <p className="note" style={{ marginTop: 16 }}>
        This is a copy for safekeeping and for reading in any text editor or JSON viewer. Putting it back into the site needs a
        small import script, which is not included. Your database provider may also keep its own automatic backups, so it is worth checking.
      </p>
    </section>
  );
}
