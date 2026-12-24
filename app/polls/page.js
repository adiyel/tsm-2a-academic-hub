'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Countdown from '@/components/Countdown';
import { formatDateTime } from '@/lib/datetime';

import PageLoading from '@/components/PageLoading';
// One answer choice. When results are visible the same row fills like a bar, so the choices
// are the results: there is no separate results list underneath.
function Choice({ poll, option, top, interactive, selected, onSelect }) {
  const showBars = poll.showResults;
  const mine = poll.myOptionId === option.id;
  const leader = showBars && top > 0 && option.votes === top;
  const className = [
    'option-row',
    'poll-choice',
    selected && interactive ? 'selected' : '',
    mine ? 'mine' : '',
    showBars ? 'with-results' : '',
    leader ? 'leader' : '',
    interactive ? '' : 'static',
  ].filter(Boolean).join(' ');

  const content = (
    <>
      {showBars && <span className="fill" style={{ width: `${option.percent}%` }} aria-hidden="true" />}
      {interactive && (
        <input type="radio" name={`poll-${poll.id}`} checked={selected} onChange={onSelect} />
      )}
      <span className="choice-label">
        {option.label}
        {mine && <span className="tag on" style={{ marginLeft: 8 }}>Your vote</span>}
      </span>
      {showBars && (
        <strong className="choice-pct">
          {option.percent}% <span className="note">({option.votes})</span>
        </strong>
      )}
    </>
  );

  return interactive
    ? <label className={className}>{content}</label>
    : <div className={className}>{content}</div>;
}

function PollCard({ poll, onChanged }) {
  const [choice, setChoice] = useState(poll.myOptionId);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  // After a vote, change or undo, the list reloads: keep the card (and its message) and follow the saved vote.
  useEffect(() => { setChoice(poll.myOptionId); }, [poll.myOptionId]);

  const open = poll.phase === 'open';
  const top = poll.showResults ? Math.max(0, ...poll.options.map((o) => o.votes ?? 0)) : 0;
  const voted = poll.myOptionId !== null;
  const myLabel = poll.options.find((o) => o.id === poll.myOptionId)?.label;

  async function call(method, body, successText) {
    setBusy(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await fetch(`/api/polls/${poll.id}/vote`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: 'error', text: data.error || 'Something went wrong.' });
        await onChanged(); // the poll may have closed or changed
        return;
      }
      await onChanged();
      setMsg({ type: 'success', text: successText });
    } catch {
      setMsg({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  const warnLast = () =>
    poll.changesLeft === 1
      ? confirm('This uses your last change. After this, your vote is final. Continue?')
      : true;

  const submit = () => call('POST', { optionId: choice }, 'Your vote was saved.');
  const change = () => warnLast() && call('POST', { optionId: choice }, 'Your vote was changed.');
  const undo = () => warnLast() && call('DELETE', null, 'Your vote was removed. You can vote again.');

  return (
    <section className="card" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--navy)' }}>{poll.question}</h2>
        <span className={`badge-status ${poll.phase}`}>{open ? 'Open' : 'Closed'}</span>
      </div>
      {poll.description && <p className="note" style={{ margin: '6px 0 0' }}>{poll.description}</p>}
      {open && poll.closesAt && (
        <p className="note" style={{ margin: '6px 0 0' }}>
          Closes {formatDateTime(poll.closesAt)} · <Countdown to={poll.closesAt} onDone={onChanged} />
        </p>
      )}

      <div style={{ marginTop: 14 }}>
        {msg.text && <div className={msg.type === 'error' ? 'error' : 'success'} role="status">{msg.text}</div>}

        <div role={open ? 'radiogroup' : 'list'} aria-label={poll.question}>
          {poll.options.map((o) => (
            <Choice
              key={o.id}
              poll={poll}
              option={o}
              top={top}
              interactive={open}
              selected={choice === o.id}
              onSelect={() => setChoice(o.id)}
            />
          ))}
        </div>

        {poll.showResults && (
          <p className="note" style={{ margin: '2px 0 0' }}>
            {poll.totalVotes} vote{poll.totalVotes === 1 ? '' : 's'} in total
          </p>
        )}

        {open && (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 10 }}>
              {!voted ? (
                <button className="btn btn-primary" onClick={submit} disabled={busy || choice === null}>
                  {busy ? 'Saving…' : 'Submit vote'}
                </button>
              ) : (
                <>
                  <button className="btn btn-primary" onClick={change}
                          disabled={busy || choice === poll.myOptionId || poll.changesLeft === 0}>
                    Change vote
                  </button>
                  <button className="btn btn-ghost" onClick={undo} disabled={busy || poll.changesLeft === 0}>Undo vote</button>
                </>
              )}
            </div>

            <p className="note" style={{ marginTop: 10 }}>
              {!voted
                ? poll.maxChanges > 0
                  ? `You can change or undo your vote up to ${poll.maxChanges} time${poll.maxChanges === 1 ? '' : 's'} while the poll is open.`
                  : 'Your vote cannot be changed once you submit it.'
                : poll.changesLeft > 0
                  ? `You voted for “${myLabel}”. You can change or undo it ${poll.changesLeft} more time${poll.changesLeft === 1 ? '' : 's'}.`
                  : `You voted for “${myLabel}”. Your vote is now final.`}
            </p>
            {!poll.showResults && (
              <p className="note">
                {poll.resultsMode === 'after_vote'
                  ? 'Results will show on these choices once you have voted.'
                  : 'Results will show on these choices when the poll closes.'}
              </p>
            )}
          </>
        )}

        {!open && <p className="note">This poll is closed. Votes are final.</p>}
      </div>
    </section>
  );
}

