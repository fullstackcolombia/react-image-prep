/** Pure list operations of the queue (IP-07). */
import { ImagePrepError } from '../../core/errors';
import type { ImageItem, UseImagePrepOptions } from '../types';

export interface Rejection {
  file: File;
  error: ImagePrepError;
}

const createId = (): string => `rip-${Math.random().toString(36).slice(2, 10)}`;

/** Splits new files into items to queue and rejections, honouring the limits. */
export function acceptFiles(
  files: File[],
  currentCount: number,
  { maxFiles = Infinity, maxInputBytes = Infinity }: UseImagePrepOptions,
): { accepted: ImageItem[]; rejected: Rejection[] } {
  const accepted: ImageItem[] = [];
  const rejected: Rejection[] = [];
  for (const file of files) {
    if (file.size > maxInputBytes) {
      const message = `The file exceeds ${maxInputBytes} bytes.`;
      rejected.push({ file, error: new ImagePrepError('input-too-large', message) });
    } else if (currentCount + accepted.length >= maxFiles) {
      const message = `Only ${maxFiles} files are allowed.`;
      rejected.push({ file, error: new ImagePrepError('too-many-files', message) });
    } else accepted.push({ id: createId(), source: file, status: 'queued' });
  }
  return { accepted, rejected };
}

/** Returns the same list when nothing moves. */
export function moveItem(items: ImageItem[], id: string, toIndex: number): ImageItem[] {
  const from = items.findIndex((item) => item.id === id);
  const to = Math.max(0, Math.min(items.length - 1, Math.trunc(toIndex)));
  const moved = items[from];
  if (!moved || from === to || Number.isNaN(to)) return items;
  const next = items.filter((item) => item !== moved);
  next.splice(to, 0, moved);
  return next;
}

/** Replaces one item; returns the same list when it is no longer there. */
export function updateItem(
  items: ImageItem[],
  id: string,
  update: (item: ImageItem) => ImageItem,
): ImageItem[] {
  if (!items.some((item) => item.id === id)) return items;
  return items.map((item) => (item.id === id ? update(item) : item));
}
