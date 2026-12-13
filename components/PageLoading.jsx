export default function PageLoading({ label = 'Loading page…', compact = false }) {
  return (
    <div className={`page-loading${compact ? ' page-loading-compact' : ''}`} role="status" aria-live="polite">
      <span className="page-loading-spinner" aria-hidden="true" />
      <span className="page-loading-label">{label}</span>
    </div>
  );
}
