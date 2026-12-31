/**
 * Reads type, dimensions, EXIF orientation and animation from the file headers (IP-02), without
 * decoding pixels. Damaged files yield partial information instead of an error.
 */
import { ascii, u16be, u16le, u24le, u32be, u32le, u8 } from './bytes';
import { walkPng, walkWebp, type Chunk } from './chunks';
import { exifOrientation } from './exif';
import { isAnimatedGif } from './gif';
import { walkJpeg } from './jpeg';
import { sniffType, type SourceType } from './sniff';

export interface ImageHeader {
  type: SourceType | null;
  /** Stored (not oriented) dimensions; 0 when not cheaply readable, as in HEIC and AVIF. */
  width: number;
  height: number;
  orientation: number;
  animated: boolean;
}

type Details = Partial<Omit<ImageHeader, 'type'>>;

const payload = (bytes: Uint8Array, chunk: Chunk) =>
  bytes.subarray(chunk.data, chunk.data + chunk.length);

function jpegDetails(bytes: Uint8Array): Details {
  const details: Details = {};
  for (const { marker, start, end } of walkJpeg(bytes).parts) {
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      details.height = u16be(bytes, start + 5);
      details.width = u16be(bytes, start + 7);
    } else if (marker === 0xe1 && ascii(bytes, start + 4, 4) === 'Exif') {
      details.orientation = exifOrientation(bytes.subarray(start + 4, end));
    }
  }
  return details;
}

function pngDetails(bytes: Uint8Array): Details {
  const details: Details = { width: u32be(bytes, 16), height: u32be(bytes, 20) };
  let beforeData = true;
  for (const chunk of walkPng(bytes).chunks) {
    if (chunk.id === 'IDAT') beforeData = false;
    if (chunk.id === 'acTL') details.animated = u32be(bytes, chunk.data) > 1;
    if (chunk.id === 'eXIf' && beforeData)
      details.orientation = exifOrientation(payload(bytes, chunk));
  }
  return details;
}

function webpDetails(bytes: Uint8Array): Details {
  const details: Details = {};
  for (const chunk of walkWebp(bytes).chunks) {
    const at = chunk.data;
    if (chunk.id === 'VP8X') {
      details.width = u24le(bytes, at + 4) + 1;
      details.height = u24le(bytes, at + 7) + 1;
      if (u8(bytes, at) & 0x02) details.animated = true;
    } else if (chunk.id === 'VP8 ' && details.width === undefined) {
      details.width = u16le(bytes, at + 6) & 0x3fff;
      details.height = u16le(bytes, at + 8) & 0x3fff;
    } else if (chunk.id === 'VP8L' && details.width === undefined) {
      const bits = u32le(bytes, at + 1);
      details.width = (bits & 0x3fff) + 1;
      details.height = ((bits >>> 14) & 0x3fff) + 1;
    } else if (chunk.id === 'ANIM') details.animated = true;
    else if (chunk.id === 'EXIF') details.orientation = exifOrientation(payload(bytes, chunk));
  }
  return details;
}

const READERS: Partial<Record<SourceType, (bytes: Uint8Array) => Details>> = {
  'image/jpeg': jpegDetails,
  'image/png': pngDetails,
  'image/webp': webpDetails,
  'image/gif': (bytes) => ({
    width: u16le(bytes, 6),
    height: u16le(bytes, 8),
    animated: isAnimatedGif(bytes),
  }),
};

export function readHeader(bytes: Uint8Array): ImageHeader {
  const type = sniffType(bytes);
  const details = (type && READERS[type]?.(bytes)) || {};
  return { type, width: 0, height: 0, orientation: 1, animated: false, ...details };
}
