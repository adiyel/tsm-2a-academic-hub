'use client';

import { useEffect, useState } from 'react';

function format(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h ${String(m).padStart(2, '0')}m`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

// Counts down to `to` (an ISO date). Calls onDone once when it reaches zero.
export default function Countdown({ to, onDone, style }) {
  const target = new Date(to).getTime();
  const [left, setLeft] = useState(null);

  useEffect(() => {
    let finished = false;
    const tick = () => {
      const remaining = target - Date.now();
      setLeft(Math.max(0, remaining));
      if (remaining <= 0 && !finished) {
        finished = true;
        onDone?.();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  if (left === null) return <span style={style}>…</span>;
  return <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>{format(left)}</span>;
}
