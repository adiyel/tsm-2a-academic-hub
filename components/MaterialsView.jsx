'use client';

import { useEffect, useMemo, useState } from 'react';
import MaterialCard from './MaterialCard';
import AddMaterialForm from './AddMaterialForm';

const domainOf = (url) => {
  try { return new URL(url).hostname.replace('www.', ''); } catch { return ''; }
};

export default function MaterialsView({ initialMaterials, subjectId, term }) {
  const [materials, setMaterials] = useState(initialMaterials);
  const [me, setMe] = useState({ loggedIn: false, isAdmin: false, userId: null });
  const [query, setQuery] = useState('');
  const [onlyVerified, setOnlyVerified] = useState(false);

  async function reload() {
    try {
      const res = await fetch(`/api/materials?subjectId=${subjectId}&term=${term}`, { cache: 'no-store' });
      const data = await res.json();
      setMaterials(data.materials || []);
    } catch {
      // keep what is already on screen
    }
  }

  useEffect(() => {
    let alive = true;
    // A student session and an admin session are separate, so check both on their own.
    Promise.all([
      fetch('/api/auth/me').then((r) => r.json()).catch(() => ({ loggedIn: false })),
      fetch('/api/admin/session').then((r) => r.json()).catch(() => ({ admin: false })),
    ]).then(([student, admin]) => {
      if (!alive) return;
      const next = {
        loggedIn: Boolean(student.loggedIn),
        isAdmin: Boolean(admin.admin),
        userId: student.userId ?? null,
      };
      setMe(next);
      // The server-rendered list doesn't know who is looking, so fetch it again for
      // the student's own votes and (for admins) the report counts.
      if (next.loggedIn || next.isAdmin) reload();
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const q = query.trim().toLowerCase();
  const matches = (m) =>
    !q ||
    [m.title, m.description, m.uploadedByName, domainOf(m.url)].some((v) => String(v ?? '').toLowerCase().includes(q));

  const official = useMemo(() => materials.filter((m) => m.type === 'official' && matches(m)), [materials, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const community = useMemo(
    () => materials.filter((m) => m.type === 'community' && matches(m) && (!onlyVerified || m.verified)),
    [materials, q, onlyVerified] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const hasAny = materials.length > 0;
  const filtering = Boolean(q) || onlyVerified;

  return (
    <>
      {hasAny && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 20 }}>
          <div style={{ flex: '1 1 220px' }}>
            <label htmlFor="material-search" className="note" style={{ display: 'block', marginBottom: 4 }}>Search reviewers</label>
            <input
              id="material-search"
              className="input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, description, or uploader"
            />
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: '.9rem', marginTop: 18 }}>
            <input type="checkbox" checked={onlyVerified} onChange={(e) => setOnlyVerified(e.target.checked)}
                   style={{ width: 18, height: 18 }} />
            Verified community reviewers only
          </label>
        </div>
      )}

      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: '1.15rem', color: 'var(--navy)', marginBottom: 12 }}>
          📌 Official Materials
        </h2>
        {official.length === 0 ? (
          <p className="note">{filtering ? 'No official materials match.' : 'No official materials yet.'}</p>
        ) : (
          official.map((m) => (
            <MaterialCard
              key={m.id}
              material={m}
              me={me}
              canDelete={me.isAdmin}
              canVerify={false}
              onDeleted={reload}
              onChanged={reload}
            />
          ))
        )}
      </section>

      <section style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--navy)', margin: 0 }}>
            👥 Community Reviewers
          </h2>
        </div>

        {(me.loggedIn || me.isAdmin) && (
          <AddMaterialForm subjectId={subjectId} term={term} onAdded={reload} />
        )}

        {!me.loggedIn && !me.isAdmin && (
          <p className="note" style={{ marginBottom: 12 }}>
            Log in to add your own reviewer, vote, or report a broken link.
          </p>
        )}

        {community.length === 0 ? (
          <p className="note">
            {filtering ? 'No community reviewers match.' : 'No community reviewers yet — be the first to add one.'}
          </p>
        ) : (
          community.map((m) => (
            <MaterialCard
              key={m.id}
              material={m}
              me={me}
              canDelete={me.isAdmin || (me.userId !== null && m.uploadedBy === me.userId)}
              canVerify={me.isAdmin}
              onDeleted={reload}
              onVerified={reload}
              onChanged={reload}
            />
          ))
        )}
      </section>
    </>
  );
}
