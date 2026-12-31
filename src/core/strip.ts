/**
 * Removes metadata from JPEG, PNG, WebP and GIF without recompressing (IP-03): kept parts are copied
 * byte for byte. Only what decoding or colour fidelity needs is kept, so unknown metadata blocks
 * are dropped too. Data after the end of the image (MPF pictures, motion video, HDR gain maps,
 * all able to carry GPS) is dropped.
 * A PNG keeps a minimal `eXIf` with just its orientation, because browsers display PNG and APNG
 * turned by it.
 */
import { ascii, concat, crc32, type Bytes } from './bytes';
import { walkPng, walkWebp } from './chunks';
import { exifOrientation } from './exif';
import { stripGif } from './strip-gif';
import { SCAN, walkJpeg, type JpegPart } from './jpeg';

const PNG_KEEP = new Set(
  'tRNS cHRM gAMA iCCP sBIT sRGB cICP mDCv cLLi bKGD hIST pHYs sPLT acTL fcTL fdAT'.split(' '),
);
const WEBP_KEEP = new Set(['VP8X', 'VP8 ', 'VP8L', 'ALPH', 'ICCP', 'ANIM', 'ANMF']);

/** The JFIF header without its optional embedded thumbnail. */
function jfifWithoutThumbnail(segment: Uint8Array): Uint8Array {
  const out = segment.slice(0, 18);
  out.set([0, 16], 2);
  out.set([0, 0], 16);
  return out;
}

/** APP and comment segments are metadata except JFIF, the ICC profile and Adobe's colour marker. */
function jpegPart(bytes: Uint8Array, { marker, start, end }: JpegPart): Uint8Array | null {
  const segment = bytes.subarray(start, end);
  if (marker === SCAN || (marker !== 0xfe && (marker < 0xe0 || marker > 0xef))) return segment;
  const tag = ascii(bytes, start + 4, 12);
  if (marker === 0xe0 && tag.startsWith('JFIF\0') && segment.length >= 18) {
    return jfifWithoutThumbnail(segment);
  }
  if (marker === 0xe2 && tag === 'ICC_PROFILE\0') return segment;
  return marker === 0xee && tag.startsWith('Adobe') ? segment : null;
}

function stripJpeg(bytes: Uint8Array): Bytes | null {
  const { parts, ok } = walkJpeg(bytes);
  if (!ok) return null;
  const kept = parts.map((part) => jpegPart(bytes, part)).filter((part) => part !== null);
  return concat([bytes.subarray(0, 2), ...kept]);
}

/** An `eXIf` chunk that carries the orientation tag and nothing else. */
function orientationChunk(orientation: number): Uint8Array {
  // 'eXIf', big-endian TIFF, one IFD entry (0x0112, SHORT, count 1) and no next IFD.
  const body = new Uint8Array([
    101,
    88,
    73,
    102,
    77,
    77,
    0,
    42,
    0,
    0,
    0,
    8,
    0,
    1,
    1,
    18,
    0,
    3,
    0,
    0,
    0,
    1,
    0,
    orientation,
    0,
    0,
    0,
    0,
    0,
    0,
  ]);
  const chunk = new Uint8Array(body.length + 8);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, body.length - 4);
  chunk.set(body, 4);
  view.setUint32(chunk.length - 4, crc32(body));
  return chunk;
}

function stripPng(bytes: Uint8Array): Bytes | null {
  const { chunks, ok } = walkPng(bytes);
  if (!ok) return null;
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let beforeData = true;
  for (const { id, start, end, data, length } of chunks) {
    if (id === 'IDAT') beforeData = false;
    // An uppercase first letter marks a critical chunk, required to decode.
    if (/^[A-Z]/.test(id) || PNG_KEEP.has(id)) parts.push(bytes.subarray(start, end));
    // Browsers turn the picture by `eXIf` only when it precedes the image data.
    else if (id === 'eXIf' && beforeData) {
      const orientation = exifOrientation(bytes.subarray(data, data + length));
      if (orientation !== 1) parts.push(orientationChunk(orientation));
    }
  }
  return concat(parts);
}

function stripWebp(bytes: Uint8Array): Bytes | null {
  const { chunks, ok } = walkWebp(bytes);
  if (!ok) return null;
  const parts = chunks
    .filter(({ id }) => WEBP_KEEP.has(id))
    .map((chunk) => {
      const copy = new Uint8Array(8 + chunk.length + (chunk.length % 2));
      copy.set(bytes.subarray(chunk.start, chunk.data + chunk.length));
      // Clear the EXIF (0x08) and XMP (0x04) presence flags.
      if (chunk.id === 'VP8X' && chunk.length > 0) copy[8] = (copy[8] ?? 0) & ~0x0c;
      return copy;
    });
  const out = concat([bytes.subarray(0, 12), ...parts]);
  new DataView(out.buffer).setUint32(4, out.length - 8, true);
  return out;
}

/**
 * @returns The clean file, or `null` when the type is not supported or the file is too damaged to
 * be rewritten safely (the caller must then re-encode instead of passing the original through).
 */
export function stripMetadata(bytes: Uint8Array, type: string | null): Bytes | null {
  if (type === 'image/jpeg') return stripJpeg(bytes);
  if (type === 'image/png') return stripPng(bytes);
  if (type === 'image/webp') return stripWebp(bytes);
  if (type === 'image/gif') return stripGif(bytes);
  return null;
}
