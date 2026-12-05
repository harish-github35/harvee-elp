import { useEffect, useState, type RefObject } from 'react';

/**
 * Milliseconds left until `expiresAt` on the server's clock: `expiresAt − (Date.now() + offset)`.
 * Recomputed (never decremented) on every 1s tick and when the tab becomes visible again.
 */
export function useCountdown(
  expiresAt: string,
  offsetRef: RefObject<number>,
  initialOffset: number,
): number {
  const end = new Date(expiresAt).getTime();
  const [remaining, setRemaining] = useState(() => Math.max(0, end - (Date.now() + initialOffset)));

  useEffect(() => {
    const update = () => setRemaining(Math.max(0, end - (Date.now() + offsetRef.current)));
    update();
    const id = window.setInterval(update, 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') update();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [end, offsetRef]);

  return remaining;
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
