/** Reads the EXIF orientation tag from a TIFF block (IP-02). Pure, no DOM. */
import { ascii, u16be, u16le, u32be, u32le } from './bytes';

/** Orientation 1 to 8; 1 when absent or unreadable. An `Exif\0\0` prefix is accepted. */
export function exifOrientation(block: Uint8Array): number {
  const tiff = ascii(block, 0, 4) === 'Exif' ? block.subarray(6) : block;
  const order = ascii(tiff, 0, 2);
  if (order !== 'II' && order !== 'MM') return 1;
  const u16 = order === 'II' ? u16le : u16be;
  const u32 = order === 'II' ? u32le : u32be;
  const ifd = u32(tiff, 4);
  const count = u16(tiff, ifd);
  for (let i = 0; i < count; i += 1) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    if (u16(tiff, entry) !== 0x0112) continue;
    const value = u16(tiff, entry + 8);
    return value >= 1 && value <= 8 ? value : 1;
  }
  return 1;
}
