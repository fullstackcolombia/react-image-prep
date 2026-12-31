/**
 * Live region messages (IP-11), derived from changes of the list so that controlled updates are
 * announced too. Results are summarised once when the whole queue finishes, not per image, and a
 * move is announced when it ends, not on every step of a drag.
 */
import { useCallback, useEffect, useRef } from 'react';
import { errorText, format, type Labels } from '../labels';
import type { ImageItem } from '../types';
import { useLatest } from './useLatest';

const nameOf = (item: ImageItem) => item.result?.file.name ?? item.source.name;
const isPending = ({ status }: ImageItem) => status === 'queued' || status === 'processing';

function changes(list: ImageItem[], one: string, many: string): string[] {
  const [first] = list;
  if (!first) return [];
  return [
    list.length > 1 ? format(many, { count: list.length }) : format(one, { name: nameOf(first) }),
  ];
}

function outcomes(settled: ImageItem[], labels: Labels): string[] {
  const failed = settled.filter((item) => item.status === 'error');
  const [error] = failed;
  const ready = settled.filter((item) => item.status === 'ready');
  const messages = changes(ready, labels.readyOne, labels.readyMany);
  if (failed.length > 1) messages.push(format(labels.failedMany, { count: failed.length }));
  else if (error?.error) {
    const text = errorText(labels, error.error.code);
    messages.push(format(labels.failedOne, { name: nameOf(error), error: text }));
  }
  return messages;
}

export function useAnnouncements(items: ImageItem[], labels: Labels, draggedId: string | null) {
  const regionRef = useRef<HTMLDivElement>(null);
  const previous = useRef(items);
  const batch = useRef(new Set<string>());
  const moving = useRef<{ id: string; from: number } | null>(null);
  const latest = useLatest(labels);

  /** Call before asking to move an item. */
  const trackMove = useCallback((id: string) => {
    // `previous` holds the list of the last committed render.
    moving.current = { id, from: previous.current.findIndex((item) => item.id === id) };
  }, []);

  useEffect(() => {
    const text = latest.current;
    const before = previous.current;
    previous.current = items;
    const had = new Set(before.map((item) => item.id));
    const has = new Set(items.map((item) => item.id));
    const messages = [
      ...changes(
        items.filter((item) => !had.has(item.id)),
        text.addedOne,
        text.addedMany,
      ),
      ...changes(
        before.filter((item) => !has.has(item.id)),
        text.removedOne,
        text.removedMany,
      ),
    ];

    const move = draggedId === null ? moving.current : null;
    if (move) {
      const index = items.findIndex((item) => item.id === move.id);
      const item = items[index];
      if (item && index !== move.from) {
        const values = { name: nameOf(item), position: index + 1, total: items.length };
        messages.push(format(text.moved, values));
      }
      moving.current = null;
    }

    items.filter(isPending).forEach((item) => batch.current.add(item.id));
    if (batch.current.size > 0 && !items.some(isPending)) {
      messages.push(
        ...outcomes(
          items.filter((item) => batch.current.has(item.id)),
          text,
        ),
      );
      batch.current.clear();
    }

    const region = regionRef.current;
    if (!region || messages.length === 0) return;
    const message = messages.join(' ');
    // Identical text is not announced again; a trailing space makes it different.
    region.textContent = region.textContent === message ? `${message}\u00a0` : message;
  }, [items, draggedId, latest]);

  return { regionRef, trackMove };
}
