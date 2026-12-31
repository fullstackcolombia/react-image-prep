/**
 * Drag, drop and paste of files over the component (IP-08). While locked the events are still
 * cancelled, so a dropped file never makes the browser leave the page. Paste reaches these
 * handlers only when the focus is inside.
 */
import { useState, type ClipboardEvent, type DragEvent } from 'react';

const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer.types).includes('Files');

export function useFileDrop(locked: boolean, onFiles: (files: File[]) => void) {
  const [dragging, setDragging] = useState(false);

  const onDragOver = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = locked ? 'none' : 'copy';
    setDragging(!locked);
  };
  const onDragLeave = (event: DragEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
  };
  const onDrop = (event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (!locked && files.length > 0) onFiles(files);
  };
  const onPaste = (event: ClipboardEvent) => {
    const files = Array.from(event.clipboardData.files);
    if (locked || files.length === 0) return;
    event.preventDefault();
    onFiles(files);
  };

  return { dragging: dragging && !locked, handlers: { onDragOver, onDragLeave, onDrop, onPaste } };
}
