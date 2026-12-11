// A person's photo, or their initials on a colored circle when there is no photo yet.
const COLORS = ['#246b91', '#0f766e', '#7c3aed', '#b45309', '#be123c', '#4d7c0f'];

function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || '?';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

export default function Avatar({ photoId, name, size = 72, square = false }) {
  const radius = square ? 16 : '50%';
  const base = { width: size, height: size, borderRadius: radius, flex: '0 0 auto', overflow: 'hidden' };

  if (photoId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/images/${photoId}`} alt={name ? `Photo of ${name}` : ''} width={size} height={size}
           loading="lazy" style={{ ...base, objectFit: 'cover', background: 'var(--sky)' }} />
    );
  }
  const color = COLORS[(String(name || '').length + (String(name || '').charCodeAt(0) || 0)) % COLORS.length];
  return (
    <div aria-hidden="true" style={{ ...base, display: 'grid', placeItems: 'center', background: color, color: '#fff',
                                      fontWeight: 800, fontSize: Math.round(size * 0.36) }}>
      {initials(name)}
    </div>
  );
}
