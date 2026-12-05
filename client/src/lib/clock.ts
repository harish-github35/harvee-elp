/**
 * Server clock offset: serverNow minus the midpoint of the request, so the timer follows the
 * server's clock even if this device's clock is wrong.
 */
export function measureOffset(serverNowIso: string, sentAt: number, receivedAt: number): number {
  return new Date(serverNowIso).getTime() - (sentAt + receivedAt) / 2;
}

/** Runs `call` and returns its result plus the measured offset from `serverNow(result)`. */
export async function timed<T>(
  call: () => Promise<T>,
  serverNow: (result: T) => string,
): Promise<{ result: T; offset: number }> {
  const sentAt = Date.now();
  const result = await call();
  const receivedAt = Date.now();
  return { result, offset: measureOffset(serverNow(result), sentAt, receivedAt) };
}
