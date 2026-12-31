/**
 * Reordering by dragging a grip with mouse, pen or finger (IP-09). Listens on the window because
 * moving the row in the DOM would drop a pointer capture.
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useLatest } from './useLatest';

export function usePointerReorder(ids: string[], move: (id: string, toIndex: number) => void) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const latest = useLatest({ ids, move });
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => () => stopRef.current?.(), []);

  const start = useCallback(
    (id: string, event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      stopRef.current?.();
      const list = event.currentTarget.closest('ul');

      const onMove = ({ clientX, clientY }: globalThis.PointerEvent) => {
        const row = document.elementFromPoint(clientX, clientY)?.closest('[data-rip-id]');
        if (!row || row.parentElement !== list) return;
        const index = latest.current.ids.indexOf(row.getAttribute('data-rip-id') ?? '');
        if (index >= 0 && latest.current.ids[index] !== id) latest.current.move(id, index);
      };
      const stop = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', stop);
        window.removeEventListener('pointercancel', stop);
        stopRef.current = null;
        setDraggedId(null);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      stopRef.current = stop;
      setDraggedId(id);
    },
    [latest],
  );

  return { draggedId, start };
}
