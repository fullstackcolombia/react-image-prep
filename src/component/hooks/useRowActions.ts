/** Actions of the list rows, with their focus handling and announcements (IP-11). */
import type { PointerEvent, RefObject } from 'react';
import type { Labels } from '../labels';
import type { ImageItem, UseImagePrepResult } from '../types';
import type { RowActions } from '../ui/ItemRow';
import { useAnnouncements } from './useAnnouncements';
import { useFocusRequest } from './useFocusRequest';
import { usePointerReorder } from './usePointerReorder';

export function useRowActions(
  rootRef: RefObject<HTMLElement | null>,
  { items, remove, retry, move }: Pick<UseImagePrepResult, 'items' | 'remove' | 'retry' | 'move'>,
  labels: Labels,
) {
  const reorder = usePointerReorder(
    items.map((item) => item.id),
    move,
  );
  const { regionRef, trackMove } = useAnnouncements(items, labels, reorder.draggedId);
  const requestFocus = useFocusRequest(rootRef, items);
  const indexIn = (list: ImageItem[], id: string) => list.findIndex((item) => item.id === id);

  const actions: RowActions = {
    remove: (id) => {
      const index = indexIn(items, id);
      requestFocus({
        done: (list) => indexIn(list, id) < 0,
        rowId: (items[index + 1] ?? items[index - 1])?.id,
        actions: ['close'],
      });
      remove(id);
    },
    retry: (id) => {
      requestFocus({
        done: (list) => list[indexIn(list, id)]?.status !== 'error',
        rowId: id,
        actions: ['close'],
      });
      retry(id);
    },
    move: (id, toIndex) => {
      const up = toIndex < indexIn(items, id);
      requestFocus({
        done: (list) => indexIn(list, id) === toIndex,
        rowId: id,
        actions: up ? ['up', 'down'] : ['down', 'up'],
      });
      trackMove(id);
      move(id, toIndex);
    },
    drag: (id: string, event: PointerEvent<HTMLElement>) => {
      trackMove(id);
      reorder.start(id, event);
    },
  };

  return { actions, draggedId: reorder.draggedId, regionRef };
}
