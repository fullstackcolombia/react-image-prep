/** GIF frame counter (IP-02). Pure, no DOM. */
import { u8 } from './bytes';

export const tableSize = (flags: number): number => (flags & 0x80 ? 3 * (2 << (flags & 7)) : 0);

/** Offset after the terminator of a sub-block chain; past the end when it is truncated. */
export function skipSubBlocks(bytes: Uint8Array, from: number): number {
  let i = from;
  while (i < bytes.length && u8(bytes, i) !== 0) i += u8(bytes, i) + 1;
  return i + 1;
}

/** True when a second frame exists. Stops at the first unreadable block. */
export function isAnimatedGif(bytes: Uint8Array): boolean {
  let frames = 0;
  let i = 13 + tableSize(u8(bytes, 10));
  while (i < bytes.length) {
    const block = u8(bytes, i);
    if (block === 0x21) i = skipSubBlocks(bytes, i + 2);
    else if (block === 0x2c) {
      frames += 1;
      if (frames > 1) return true;
      // Descriptor (10 bytes), local colour table, LZW minimum code size, then the data.
      i = skipSubBlocks(bytes, i + 11 + tableSize(u8(bytes, i + 9)));
    } else break;
  }
  return false;
}
