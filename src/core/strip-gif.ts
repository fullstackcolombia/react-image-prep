/**
 * Removes GIF metadata without touching frames, timing or looping (IP-03, IP-06): comments, plain
 * text and application blocks go, except the loop and colour profile ones.
 */
import { ascii, concat, u8, type Bytes } from './bytes';
import { skipSubBlocks, tableSize } from './gif';

const KEEP_APPLICATIONS = ['NETSCAPE2.0', 'ANIMEXTS1.0', 'ICCRGBG1012'];
const GRAPHIC_CONTROL = 0xf9;
const APPLICATION = 0xff;
const PLAIN_TEXT = 0x01;

/** @returns The clean file (trailing data dropped), or `null` when a block is broken. */
export function stripGif(bytes: Uint8Array): Bytes | null {
  let i = 13 + tableSize(u8(bytes, 10));
  if (i > bytes.length) return null;
  const parts = [bytes.subarray(0, i)];
  // A graphic control block belongs to the image or plain text that follows it.
  let control: Uint8Array | null = null;
  while (i < bytes.length) {
    const block = u8(bytes, i);
    if (block === 0x3b) return concat([...parts, bytes.subarray(i, i + 1)]);
    const label = u8(bytes, i + 1);
    let end: number;
    if (block === 0x21) end = skipSubBlocks(bytes, i + 2);
    else if (block === 0x2c) end = skipSubBlocks(bytes, i + 11 + tableSize(u8(bytes, i + 9)));
    else return null;
    if (end > bytes.length) return null;
    const segment = bytes.subarray(i, end);
    i = end;
    if (block === 0x2c) {
      parts.push(...(control ? [control] : []), segment);
      control = null;
    } else if (label === GRAPHIC_CONTROL) control = segment;
    else if (label === PLAIN_TEXT) control = null;
    else if (label === APPLICATION && KEEP_APPLICATIONS.includes(ascii(segment, 3, 11))) {
      parts.push(segment);
    }
  }
  return concat(parts);
}
