import { Link } from '@tanstack/react-router';
import { Compass } from 'lucide-react';

import { buttonVariants } from '@/components/ui/button';

export function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-3 p-8 text-center">
      <Compass aria-hidden className="size-12 text-muted-foreground" />
      <h1>Page not found</h1>
      <p className="text-muted-foreground">
        That page doesn&apos;t exist or isn&apos;t available to you.
      </p>
      <Link to="/" className={buttonVariants()}>
        Go home
      </Link>
    </div>
  );
}
