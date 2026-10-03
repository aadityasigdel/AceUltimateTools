interface LoadingStateProps {
  label: string;
}

export default function LoadingState({ label }: LoadingStateProps) {
  return (
    <div className="loading-state" role="status" aria-label={label} aria-busy="true">
      <span className="sr-only">{label}</span>
      <span className="loading-skeleton loading-skeleton-title" aria-hidden="true" />
      <span className="loading-skeleton loading-skeleton-copy" aria-hidden="true" />
      <span className="loading-skeleton loading-skeleton-panel" aria-hidden="true" />
    </div>
  );
}
