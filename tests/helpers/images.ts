/** Synthetic containers for the tests: structurally valid headers, not decodable pictures. */
import { concat, type Bytes } from '../../src/core/bytes';

export const bytes = (...values: number[]): Bytes => new Uint8Array(values);
export const text = (value: string): Bytes =>
  new Uint8Array([...value].map((char) => char.charCodeAt(0)));

const be16 = (n: number) => bytes((n >> 8) & 255, n & 255);
const be32 = (n: number) => concat([be16(n >>> 16), be16(n & 0xffff)]);
const le16 = (n: number) => bytes(n & 255, (n >> 8) & 255);
const le24 = (n: number) => bytes(n & 255, (n >> 8) & 255, (n >> 16) & 255);
const le32 = (n: number) => concat([le16(n & 0xffff), le16(n >>> 16)]);

/** Little-endian TIFF with an orientation tag followed by a fake GPS marker. */
export const tiff = (orientation: number): Bytes =>
  concat([
    text('II'),
    le16(42),
    le32(8),
    le16(1),
    le16(0x0112),
    le16(3),
    le32(1),
    le16(orientation),
    le16(0),
    le32(0),
    text('GPSDATA'),
  ]);

export const segment = (marker: number, payload: Uint8Array): Bytes =>
  concat([bytes(0xff, marker), be16(payload.length + 2), payload]);

export const SCAN_DATA = bytes(0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56);

export function jpeg(
  options: { width?: number; height?: number; extra?: Uint8Array[]; trailer?: Uint8Array } = {},
): Bytes {
  const { width = 40, height = 30, extra = [], trailer = bytes() } = options;
  return concat([
    bytes(0xff, 0xd8),
    ...extra,
    segment(0xdb, bytes(0, 1, 2, 3)),
    segment(0xc0, concat([bytes(8), be16(height), be16(width), bytes(1, 1, 0x11, 0)])),
    segment(0xda, bytes(1, 1, 0, 0, 63, 0)),
    SCAN_DATA,
    bytes(0xff, 0xd9),
    trailer,
  ]);
}

export const exifSegment = (orientation = 1): Bytes =>
  segment(0xe1, concat([text('Exif\0\0'), tiff(orientation)]));

/** The CRC is not verified by the library, so it is left as zeros. */
export const pngChunk = (id: string, data: Uint8Array = bytes()): Bytes =>
  concat([be32(data.length), text(id), data, be32(0)]);

export const png = (extra: Uint8Array[] = [], width = 40, height = 30): Bytes =>
  concat([
    text('\x89PNG\r\n\x1a\n'),
    pngChunk('IHDR', concat([be32(width), be32(height), bytes(8, 6, 0, 0, 0)])),
    ...extra,
    pngChunk('IDAT', bytes(1, 2, 3)),
    pngChunk('IEND'),
  ]);

export const webpChunk = (id: string, data: Uint8Array): Bytes =>
  concat([text(id), le32(data.length), data, data.length % 2 ? bytes(0) : bytes()]);

export const vp8x = (flags: number, width = 40, height = 30): Bytes =>
  webpChunk('VP8X', concat([bytes(flags, 0, 0, 0), le24(width - 1), le24(height - 1)]));

export function webp(chunks: Uint8Array[]): Bytes {
  const body = concat([text('WEBP'), ...chunks]);
  return concat([text('RIFF'), le32(body.length), body]);
}

export function gif(frames: number): Bytes {
  const frame = concat([
    bytes(0x21, 0xf9, 4, 0, 0, 0, 0, 0),
    bytes(0x2c),
    le16(0),
    le16(0),
    le16(2),
    le16(2),
    bytes(0, 2, 2, 0x4c, 0x01, 0),
  ]);
  return concat([
    text('GIF89a'),
    le16(40),
    le16(30),
    bytes(0x80, 0, 0, 0, 0, 0, 255, 255, 255),
    ...Array.from({ length: frames }, () => frame),
    bytes(0x3b),
  ]);
}

export const ftyp = (major: string, ...compatible: string[]): Bytes =>
  concat([
    be32(16 + compatible.length * 4),
    text(`ftyp${major}`),
    be32(0),
    ...compatible.map(text),
  ]);
