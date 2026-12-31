/** JPEG marker walker (IP-02, IP-03). Pure, no DOM. */
import { u16be, u8 } from './bytes';

export interface JpegPart {
  /** Marker code, or `SCAN` for entropy-coded data. */
  marker: number;
  start: number;
  end: number;
}

export const SCAN = -1;
export const SOS = 0xda;
export const EOI = 0xd9;

/** End of the entropy-coded data that begins at `from`: the next real marker or end of file. */
function scanEnd(bytes: Uint8Array, from: number): number {
  let i = from;
  while (i < bytes.length) {
    if (bytes[i] === 0xff) {
      const next = u8(bytes, i + 1);
      const isData = next === 0x00 || (next >= 0xd0 && next <= 0xd7);
      if (!isData && next !== 0xff) return i;
      i += next === 0xff ? 1 : 2;
    } else i += 1;
  }
  return bytes.length;
}

/**
 * Splits a JPEG into segments and scans, stopping at EOI (whatever follows is not part of the
 * image). `ok` is false when the structure is broken; `parts` then holds what was readable.
 */
export function walkJpeg(bytes: Uint8Array): { parts: JpegPart[]; ok: boolean } {
  const parts: JpegPart[] = [];
  let sawScan = false;
  let i = 2;
  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return { parts, ok: false };
    while (bytes[i + 1] === 0xff) i += 1;
    const marker = u8(bytes, i + 1);
    if (marker === EOI) {
      parts.push({ marker, start: i, end: i + 2 });
      return { parts, ok: sawScan };
    }
    const standalone = marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
    const length = standalone ? 0 : u16be(bytes, i + 2);
    const end = i + 2 + length;
    if (!standalone && (length < 2 || end > bytes.length)) return { parts, ok: false };
    parts.push({ marker, start: i, end });
    i = end;
    if (marker === SOS) {
      sawScan = true;
      i = scanEnd(bytes, end);
      parts.push({ marker: SCAN, start: end, end: i });
    }
  }
  return { parts, ok: sawScan };
}
