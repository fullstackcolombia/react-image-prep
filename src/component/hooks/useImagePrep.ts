/**
 * Headless queue of images to prepare (IP-07). `useImageQueue` adds what only the component needs:
 * replacing the current image and collecting rejections to show them.
 */
import { useCallback, useMemo, type RefObject } from 'react';
import type { ImageItem, UseImagePrepOptions, UseImagePrepResult } from '../types';
import { acceptFiles, moveItem, updateItem, type Rejection } from './queue';
import { useItems } from './useItems';
import { useLatest } from './useLatest';
import { useProcessor } from './useProcessor';

interface QueueExtras {
  /** A new accepted image replaces the list instead of being appended. */
  replace?: boolean;
  onReject?: (rejected: Rejection[]) => void;
}

export const readyFiles = (items: ImageItem[]): File[] =>
  items.flatMap((item) => (item.status === 'ready' && item.result ? [item.result.file] : []));

export function useImageQueue(
  props: UseImagePrepOptions,
  extras: QueueExtras = {},
): UseImagePrepResult & { itemsRef: RefObject<ImageItem[]> } {
  const { items, itemsRef, commit } = useItems(props);
  useProcessor(items, itemsRef, commit, props);
  const latest = useLatest({ props, extras });

  const add = useCallback(
    (incoming: Iterable<File>) => {
      const { props: current, extras: more } = latest.current;
      const files = Array.from(incoming);
      const { accepted, rejected } = more.replace
        ? acceptFiles(files.slice(0, 1), 0, { ...current, maxFiles: 1 })
        : acceptFiles(files, itemsRef.current.length, current);
      if (accepted.length > 0) {
        commit((list) => (more.replace ? accepted : [...list, ...accepted]));
      }
      more.onReject?.(rejected);
      rejected.forEach(({ error, file }) => current.onError?.(error, file));
    },
    [commit, itemsRef, latest],
  );

  const actions = useMemo(
    () => ({
      remove: (id: string) =>
        commit((list) =>
          list.some((item) => item.id === id) ? list.filter((item) => item.id !== id) : list,
        ),
      retry: (id: string) =>
        commit((list) =>
          updateItem(list, id, (item) =>
            item.status === 'processing' ? item : { id, source: item.source, status: 'queued' },
          ),
        ),
      move: (id: string, toIndex: number) => commit((list) => moveItem(list, id, toIndex)),
      clear: () => commit((list) => (list.length > 0 ? [] : list)),
    }),
    [commit],
  );

  const files = useMemo(() => readyFiles(items), [items]);
  const isProcessing = items.some(
    (item) => item.status === 'queued' || item.status === 'processing',
  );

  return { items, itemsRef, files, isProcessing, add, ...actions };
}

/**
 * Prepares images one at a time and keeps the list of results.
 *
 * @param options Limits, engine options and controlled or uncontrolled list.
 * @returns The list, the prepared `files` and the actions to change it.
 */
export function useImagePrep(options: UseImagePrepOptions = {}): UseImagePrepResult {
  const { items, files, isProcessing, add, remove, retry, move, clear } = useImageQueue(options);
  return { items, files, isProcessing, add, remove, retry, move, clear };
}
