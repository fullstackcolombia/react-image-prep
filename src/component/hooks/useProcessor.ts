/**
 * Prepares queued items one at a time (IP-07). A job starts in a later task, which lets the
 * browser paint between images and means the throwaway mount of StrictMode never reaches the
 * engine. Removing the item or unmounting aborts its job.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { ImagePrepError } from '../../core/errors';
import { prepareImage } from '../../core/prepare';
import type { PreparedImage } from '../../core/types';
import type { ImageItem, UseImagePrepOptions } from '../types';
import { updateItem } from './queue';
import type { Commit } from './useItems';
import { useLatest } from './useLatest';

interface Job {
  id: string;
  controller: AbortController;
  timer: ReturnType<typeof setTimeout>;
}

const isPending = ({ status }: ImageItem) => status === 'queued' || status === 'processing';

const asError = (error: unknown) =>
  error instanceof ImagePrepError
    ? error
    : new ImagePrepError('encode-failed', 'The image could not be prepared.', error);

export function useProcessor(
  items: ImageItem[],
  itemsRef: RefObject<ImageItem[]>,
  commit: Commit,
  { options, onError }: UseImagePrepOptions,
): void {
  const latest = useLatest({ options, onError });
  const jobRef = useRef<Job | null>(null);
  // Item objects already processed, so a controlled parent that ignores `onChange` cannot loop.
  const handled = useRef(new WeakSet<ImageItem>());
  const [finished, setFinished] = useState(0);

  useEffect(() => {
    const running = jobRef.current;
    if (running) {
      if (items.some((item) => item.id === running.id && isPending(item))) return;
      clearTimeout(running.timer);
      running.controller.abort();
      jobRef.current = null;
    }
    const next = items.find((item) => isPending(item) && !handled.current.has(item));
    if (!next) return;
    const { id, source } = next;
    const controller = new AbortController();

    const run = async () => {
      const seen = [next];
      commit((list) =>
        updateItem(list, id, (item) => {
          const started: ImageItem = { id, source, status: 'processing' };
          seen.push(item, started);
          return started;
        }),
      );
      const base = latest.current.options;
      const external = base?.signal;
      const forward = () => controller.abort(external?.reason);
      if (external?.aborted) forward();
      external?.addEventListener('abort', forward, { once: true });
      let outcome: { result: PreparedImage } | { error: ImagePrepError };
      try {
        const result = await prepareImage(source, { ...base, signal: controller.signal });
        outcome = { result };
      } catch (error) {
        outcome = { error: asError(error) };
      }
      external?.removeEventListener('abort', forward);
      // Superseded: the item was removed or the component unmounted.
      if (jobRef.current?.controller !== controller) return;
      jobRef.current = null;
      seen.forEach((item) => handled.current.add(item));
      if (!itemsRef.current.some((item) => item.id === id)) return setFinished((n) => n + 1);
      commit((list) =>
        updateItem(list, id, () => ({
          id,
          source,
          ...('result' in outcome
            ? { status: 'ready', result: outcome.result }
            : { status: 'error', error: outcome.error }),
        })),
      );
      if ('error' in outcome) latest.current.onError?.(outcome.error, source);
      setFinished((n) => n + 1);
    };

    jobRef.current = { id, controller, timer: setTimeout(run, 0) };
  }, [items, finished, commit, itemsRef, latest]);

  useEffect(
    () => () => {
      const running = jobRef.current;
      jobRef.current = null;
      if (running) {
        clearTimeout(running.timer);
        running.controller.abort();
      }
    },
    [],
  );
}
