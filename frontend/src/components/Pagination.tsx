import { Button } from './Button';

type PaginationProps = { page: number; totalPages: number; onChange?: (page: number) => void };

export function Pagination({ page, totalPages, onChange }: PaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <Button variant="secondary" disabled={page === 1} onClick={() => onChange?.(page - 1)}>
        ← Previous
      </Button>
      <span aria-live="polite">
        Page {page} / {totalPages}
      </span>
      <Button
        variant="secondary"
        disabled={page === totalPages}
        onClick={() => onChange?.(page + 1)}
      >
        Next →
      </Button>
    </nav>
  );
}