export default function PollsPage() {
  const [state, setState] = useState({ loading: true, polls: [], needLogin: false, error: '' });

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/polls', { cache: 'no-store' });
      if (res.status === 401) return setState({ loading: false, polls: [], needLogin: true, error: '' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return setState((s) => ({ ...s, loading: false, error: data.error || 'Could not load the polls.' }));
      setState({ loading: false, polls: data.polls || [], needLogin: false, error: '' });
    } catch {
      setState((s) => ({ ...s, loading: false, error: 'Network error. Check your connection and try again.' }));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const open = state.polls.filter((p) => p.phase === 'open');
  const closed = state.polls.filter((p) => p.phase === 'closed');

  return (
    <>
      <header className="hero" style={{ marginBottom: 18 }}>
        <div className="eyebrow">TSM 2A · Class Decisions</div>
        <h1>Class Polls</h1>
        <p>Help the class decide. You get one vote per poll, and your choice is private.</p>
      </header>

      {state.loading && <PageLoading label="Loading polls…" compact />}
      {state.error && <div className="error" role="alert">{state.error}</div>}

      {state.needLogin && (
        <section className="card" style={{ textAlign: 'center' }}>
          <p className="note" style={{ marginBottom: 12 }}>Log in to see and vote in the class polls.</p>
          <Link href="/login" className="btn btn-primary">Log in</Link>
        </section>
      )}

      {!state.loading && !state.needLogin && !state.error && state.polls.length === 0 && (
        <section className="card" style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '2rem', margin: '0 0 8px' }} aria-hidden="true">🗳️</p>
          <p className="note">No polls right now. When your class admin publishes one, you'll get a notification and it will show up here.</p>
        </section>
      )}

      {open.length > 0 && <h2 style={{ fontSize: '1rem', color: 'var(--navy)', margin: '0 0 10px' }}>Open now</h2>}
      {open.map((p) => <PollCard key={p.id} poll={p} onChanged={load} />)}

      {closed.length > 0 && <h2 style={{ fontSize: '1rem', color: 'var(--navy)', margin: '20px 0 10px' }}>Closed polls</h2>}
      {closed.map((p) => <PollCard key={p.id} poll={p} onChanged={load} />)}
    </>
  );
}
