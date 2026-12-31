/**
 * Controlled or uncontrolled list with a synchronous source of truth (IP-07): consecutive changes
 * build on each other before React re-renders, and in controlled mode every committed `value`
 * overrides what was pending.
 */
import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { ImageItem, UseImagePrepOptions } from '../types';
import { useLatest } from './useLatest';

export type Commit = (update: (items: ImageItem[]) => ImageItem[]) => void;

export function useItems({ value, defaultValue, onChange }: UseImagePrepOptions): {
  items: ImageItem[];
  itemsRef: RefObject<ImageItem[]>;
  commit: Commit;
} {
  const [inner, setInner] = useState<ImageItem[]>(() => defaultValue ?? []);
  const items = value ?? inner;
  const itemsRef = useRef(items);
  const latest = useLatest({ controlled: value !== undefined, onChange });

  useLayoutEffect(() => {
    if (value !== undefined) itemsRef.current = value;
  });

  const commit = useCallback<Commit>(
    (update) => {
      const next = update(itemsRef.current);
      if (next === itemsRef.current) return;
      itemsRef.current = next;
      if (!latest.current.controlled) setInner(next);
      latest.current.onChange?.(next);
    },
    [latest],
  );

  return { items, itemsRef, commit };
}
