/** Cancellation helpers (IP-06). */
import { ImagePrepError } from './errors';

const aborted = (signal: AbortSignal) =>
  new ImagePrepError('aborted', 'Image preparation was aborted.', signal.reason);

export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw aborted(signal);
}

/** Rejects as soon as the signal fires, even if the underlying work cannot be cancelled. */
export function abortable<T>(work: Promise<T>, signal: AbortSignal | undefined): Promise<T> {
  if (!signal) return work;
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(aborted(signal));
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}
