'use client';

import { useRef, useState } from 'react';
import Avatar from './Avatar';

const SIZE = 512;

// Crops the middle square of the picture and shrinks it, so uploads stay small and consistent.
async function toSquareJpeg(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext('2d').drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE);
  if (bitmap.close) bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('resize failed'))), 'image/jpeg', 0.85)
  );
}

// An editable photo placeholder: shows the current photo (or initials) with Upload / Replace / Remove.
export default function ImageUpload({ value, onChange, name, size = 72 }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setBusy(true);
    try {
      const blob = await toSquareJpeg(file);
      const form = new FormData();
      form.append('file', blob, 'photo.jpg');
      const res = await fetch('/api/images', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      onChange(data.id);
    } catch (err) {
      setError(err.message === 'resize failed' || err.name === 'InvalidStateError'
        ? 'Could not read that picture. Try a JPG or PNG.'
        : err.message || 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <Avatar photoId={value} name={name} size={size} />
      <div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? 'Uploading…' : value ? 'Replace photo' : 'Upload photo'}
          </button>
          {value && !busy && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>Remove</button>
          )}
        </div>
        {error && <div className="note" style={{ color: 'var(--red)', marginTop: 4 }} role="alert">{error}</div>}
      </div>
      <input ref={input} type="file" accept="image/*" onChange={pick} hidden />
    </div>
  );
}
