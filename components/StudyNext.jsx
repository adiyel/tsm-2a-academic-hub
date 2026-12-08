'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const norm = (s) => String(s ?? '').trim().toLowerCase();
const domainOf = (url) => {
  try { return new URL(url).hostname.replace('www.', ''); } catch { return 'link'; }
};

// Shown on the quiz results screen when a student missed items:
// the reviewers for that quiz's subject, matched by subject name or code.
export default function StudyNext({ subjectName }) {
  const [state, setState] = useState({ loading: true, subject: null, items: [] });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { subjects = [] } = await fetch('/api/subjects', { cache: 'no-store' }).then((r) => r.json());
        const subject = subjects.find((s) => norm(s.name) === norm(subjectName) || (s.code && norm(s.code) === norm(subjectName)));
        if (!subject) return alive && setState({ loading: false, subject: null, items: [] });

        const { materials = [] } = await fetch(`/api/materials?subjectId=${subject.id}`, { cache: 'no-store' }).then((r) => r.json());
        const ranked = [...materials].sort((a, b) =>
          (b.type === 'official') - (a.type === 'official') ||
          Number(b.verified) - Number(a.verified) ||
          (b.helpfulCount || 0) - (a.helpfulCount || 0)
        );
        if (alive) setState({ loading: false, subject, items: ranked.slice(0, 3) });
      } catch {
        if (alive) setState({ loading: false, subject: null, items: [] });
      }
    })();
    return () => { alive = false; };
  }, [subjectName]);

  if (state.loading) return null;

  // No matching subject: still point students to the reviewers page.
  if (!state.subject) {
    return (
      <div className="review" style={{ marginTop: 18 }}>
        <h3>📚 Keep studying</h3>
        <Link href="/resources" className="btn btn-ghost btn-sm">Browse study resources →</Link>
      </div>
    );
  }

  return (
    <div className="review" style={{ marginTop: 18 }}>
      <h3>📚 Study these next for {state.subject.name}</h3>

      {state.items.length === 0 ? (
        <p className="note" style={{ marginBottom: 10 }}>No reviewers have been added for this subject yet.</p>
      ) : (
        state.items.map((m) => (
          <div className="review-item" key={m.id}
               style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ minWidth: 0 }}>
              <div className="rq" style={{ marginBottom: 4 }}>{m.title}</div>
              <div className="note">
                {m.type === 'official' ? '📌 Official' : '👥 Community'} · {m.term} · {domainOf(m.url)}
                {m.verified ? ' · ✓ Verified' : ''}
              </div>
            </div>
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">Open →</a>
          </div>
        ))
      )}

      <Link href={`/resources/${state.subject.id}`} className="btn btn-ghost btn-sm" style={{ marginTop: 6 }}>
        See all {state.subject.name} reviewers →
      </Link>
    </div>
  );
}
