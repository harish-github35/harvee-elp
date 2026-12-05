import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PageMeta } from '@/types/api';

/** Previous / next links that update the `page` search param of the current route. */
export function Pagination({ meta }: { meta: PageMeta }) {
  const pages = Math.max(1, Math.ceil(meta.total / meta.limit));
  if (pages <= 1) return null;
  const prev = meta.page > 1;
  const next = meta.page < pages;
  const cls = cn(buttonVariants({ variant: 'secondary', size: 'sm' }));
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3 pt-2">
      {prev ? (
        <Link
          to="."
          search={(s: Record<string, unknown>) => ({ ...s, page: meta.page - 1 })}
          className={cls}
        >
          <ChevronLeft aria-hidden /> Previous
        </Link>
      ) : (
        <span aria-disabled className={cls}>
          <ChevronLeft aria-hidden /> Previous
        </span>
      )}
      <span className="text-sm font-bold" aria-current="page">
        Page {meta.page} of {pages}
      </span>
      {next ? (
        <Link
          to="."
          search={(s: Record<string, unknown>) => ({ ...s, page: meta.page + 1 })}
          className={cls}
        >
          Next <ChevronRight aria-hidden />
        </Link>
      ) : (
        <span aria-disabled className={cls}>
          Next <ChevronRight aria-hidden />
        </span>
      )}
    </nav>
  );
}
