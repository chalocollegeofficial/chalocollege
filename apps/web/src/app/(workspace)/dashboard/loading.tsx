export default function Loading() {
  return (
    <div className="loading-state" role="status" aria-live="polite">
      <div className="skeleton skeleton-title" />
      <div className="skeleton" />
      <div className="skeleton" />
      <span className="sr-only">Loading your workspace</span>
    </div>
  );
}
