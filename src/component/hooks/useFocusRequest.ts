/**
 * Keeps the keyboard focus somewhere useful after an action removes or disables the focused button
 * (IP-11). The request waits until the list reflects the change, so it also works when controlled.
 */
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import type { ImageItem } from '../types';

export interface FocusRequest {
  done: (items: ImageItem[]) => boolean;
  rowId?: string;
  /** `data-rip-action` values, by preference. Falls back to the selection button. */
  actions: string[];
}

export function useFocusRequest(rootRef: RefObject<HTMLElement | null>, items: ImageItem[]) {
  const pending = useRef<FocusRequest | null>(null);

  useLayoutEffect(() => {
    const request = pending.current;
    const root = rootRef.current;
    if (!request || !root || !request.done(items)) return;
    pending.current = null;
    const active = document.activeElement;
    // The user has already moved elsewhere in the page.
    if (active && active !== document.body && !root.contains(active)) return;
    const row = Array.from(root.querySelectorAll('[data-rip-id]')).find(
      (element) => element.getAttribute('data-rip-id') === request.rowId,
    );
    const button = request.actions
      .map((action) => row?.querySelector<HTMLElement>(`[data-rip-action="${action}"]:enabled`))
      .find(Boolean);
    (button ?? root.querySelector<HTMLElement>('.rip-drop:enabled') ?? root).focus();
  }, [items, rootRef]);

  return useCallback((request: FocusRequest) => {
    pending.current = request;
  }, []);
}
