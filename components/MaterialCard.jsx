'use client';

import { useEffect, useState } from 'react';
import { formatShortDate } from '@/lib/datetime';

const REPORT_REASONS = [
  { value: 'broken', label: 'Link is broken' },
  { value: 'wrong', label: 'Wrong subject or term' },
  { value: 'inappropriate', label: 'Inappropriate' },
];
const REASON_LABEL = { broken: 'broken link', wrong: 'wrong subject/term', inappropriate: 'inappropriate' };

const smallBtn = { fontSize: '.75rem', padding: '4px 8px' };

export default function MaterialCard({ material, me, canDelete, canVerify, onDeleted, onVerified, onChanged }) {
  const [deleting, setDeleting] = useState(false);
  const [copyState, setCopyState] = useState('idle'); // idle | copied | failed
  const [verified, setVerified] = useState(material.verified);

  const [voted, setVoted] = useState(Boolean(material.votedByMe));
  const [votes, setVotes] = useState(material.helpfulCount || 0);
  const [voteBusy, setVoteBusy] = useState(false);

  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('broken');
  const [reportState, setReportState] = useState(''); // '' | sending | sent | error
  const [note, setNote] = useState('');

  // The list is reloaded after votes, verification and when the session is known,
  // so keep the card in step with the latest data.
  useEffect(() => {
    setVerified(material.verified);
    setVoted(Boolean(material.votedByMe));
    setVotes(material.helpfulCount || 0);
  }, [material.verified, material.votedByMe, material.helpfulCount]);

  const loggedIn = Boolean(me?.loggedIn);
  const isAdmin = Boolean(me?.isAdmin);
  const isMine = me?.userId != null && material.uploadedBy === me.userId;
  const isCommunity = material.type === 'community';

  const domain = (() => {
    try { return new URL(material.url).hostname.replace('www.', ''); }
    catch { return 'link'; }
  })();

  async function handleDelete() {
    if (!confirm('Delete this material?')) return;
    setDeleting(true);
    const res = await fetch(`/api/materials/${material.id}`, { method: 'DELETE' });
    if (res.ok) onDeleted?.();
    else setNote('Could not delete this material.');
    setDeleting(false);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(material.url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
    setTimeout(() => setCopyState('idle'), 1500);
  }

  async function handleVerify() {
    const next = !verified;
    const res = await fetch(`/api/materials/${material.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verified: next }),
    });
    if (res.ok) {
      setVerified(next);
      onVerified?.();
    }
  }

  async function handleVote() {
    if (!loggedIn || isMine || voteBusy) return;
    setVoteBusy(true);
    setNote('');
    try {
      const res = await fetch(`/api/materials/${material.id}/vote`, { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not save your vote.');
      setVoted(data.voted);
      setVotes(data.count);
      onChanged?.();
    } catch (err) {
      setNote(err.message);
    } finally {
      setVoteBusy(false);
    }
  }

  async function sendReport() {
    setReportState('sending');
    try {
      const res = await fetch(`/api/materials/${material.id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send your report.');
      setReportState('sent');
      setReporting(false);
    } catch (err) {
      setReportState('error');
      setNote(err.message);
    }
  }

  async function clearReports() {
    const res = await fetch(`/api/materials/${material.id}/report`, { method: 'DELETE' });
    if (res.ok) onChanged?.();
    else setNote('Could not clear the reports.');
  }

  return (
    <div style={{
      padding: 14, border: '1px solid var(--line)', borderRadius: 12,
      background: 'var(--paper)', marginBottom: 10,
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6, flexWrap: 'wrap' }}>
            <span className="tag" style={{ background: 'var(--sky)', color: 'var(--blue)' }}>
              🔗 {domain}
            </span>
            {verified ? (
              <span className="tag" style={{ background: 'var(--greenbg)', color: 'var(--green)' }}>
                ✓ Verified
              </span>
            ) : isCommunity && (
              <span className="tag" style={{ background: 'var(--goldbg)', color: 'var(--gold)' }}>
                Unverified
              </span>
            )}
            {isAdmin && material.reportCount > 0 && (
              <span className="tag" style={{ background: 'var(--redbg)', color: 'var(--red)' }}>
                ⚠ {material.reportCount} report{material.reportCount === 1 ? '' : 's'}
                {material.reportReasons?.length ? `: ${material.reportReasons.map((r) => REASON_LABEL[r] || r).join(', ')}` : ''}
              </span>
            )}
          </div>
          <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--navy)' }}>{material.title}</h4>
          {material.description && (
            <p style={{ margin: '4px 0', color: 'var(--muted)', fontSize: '.88rem' }}>
              {material.description}
            </p>
          )}
          <div className="note" style={{ marginTop: 6, fontSize: '.78rem' }}>
            by {material.uploadedByName || 'Anonymous'} · {formatShortDate(material.createdAt)}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <a href={material.url} target="_blank" rel="noopener noreferrer"
             className="btn btn-primary btn-sm" style={{ whiteSpace: 'nowrap' }}>
            Open →
          </a>
          <button onClick={handleCopy} className="btn btn-ghost btn-sm" style={smallBtn}>
            {copyState === 'copied' ? '✓ Copied' : copyState === 'failed' ? 'Copy failed' : '🔗 Copy link'}
          </button>
          {canVerify && (
            <button onClick={handleVerify} className="btn btn-ghost btn-sm" style={smallBtn}>
              {verified ? 'Unverify' : '✓ Verify'}
            </button>
          )}
          {canDelete && (
            <button onClick={handleDelete} disabled={deleting} className="btn btn-danger btn-sm" style={smallBtn}>
              {deleting ? '...' : 'Delete'}
            </button>
          )}
        </div>
      </div>

      {/* Helpful votes + reporting */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
        {isCommunity && (
          <button
            type="button"
            onClick={handleVote}
            disabled={!loggedIn || isMine || voteBusy}
            className={`btn btn-sm ${voted ? 'btn-primary' : 'btn-ghost'}`}
            style={smallBtn}
            aria-pressed={voted}
            title={!loggedIn ? 'Log in to vote' : isMine ? "You can't vote for your own upload" : 'Mark as helpful'}
          >
            👍 Helpful{votes > 0 ? ` · ${votes}` : ''}
          </button>
        )}

        {loggedIn && !isMine && reportState !== 'sent' && !reporting && (
          <button type="button" className="btn btn-ghost btn-sm" style={smallBtn} onClick={() => { setReporting(true); setNote(''); }}>
            ⚑ Report
          </button>
        )}
        {reportState === 'sent' && <span className="note">Thanks, the admin will take a look.</span>}

        {isAdmin && material.reportCount > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" style={smallBtn} onClick={clearReports}>
            Dismiss reports
          </button>
        )}
      </div>

      {reporting && (
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
          <label htmlFor={`report-${material.id}`} className="note">What's wrong?</label>
          <select id={`report-${material.id}`} className="input" style={{ width: 'auto', padding: '6px 10px' }}
                  value={reason} onChange={(e) => setReason(e.target.value)}>
            {REPORT_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <button type="button" className="btn btn-primary btn-sm" onClick={sendReport} disabled={reportState === 'sending'}>
            {reportState === 'sending' ? 'Sending…' : 'Send report'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReporting(false)}>Cancel</button>
        </div>
      )}

      {note && <div className="error" role="alert" style={{ marginTop: 10, marginBottom: 0 }}>{note}</div>}
    </div>
  );
}
