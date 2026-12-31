/** Detects the image type from its bytes, never from the name or `file.type` (IP-02). */
import { ascii, u32be } from './bytes';

export type SourceType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/gif'
  | 'image/heic'
  | 'image/avif'
  | 'image/svg+xml';

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];

/** HEIC and AVIF share the ISO-BMFF `ftyp` box; the brands tell them apart. */
function sniffBrands(bytes: Uint8Array): SourceType | null {
  if (ascii(bytes, 4, 4) !== 'ftyp') return null;
  const end = Math.min(u32be(bytes, 0), bytes.length, 256);
  const brands = [ascii(bytes, 8, 4)];
  for (let o = 16; o + 4 <= end; o += 4) brands.push(ascii(bytes, o, 4));
  if (brands.some((brand) => brand === 'avif' || brand === 'avis')) return 'image/avif';
  return brands.some((brand) => HEIC_BRANDS.includes(brand)) ? 'image/heic' : null;
}

function isSvg(bytes: Uint8Array): boolean {
  const head = new TextDecoder().decode(bytes.subarray(0, 4096)).trimStart();
  return head.startsWith('<') && /<svg[\s/>]/i.test(head);
}

/** Returns the detected type, or `null` for anything else (empty files included). */
export function sniffType(bytes: Uint8Array): SourceType | null {
  if (ascii(bytes, 0, 3) === '\xff\xd8\xff') return 'image/jpeg';
  if (ascii(bytes, 0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
  const gif = ascii(bytes, 0, 6);
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'image/gif';
  return sniffBrands(bytes) ?? (isSvg(bytes) ? 'image/svg+xml' : null);
}
