/** PNG and WebP (RIFF) chunk walkers (IP-02, IP-03). Pure, no DOM. */
import { ascii, u32be, u32le } from './bytes';

export interface Chunk {
  id: string;
  /** Whole chunk, header and padding included. */
  start: number;
  end: number;
  /** Payload. */
  data: number;
  length: number;
}

export interface Chunks {
  chunks: Chunk[];
  /** False when a chunk is truncated or the closing structure is missing. */
  ok: boolean;
}

/** Chunks up to IEND; anything after it is ignored. */
export function walkPng(bytes: Uint8Array): Chunks {
  const chunks: Chunk[] = [];
  let start = 8;
  while (start + 12 <= bytes.length) {
    const length = u32be(bytes, start);
    const end = start + 12 + length;
    if (end > bytes.length) break;
    const id = ascii(bytes, start + 4, 4);
    chunks.push({ id, start, end, data: start + 8, length });
    if (id === 'IEND') return { chunks, ok: true };
    start = end;
  }
  return { chunks, ok: false };
}

/** Chunks inside the RIFF size; anything after it is ignored. */
export function walkWebp(bytes: Uint8Array): Chunks {
  const chunks: Chunk[] = [];
  const declared = 8 + u32le(bytes, 4);
  const limit = Math.min(declared, bytes.length);
  let start = 12;
  while (start + 8 <= limit) {
    const length = u32le(bytes, start + 4);
    if (start + 8 + length > limit) return { chunks, ok: false };
    const end = Math.min(start + 8 + length + (length % 2), limit);
    chunks.push({ id: ascii(bytes, start, 4), start, end, data: start + 8, length });
    start = end;
  }
  return { chunks, ok: declared <= bytes.length && chunks.length > 0 };
}
