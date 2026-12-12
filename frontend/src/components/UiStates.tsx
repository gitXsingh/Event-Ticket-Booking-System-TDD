export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="ui-state" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}…
    </div>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="ui-state ui-state-box">
      <span className="pixel-icon" aria-hidden="true">
        □
      </span>
      <h2>{title}</h2>
      <p>{message}</p>
    </div>
  );
}

export function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="alert alert-error" role="alert">
      <strong>Something went wrong.</strong>
      <span>{message}</span>
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: string;
  tone?: 'neutral' | 'accent' | 'success';
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
