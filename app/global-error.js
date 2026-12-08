'use client';

export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, boxSizing: 'border-box',
                     fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', background: '#f3f7fa', color: '#172b3a' }}>
        <main role="alert" style={{ maxWidth: 420, textAlign: 'center', background: '#fff', border: '1px solid #dce6ec',
                                    borderRadius: 20, padding: '32px 26px', boxShadow: '0 12px 34px rgba(16,42,67,.09)' }}>
          <div style={{ width: 64, height: 64, margin: '0 auto 16px', borderRadius: 18, display: 'grid', placeItems: 'center',
                        background: 'linear-gradient(135deg,#102a43,#1a5577)', color: '#fff', fontWeight: 900, fontSize: '1.3rem' }}>2A</div>
          <h1 style={{ margin: '0 0 8px', fontSize: '1.3rem', color: '#102a43' }}>Something went wrong</h1>
          <p style={{ margin: '0 0 20px', color: '#627789', lineHeight: 1.5 }}>
            The Academic Hub hit an unexpected problem. Please try again.
            {error?.digest ? ` (Error code: ${error.digest})` : ''}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => reset()}
                    style={{ font: 'inherit', fontWeight: 700, padding: '11px 20px', border: 0, borderRadius: 12, background: '#102a43', color: '#fff', cursor: 'pointer' }}>
              Try again
            </button>
            <a href="/" style={{ font: 'inherit', fontWeight: 700, padding: '11px 20px', borderRadius: 12, border: '1px solid #dce6ec', color: '#102a43', textDecoration: 'none' }}>
              Back to home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
