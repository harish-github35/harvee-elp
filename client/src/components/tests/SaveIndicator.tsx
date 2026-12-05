import { CheckCircle2, CloudOff, Loader2 } from 'lucide-react';

import type { SaveStatus } from '@/hooks/useAutosave';

export function SaveIndicator({ status }: { status: SaveStatus }) {
  return (
    <p role="status" className="flex items-center gap-1.5 text-sm font-bold">
      {status.kind === 'saving' && (
        <>
          <Loader2 aria-hidden className="size-4 animate-spin text-muted-foreground" />
          <span className="text-muted-foreground">Saving…</span>
        </>
      )}
      {status.kind === 'saved' && (
        <>
          <CheckCircle2 aria-hidden className="size-4 text-success" />
          <span className="text-success">All answers saved</span>
        </>
      )}
      {status.kind === 'unsaved' && (
        <>
          <CloudOff aria-hidden className="size-4 text-destructive" />
          <span className="text-destructive">{status.count} not saved, retrying</span>
        </>
      )}
    </p>
  );
}
